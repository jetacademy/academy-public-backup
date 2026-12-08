import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatJadwal, rupiah } from "@/lib/format";
import PrintInvoiceButton from "@/components/PrintInvoiceButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const inv = await prisma.inhouseInvoice.findUnique({
    where: { id },
    select: { invoiceNumber: true, companyName: true },
  });
  if (!inv) return { title: "Invoice Tidak Ditemukan" };
  return {
    title: `${inv.invoiceNumber} — ${inv.companyName} | Jetschool Academy`,
    robots: { index: false, follow: false },
  };
}

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export default async function InhouseInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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

  if (!inv) notFound();

  const isPaid = inv.status === "PAID";
  const isPending = inv.status === "PENDING";
  const isExpired = inv.status === "EXPIRED" || inv.status === "FAILED";

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9", padding: "2rem 1rem 4rem" }}>
      <style>{`
        @media print {
          body { background: #ffffff !important; }
          .no-print { display: none !important; }
          .inv-sheet {
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            max-width: 100% !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* Action Bar (hidden on print) */}
      <div
        className="no-print"
        style={{
          maxWidth: 840,
          margin: "0 auto 1.25rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div style={{ fontSize: "0.86rem", color: "#475569", fontWeight: 600 }}>
          Dokumen Invoice Resmi · Jetschool Academy
        </div>
        <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
          <PrintInvoiceButton />
          {isPending && inv.invoiceUrl && (
            <a
              href={inv.invoiceUrl}
              style={{
                padding: "0.7rem 1.5rem",
                borderRadius: "10px",
                background: "#232176",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: "0.92rem",
                textDecoration: "none",
                boxShadow: "0 4px 14px rgba(35, 33, 118, 0.25)",
              }}
            >
              💳 Bayar Sekarang via Xendit →
            </a>
          )}
        </div>
      </div>

      {/* Printable Invoice Sheet */}
      <div
        className="inv-sheet"
        style={{
          maxWidth: 840,
          margin: "0 auto",
          background: "#ffffff",
          borderRadius: 16,
          border: "1px solid #e2e8f0",
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
          padding: "clamp(1.5rem, 4vw, 3rem)",
          color: "#0f172a",
          fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        {/* Header / Letterhead */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "1.5rem",
            paddingBottom: "1.5rem",
            borderBottom: "2px solid #232176",
          }}
        >
          <div>
            <div style={{ fontSize: "1.45rem", fontWeight: 900, color: "#232176", letterSpacing: "-0.02em" }}>
              JETSCHOOL ACADEMY
            </div>
            <div style={{ fontSize: "0.82rem", color: "#475569", marginTop: "0.25rem", lineHeight: 1.5 }}>
              Corporate &amp; In-House AI Training Division<br />
              academy.jetschool.id · Bekasi, Indonesia
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "1.6rem", fontWeight: 900, letterSpacing: "0.04em", color: "#0f172a" }}>
              INVOICE
            </div>
            <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: "0.95rem", color: "#232176", marginTop: "0.2rem" }}>
              {inv.invoiceNumber}
            </div>
            <div style={{ marginTop: "0.5rem" }}>
              <span
                style={{
                  display: "inline-block",
                  padding: "0.28rem 0.85rem",
                  borderRadius: 99,
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  background: isPaid ? "#dcfce7" : isExpired ? "#fee2e2" : "#fef3c7",
                  color: isPaid ? "#166534" : isExpired ? "#991b1b" : "#92400e",
                }}
              >
                {isPaid ? "✓ LUNAS (PAID)" : isExpired ? "KEDALUWARSA / DIBATALKAN" : "MENUNGGU PEMBAYARAN"}
              </span>
            </div>
          </div>
        </div>

        {/* Bill To & Meta */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "1.5rem",
            marginTop: "1.75rem",
            marginBottom: "2rem",
          }}
        >
          <div>
            <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.4rem" }}>
              Ditagihkan Kepada (Bill To)
            </div>
            <div style={{ fontSize: "1.08rem", fontWeight: 800, color: "#0f172a" }}>{inv.companyName}</div>
            {inv.companyAddress && (
              <div style={{ fontSize: "0.86rem", color: "#475569", marginTop: "0.2rem", lineHeight: 1.5 }}>
                {inv.companyAddress}
              </div>
            )}
            <div style={{ fontSize: "0.86rem", color: "#334155", marginTop: "0.5rem", lineHeight: 1.55 }}>
              <strong>UP / PIC:</strong> {inv.picName}<br />
              <strong>Email:</strong> {inv.picEmail}
              {inv.picWa && (
                <>
                  <br />
                  <strong>WhatsApp:</strong> {inv.picWa}
                </>
              )}
            </div>
          </div>

          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "1rem 1.15rem", fontSize: "0.86rem" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                <tr>
                  <td style={{ padding: "0.3rem 0", color: "#64748b" }}>Tanggal Terbit</td>
                  <td style={{ padding: "0.3rem 0", textAlign: "right", fontWeight: 700 }}>{fmtDate(inv.createdAt)}</td>
                </tr>
                <tr>
                  <td style={{ padding: "0.3rem 0", color: "#64748b" }}>Jatuh Tempo</td>
                  <td style={{ padding: "0.3rem 0", textAlign: "right", fontWeight: 700, color: isPaid ? "#166534" : "#b45309" }}>
                    {fmtDate(inv.dueDate)}
                  </td>
                </tr>
                {inv.poNumber && (
                  <tr>
                    <td style={{ padding: "0.3rem 0", color: "#64748b" }}>No. PO Klien</td>
                    <td style={{ padding: "0.3rem 0", textAlign: "right", fontWeight: 700 }}>{inv.poNumber}</td>
                  </tr>
                )}
                {isPaid && inv.paidAt && (
                  <tr>
                    <td style={{ padding: "0.3rem 0", color: "#64748b" }}>Tanggal Lunas</td>
                    <td style={{ padding: "0.3rem 0", textAlign: "right", fontWeight: 700, color: "#166534" }}>
                      {fmtDate(inv.paidAt)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Itemized Table */}
        <div style={{ overflowX: "auto", marginBottom: "1.5rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
            <thead>
              <tr style={{ background: "#232176", color: "#ffffff" }}>
                <th style={{ textAlign: "left", padding: "0.85rem 1rem", borderRadius: "8px 0 0 0" }}>Deskripsi Layanan</th>
                <th style={{ textAlign: "center", padding: "0.85rem 0.75rem", whiteSpace: "nowrap" }}>Kuota</th>
                <th style={{ textAlign: "right", padding: "0.85rem 0.75rem", whiteSpace: "nowrap" }}>Harga Satuan</th>
                <th style={{ textAlign: "right", padding: "0.85rem 1rem", borderRadius: "0 8px 0 0", whiteSpace: "nowrap" }}>Jumlah</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: "1.1rem 1rem", verticalAlign: "top" }}>
                  <div style={{ fontWeight: 800, fontSize: "0.96rem", color: "#0f172a" }}>
                    In-House Training: {inv.batch.program.title}
                  </div>
                  <div style={{ fontSize: "0.82rem", color: "#475569", marginTop: "0.3rem", lineHeight: 1.55 }}>
                    <div>Batch: <strong>{inv.batch.name || `In-House ${inv.companyName}`}</strong></div>
                    <div>Jadwal: {formatJadwal(inv.batch.scheduleAt)} ({inv.batch.program.durationLabel})</div>
                    {inv.batch.offlineVenue && <div>Lokasi: {inv.batch.offlineVenue}</div>}
                    <div>Termasuk: Akses LMS, modul pelatihan, link/QR pendaftaran peserta, dan e-Sertifikat resmi.</div>
                  </div>
                </td>
                <td style={{ padding: "1.1rem 0.75rem", textAlign: "center", verticalAlign: "top", fontWeight: 700, whiteSpace: "nowrap" }}>
                  {inv.participantCount} Peserta
                </td>
                <td style={{ padding: "1.1rem 0.75rem", textAlign: "right", verticalAlign: "top", whiteSpace: "nowrap" }}>
                  {inv.pricingMode === "PER_PERSON" && inv.pricePerPerson
                    ? rupiah(inv.pricePerPerson)
                    : "Paket"}
                </td>
                <td style={{ padding: "1.1rem 1rem", textAlign: "right", verticalAlign: "top", fontWeight: 800, whiteSpace: "nowrap" }}>
                  {rupiah(inv.subtotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "2rem" }}>
          <div style={{ width: "100%", maxWidth: 340, fontSize: "0.9rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "0.45rem 0", color: "#475569" }}>
              <span>Subtotal</span>
              <strong style={{ color: "#0f172a" }}>{rupiah(inv.subtotal)}</strong>
            </div>
            {inv.discount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0.45rem 0", color: "#15803d" }}>
                <span>Diskon Corporate</span>
                <strong>- {rupiah(inv.discount)}</strong>
              </div>
            )}
            {inv.taxPercent > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0.45rem 0", color: "#475569" }}>
                <span>PPN ({inv.taxPercent}%)</span>
                <strong style={{ color: "#0f172a" }}>{rupiah(inv.taxAmount)}</strong>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                padding: "0.85rem 0 0",
                marginTop: "0.5rem",
                borderTop: "2px solid #0f172a",
              }}
            >
              <span style={{ fontWeight: 800, fontSize: "0.98rem" }}>TOTAL TAGIHAN</span>
              <strong style={{ fontSize: "1.35rem", fontWeight: 900, color: "#232176" }}>
                {rupiah(inv.totalAmount)}
              </strong>
            </div>
          </div>
        </div>

        {/* Notes & Payment CTA */}
        {inv.notes && (
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "1rem 1.2rem", marginBottom: "1.5rem", fontSize: "0.86rem", color: "#334155" }}>
            <strong style={{ display: "block", marginBottom: "0.25rem", color: "#0f172a" }}>Catatan:</strong>
            {inv.notes}
          </div>
        )}

        {isPending && inv.invoiceUrl && (
          <div
            className="no-print"
            style={{
              background: "linear-gradient(135deg, #f5f3ff 0%, #eff6ff 100%)",
              border: "1px solid #c7d2fe",
              borderRadius: 12,
              padding: "1.35rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "1rem",
              marginBottom: "1.5rem",
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: "1rem", color: "#1e1b4b" }}>
                Pembayaran Otomatis via Xendit
              </div>
              <div style={{ fontSize: "0.84rem", color: "#475569", marginTop: "0.2rem" }}>
                Mendukung Virtual Account (BCA, Mandiri, BNI, BRI, Permata), QRIS, dan Kartu Korporat. Verifikasi instan &amp; otomatis lunas.
              </div>
            </div>
            <a
              href={inv.invoiceUrl}
              style={{
                padding: "0.8rem 1.6rem",
                borderRadius: "10px",
                background: "#232176",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: "0.95rem",
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Bayar {rupiah(inv.totalAmount)} →
            </a>
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            borderTop: "1px solid #e2e8f0",
            paddingTop: "1.2rem",
            fontSize: "0.78rem",
            color: "#64748b",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <span>Dokumen ini diterbitkan secara elektronik oleh Jetschool Academy dan sah tanpa tanda tangan basah.</span>
          <span>Ref: {inv.id}</span>
        </div>
      </div>
    </div>
  );
}

