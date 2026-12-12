import { notFound } from "next/navigation";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { buildInhouseInvoiceViewModel, INVOICE_ISSUER } from "@/lib/invoice-company";
import PrintInvoiceButton from "@/components/PrintInvoiceButton";
import InvoiceSignatureImg from "@/components/InvoiceSignatureImg";
import "./invoice.css";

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
  if (!inv) return { title: "Invoice Tidak Ditemukan", robots: { index: false, follow: false } };
  return {
    title: `${inv.invoiceNumber} — ${inv.companyName}`,
    description: `Dokumen invoice resmi ${inv.invoiceNumber} untuk ${inv.companyName} dari ${INVOICE_ISSUER.legalName}.`,
    robots: { index: false, follow: false },
  };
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

  const vm = buildInhouseInvoiceViewModel(inv);
  const qrDataUrl = await QRCode.toDataURL(vm.qrTargetUrl, {
    width: 200,
    margin: 1,
    color: { dark: "#111322", light: "#FFFFFF" },
  }).catch(() => null);

  const statusClass = vm.isPaid ? "is-paid" : vm.isExpired ? "is-expired" : "is-pending";

  return (
    <main className="inv-page">
      {/* Floating Action Toolbar (hidden on print) */}
      <header className="inv-toolbar no-print" aria-label="Aksi Dokumen Invoice">
        <div className="inv-toolbar-meta">
          <div className="inv-toolbar-mark" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div>
            <div className="inv-toolbar-title">Dokumen Invoice Resmi</div>
            <div className="inv-toolbar-sub">{vm.invoiceNumber}</div>
          </div>
        </div>

        <PrintInvoiceButton
          invoiceId={vm.id}
          invoiceNumber={vm.invoiceNumber}
          xenditUrl={vm.invoiceUrl}
          isPending={vm.isPending}
        />
      </header>

      {/* Executive A4 Document Sheet */}
      <article className="inv-sheet" aria-label={`Invoice ${vm.invoiceNumber}`}>
        {/* Top Dual-Tone Stationery Accent Bar */}
        <div className="inv-accent-bar" aria-hidden="true">
          <div className="inv-accent-navy" />
          <div className="inv-accent-gold" />
        </div>

        <div className="inv-inner">
          {vm.isPaid && (
            <div className="inv-paid-stamp" aria-hidden="true">
              LUNAS
            </div>
          )}

          {/* 1. Executive Letterhead */}
          <section className="inv-header">
            <div className="inv-brand-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={INVOICE_ISSUER.logoPath}
                alt="Logo Jetschool Academy"
                className="inv-logo"
              />
              <div className="inv-brand-divider" aria-hidden="true" />
              <div>
                <div className="inv-wordmark">
                  <span className="inv-wordmark-main">{INVOICE_ISSUER.brandMain}</span>
                  <span className="inv-wordmark-sub">{INVOICE_ISSUER.brandSub}</span>
                </div>
                <div className="inv-issuer-legal">{INVOICE_ISSUER.legalName}</div>
                <div className="inv-issuer-addr">{INVOICE_ISSUER.address}</div>
                <div className="inv-issuer-contact">
                  {INVOICE_ISSUER.email} &middot; {INVOICE_ISSUER.whatsapp} &middot; {INVOICE_ISSUER.website}
                </div>
              </div>
            </div>

            <div className="inv-title-block">
              <div className="inv-eyebrow">Corporate Training Invoice</div>
              <h1 className="inv-heading">INVOICE</h1>
              <div className="inv-number">{vm.invoiceNumber}</div>
              <div>
                <span className={`inv-status-pill ${statusClass}`}>
                  <span className="inv-status-dot" aria-hidden="true" />
                  {vm.isPaid ? "LUNAS · TERVERIFIKASI" : vm.statusLabel}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Recipient & Invoice Summary Metadata */}
          <section className="inv-meta-grid">
            <div>
              <div className="inv-section-label">Ditagihkan Kepada</div>
              <div className="inv-client-name">{vm.companyName}</div>
              {vm.companyAddress && (
                <div className="inv-client-address">{vm.companyAddress}</div>
              )}
              <dl className="inv-client-contacts">
                <dt>UP / PIC</dt>
                <dd className="is-strong">{vm.picName}</dd>
                <dt>Email</dt>
                <dd>{vm.picEmail}</dd>
                {vm.picWa && (
                  <>
                    <dt>WhatsApp</dt>
                    <dd>{vm.picWa}</dd>
                  </>
                )}
              </dl>
            </div>

            <div>
              <div className="inv-dates-list">
                <div className="inv-date-row">
                  <span className="inv-date-label">Tanggal Terbit</span>
                  <span className="inv-date-val">{vm.issuedDateFormatted}</span>
                </div>
                <div className="inv-date-row">
                  <span className="inv-date-label">Jatuh Tempo</span>
                  <span
                    className={`inv-date-val ${
                      vm.isPaid ? "is-paid" : vm.dueNote?.isOverdue ? "is-overdue" : "is-due"
                    }`}
                  >
                    {vm.dueDateFormatted}
                  </span>
                </div>
                {vm.poNumber && (
                  <div className="inv-date-row">
                    <span className="inv-date-label">No. PO Klien</span>
                    <span className="inv-date-val">{vm.poNumber}</span>
                  </div>
                )}
                {vm.paidDateFormatted && (
                  <div className="inv-date-row">
                    <span className="inv-date-label">Tanggal Lunas</span>
                    <span className="inv-date-val is-paid">{vm.paidDateFormatted}</span>
                  </div>
                )}
              </div>

              <div className="inv-amount-strip">
                <div className="inv-amount-strip-top">
                  <span className="inv-section-label">Total Tagihan</span>
                  {vm.dueNote && (
                    <span className={`inv-due-chip ${vm.dueNote.isOverdue ? "is-overdue" : ""}`}>
                      {vm.dueNote.label}
                    </span>
                  )}
                  {vm.isPaid && <span className="inv-due-chip is-paid">Terbayar Penuh</span>}
                </div>
                <div className="inv-amount-strip-val">{vm.totalFormatted}</div>
              </div>
            </div>
          </section>

          {/* 3. Itemized Services Table */}
          <section className="inv-table-wrap" aria-label="Rincian Layanan">
            <table className="inv-table">
              <thead>
                <tr>
                  <th className="col-desc">Deskripsi Layanan</th>
                  <th className="col-qty">Kuota</th>
                  <th className="col-unit">Harga Satuan</th>
                  <th className="col-amt">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="col-desc">
                    <div className="inv-service-title">{vm.serviceTitle}</div>
                    <dl className="inv-spec-list">
                      <dt>Batch</dt>
                      <dd>{vm.batchLabel}</dd>
                      <dt>Jadwal</dt>
                      <dd>{vm.scheduleLabel}</dd>
                      {vm.venueLabel && (
                        <>
                          <dt>Lokasi</dt>
                          <dd>{vm.venueLabel}</dd>
                        </>
                      )}
                      <dt>Fasilitas</dt>
                      <dd>{vm.inclusionsLabel}</dd>
                    </dl>
                  </td>
                  <td className="col-qty" data-label="Kuota">{vm.qtyLabel}</td>
                  <td className="col-unit" data-label="Harga Satuan">{vm.unitPriceLabel}</td>
                  <td className="col-amt" data-label="Jumlah">{vm.subtotalFormatted}</td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* 4. Financial Summary & Terbilang */}
          <section className="inv-summary-grid">
            <div>
              <div className="inv-terbilang-box">
                <div className="inv-terbilang-label">Terbilang</div>
                <div className="inv-terbilang-text">{vm.terbilang}</div>
              </div>

              {vm.notes && (
                <div className="inv-notes-box">
                  <div className="inv-section-label">Catatan</div>
                  <div className="inv-notes-text">{vm.notes}</div>
                </div>
              )}
            </div>

            <div className="inv-ledger">
              <div className="inv-ledger-row">
                <span>Subtotal</span>
                <strong>{vm.subtotalFormatted}</strong>
              </div>

              {vm.discount > 0 && (
                <div className="inv-ledger-row is-discount">
                  <span>Diskon Corporate</span>
                  <strong>&minus; {vm.discountFormatted}</strong>
                </div>
              )}

              {vm.taxPercent > 0 && (
                <div className="inv-ledger-row">
                  <span>PPN ({vm.taxPercent}%)</span>
                  <strong>{vm.taxFormatted}</strong>
                </div>
              )}

              <div className="inv-ledger-total">
                <span className="inv-ledger-total-label">Total Tagihan</span>
                <strong className="inv-ledger-total-val">{vm.totalFormatted}</strong>
              </div>
            </div>
          </section>

          {/* 5. Payment Info + QR Code & Formal Signature */}
          <section className="inv-lower-band">
            <div className="inv-lower-grid">
              <div className="inv-pay-card">
                {qrDataUrl && (
                  <div className="inv-qr-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt={vm.qrCaption}
                      className="inv-qr-img"
                    />
                  </div>
                )}
                <div>
                  <div className="inv-pay-title">{vm.paymentTitle}</div>
                  <p className="inv-pay-desc">{vm.paymentDescription}</p>
                  <div className="inv-pay-caption">{vm.qrCaption}</div>
                  {vm.isPending && vm.invoiceUrl && (
                    <a href={vm.invoiceUrl} className="inv-pay-inline-cta no-print">
                      <span>Bayar {vm.totalFormatted} via Xendit</span>
                      <span aria-hidden="true">&rarr;</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="inv-sig-block">
                <div className="inv-sig-date">
                  {INVOICE_ISSUER.city}, {vm.issuedDateFormatted}
                </div>
                <div className="inv-sig-salute">Hormat kami,</div>
                <div className="inv-sig-space">
                  <InvoiceSignatureImg
                    src={INVOICE_ISSUER.signaturePath}
                    alt={`Tanda tangan ${INVOICE_ISSUER.signerName}`}
                  />
                </div>
                <div className="inv-sig-rule" />
                <div className="inv-sig-name">{INVOICE_ISSUER.signerName}</div>
                <div className="inv-sig-role">{INVOICE_ISSUER.signerTitle}</div>
                <div className="inv-sig-org">{INVOICE_ISSUER.legalName}</div>
              </div>
            </div>

            {/* 6. Precision Document Footer */}
            <footer className="inv-footer">
              <span>
                {INVOICE_ISSUER.legalName} &middot; {INVOICE_ISSUER.ahuNumber} &middot;{" "}
                {INVOICE_ISSUER.website}
              </span>
              <span className="inv-footer-ref">
                Ref: {vm.invoiceNumber} / {vm.id}
              </span>
            </footer>
          </section>
        </div>
      </article>
    </main>
  );
}
