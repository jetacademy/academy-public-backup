"use client";

import { useState } from "react";

type PrintInvoiceButtonProps = {
  invoiceId?: string;
  invoiceNumber?: string;
  pdfUrl?: string;
  xenditUrl?: string | null;
  isPending?: boolean;
};

export default function PrintInvoiceButton({
  invoiceId,
  invoiceNumber,
  pdfUrl,
  xenditUrl,
  isPending = false,
}: PrintInvoiceButtonProps) {
  const [copied, setCopied] = useState(false);

  const resolvedPdfUrl = pdfUrl ?? (invoiceId ? `/api/invoice/inhouse/${invoiceId}/pdf` : null);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored if clipboard is unavailable
    }
  }

  return (
    <div className="inv-actions-group">
      <button
        type="button"
        onClick={handleCopyLink}
        className={`inv-btn inv-btn-ghost ${copied ? "is-copied" : ""}`}
        title="Salin tautan invoice"
      >
        {copied ? (
          <>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span>Tersalin</span>
          </>
        ) : (
          <>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span className="inv-btn-label-sm">Salin Link</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        className="inv-btn inv-btn-secondary"
        title="Cetak dokumen invoice"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="6 9 6 2 18 2 18 9" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
        <span>Cetak</span>
      </button>

      {resolvedPdfUrl && (
        <a
          href={resolvedPdfUrl}
          download={invoiceNumber ? `Invoice-${invoiceNumber.replace(/[^A-Za-z0-9_-]+/g, "-")}.pdf` : undefined}
          className="inv-btn inv-btn-outline-navy"
          title="Unduh dokumen PDF resmi (A4)"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Unduh PDF</span>
        </a>
      )}

      {isPending && xenditUrl && (
        <a href={xenditUrl} className="inv-btn inv-btn-primary">
          <span>Bayar Sekarang</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </a>
      )}
    </div>
  );
}
