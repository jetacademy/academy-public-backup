import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildInhouseInvoiceViewModel } from "@/lib/invoice-company";
import { generateInhouseInvoicePdf } from "@/lib/invoice-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return new Response("Invoice tidak ditemukan.", { status: 404 });
  }

  const inv = await prisma.inhouseInvoice.findUnique({
    where: { id },
    include: {
      batch: {
        include: {
          program: { select: { title: true, durationLabel: true } },
        },
      },
    },
  });

  if (!inv) {
    return new Response("Invoice tidak ditemukan.", { status: 404 });
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_BASE_URL ||
    `${request.nextUrl.protocol}//${request.nextUrl.host}`;

  const vm = buildInhouseInvoiceViewModel(inv, baseUrl);
  const pdfBytes = await generateInhouseInvoicePdf(vm);
  const disposition =
    request.nextUrl.searchParams.get("inline") === "1" ? "inline" : "attachment";

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${vm.pdfFilename}"`,
      "Content-Length": String(pdfBytes.byteLength),
      "Cache-Control": "private, no-store, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
