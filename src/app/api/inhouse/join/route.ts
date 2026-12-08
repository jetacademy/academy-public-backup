import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeWa, sendWa, msgInhouseParticipantWelcome } from "@/lib/wa";
import { sendEmail, getWelcomeEmailHtml } from "@/lib/email";
import { formatJadwal } from "@/lib/format";
import { checkRateLimit } from "@/lib/rate-limit";
import { createMemberSession } from "@/lib/member-auth";
import { runAfterResponse } from "@/lib/background";

/**
 * POST /api/inhouse/join — Pendaftaran peserta In-House melalui link/QR undangan privat.
 * Peserta langsung berstatus PAID di batch In-House terkait, sehingga akses LMS,
 * dashboard member, dan penerbitan sertifikat mengikuti alur standar yang sudah ada.
 */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "anonymous";
  const limit = checkRateLimit(`inhouse-join:${ip}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: limit.error }, { status: limit.status });
  }

  let body: {
    token?: string;
    name?: string;
    email?: string;
    whatsapp?: string;
    division?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const token = (body.token ?? "").trim();
  const name = (body.name ?? "").trim().slice(0, 100);
  const email = (body.email ?? "").trim().toLowerCase();
  const whatsapp = normalizeWa((body.whatsapp ?? "").trim());
  const division = (body.division ?? "").trim().slice(0, 80).replace(/<[^>]*>/g, "");

  if (!token) return NextResponse.json({ error: "Tautan undangan tidak valid." }, { status: 400 });
  if (name.length < 3) return NextResponse.json({ error: "Nama lengkap minimal 3 huruf." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
  if (!/^628[0-9]{8,13}$/.test(whatsapp)) {
    return NextResponse.json({ error: "Nomor WhatsApp tidak valid (contoh: 081234567890)." }, { status: 400 });
  }

  try {
    const batch = await prisma.programBatch.findUnique({
      where: { inhouseInviteToken: token },
      include: { program: true },
    });

    if (!batch || batch.batchType !== "INHOUSE") {
      return NextResponse.json({ error: "Tautan undangan In-House tidak ditemukan atau sudah tidak berlaku." }, { status: 404 });
    }
    if (!batch.isActive) {
      return NextResponse.json({ error: "Pendaftaran untuk batch In-House ini sedang ditutup oleh admin." }, { status: 400 });
    }

    const companyName = batch.inhouseCompany || batch.name || "In-House Training";
    const institution = division ? `${companyName} — ${division}` : companyName;
    const maxQuota = batch.inhouseQuota ?? batch.seatsLeft ?? 50;

    // Cek apakah peserta ini sudah terdaftar di batch ini (idempoten berdasarkan WA)
    const existing = await prisma.registration.findFirst({
      where: {
        programId: batch.programId,
        batchId: batch.id,
        whatsapp,
      },
    });

    if (!existing) {
      // Cek konflik email di batch yang sama
      const emailConflict = await prisma.registration.findFirst({
        where: {
          programId: batch.programId,
          batchId: batch.id,
          email,
          NOT: { whatsapp },
        },
      });
      if (emailConflict) {
        return NextResponse.json(
          { error: "Email ini sudah digunakan oleh peserta lain pada batch ini." },
          { status: 400 }
        );
      }

      // Cek kuota peserta
      const currentCount = await prisma.registration.count({
        where: { batchId: batch.id },
      });
      if (currentCount >= maxQuota) {
        return NextResponse.json(
          { error: `Kuota peserta untuk ${companyName} (${maxQuota} orang) sudah penuh. Hubungi PIC atau admin.` },
          { status: 400 }
        );
      }
    }

    // Cari atau buat User record untuk login dashboard /member
    let user = await prisma.user.findFirst({
      where: { OR: [{ email }, { whatsapp }] },
    });
    if (!user) {
      user = await prisma.user.create({
        data: { name, email, whatsapp, role: "STUDENT" },
      });
    }

    const attendanceType = batch.hasOffline ? "OFFLINE" : "ONLINE";

    if (existing) {
      await prisma.registration.update({
        where: { id: existing.id },
        data: {
          name,
          email,
          institution,
          userId: user.id,
          attendanceType,
          status: existing.status === "PASSED" ? "PASSED" : "PAID",
        },
      });
    } else {
      await prisma.registration.create({
        data: {
          name,
          whatsapp,
          email,
          institution,
          programId: batch.programId,
          batchId: batch.id,
          userId: user.id,
          attendanceType,
          status: "PAID",
        },
      });
    }

    await createMemberSession(email);

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
    const memberUrl = `${baseUrl}/member`;
    const scheduleStr = formatJadwal(batch.scheduleAt);

    if (!existing) {
      runAfterResponse("inhouse-join:wa", () =>
        sendWa(
          whatsapp,
          msgInhouseParticipantWelcome({
            name,
            companyName,
            programTitle: batch.program.title,
            schedule: scheduleStr,
            venue: batch.hasOffline ? batch.offlineVenue : null,
            memberUrl,
          })
        )
      );
      runAfterResponse("inhouse-join:email", () =>
        sendEmail({
          to: email,
          subject: `Selamat Bergabung: ${batch.program.title} (${companyName})`,
          html: getWelcomeEmailHtml(name, batch.program.title, scheduleStr, memberUrl),
        })
      );
    }

    return NextResponse.json({
      ok: true,
      alreadyJoined: Boolean(existing),
      memberUrl: "/member",
      waGroupLink: batch.waGroupLink || null,
    });
  } catch (err) {
    console.error("[api/inhouse/join]", err);
    return NextResponse.json({ error: "Terjadi kendala saat mendaftar. Silakan coba lagi." }, { status: 500 });
  }
}

