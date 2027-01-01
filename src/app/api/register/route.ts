import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWa, msgWelcome, msgAccess, normalizeWa } from "@/lib/wa";
import { createInvoice, isXenditConfigured } from "@/lib/xendit";
import { formatJadwal } from "@/lib/format";
import { sendEmail, getWelcomeEmailHtml, getPaidEmailHtml, getInvoiceEmailHtml } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { createMemberSession } from "@/lib/member-auth";
import { linkLeadToRegistration } from "@/lib/lead-link";
import { validateVoucher, consumeVoucher } from "@/lib/voucher";
import { resolveAffiliateForCheckout, applyAffiliateDiscount, recordAffiliateConversion, getAffiliateRefCookie } from "@/lib/affiliate";
import { fetchGoogleTokeninfo } from "@/lib/google-tokeninfo";
import { runAfterResponse } from "@/lib/background";
import { isDigitalProgram } from "@/lib/game3d";

/**
 * POST /api/register — satu pintu untuk semua tipe program.
 * Dukungan multi-pendaftar (1 group WA/email, banyak peserta via participants[]).
 *
 * - Program GRATIS (webinar): simpan pendaftar → WA sambutan (Zoom + grup).
 * - Program BERBAYAR (kelas/workshop/bootcamp): simpan pendaftar →
 *   buat invoice Xendit → client diarahkan ke halaman pembayaran.
 *   Akses (grup/LMS/Zoom) dikirim via WA oleh webhook setelah lunas.
 */
export async function POST(req: Request) {
  // Rate limit: maks 10 registrasi per IP per 60 detik
  const ip = req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "anonymous";
  const limit = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: limit.error }, { status: limit.status });
  }

  interface ParticipantPayload {
    name?: string;
    email?: string;
    whatsapp?: string;
  }

  interface ParticipantData {
    name: string;
    email: string;
    whatsapp: string;
  }

  let body: {
    name?: string;
    whatsapp?: string;
    email?: string;
    programSlug?: string;
    institution?: string;
    batchId?: string;
    credential?: string;
    participants?: (string | ParticipantPayload)[];
    voucherCode?: string;
    attendanceType?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const name = (body.name ?? "").trim().slice(0, 100);
  const whatsappRaw = (body.whatsapp ?? "").trim();
  const whatsapp = normalizeWa(whatsappRaw);
  const email = (body.email ?? "").trim().toLowerCase();
  const programSlug = (body.programSlug ?? "").trim();
  const institution = (body.institution ?? "").trim().slice(0, 100).replace(/<[^>]*>/g, "");
  if (institution && institution.length < 3) {
    return NextResponse.json({ error: "Lembaga/Instansi minimal 3 karakter" }, { status: 400 });
  }
  const batchIdInput = (body.batchId ?? "").trim();
  const credential = (body.credential ?? "").trim();
  const voucherCode = (body.voucherCode ?? "").trim();
  const rawAttendanceType = (body.attendanceType ?? "ONLINE").trim().toUpperCase();
  const attendanceType = rawAttendanceType === "OFFLINE" ? "OFFLINE" : "ONLINE";
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  if (name.length < 3) return NextResponse.json({ error: "Nama minimal 3 huruf." }, { status: 400 });
  if (!/^628[0-9]{8,13}$/.test(whatsapp)) return NextResponse.json({ error: "Nomor WhatsApp tidak valid (contoh: 081234567890)." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });

  // ── Multi-pendaftar: parse & validasi peserta tambahan ──────────
  const rawParticipants = Array.isArray(body.participants) ? body.participants : [];
  const participants: ParticipantData[] = [];
  const usedEmails = new Set<string>([email]);
  const usedWhatsapps = new Set<string>([whatsapp]);

  for (const p of rawParticipants) {
    let pName = "";
    let pEmail = "";
    let pWa = "";

    if (typeof p === "string") {
      pName = p.trim().slice(0, 100);
    } else if (p && typeof p === "object") {
      pName = (p.name ?? "").trim().slice(0, 100);
      pEmail = (p.email ?? "").trim().toLowerCase();
      const rawWa = (p.whatsapp ?? "").trim();
      pWa = rawWa ? normalizeWa(rawWa) : "";
    }

    if (pName.length < 3) {
      return NextResponse.json({
        error: "Nama peserta tidak valid. Setiap nama minimal 3 huruf.",
      }, { status: 400 });
    }

    if (pEmail && !/^\S+@\S+\.\S+$/.test(pEmail)) {
      return NextResponse.json({
        error: `Format email peserta "${pName}" tidak valid.`,
      }, { status: 400 });
    }

    if (pWa && !/^628[0-9]{8,13}$/.test(pWa)) {
      return NextResponse.json({
        error: `Nomor WhatsApp peserta "${pName}" tidak valid (contoh: 081234567890).`,
      }, { status: 400 });
    }

    if (pEmail) {
      if (usedEmails.has(pEmail)) {
        return NextResponse.json({
          error: `Email "${pEmail}" sudah dipakai untuk peserta lain atau pendaftar utama.`,
        }, { status: 400 });
      }
      usedEmails.add(pEmail);
    }

    if (pWa) {
      if (usedWhatsapps.has(pWa)) {
        return NextResponse.json({
          error: `Nomor WhatsApp "${pWa}" sudah dipakai untuk peserta lain atau pendaftar utama.`,
        }, { status: 400 });
      }
      usedWhatsapps.add(pWa);
    }

    participants.push({ name: pName, email: pEmail, whatsapp: pWa });
  }

  const participantCount = 1 + participants.length; // pendaftar utama + tambahan
  if (participantCount > 10) {
    return NextResponse.json({ error: "Maksimal 10 peserta dalam satu pendaftaran." }, { status: 400 });
  }

  // ── [FIX C1] Verifikasi Google credential jika dikirim ──────────
  if (credential) {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      return NextResponse.json({ error: "Login Google belum dikonfigurasi." }, { status: 503 });
    }
    try {
      // Force IPv4 + retry (undici) — pola sama dengan login member: host prod
      // kadang gagal route IPv6 ke oauth2.googleapis.com → fetch throw.
      const res = await fetchGoogleTokeninfo(credential);
      if (!res.ok) {
        return NextResponse.json({ error: "Token Google tidak valid." }, { status: 401 });
      }
      const payload = (await res.json()) as {
        aud?: string;
        email?: string;
        email_verified?: string;
        error_description?: string;
      };
      if (payload.error_description) {
        return NextResponse.json({ error: "Sesi Google sudah kedaluwarsa." }, { status: 401 });
      }
      if (payload.aud !== clientId) {
        return NextResponse.json({ error: "Token tidak cocok dengan aplikasi ini." }, { status: 401 });
      }
      if (!payload.email || payload.email.toLowerCase() !== email) {
        return NextResponse.json({ error: "Email tidak cocok dengan akun Google." }, { status: 400 });
      }
      if (payload.email_verified !== "true") {
        return NextResponse.json({ error: "Email Google belum diverifikasi." }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: "Gagal memverifikasi token Google. Coba lagi." }, { status: 503 });
    }
  }

  try {
    const program = await prisma.program.findUnique({ where: { slug: programSlug } });
    if (!program || !program.isActive) {
      // [FIX M2] Hapus petunjuk internal dari pesan error
      return NextResponse.json({ error: "Program tidak ditemukan atau tidak aktif." }, { status: 404 });
    }

    // batchId opsional — kalau dikirim, pastikan benar-benar milik program ini (bukan program lain)
    let batchId: string | null = null;
    if (batchIdInput) {
      const batch = await prisma.programBatch.findFirst({ where: { id: batchIdInput, programId: program.id, isActive: true } });
      if (!batch) return NextResponse.json({ error: "Jadwal batch tidak valid. Silakan pilih ulang." }, { status: 400 });
      if (batch.batchType === "INHOUSE") {
        return NextResponse.json({ error: "Batch In-House hanya dapat diikuti melalui tautan undangan perusahaan." }, { status: 400 });
      }

      // [FIX] Tolak batch yang jadwalnya sudah lewat
      if (new Date(batch.scheduleAt) <= new Date()) {
        return NextResponse.json({ error: "Jadwal batch yang dipilih sudah lewat. Silakan pilih jadwal berikutnya." }, { status: 400 });
      }

      // [FIX C5] Kursus tidak ada batas kursi — seatsLeft diabaikan
      batchId = batch.id;
    }

    // ── [FIX 5 Agu 2026] Cek jadwal masih aktif — tolak pendaftaran kalau semua sudah lewat ──
    // Kalau user tidak pilih batch: pastikan ada jadwal (program.scheduleAt atau batch aktif) yang masih di masa depan.
    // Produk digital (ebook) tanpa jadwal/batch — selalu bisa dibeli.
    if (!batchId && !isDigitalProgram(program.slug)) {
      const programScheduleFuture = program.scheduleAt && new Date(program.scheduleAt) > new Date();
      const upcomingBatch = await prisma.programBatch.findFirst({
        where: { programId: program.id, isActive: true, batchType: { not: "INHOUSE" }, scheduleAt: { gt: new Date() } },
        orderBy: { scheduleAt: "asc" },
        select: { id: true },
      });
      if (!programScheduleFuture && !upcomingBatch) {
        return NextResponse.json(
          { error: "Pendaftaran untuk program ini sudah ditutup karena jadwal telah lewat." },
          { status: 400 }
        );
      }
    }

    // ── HARGA / EARLY BIRD: zero-human-company (Kuota Early Bird Terpisah Online vs Offline Bekasi) ──
    let unitPrice = program.price;
    let selectedVenue: string | null = null;

    if (program.slug === "zero-human-company") {
      let targetBatchId = batchId;
      let targetBatch: any = null;

      // Jika batchId disediakan, pastikan batch-nya sesuai dengan attendanceType
      if (targetBatchId) {
        targetBatch = await prisma.programBatch.findUnique({ where: { id: targetBatchId } });
        // Jika batch yang dikirim tidak sesuai tipe (mis. batch online padahal pilih offline atau sebaliknya), cari ulang
        if (targetBatch && attendanceType === "OFFLINE" && (targetBatch as any).batchType !== "OFFLINE" && !(targetBatch as any).hasOffline) {
          targetBatch = null;
          targetBatchId = null;
        } else if (targetBatch && attendanceType === "ONLINE" && (targetBatch as any).batchType === "OFFLINE") {
          targetBatch = null;
          targetBatchId = null;
        }
      }

      if (!targetBatchId || !targetBatch) {
        // Cari batch mendatang yang sesuai
        targetBatch = await prisma.programBatch.findFirst({
          where: {
            programId: program.id,
            isActive: true,
            scheduleAt: { gt: new Date() },
            ...(attendanceType === "OFFLINE"
              ? { OR: [{ batchType: "OFFLINE" }, { AND: [{ hasOffline: true }, { batchType: { not: "INHOUSE" } }] }] }
              : { batchType: { notIn: ["OFFLINE", "INHOUSE"] } }),
          },
          orderBy: { scheduleAt: "asc" },
        });

        // Fallback jika tidak ada batch mendatang: ambil batch aktif terbaru yang sesuai
        if (!targetBatch) {
          targetBatch = await prisma.programBatch.findFirst({
            where: {
              programId: program.id,
              isActive: true,
              ...(attendanceType === "OFFLINE"
                ? { OR: [{ batchType: "OFFLINE" }, { AND: [{ hasOffline: true }, { batchType: { not: "INHOUSE" } }] }] }
                : { batchType: { notIn: ["OFFLINE", "INHOUSE"] } }),
            },
            orderBy: { scheduleAt: "desc" },
          });
        }

        targetBatchId = targetBatch?.id ?? null;
      }

      // Pastikan batchId pada registrasi menunjuk ke batch yang tepat
      if (targetBatchId) {
        batchId = targetBatchId;
      }

      selectedVenue = targetBatch?.offlineVenue || "Coworking Space Kota Bekasi";

      // Kuota early bird dihitung spesifik per batch yang bersangkutan
      const paidCountForType = targetBatchId
        ? await prisma.registration.count({
            where: {
              batchId: targetBatchId,
              status: { in: ["PAID", "PASSED"] },
            },
          })
        : await prisma.registration.count({
            where: {
              programId: program.id,
              status: { in: ["PAID", "PASSED"] },
              ...(attendanceType ? { attendanceType: attendanceType as any } : {}),
            },
          });

      if (attendanceType === "OFFLINE") {
        const OFFLINE_EB_QUOTA = targetBatch?.quotaOfflineEb ?? 10;
        const OFFLINE_SEATS_MAX = targetBatch?.seatsLeft ?? targetBatch?.offlineSeatsMax ?? 20;
        const priceOfflineEb = targetBatch?.priceOfflineEb ?? 750000;
        const priceOffline = targetBatch?.priceOffline ?? 1400000;

        // Cegah pendaftaran jika kuota kursi ruangan sudah penuh
        if (paidCountForType >= OFFLINE_SEATS_MAX) {
          return NextResponse.json(
            { error: "Mohon maaf, tiket Offline (tatap muka 4 jam) di Coworking Space Kota Bekasi untuk batch ini sudah penuh. Silakan pilih tiket Online." },
            { status: 400 }
          );
        }
        unitPrice = paidCountForType < OFFLINE_EB_QUOTA ? priceOfflineEb : priceOffline;
      } else {
        const ONLINE_EB_QUOTA = targetBatch?.quotaOnlineEb ?? 20;
        const priceOnlineEb = targetBatch?.priceOnlineEb ?? 225000;
        const priceOnline = targetBatch?.priceOnline ?? 490000;
        unitPrice = paidCountForType < ONLINE_EB_QUOTA ? priceOnlineEb : priceOnline;
      }
    }

    // Total harga = harga per peserta × jumlah peserta
    const totalPrice = unitPrice * participantCount;

    // ── Affiliate (kode manual ATAU cookie dari link ?ref=) — diprioritaskan di atas voucher ──
    const refCookie = await getAffiliateRefCookie();
    const affiliate = totalPrice > 0 ? await resolveAffiliateForCheckout(voucherCode, refCookie) : null;

    // ── Voucher/diskon (opsional) — dilewati jika sudah dapat diskon dari affiliate ──────────
    const voucherResult = !affiliate && voucherCode && totalPrice > 0
      ? await validateVoucher(voucherCode, totalPrice)
      : null;
    if (voucherResult && "error" in voucherResult) {
      return NextResponse.json({ error: voucherResult.error }, { status: 400 });
    }
    const affiliateResult = affiliate ? applyAffiliateDiscount(affiliate, totalPrice) : null;
    const discountAmount = affiliateResult ? affiliateResult.discountAmount : voucherResult ? voucherResult.discountAmount : 0;
    const voucherId = voucherResult ? voucherResult.voucher.id : null;
    const affiliateId = affiliateResult ? affiliateResult.affiliate.id : null;
    const originalAmount = affiliateResult || voucherResult ? totalPrice : null;
    const chargeAmount = affiliateResult ? affiliateResult.finalAmount : voucherResult ? voucherResult.finalAmount : totalPrice;

    // ── [FIX C2] Idempotency: cari registrasi existing HANYA berdasarkan WA di batch ini ──
    // WA adalah identitas utama. Satu WA/email boleh daftar di batch BERBEDA (multi-batch).
    // Yang tidak boleh: satu WA di batch yang sama dua kali (harusnya update, bukan create baru).
    const existingSameBatchReg = await prisma.registration.findFirst({
      where: {
        programId: program.id,
        batchId: batchId ?? null,
        whatsapp,
      },
      include: { payment: true },
    });

    // Cegah orang lain mengklaim email yang sama di batch yang sama dengan WA berbeda
    if (!existingSameBatchReg) {
      const emailConflict = await prisma.registration.findFirst({
        where: {
          programId: program.id,
          batchId: batchId ?? null,
          email,
          NOT: { whatsapp },
        },
      });
      if (emailConflict) {
        return NextResponse.json({
          error: "Email ini sudah terdaftar untuk jadwal batch ini dengan nomor WhatsApp berbeda.",
        }, { status: 400 });
      }
    }

    if (existingSameBatchReg) {
      // Sudah lunas (PAID/PASSED) di batch ini → beri akses langsung, tidak perlu bayar ulang
      const isPaidOrFree = program.price === 0
        || existingSameBatchReg.status === "PAID"
        || existingSameBatchReg.status === "PASSED"
        || existingSameBatchReg.payment?.status === "PAID";
      if (isPaidOrFree) {
        const message = program.price === 0
          ? `Nomor WhatsApp ini sudah terdaftar untuk jadwal batch ini. Silakan cek WhatsApp/Email Anda.`
          : `Nomor WhatsApp ini sudah terdaftar dan lunas untuk jadwal batch ini. Anda dapat memilih jadwal batch lain jika ingin mendaftar lagi.`;
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }

    // 1. Cari atau buat User record untuk menyelaraskan login member
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { whatsapp }
        ]
      }
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name,
          email,
          whatsapp,
          role: "STUDENT"
        }
      });
    }

    // idempoten: daftar dua kali dengan nomor sama pada batch yang sama = update data terbaru
    // Data multi-pendaftar disimpan di field participants (Json array)
    const participantsJson = participants.length > 0 ? JSON.parse(JSON.stringify(participants)) : undefined;

    let reg: any;
    if (existingSameBatchReg) {
      reg = await (prisma.registration as any).update({
        where: { id: existingSameBatchReg.id },
        data: {
          name,
          email,
          institution,
          userId: user.id,
          status: "REGISTERED",
          attendanceType,
          ...(batchId ? { batchId } : {}),
          ...(participantsJson ? { participants: participantsJson } : {}),
        },
        include: { payment: true },
      });
    } else {
      reg = await (prisma.registration as any).create({
        data: {
          name,
          whatsapp,
          email,
          institution,
          programId: program.id,
          userId: user.id,
          batchId,
          attendanceType,
          participants: participantsJson,
        },
        include: { payment: true },
      });
    }

    // Buat session member secara otomatis setelah pendaftaran berhasil
    await createMemberSession(email);

    // Tautkan ke Lead (pipeline) — hasil=REGISTERED. Saat bayar akan jadi PAID di titik checkout.
    await linkLeadToRegistration(reg.id, whatsapp, program.id, false);

    // ── PROGRAM GRATIS (WEBINAR) ─────────────────────────────────
    if (program.price === 0) {
      const selectedBatch = reg.batchId
        ? await prisma.programBatch.findUnique({ where: { id: reg.batchId } })
        : null;
      const activeScheduleAt = selectedBatch?.scheduleAt ?? program.scheduleAt;
      const activeZoomLink = selectedBatch ? (selectedBatch.zoomLink || null) : program.zoomLink;
      const activeWaGroupLink = selectedBatch ? (selectedBatch.waGroupLink || null) : program.waGroupLink;
      const formattedJadwal = formatJadwal(activeScheduleAt);

      // Gabung semua nama peserta untuk keperluan notifikasi
      const allNames = [name, ...participants.map((p) => p.name)];

      runAfterResponse("register:wa-gratis", () => sendWa(
        whatsapp,
        msgWelcome(name, program.title, formattedJadwal, activeZoomLink, activeWaGroupLink)
      ));

      const pesertaInfo = participantCount > 1
        ? `\n\n📋 Total peserta: ${participantCount} orang (${allNames.join(", ")})`
        : "";

      runAfterResponse("register:email-gratis", () => sendEmail({
        to: email,
        subject: `Pendaftaran Berhasil: ${program.title}`,
        html: getWelcomeEmailHtml(name, program.title, formattedJadwal, activeWaGroupLink ?? "")
          .replace("</div>", `${pesertaInfo}</div>`),
      }));

      // Buat akun dan registrasi mandiri untuk setiap peserta tambahan
      for (const p of participants) {
        if (!p.email || !p.whatsapp) continue;
        try {
          let pUser = await prisma.user.findFirst({
            where: { OR: [{ email: p.email }, { whatsapp: p.whatsapp }] },
          });
          if (!pUser) {
            pUser = await prisma.user.create({
              data: { name: p.name, email: p.email, whatsapp: p.whatsapp, role: "STUDENT" },
            });
          }
          const pExisting = await prisma.registration.findFirst({
            where: {
              programId: program.id,
              batchId: batchId ?? null,
              OR: [{ whatsapp: p.whatsapp }, { email: p.email }],
            },
          });

          if (pExisting) {
            await (prisma.registration as any).update({
              where: { id: pExisting.id },
              data: {
                name: p.name,
                email: p.email,
                institution,
                userId: pUser.id,
                status: "REGISTERED",
                ...(batchId ? { batchId } : {}),
              },
            });
          } else {
            await (prisma.registration as any).create({
              data: {
                name: p.name,
                whatsapp: p.whatsapp,
                email: p.email,
                institution,
                programId: program.id,
                userId: pUser.id,
                batchId,
                status: "REGISTERED",
              },
            });
          }

          runAfterResponse("register:wa-peserta-tambahan", () => sendWa(
            p.whatsapp,
            msgWelcome(p.name, program.title, formattedJadwal, activeZoomLink, activeWaGroupLink)
          ));

          runAfterResponse("register:email-peserta-tambahan", () => sendEmail({
            to: p.email,
            subject: `Pendaftaran Berhasil: ${program.title}`,
            html: getWelcomeEmailHtml(p.name, program.title, formattedJadwal, activeWaGroupLink ?? ""),
          }));
        } catch (err) {
          console.error("Gagal memproses peserta tambahan gratis:", err);
        }
      }

      return NextResponse.json({
        ok: true, paid: false, free: true,
        waGroupLink: activeWaGroupLink,
        participantCount,
        participants,
      });
    }

    // ── PROGRAM BERBAYAR ─────────────────────────────────────────
    // sudah lunas sebelumnya → langsung beri akses lagi (bukan sekadar "!= REGISTERED",
    // karena EXPIRED/FAILED/CANCELLED/REFUNDED juga bukan REGISTERED tapi HARUS bisa bayar ulang)
    if (reg.status === "PAID" || reg.status === "PASSED") {
      const selectedBatch = reg.batchId
        ? await prisma.programBatch.findUnique({ where: { id: reg.batchId } })
        : null;
      const activeWaGroupLink = selectedBatch ? (selectedBatch.waGroupLink || null) : program.waGroupLink;
      const activeLmsLink = selectedBatch ? (selectedBatch.recordingLink || null) : program.lmsLink;

      return NextResponse.json({
        ok: true, paid: true,
        waGroupLink: activeWaGroupLink,
        lmsLink: activeLmsLink,
        participantCount,
        participants,
      });
    }

    // invoice pending masih berlaku dengan nominal yang sama persis → pakai ulang
    if (reg.payment?.status === "PENDING" && reg.payment.invoiceUrl && (!reg.payment.amount || reg.payment.amount === chargeAmount)) {
      return NextResponse.json({
        ok: true,
        invoiceUrl: reg.payment.invoiceUrl,
        participantCount,
        participants,
      });
    }

    // MODE DEV: bypass Xendit jika env XENDIT_DEV_BYPASS=true
    if (!isXenditConfigured()) {
      console.warn("[register] XENDIT_SECRET_KEY kosong — MODE DEV: pembayaran dianggap lunas.");
      if (process.env.NODE_ENV === "production" && process.env.XENDIT_DEV_BYPASS !== "true") {
        return NextResponse.json({ error: "Pembayaran belum dikonfigurasi. Hubungi admin." }, { status: 503 });
      }
    }

    // Xendit tidak dikonfigurasi (dev bypass), ATAU voucher menutup seluruh harga → langsung lunas tanpa invoice
    if (!isXenditConfigured() || chargeAmount === 0) {
      // Guard kuota voucher atomik — gagalkan jika kuota habis (anti double-spend)
      if (voucherId && !(await consumeVoucher(voucherId, voucherResult!.voucher.maxUses))) {
        return NextResponse.json({ error: "Kuota pemakaian voucher ini sudah habis." }, { status: 400 });
      }
      const [payment] = await prisma.$transaction([
        prisma.payment.upsert({
          where: { registrationId: reg.id },
          create: { registrationId: reg.id, amount: chargeAmount, originalAmount, discountAmount, voucherId, affiliateId, status: "PAID", paidAt: new Date() },
          update: { amount: chargeAmount, originalAmount, discountAmount, voucherId, affiliateId, status: "PAID", paidAt: new Date() },
        }),
        prisma.registration.update({ where: { id: reg.id }, data: { status: "PAID" } }),
      ]);
      if (affiliateId) await recordAffiliateConversion(payment.id);

      const devSelectedBatch = reg.batchId
        ? await prisma.programBatch.findUnique({ where: { id: reg.batchId } })
        : null;
      const isDevOffline = reg.attendanceType === "OFFLINE";
      const devOfflineDate = devSelectedBatch?.offlineScheduleAt
        ? new Date(devSelectedBatch.offlineScheduleAt)
        : (devSelectedBatch?.scheduleAt ? new Date(devSelectedBatch.scheduleAt.getTime() + 2 * 86400000) : null);
      const devScheduleStr = isDevOffline && devOfflineDate
        ? formatJadwal(devOfflineDate)
        : (devSelectedBatch ? formatJadwal(devSelectedBatch.scheduleAt) : formatJadwal(program.scheduleAt));
      const devZoomLink = devSelectedBatch ? (devSelectedBatch.zoomLink || null) : program.zoomLink;
      const devWaGroupLink = devSelectedBatch ? (devSelectedBatch.waGroupLink || null) : program.waGroupLink;
      const devLmsLink = devSelectedBatch ? (devSelectedBatch.recordingLink || null) : program.lmsLink;

      runAfterResponse("register:wa-akses", () => sendWa(whatsapp, msgAccess({
        name,
        programTitle: program.title,
        schedule: devScheduleStr,
        zoomLink: devZoomLink,
        waGroupLink: devWaGroupLink,
        lmsLink: devLmsLink,
        memberUrl: `${baseUrl}/member`,
        attendanceType: reg.attendanceType,
        venue: devSelectedBatch?.offlineVenue || selectedVenue || "Coworking Space Kota Bekasi",
      })));
      runAfterResponse("register:email-akses", () => sendEmail({
        to: email,
        subject: `Pembayaran Berhasil: Akses Pelatihan ${program.title}`,
        html: getPaidEmailHtml(name, program.title, `${baseUrl}/member`, devZoomLink, devWaGroupLink, devLmsLink)
      }));

      // Buat akun & registrasi lunas untuk setiap peserta tambahan di mode dev
      for (const p of participants) {
        if (!p.email || !p.whatsapp) continue;
        try {
          let pUser = await prisma.user.findFirst({
            where: { OR: [{ email: p.email }, { whatsapp: p.whatsapp }] },
          });
          if (!pUser) {
            pUser = await prisma.user.create({
              data: { name: p.name, email: p.email, whatsapp: p.whatsapp, role: "STUDENT" },
            });
          }
          const pExistingPaid = await prisma.registration.findFirst({
            where: {
              programId: program.id,
              batchId: batchId ?? null,
              OR: [{ whatsapp: p.whatsapp }, { email: p.email }],
            },
          });

          if (pExistingPaid) {
            await (prisma.registration as any).update({
              where: { id: pExistingPaid.id },
              data: {
                name: p.name,
                email: p.email,
                institution,
                userId: pUser.id,
                status: "PAID",
                ...(batchId ? { batchId } : {}),
              },
            });
          } else {
            await (prisma.registration as any).create({
              data: {
                name: p.name,
                whatsapp: p.whatsapp,
                email: p.email,
                institution,
                programId: program.id,
                userId: pUser.id,
                batchId,
                status: "PAID",
              },
            });
          }

          runAfterResponse("register:wa-akses-peserta-tambahan", () => sendWa(p.whatsapp, msgAccess({
            name: p.name,
            programTitle: program.title,
            schedule: devScheduleStr,
            zoomLink: devZoomLink,
            waGroupLink: devWaGroupLink,
            lmsLink: devLmsLink,
            memberUrl: `${baseUrl}/member`,
            attendanceType: reg.attendanceType,
            venue: devSelectedBatch?.offlineVenue || selectedVenue || "Coworking Space Kota Bekasi",
          })));

          runAfterResponse("register:email-akses-peserta-tambahan", () => sendEmail({
            to: p.email,
            subject: `Pembayaran Berhasil: Akses Pelatihan ${program.title}`,
            html: getPaidEmailHtml(p.name, program.title, `${baseUrl}/member`, devZoomLink, devWaGroupLink, devLmsLink),
          }));
        } catch (err) {
          console.error("Gagal memproses peserta tambahan dev:", err);
        }
      }

      return NextResponse.json({
        ok: true, paid: true,
        waGroupLink: program.waGroupLink,
        lmsLink: program.lmsLink,
        participantCount,
        participants,
      });
    }

    // Deskripsi invoice: cantumkan jenis tiket (Online/Offline Bekasi), jumlah peserta + kode voucher jika dipakai
    const typeLabel = attendanceType === "OFFLINE" ? " [Offline Bekasi]" : " [Online]";
    const pesertaDesc = participantCount > 1
      ? `${program.title}${typeLabel} × ${participantCount} peserta (${name} dkk.)`
      : `${program.title}${typeLabel} (${name})`;
    const invoiceDesc = affiliateResult
      ? `${pesertaDesc} (Affiliate: ${affiliateResult.affiliate.code})`
      : voucherResult ? `${pesertaDesc} (Voucher: ${voucherResult.voucher.code})` : pesertaDesc;

    const invoice = await createInvoice({
      externalId: `ACADEMY-${reg.id}`,
      amount: chargeAmount,
      payerEmail: email,
      description: invoiceDesc,
      successRedirectUrl: `${baseUrl}/member`, // [FIX G5] Redirect ke dashboard, bukan program page
    });

    // Guard kuota voucher atomik — gagalkan sebelum buat invoice jika kuota habis (anti double-spend)
    if (voucherId && !(await consumeVoucher(voucherId, voucherResult!.voucher.maxUses))) {
      return NextResponse.json({ error: "Kuota pemakaian voucher ini sudah habis." }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.payment.upsert({
        where: { registrationId: reg.id },
        create: { registrationId: reg.id, amount: chargeAmount, originalAmount, discountAmount, voucherId, affiliateId, xenditInvoiceId: invoice.id, invoiceUrl: invoice.invoice_url },
        update: { xenditInvoiceId: invoice.id, invoiceUrl: invoice.invoice_url, status: "PENDING", amount: chargeAmount, originalAmount, discountAmount, voucherId, affiliateId },
      }),
    ]);

    runAfterResponse("register:email-invoice", () => sendEmail({
      to: email,
      subject: `Selesaikan Pembayaran: ${program.title}`,
      html: getInvoiceEmailHtml({ name, programTitle: program.title, price: chargeAmount, invoiceUrl: invoice.invoice_url }),
    }));

    return NextResponse.json({
      ok: true,
      invoiceUrl: invoice.invoice_url,
      participantCount,
      participants,
    });
  } catch (err: unknown) {
    console.error("[register]", err);
    return NextResponse.json(
      { error: `Terjadi kesalahan: ${err instanceof Error ? err.message : String(err)}` },
      { status: 503 }
    );
  }
}
