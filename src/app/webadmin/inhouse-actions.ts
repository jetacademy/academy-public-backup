"use server";

import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { createCorporateInvoice, isXenditConfigured } from "@/lib/xendit";
import { sendWa, msgInhouseInvoice, msgInhousePaid, normalizeWa } from "@/lib/wa";
import { sendEmail, getInhouseInvoiceEmailHtml, getInhousePaidEmailHtml } from "@/lib/email";
import { formatJadwal, rupiah } from "@/lib/format";

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `INV/JSA/${y}/${m}/${suffix}`;
}

function formatDueDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export async function createInhouseInvoiceAction(formData: FormData) {
  await requireAdmin();

  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  const batch = await prisma.programBatch.findUnique({
    where: { id: batchId },
    include: { program: true },
  });
  if (!batch || batch.batchType !== "INHOUSE") {
    redirect(`/webadmin/program/${programId}/batch?e=notfound`);
  }

  const companyName = String(formData.get("companyName") ?? "").trim().slice(0, 150);
  const companyAddress = String(formData.get("companyAddress") ?? "").trim().slice(0, 400) || null;
  const picName = String(formData.get("picName") ?? "").trim().slice(0, 120);
  const picEmail = String(formData.get("picEmail") ?? "").trim().toLowerCase();
  const picWaRaw = String(formData.get("picWa") ?? "").trim();
  const picWa = picWaRaw ? normalizeWa(picWaRaw) : null;
  const participantCount = Math.max(1, parseInt(String(formData.get("participantCount") ?? "1"), 10) || 1);
  const pricingMode = String(formData.get("pricingMode") ?? "PACKAGE") === "PER_PERSON" ? "PER_PERSON" : "PACKAGE";
  const rawPrice = parseInt(String(formData.get("priceInput") ?? "0").replace(/[^0-9]/g, ""), 10) || 0;
  const discount = Math.max(0, parseInt(String(formData.get("discount") ?? "0").replace(/[^0-9]/g, ""), 10) || 0);
  const taxPercent = Math.min(30, Math.max(0, parseInt(String(formData.get("taxPercent") ?? "0"), 10) || 0));
  const dueDateRaw = String(formData.get("dueDate") ?? "").trim();
  const poNumber = String(formData.get("poNumber") ?? "").trim().slice(0, 80) || null;
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;
  const sendNow = formData.get("sendNow") === "on";

  if (!companyName || !picName || !/^\S+@\S+\.\S+$/.test(picEmail) || rawPrice <= 0) {
    redirect(`${backUrl}?e=lengkapi`);
  }

  const pricePerPerson = pricingMode === "PER_PERSON" ? rawPrice : Math.round(rawPrice / participantCount);
  const subtotal = pricingMode === "PER_PERSON" ? rawPrice * participantCount : rawPrice;
  const safeDiscount = Math.min(discount, subtotal);
  const subtotalAfterDiscount = Math.max(0, subtotal - safeDiscount);
  const taxAmount = Math.round((subtotalAfterDiscount * taxPercent) / 100);
  const totalAmount = subtotalAfterDiscount + taxAmount;

  if (totalAmount <= 0) {
    redirect(`${backUrl}?e=nominal`);
  }

  let dueDate = new Date(Date.now() + 7 * 86400_000);
  if (dueDateRaw) {
    const parsed = new Date(`${dueDateRaw}T23:59:59+07:00`);
    if (!isNaN(parsed.getTime()) && parsed.getTime() > Date.now()) {
      dueDate = parsed;
    }
  }

  const invoiceNumber = generateInvoiceNumber();
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  // Pastikan batch memiliki invite token dan info perusahaan terbaru
  const inviteToken = batch.inhouseInviteToken || randomBytes(16).toString("hex");
  await prisma.programBatch.update({
    where: { id: batch.id },
    data: {
      inhouseCompany: companyName,
      inhousePicName: picName,
      inhousePicEmail: picEmail,
      inhousePicWa: picWa,
      inhouseQuota: participantCount,
      inhouseInviteToken: inviteToken,
    },
  });

  // Buat record invoice terlebih dahulu agar mendapatkan ID untuk external_id Xendit
  const created = await prisma.inhouseInvoice.create({
    data: {
      invoiceNumber,
      batchId: batch.id,
      companyName,
      companyAddress,
      picName,
      picEmail,
      picWa,
      participantCount,
      pricingMode,
      pricePerPerson,
      subtotal,
      discount: safeDiscount,
      taxPercent,
      taxAmount,
      totalAmount,
      poNumber,
      notes,
      dueDate,
      status: "PENDING",
    },
  });

  const invoicePageUrl = `${baseUrl}/invoice/inhouse/${created.id}`;
  let xenditInvoiceUrl: string | null = null;

  if (isXenditConfigured()) {
    try {
      const xInv = await createCorporateInvoice({
        externalId: `INHOUSE-${created.id}`,
        invoiceNumber,
        amount: totalAmount,
        subtotalAfterDiscount,
        taxPercent,
        taxAmount,
        pricingMode,
        pricePerPerson,
        discount: safeDiscount,
        participantCount,
        programTitle: batch.program.title,
        companyName,
        companyAddress,
        picName,
        picEmail,
        picWa,
        dueDate,
        successRedirectUrl: invoicePageUrl,
      });
      xenditInvoiceUrl = xInv.invoice_url;
      await prisma.inhouseInvoice.update({
        where: { id: created.id },
        data: {
          xenditInvoiceId: xInv.id,
          invoiceUrl: xInv.invoice_url,
        },
      });
    } catch (err) {
      console.error("[inhouse] Gagal membuat Xendit invoice:", err);
      // Hapus draft invoice jika Xendit gagal supaya admin bisa koreksi
      await prisma.inhouseInvoice.delete({ where: { id: created.id } }).catch(() => {});
      redirect(`${backUrl}?e=xendit`);
    }
  }

  if (sendNow) {
    const dueStr = formatDueDate(dueDate);
    if (picWa) {
      await sendWa(
        picWa,
        msgInhouseInvoice({
          picName,
          companyName,
          invoiceNumber,
          programTitle: batch.program.title,
          participantCount,
          totalFormatted: rupiah(totalAmount),
          dueDateFormatted: dueStr,
          invoicePageUrl,
          xenditUrl: xenditInvoiceUrl,
        })
      ).catch((err) => console.error("[inhouse] Gagal kirim WA invoice:", err));
    }
    await sendEmail({
      to: picEmail,
      subject: `Invoice ${invoiceNumber} — In-House Training ${batch.program.title} (${companyName})`,
      html: getInhouseInvoiceEmailHtml({
        picName,
        companyName,
        invoiceNumber,
        programTitle: batch.program.title,
        schedule: formatJadwal(batch.scheduleAt),
        participantCount,
        totalAmount,
        dueDate: dueStr,
        invoicePageUrl,
        xenditUrl: xenditInvoiceUrl,
      }),
    }).catch((err) => console.error("[inhouse] Gagal kirim email invoice:", err));
  }

  revalidatePath(backUrl);
  revalidatePath(`/webadmin/program/${programId}/batch`);
  redirect(`${backUrl}?ok=invoice_created`);
}

export async function resendInhouseInvoiceAction(formData: FormData) {
  await requireAdmin();
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  const inv = await prisma.inhouseInvoice.findUnique({
    where: { id: invoiceId },
    include: { batch: { include: { program: true } } },
  });
  if (!inv) redirect(`${backUrl}?e=notfound`);

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
  const invoicePageUrl = `${baseUrl}/invoice/inhouse/${inv.id}`;
  const dueStr = formatDueDate(inv.dueDate);

  if (inv.picWa) {
    await sendWa(
      inv.picWa,
      msgInhouseInvoice({
        picName: inv.picName,
        companyName: inv.companyName,
        invoiceNumber: inv.invoiceNumber,
        programTitle: inv.batch.program.title,
        participantCount: inv.participantCount,
        totalFormatted: rupiah(inv.totalAmount),
        dueDateFormatted: dueStr,
        invoicePageUrl,
        xenditUrl: inv.invoiceUrl,
      })
    ).catch((err) => console.error("[inhouse] Gagal kirim ulang WA invoice:", err));
  }

  await sendEmail({
    to: inv.picEmail,
    subject: `Invoice ${inv.invoiceNumber} — In-House Training ${inv.batch.program.title} (${inv.companyName})`,
    html: getInhouseInvoiceEmailHtml({
      picName: inv.picName,
      companyName: inv.companyName,
      invoiceNumber: inv.invoiceNumber,
      programTitle: inv.batch.program.title,
      schedule: formatJadwal(inv.batch.scheduleAt),
      participantCount: inv.participantCount,
      totalAmount: inv.totalAmount,
      dueDate: dueStr,
      invoicePageUrl,
      xenditUrl: inv.invoiceUrl,
    }),
  }).catch((err) => console.error("[inhouse] Gagal kirim ulang email invoice:", err));

  redirect(`${backUrl}?ok=resent`);
}

export async function markInhouseInvoicePaidAction(formData: FormData) {
  await requireAdmin();
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  const inv = await prisma.inhouseInvoice.findUnique({
    where: { id: invoiceId },
    include: { batch: { include: { program: true } } },
  });
  if (!inv || inv.status === "PAID") redirect(backUrl);

  await prisma.inhouseInvoice.update({
    where: { id: inv.id },
    data: { status: "PAID", paidAt: new Date() },
  });

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
  const invoicePageUrl = `${baseUrl}/invoice/inhouse/${inv.id}`;
  const joinUrl = inv.batch.inhouseInviteToken
    ? `${baseUrl}/join/${inv.batch.inhouseInviteToken}`
    : null;

  if (inv.picWa) {
    await sendWa(
      inv.picWa,
      msgInhousePaid({
        picName: inv.picName,
        companyName: inv.companyName,
        invoiceNumber: inv.invoiceNumber,
        programTitle: inv.batch.program.title,
        totalFormatted: rupiah(inv.totalAmount),
        joinUrl,
        invoicePageUrl,
      })
    ).catch((err) => console.error("[inhouse] Gagal kirim WA lunas:", err));
  }

  await sendEmail({
    to: inv.picEmail,
    subject: `Pembayaran Lunas: ${inv.invoiceNumber} — ${inv.batch.program.title}`,
    html: getInhousePaidEmailHtml({
      picName: inv.picName,
      companyName: inv.companyName,
      invoiceNumber: inv.invoiceNumber,
      programTitle: inv.batch.program.title,
      totalAmount: inv.totalAmount,
      invoicePageUrl,
      joinUrl,
    }),
  }).catch((err) => console.error("[inhouse] Gagal kirim email lunas:", err));

  revalidatePath(backUrl);
  revalidatePath(`/webadmin/program/${programId}/batch`);
  redirect(`${backUrl}?ok=paid`);
}

export async function cancelInhouseInvoiceAction(formData: FormData) {
  await requireAdmin();
  const invoiceId = String(formData.get("invoiceId") ?? "").trim();
  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  await prisma.inhouseInvoice.updateMany({
    where: { id: invoiceId, status: "PENDING" },
    data: { status: "EXPIRED" },
  });

  revalidatePath(backUrl);
  revalidatePath(`/webadmin/program/${programId}/batch`);
  redirect(`${backUrl}?ok=cancelled`);
}

export async function regenerateInhouseTokenAction(formData: FormData) {
  await requireAdmin();
  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  const newToken = randomBytes(16).toString("hex");
  await prisma.programBatch.update({
    where: { id: batchId },
    data: { inhouseInviteToken: newToken },
  });

  revalidatePath(backUrl);
  redirect(`${backUrl}?ok=token_reset`);
}

export async function updateInhouseQuotaAction(formData: FormData) {
  await requireAdmin();
  const programId = String(formData.get("programId") ?? "").trim();
  const batchId = String(formData.get("batchId") ?? "").trim();
  const backUrl = `/webadmin/program/${programId}/batch/${batchId}/inhouse`;

  const inhouseCompany = String(formData.get("inhouseCompany") ?? "").trim().slice(0, 150) || null;
  const inhouseQuota = Math.max(1, parseInt(String(formData.get("inhouseQuota") ?? "20"), 10) || 20);
  const offlineVenue = String(formData.get("offlineVenue") ?? "").trim() || null;
  const zoomLink = String(formData.get("zoomLink") ?? "").trim() || null;
  const waGroupLink = String(formData.get("waGroupLink") ?? "").trim() || null;

  await prisma.programBatch.update({
    where: { id: batchId },
    data: {
      inhouseCompany,
      inhouseQuota,
      offlineVenue,
      zoomLink,
      waGroupLink,
    },
  });

  revalidatePath(backUrl);
  revalidatePath(`/webadmin/program/${programId}/batch`);
  redirect(`${backUrl}?ok=updated`);
}
