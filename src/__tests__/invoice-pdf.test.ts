import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { getInvoiceDueNote, terbilangRupiah } from "@/lib/format";
import { buildInhouseInvoiceViewModel, type InhouseInvoiceSource } from "@/lib/invoice-company";
import { generateInhouseInvoicePdf } from "@/lib/invoice-pdf";

function makeSampleInvoice(overrides: Partial<InhouseInvoiceSource> = {}): InhouseInvoiceSource {
  return {
    id: "cmxeptjds0003mz01x44bvrkd",
    invoiceNumber: "INV/JSA/2026/12/B348",
    companyName: "BTN Kantor Cabang Kebon Jeruk",
    companyAddress:
      "Jl. Panjang Arteri No.013, RT.2/RW.2, Klp. Dua, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11550",
    picName: "Danu  Gunawan",
    picEmail: "btncontactcenter@btn.co.id",
    picWa: "6287871704030",
    participantCount: 10,
    pricingMode: "PACKAGE",
    pricePerPerson: 1_000_000,
    subtotal: 10_000_000,
    discount: 0,
    taxPercent: 0,
    taxAmount: 0,
    totalAmount: 10_000_000,
    poNumber: null,
    notes: null,
    dueDate: new Date("2026-12-18T16:59:59.000Z"),
    invoiceUrl: "https://checkout.xendit.co/web/6b18015a99ebb30faa4d7199",
    status: "PENDING",
    paidAt: null,
    createdAt: new Date("2026-12-08T08:00:00.000Z"),
    batch: {
      name: "Inhouse BTN Kebon Jeruk",
      scheduleAt: new Date("2026-12-12T02:00:00.000Z"),
      offlineVenue:
        "Jl. Panjang Arteri No.013, RT.2/RW.2, Klp. Dua, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11550",
      program: {
        title: "Zero Human Company: Bangun Bisnis yang Jalan 24 Jam dengan 6 Karyawan AI",
        durationLabel: "3 jam · Live Zoom",
      },
    },
    ...overrides,
  };
}

describe("terbilangRupiah", () => {
  it("converts common Indonesian corporate invoice amounts accurately", () => {
    expect(terbilangRupiah(0)).toBe("Nol rupiah");
    expect(terbilangRupiah(1_000)).toBe("Seribu rupiah");
    expect(terbilangRupiah(11_500)).toBe("Sebelas ribu lima ratus rupiah");
    expect(terbilangRupiah(100_000)).toBe("Seratus ribu rupiah");
    expect(terbilangRupiah(10_000_000)).toBe("Sepuluh juta rupiah");
    expect(terbilangRupiah(15_750_000)).toBe("Lima belas juta tujuh ratus lima puluh ribu rupiah");
    expect(terbilangRupiah(1_250_000_000)).toBe("Satu miliar dua ratus lima puluh juta rupiah");
  });
});

describe("getInvoiceDueNote", () => {
  it("computes WIB calendar-day differences cleanly", () => {
    const now = new Date("2026-12-08T08:00:00.000Z"); // 2026-12-08 15:00 WIB
    expect(getInvoiceDueNote(new Date("2026-12-18T16:59:59.000Z"), now)).toMatchObject({
      label: "Bayar dalam 10 hari",
      isOverdue: false,
      daysDiff: 10,
    });
    expect(getInvoiceDueNote(new Date("2026-12-08T16:59:59.000Z"), now)).toMatchObject({
      label: "Jatuh tempo hari ini",
      isOverdue: false,
      daysDiff: 0,
    });
    expect(getInvoiceDueNote(new Date("2026-12-06T16:59:59.000Z"), now)).toMatchObject({
      label: "Lewat jatuh tempo 2 hari",
      isOverdue: true,
      daysDiff: -2,
    });
  });
});

describe("generateInhouseInvoicePdf", () => {
  it("generates a single-page A4 PDF for a pending invoice", async () => {
    const vm = buildInhouseInvoiceViewModel(makeSampleInvoice());
    expect(vm.picName).toBe("Danu Gunawan");
    expect(vm.terbilang).toBe("Sepuluh juta rupiah");
    expect(vm.pdfFilename).toBe("Invoice-INV-JSA-2026-12-B348.pdf");

    const bytes = await generateInhouseInvoicePdf(vm);
    expect(bytes.byteLength).toBeGreaterThan(5_000);

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
    const [page] = parsed.getPages();
    expect(page.getWidth()).toBeCloseTo(595.28, 1);
    expect(page.getHeight()).toBeCloseTo(841.89, 1);
  });

  it("handles PAID status, discount, PPN, PO number, notes, and non-WinAnsi characters safely", async () => {
    const vm = buildInhouseInvoiceViewModel(
      makeSampleInvoice({
        status: "PAID",
        paidAt: new Date("2026-12-09T04:30:00.000Z"),
        pricingMode: "PER_PERSON",
        pricePerPerson: 1_250_000,
        subtotal: 25_000_000,
        discount: 2_500_000,
        taxPercent: 11,
        taxAmount: 2_475_000,
        totalAmount: 24_975_000,
        participantCount: 20,
        poNumber: "PO/BTN/2026/00918",
        notes: "Pembayaran mencakup modul cetak & sertifikat resmi 🚀 — Mohon lampirkan faktur pajak.",
      })
    );

    const bytes = await generateInhouseInvoicePdf(vm);
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });
});
