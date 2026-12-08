import { notFound } from "next/navigation";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import AdminInhouseManager from "@/components/AdminInhouseManager";

export default async function AdminInhouseBatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; batchId: string }>;
  searchParams: Promise<{ ok?: string; e?: string }>;
}) {
  const { id: programId, batchId } = await params;
  const { ok, e } = await searchParams;

  const batch = await prisma.programBatch.findFirst({
    where: { id: batchId, programId },
    include: {
      program: { select: { id: true, title: true, slug: true, type: true } },
      inhouseInvoices: { orderBy: { createdAt: "desc" } },
      registrations: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          whatsapp: true,
          institution: true,
          status: true,
          createdAt: true,
          certificate: { select: { number: true } },
        },
      },
    },
  });

  if (!batch || batch.batchType !== "INHOUSE") {
    notFound();
  }

  // Pastikan batch selalu punya invite token
  let inviteToken = batch.inhouseInviteToken;
  if (!inviteToken) {
    inviteToken = randomBytes(16).toString("hex");
    await prisma.programBatch.update({
      where: { id: batch.id },
      data: { inhouseInviteToken: inviteToken },
    });
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

  return (
    <AdminInhouseManager
      baseUrl={baseUrl}
      alerts={{ ok, e }}
      program={batch.program}
      batch={{
        id: batch.id,
        name: batch.name,
        scheduleAt: batch.scheduleAt.toISOString(),
        isActive: batch.isActive,
        certPublished: batch.certPublished,
        hasOffline: batch.hasOffline,
        offlineVenue: batch.offlineVenue,
        zoomLink: batch.zoomLink,
        waGroupLink: batch.waGroupLink,
        inhouseCompany: batch.inhouseCompany,
        inhousePicName: batch.inhousePicName,
        inhousePicEmail: batch.inhousePicEmail,
        inhousePicWa: batch.inhousePicWa,
        inhouseQuota: batch.inhouseQuota ?? batch.seatsLeft ?? 20,
        inhouseInviteToken: inviteToken,
      }}
      invoices={batch.inhouseInvoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        companyName: inv.companyName,
        companyAddress: inv.companyAddress,
        picName: inv.picName,
        picEmail: inv.picEmail,
        picWa: inv.picWa,
        participantCount: inv.participantCount,
        pricingMode: inv.pricingMode,
        pricePerPerson: inv.pricePerPerson,
        subtotal: inv.subtotal,
        discount: inv.discount,
        taxPercent: inv.taxPercent,
        taxAmount: inv.taxAmount,
        totalAmount: inv.totalAmount,
        poNumber: inv.poNumber,
        notes: inv.notes,
        dueDate: inv.dueDate.toISOString(),
        invoiceUrl: inv.invoiceUrl,
        status: inv.status,
        paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
        createdAt: inv.createdAt.toISOString(),
      }))}
      participants={batch.registrations.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        whatsapp: r.whatsapp,
        institution: r.institution,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        certNumber: r.certificate?.number ?? null,
      }))}
    />
  );
}

