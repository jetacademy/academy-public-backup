import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidCallback } from "@/lib/xendit";
import { sendWa, msgPaid, msgAccess, msgInhousePaid, normalizeWa } from "@/lib/wa";
import { formatJadwal, rupiah } from "@/lib/format";
import { sendEmail, getPaidEmailHtml, getInvoiceExpiredEmailHtml, getInvoiceFailedEmailHtml, getInhousePaidEmailHtml } from "@/lib/email";
import { recordAffiliateConversion, settleWithdrawalConversions, notifyWithdrawalResult } from "@/lib/affiliate";
import { linkLeadToRegistration } from "@/lib/lead-link";
import { sendCapiEvent, buildPurchaseEvent } from "@/lib/capi";
import { runAfterResponse } from "@/lib/background";

/**
 * POST /api/webhooks/xendit — dipanggil server Xendit untuk 2 jenis event yang beda bentuk payload:
 *  1. Invoice (pembayaran masuk) — payload flat: { id, external_id, status, paid_at }.
 *  2. Payout (pencairan komisi affiliate keluar) — payload berbungkus: { event, data: { id, reference_id, status } }.
 * Set URL ini di Dashboard Xendit → Settings → Webhooks, untuk kategori Invoices DAN Payouts:
 *   https://domainkamu.com/api/webhooks/xendit
 */
export async function POST(req: Request) {
  // verifikasi bahwa request benar-benar dari Xendit
  if (!isValidCallback(req.headers.get("x-callback-token"))) {
    return NextResponse.json({ error: "Token tidak valid." }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  // ── Payout callback (pencairan komisi affiliate) ─────────────────────
  const maybePayout = raw as { event?: string; data?: { id?: string; reference_id?: string; status?: string; failure_code?: string } };
  if (typeof maybePayout.event === "string" && maybePayout.event.startsWith("payout.")) {
    try {
      const data = maybePayout.data ?? {};
      const referenceId = data.reference_id; // kita isi dengan AffiliateWithdrawal.id saat createPayout
      if (!referenceId) return NextResponse.json({ error: "reference_id tidak ditemukan." }, { status: 400 });

      const withdrawal = await prisma.affiliateWithdrawal.findFirst({
        where: { OR: [{ id: referenceId }, { xenditPayoutId: data.id ?? "" }] },
      });
      if (!withdrawal) return NextResponse.json({ error: "Penarikan tidak ditemukan." }, { status: 404 });
      if (withdrawal.status !== "PROCESSING") {
        return NextResponse.json({ ok: true }); // sudah final / idempoten, tidak ada yang perlu diubah
      }

      if (data.status === "SUCCEEDED") {
        await prisma.affiliateWithdrawal.update({ where: { id: withdrawal.id }, data: { status: "COMPLETED", processedAt: new Date() } });
        await settleWithdrawalConversions(withdrawal.affiliateId, withdrawal.amount);
        await notifyWithdrawalResult(withdrawal.id, "completed");
      } else if (data.status === "FAILED") {
        await prisma.affiliateWithdrawal.update({
          where: { id: withdrawal.id },
          data: { status: "FAILED", failureReason: data.failure_code ?? "Payout gagal diproses Xendit." },
        });
        await notifyWithdrawalResult(withdrawal.id, "rejected", data.failure_code ?? "Payout gagal diproses Xendit.");
      }
      return NextResponse.json({ ok: true });
    } catch (err) {
      console.error("[webhook xendit payout]", err);
      return NextResponse.json({ error: "Gagal memproses webhook payout." }, { status: 500 });
    }
  }

  // ── Invoice callback (pembayaran masuk) ──────────────────────────────
  const event = raw as { id?: string; external_id?: string; status?: string; paid_at?: string };
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  try {
    if (!event.external_id) {
      return NextResponse.json({ error: "external_id tidak ditemukan." }, { status: 400 });
    }

    // ── In-House Corporate Invoice callback (external_id: INHOUSE-{id}) ──
    const INHOUSE_PREFIX = "INHOUSE-";
    if (event.external_id.startsWith(INHOUSE_PREFIX)) {
      const invoiceId = event.external_id.slice(INHOUSE_PREFIX.length);
      const inhouseInv = await prisma.inhouseInvoice.findFirst({
        where: {
          OR: [
            { xenditInvoiceId: event.id ?? "" },
            { id: invoiceId },
          ],
        },
        include: { batch: { include: { program: true } } },
      });
      if (!inhouseInv) {
        return NextResponse.json({ error: "Invoice in-house tidak ditemukan." }, { status: 404 });
      }
      const isCurrentInv = !event.id || inhouseInv.xenditInvoiceId === event.id;

      if (event.status === "PAID" && isCurrentInv) {
        const claimed = await prisma.inhouseInvoice.updateMany({
          where: { id: inhouseInv.id, status: { not: "PAID" } },
          data: { status: "PAID", paidAt: event.paid_at ? new Date(event.paid_at) : new Date() },
        });
        if (claimed.count > 0) {
          const invoicePageUrl = `${baseUrl}/invoice/inhouse/${inhouseInv.id}`;
          const joinUrl = inhouseInv.batch.inhouseInviteToken
            ? `${baseUrl}/join/${inhouseInv.batch.inhouseInviteToken}`
            : null;
          if (inhouseInv.picWa) {
            runAfterResponse("webhook:inhouse-wa-paid", () =>
              sendWa(
                inhouseInv.picWa!,
                msgInhousePaid({
                  picName: inhouseInv.picName,
                  companyName: inhouseInv.companyName,
                  invoiceNumber: inhouseInv.invoiceNumber,
                  programTitle: inhouseInv.batch.program.title,
                  totalFormatted: rupiah(inhouseInv.totalAmount),
                  joinUrl,
                  invoicePageUrl,
                })
              )
            );
          }
          runAfterResponse("webhook:inhouse-email-paid", () =>
            sendEmail({
              to: inhouseInv.picEmail,
              subject: `Pembayaran Lunas: ${inhouseInv.invoiceNumber} — ${inhouseInv.batch.program.title}`,
              html: getInhousePaidEmailHtml({
                picName: inhouseInv.picName,
                companyName: inhouseInv.companyName,
                invoiceNumber: inhouseInv.invoiceNumber,
                programTitle: inhouseInv.batch.program.title,
                totalAmount: inhouseInv.totalAmount,
                invoicePageUrl,
                joinUrl,
              }),
            })
          );
        }
      } else if (event.status === "EXPIRED" && inhouseInv.status !== "PAID" && isCurrentInv) {
        await prisma.inhouseInvoice.update({ where: { id: inhouseInv.id }, data: { status: "EXPIRED" } });
      } else if (event.status === "FAILED" && inhouseInv.status !== "PAID" && isCurrentInv) {
        await prisma.inhouseInvoice.update({ where: { id: inhouseInv.id }, data: { status: "FAILED" } });
      }
      return NextResponse.json({ ok: true });
    }

    // external_id kita isi dengan registrationId saat membuat invoice
    const INVOICE_PREFIX = "ACADEMY-";
    const registrationId = event.external_id.startsWith(INVOICE_PREFIX)
      ? event.external_id.slice(INVOICE_PREFIX.length)
      : event.external_id;

    const payment = await prisma.payment.findFirst({
      where: {
        OR: [
          { xenditInvoiceId: event.id ?? "" },
          { registrationId },
        ],
      },
      include: { registration: { include: { program: true, batch: true } } },
    });
    if (!payment) return NextResponse.json({ error: "Pembayaran tidak ditemukan." }, { status: 404 });

    // Pastikan webhook ini untuk invoice yang masih aktif — tolak stale callback
    const isCurrentInvoice = !event.id || payment.xenditInvoiceId === event.id;

    if (event.status === "PAID" && isCurrentInvoice) {
      // Gerbang idempoten atomik: hanya webhook yang berhasil mentransisi status
      // non-PAID → PAID yang boleh mengirim notifikasi/CAPI — mencegah dobel kirim
      // saat dua callback PAID hampir bersimultan.
      const claimed = await prisma.payment.updateMany({
        where: { id: payment.id, status: { not: "PAID" } },
        data: { status: "PAID", paidAt: event.paid_at ? new Date(event.paid_at) : new Date() },
      });
      if (claimed.count > 0) {
        await prisma.registration.update({
          where: { id: payment.registrationId },
          data: { status: "PAID" },
        });

        await recordAffiliateConversion(payment.id);

        // Kirim Purchase event ke Meta Conversions API (server-side)
        const reg = payment.registration;
        await linkLeadToRegistration(reg.id, reg.whatsapp, reg.programId, true);
        sendCapiEvent(buildPurchaseEvent(
          reg.email,
          reg.whatsapp,
          payment.amount,
          reg.program.title,
          payment.id,
        )).catch((err) => console.error("[CAPI] Gagal kirim event:", err));

        const memberUrl = `${baseUrl}/member`;
        const regAny = reg as any;
        const isOffline = regAny.attendanceType === "OFFLINE";

        // Resolusi batch: jika pendaftaran belum memiliki batchId, kaitkan otomatis ke batch aktif yang sesuai
        let currentBatch = reg.batch;
        if (!currentBatch && reg.programId) {
          currentBatch = await prisma.programBatch.findFirst({
            where: {
              programId: reg.programId,
              isActive: true,
              scheduleAt: { gte: new Date() },
              ...(isOffline
                ? { OR: [{ batchType: "OFFLINE" }, { AND: [{ hasOffline: true }, { batchType: { not: "INHOUSE" } }] }] }
                : { batchType: { notIn: ["OFFLINE", "INHOUSE"] } }),
            },
            orderBy: { scheduleAt: "asc" },
          });

          // Fallback jika tidak ada batch mendatang: ambil batch aktif terbaru yang sesuai
          if (!currentBatch) {
            currentBatch = await prisma.programBatch.findFirst({
              where: {
                programId: reg.programId,
                isActive: true,
                ...(isOffline
                  ? { OR: [{ batchType: "OFFLINE" }, { AND: [{ hasOffline: true }, { batchType: { not: "INHOUSE" } }] }] }
                  : { batchType: { notIn: ["OFFLINE", "INHOUSE"] } }),
              },
              orderBy: { scheduleAt: "desc" },
            });
          }

          if (currentBatch) {
            await prisma.registration.update({
              where: { id: reg.id },
              data: { batchId: currentBatch.id },
            }).catch(() => {});
          }
        }

        const offlineDate = currentBatch?.offlineScheduleAt
          ? new Date(currentBatch.offlineScheduleAt)
          : (currentBatch?.scheduleAt ? new Date(currentBatch.scheduleAt.getTime() + 2 * 86400000) : null);

        const scheduleStr = isOffline && offlineDate
          ? formatJadwal(offlineDate)
          : (currentBatch ? formatJadwal(currentBatch.scheduleAt) : formatJadwal(reg.program.scheduleAt));

        const zoomLinkVal = currentBatch ? (currentBatch.zoomLink || null) : reg.program.zoomLink;
        const waGroupLinkVal = currentBatch ? (currentBatch.waGroupLink || null) : reg.program.waGroupLink;
        const lmsLinkVal = currentBatch ? (currentBatch.recordingLink || null) : reg.program.lmsLink;

        if (reg.program.price > 0) {
          // program berbayar → kirim semua akses (grup, LMS, Zoom/Offline) + link post-test
          runAfterResponse("webhook:wa-akses", () => sendWa(reg.whatsapp, msgAccess({
            name: reg.name,
            programTitle: reg.program.title,
            schedule: scheduleStr,
            zoomLink: zoomLinkVal,
            waGroupLink: waGroupLinkVal,
            lmsLink: lmsLinkVal,
            memberUrl,
            attendanceType: regAny.attendanceType,
            venue: currentBatch?.offlineVenue || "Coworking Space Kota Bekasi",
          })));
        } else {
          // webinar gratis → yang dibayar adalah paket sertifikat, kirim link post-test
          runAfterResponse("webhook:wa-lunas", () => sendWa(reg.whatsapp, msgPaid(reg.name, reg.program.title, memberUrl)));
        }

        // Kirim email pembayaran sukses — best-effort, setelah Xendit dapat balasan
        runAfterResponse("webhook:email-lunas", () => sendEmail({
          to: reg.email,
          subject: `Pembayaran Berhasil: Akses Pelatihan ${reg.program.title}`,
          html: getPaidEmailHtml(reg.name, reg.program.title, memberUrl, zoomLinkVal, waGroupLinkVal, lmsLinkVal),
        }));

        // Buat akun & registrasi lunas untuk setiap peserta tambahan
        if (reg.participants) {
          try {
            const rawP = reg.participants;
            const participantsList: Array<{ name: string; email?: string; whatsapp?: string }> = Array.isArray(rawP)
              ? rawP.map((item: unknown) => {
                  if (typeof item === "string") return { name: item };
                  if (item && typeof item === "object") {
                    const obj = item as Record<string, unknown>;
                    return {
                      name: String(obj.name ?? ""),
                      email: obj.email ? String(obj.email) : undefined,
                      whatsapp: obj.whatsapp ? String(obj.whatsapp) : undefined,
                    };
                  }
                  return { name: "" };
                })
              : [];

            for (const p of participantsList) {
              if (!p.email || !p.whatsapp || p.name.length < 3) continue;
              const pWa = normalizeWa(p.whatsapp);
              const pEmail = p.email.toLowerCase().trim();

              let pUser = await prisma.user.findFirst({
                where: { OR: [{ email: pEmail }, { whatsapp: pWa }] },
              });
              if (!pUser) {
                pUser = await prisma.user.create({
                  data: { name: p.name, email: pEmail, whatsapp: pWa, role: "STUDENT" },
                });
              }

              const pReg = await prisma.registration.findFirst({
                where: { whatsapp: pWa, programId: reg.programId, batchId: reg.batchId ?? null },
              });
              if (pReg) {
                await (prisma.registration as any).update({
                  where: { id: pReg.id },
                  data: {
                    name: p.name,
                    email: pEmail,
                    institution: reg.institution,
                    userId: pUser.id,
                    status: "PAID",
                  },
                });
              } else {
                await (prisma.registration as any).create({
                  data: {
                    name: p.name,
                    whatsapp: pWa,
                    email: pEmail,
                    institution: reg.institution,
                    programId: reg.programId,
                    userId: pUser.id,
                    batchId: reg.batchId,
                    status: "PAID",
                  },
                });
              }

              if (reg.program.price > 0) {
                runAfterResponse("webhook:wa-akses-peserta-tambahan", () => sendWa(pWa, msgAccess({
                  name: p.name,
                  programTitle: reg.program.title,
                  schedule: scheduleStr,
                  zoomLink: zoomLinkVal,
                  waGroupLink: waGroupLinkVal,
                  lmsLink: lmsLinkVal,
                  memberUrl,
                })));
              } else {
                runAfterResponse("webhook:wa-lunas-peserta-tambahan", () => sendWa(pWa, msgPaid(p.name, reg.program.title, memberUrl)));
              }

              runAfterResponse("webhook:email-peserta-tambahan", () => sendEmail({
                to: pEmail,
                subject: `Pembayaran Berhasil: Akses Pelatihan ${reg.program.title}`,
                html: getPaidEmailHtml(p.name, reg.program.title, memberUrl, zoomLinkVal, waGroupLinkVal, lmsLinkVal),
              }));
            }
          } catch (err) {
            console.error("Gagal memproses peserta tambahan di webhook Xendit:", err);
          }
        }
      }
    } else if (event.status === "EXPIRED" && payment.status !== "PAID" && isCurrentInvoice) {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } }),
        prisma.registration.update({ where: { id: payment.registrationId }, data: { status: "EXPIRED" } }),
      ]);
      // Notifikasi email invoice kedaluwarsa — best-effort
      const reg = payment.registration;
      runAfterResponse("webhook:email-expired", () => sendEmail({
        to: reg.email,
        subject: `Invoice Kedaluwarsa: ${reg.program.title}`,
        html: getInvoiceExpiredEmailHtml({
          name: reg.name,
          programTitle: reg.program.title,
          registerUrl: `${baseUrl}/program/${reg.program.slug}`,
        }),
      }));
    } else if (event.status === "FAILED" && payment.status !== "PAID" && isCurrentInvoice) {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } }),
        prisma.registration.update({ where: { id: payment.registrationId }, data: { status: "FAILED" } }),
      ]);
      // Notifikasi email pembayaran gagal — best-effort
      const regFailed = payment.registration;
      runAfterResponse("webhook:email-failed", () => sendEmail({
        to: regFailed.email,
        subject: `Pembayaran Gagal: ${regFailed.program.title}`,
        html: getInvoiceFailedEmailHtml({
          name: regFailed.name,
          programTitle: regFailed.program.title,
          registerUrl: `${baseUrl}/program/${regFailed.program.slug}`,
        }),
      }));
    } else {
      console.warn("[webhook] Status tidak dikenal / stale callback:", event.status);
      return NextResponse.json({ error: `Status tidak dikenal: ${event.status}` }, { status: 202 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[webhook xendit]", err);
    return NextResponse.json({ error: "Gagal memproses webhook." }, { status: 500 });
  }
}
