import { formatInvoiceDate, formatJadwal, getInvoiceDueNote, rupiah, terbilangRupiah } from "@/lib/format";

export const INVOICE_ISSUER = {
  brandMain: "JETSCHOOL",
  brandSub: "ACADEMY",
  legalName: "PT Jetschool Academy Indonesia",
  ahuNumber: "AHU-0056382.AH.01.01.TAHUN 2020",
  address: "Jl. Duta Utama VA, Bekasi Utara, Jawa Barat",
  email: "jetschool.id@gmail.com",
  whatsapp: process.env.NEXT_PUBLIC_WA_ADMIN || "6287786264789",
  website: "academy.jetschool.id",
  city: "Bekasi",
  signerName: "Najib Yusuf",
  signerTitle: "Direktur",
  logoPath: "/iconjetschool academy.png",
  signaturePath: "/img/ttd-najib.png",
} as const;

export type InhouseInvoiceStatus = "PENDING" | "PAID" | "EXPIRED" | "FAILED";

export type InhouseInvoiceSource = {
  id: string;
  invoiceNumber: string;
  companyName: string;
  companyAddress: string | null;
  picName: string;
  picEmail: string;
  picWa: string | null;
  participantCount: number;
  pricingMode: string;
  pricePerPerson: number | null;
  subtotal: number;
  discount: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  poNumber: string | null;
  notes: string | null;
  dueDate: Date;
  invoiceUrl: string | null;
  status: string;
  paidAt: Date | null;
  createdAt: Date;
  batch: {
    name: string | null;
    scheduleAt: Date;
    offlineVenue: string | null;
    program: {
      title: string;
      durationLabel: string | null;
    };
  };
};

export type InhouseInvoiceViewModel = {
  id: string;
  invoiceNumber: string;
  status: InhouseInvoiceStatus;
  isPaid: boolean;
  isPending: boolean;
  isExpired: boolean;
  statusLabel: string;
  companyName: string;
  companyAddress: string | null;
  picName: string;
  picEmail: string;
  picWa: string | null;
  issuedDateFormatted: string;
  dueDateFormatted: string;
  paidDateFormatted: string | null;
  dueNote: { label: string; isOverdue: boolean; daysDiff: number } | null;
  poNumber: string | null;
  serviceTitle: string;
  batchLabel: string;
  scheduleLabel: string;
  venueLabel: string | null;
  inclusionsLabel: string;
  participantCount: number;
  qtyLabel: string;
  unitPriceLabel: string;
  subtotal: number;
  subtotalFormatted: string;
  discount: number;
  discountFormatted: string;
  taxPercent: number;
  taxAmount: number;
  taxFormatted: string;
  totalAmount: number;
  totalFormatted: string;
  terbilang: string;
  notes: string | null;
  invoiceUrl: string | null;
  invoicePageUrl: string;
  qrTargetUrl: string;
  qrCaption: string;
  paymentTitle: string;
  paymentDescription: string;
  pdfFilename: string;
};

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function buildInhouseInvoiceViewModel(
  inv: InhouseInvoiceSource,
  baseUrl: string = process.env.NEXT_PUBLIC_BASE_URL || "https://academy.jetschool.id"
): InhouseInvoiceViewModel {
  const statusUpper = inv.status.toUpperCase();
  const status: InhouseInvoiceStatus =
    statusUpper === "PAID"
      ? "PAID"
      : statusUpper === "EXPIRED"
        ? "EXPIRED"
        : statusUpper === "FAILED"
          ? "FAILED"
          : "PENDING";

  const isPaid = status === "PAID";
  const isPending = status === "PENDING";
  const isExpired = status === "EXPIRED" || status === "FAILED";

  const statusLabel = isPaid
    ? "LUNAS"
    : isExpired
      ? "KEDALUWARSA"
      : "MENUNGGU PEMBAYARAN";

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const invoicePageUrl = `${cleanBase}/invoice/inhouse/${inv.id}`;
  const qrTargetUrl = isPending && inv.invoiceUrl ? inv.invoiceUrl : invoicePageUrl;
  const qrCaption = isPending && inv.invoiceUrl
    ? "Pindai untuk bayar via Xendit"
    : "Pindai untuk verifikasi dokumen";

  const durationPart = inv.batch.program.durationLabel
    ? ` (${inv.batch.program.durationLabel})`
    : "";

  const unitPriceLabel =
    inv.pricingMode === "PER_PERSON" && inv.pricePerPerson
      ? rupiah(inv.pricePerPerson)
      : "Paket";

  const safeSlug = inv.invoiceNumber.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    status,
    isPaid,
    isPending,
    isExpired,
    statusLabel,
    companyName: normalizeWhitespace(inv.companyName),
    companyAddress: inv.companyAddress ? inv.companyAddress.trim() : null,
    picName: normalizeWhitespace(inv.picName),
    picEmail: inv.picEmail.trim(),
    picWa: inv.picWa ? inv.picWa.trim() : null,
    issuedDateFormatted: formatInvoiceDate(inv.createdAt),
    dueDateFormatted: formatInvoiceDate(inv.dueDate),
    paidDateFormatted: isPaid && inv.paidAt ? formatInvoiceDate(inv.paidAt) : null,
    dueNote: isPending ? getInvoiceDueNote(inv.dueDate) : null,
    poNumber: inv.poNumber ? inv.poNumber.trim() : null,
    serviceTitle: `In-House Training: ${normalizeWhitespace(inv.batch.program.title)}`,
    batchLabel: normalizeWhitespace(inv.batch.name || `In-House ${inv.companyName}`),
    scheduleLabel: `${formatJadwal(inv.batch.scheduleAt)}${durationPart}`,
    venueLabel: inv.batch.offlineVenue ? inv.batch.offlineVenue.trim() : null,
    inclusionsLabel:
      "Akses LMS, modul pelatihan, link/QR pendaftaran peserta, dan e-Sertifikat resmi.",
    participantCount: inv.participantCount,
    qtyLabel: `${inv.participantCount} Peserta`,
    unitPriceLabel,
    subtotal: inv.subtotal,
    subtotalFormatted: rupiah(inv.subtotal),
    discount: inv.discount,
    discountFormatted: rupiah(inv.discount),
    taxPercent: inv.taxPercent,
    taxAmount: inv.taxAmount,
    taxFormatted: rupiah(inv.taxAmount),
    totalAmount: inv.totalAmount,
    totalFormatted: rupiah(inv.totalAmount),
    terbilang: terbilangRupiah(inv.totalAmount),
    notes: inv.notes ? inv.notes.trim() : null,
    invoiceUrl: inv.invoiceUrl,
    invoicePageUrl,
    qrTargetUrl,
    qrCaption,
    paymentTitle: isPaid ? "Status Pembayaran Terverifikasi" : "Metode Pembayaran",
    paymentDescription: isPaid
      ? "Pembayaran telah diterima dan tercatat secara otomatis pada sistem PT Jetschool Academy Indonesia. Pindai kode QR untuk memverifikasi keaslian dokumen."
      : "Virtual Account (BCA, Mandiri, BNI, BRI, Permata, BTN), QRIS, dan kartu korporat melalui Xendit. Verifikasi otomatis dan status invoice berubah LUNAS seketika.",
    pdfFilename: `Invoice-${safeSlug || inv.id}.pdf`,
  };
}
