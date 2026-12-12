"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import ConfirmButton from "@/components/ConfirmButton";
import { formatJadwal, rupiah } from "@/lib/format";
import {
  createInhouseInvoiceAction,
  resendInhouseInvoiceAction,
  markInhouseInvoicePaidAction,
  cancelInhouseInvoiceAction,
  regenerateInhouseTokenAction,
  updateInhouseQuotaAction,
} from "@/app/webadmin/inhouse-actions";

type InhouseBatchInfo = {
  id: string;
  name: string | null;
  scheduleAt: string;
  isActive: boolean;
  certPublished: boolean;
  hasOffline: boolean;
  offlineVenue: string | null;
  zoomLink: string | null;
  waGroupLink: string | null;
  inhouseCompany: string | null;
  inhousePicName: string | null;
  inhousePicEmail: string | null;
  inhousePicWa: string | null;
  inhouseQuota: number;
  inhouseInviteToken: string;
};

type SerializedInhouseInvoice = {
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
  dueDate: string;
  invoiceUrl: string | null;
  status: string;
  paidAt: string | null;
  createdAt: string;
};

type SerializedParticipant = {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  institution: string | null;
  status: string;
  createdAt: string;
  certNumber: string | null;
};

function defaultDueDateStr(days = 7): string {
  const d = new Date(Date.now() + days * 86400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AdminInhouseManager({
  baseUrl,
  alerts,
  program,
  batch,
  invoices,
  participants,
}: {
  baseUrl: string;
  alerts: { ok?: string; e?: string };
  program: { id: string; title: string; slug: string; type: string };
  batch: InhouseBatchInfo;
  invoices: SerializedInhouseInvoice[];
  participants: SerializedParticipant[];
}) {
  const joinUrl = `${baseUrl.replace(/\/+$/, "")}/join/${batch.inhouseInviteToken}`;

  // QR Code state
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState<string | null>(null);

  // Invoice form state (live calculator)
  const [showInvoiceForm, setShowInvoiceForm] = useState(invoices.length === 0);
  const [pricingMode, setPricingMode] = useState<"PACKAGE" | "PER_PERSON">("PACKAGE");
  const [participantCount, setParticipantCount] = useState<number>(batch.inhouseQuota || 20);
  const [priceInput, setPriceInput] = useState<string>(pricingMode === "PACKAGE" ? "10000000" : "500000");
  const [discountInput, setDiscountInput] = useState<string>("0");
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [dueDate, setDueDate] = useState<string>(() => defaultDueDateStr(7));

  useEffect(() => {
    QRCode.toDataURL(joinUrl, {
      width: 600,
      margin: 2,
      color: { dark: "#17161a", light: "#ffffff" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinUrl]);

  const rawPrice = parseInt(priceInput.replace(/[^0-9]/g, ""), 10) || 0;
  const rawDiscount = parseInt(discountInput.replace(/[^0-9]/g, ""), 10) || 0;
  const calcSubtotal = pricingMode === "PER_PERSON" ? rawPrice * Math.max(1, participantCount) : rawPrice;
  const calcDiscount = Math.min(rawDiscount, calcSubtotal);
  const calcAfterDiscount = Math.max(0, calcSubtotal - calcDiscount);
  const calcTax = Math.round((calcAfterDiscount * taxPercent) / 100);
  const calcTotal = calcAfterDiscount + calcTax;

  function copyText(key: string, text: string) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    });
  }

  function downloadQrPng() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    const safeName = (batch.inhouseCompany || batch.name || "inhouse")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.download = `qr-join-${safeName}.png`;
    a.click();
  }

  const paidInvoice = invoices.find((i) => i.status === "PAID");
  const quotaPct = Math.min(100, Math.round((participants.length / Math.max(1, batch.inhouseQuota)) * 100));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.4rem" }}>
      {/* Breadcrumb & Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <Link
            href={`/webadmin/program/${program.id}/batch`}
            style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--purple)", textDecoration: "none" }}
          >
            ← Kembali ke Daftar Batch
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.4rem" }}>
            <span className="badge" style={{ background: "rgba(13, 148, 136, 0.14)", color: "#0f766e", fontWeight: 800 }}>
              🏛️ IN-HOUSE PRIVAT
            </span>
            <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800 }}>
              {batch.inhouseCompany || batch.name || "In-House Training"}
            </h2>
            {paidInvoice ? (
              <span className="badge g">✓ Invoice Lunas</span>
            ) : (
              <span className="badge y">Menunggu Pembayaran</span>
            )}
          </div>
          <p className="adm-note" style={{ margin: "0.3rem 0 0" }}>
            {program.title} &middot; {formatJadwal(new Date(batch.scheduleAt))}
            {batch.offlineVenue ? ` · 📍 ${batch.offlineVenue}` : ""}
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <Link href={`/webadmin/pendaftar?batchId=${batch.id}`} className="btn btn-sm">
            👥 Lihat Pendaftar ({participants.length})
          </Link>
          <Link href={`/webadmin/program/${program.id}/batch`} className="btn btn-sm">
            🎓 Rilis Sertifikat
          </Link>
        </div>
      </div>

      {/* Alerts */}
      {alerts.ok === "created" && (
        <div className="adm-alert ok">
          Batch In-House berhasil dibuat! Sekarang Anda bisa menerbitkan <strong>Invoice Xendit</strong> untuk klien dan membagikan <strong>QR / Link Join</strong> kepada peserta.
        </div>
      )}
      {alerts.ok === "invoice_created" && (
        <div className="adm-alert ok">Invoice corporate berhasil diterbitkan via Xendit.</div>
      )}
      {alerts.ok === "resent" && (
        <div className="adm-alert ok">Invoice berhasil dikirim ulang ke WhatsApp &amp; Email PIC perusahaan.</div>
      )}
      {alerts.ok === "paid" && (
        <div className="adm-alert ok">Invoice ditandai LUNAS dan notifikasi beserta link join telah dikirim ke PIC.</div>
      )}
      {alerts.ok === "cancelled" && (
        <div className="adm-alert warn">Invoice telah dibatalkan. Anda bisa menerbitkan invoice baru dengan nominal yang diperbarui.</div>
      )}
      {alerts.ok === "token_reset" && (
        <div className="adm-alert ok">Token QR &amp; link join berhasil diperbarui. Tautan lama sudah tidak berlaku.</div>
      )}
      {alerts.ok === "updated" && (
        <div className="adm-alert ok">Pengaturan batch In-House berhasil diperbarui.</div>
      )}
      {alerts.e === "lengkapi" && (
        <div className="adm-alert err">Lengkapi Nama Perusahaan, Nama PIC, Email PIC valid, dan Harga Invoice.</div>
      )}
      {alerts.e === "nominal" && (
        <div className="adm-alert err">Total tagihan invoice harus lebih dari Rp 0.</div>
      )}
      {alerts.e === "xendit" && (
        <div className="adm-alert err">Gagal membuat invoice di Xendit. Cek koneksi / konfigurasi XENDIT_SECRET_KEY lalu coba lagi.</div>
      )}

      {/* Top Grid: QR Join Card + Batch Settings */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.2rem" }}>
        {/* Card 1: QR & Link Join Peserta */}
        <div
          style={{
            background: "var(--white)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-md)",
            padding: "1.3rem",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800 }}>📱 QR Code &amp; Link Join Peserta</h3>
              <p className="adm-note" style={{ margin: "0.2rem 0 0" }}>
                Bagikan ke peserta perusahaan agar bisa daftar &amp; klaim sertifikat.
              </p>
            </div>
            <span className={`badge ${batch.isActive ? "g" : "dim"}`}>
              {batch.isActive ? "Link Aktif" : "Nonaktif"}
            </span>
          </div>

          <div style={{ display: "flex", gap: "1.2rem", alignItems: "center", flexWrap: "wrap" }}>
            <div
              style={{
                width: 156,
                height: 156,
                borderRadius: 12,
                border: "1px solid var(--border)",
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 8,
                flexShrink: 0,
              }}
            >
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Join In-House" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              ) : (
                <span className="muted" style={{ fontSize: "0.75rem" }}>Memuat QR...</span>
              )}
            </div>

            <div style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ink-soft)", marginBottom: "0.25rem" }}>
                  Tautan Khusus Peserta:
                </div>
                <input
                  readOnly
                  value={joinUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.65rem",
                    borderRadius: "var(--r-sm)",
                    border: "1px solid var(--border)",
                    background: "var(--chip)",
                    fontSize: "0.78rem",
                    fontFamily: "monospace",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => copyText("joinUrl", joinUrl)}
                  className="btn btn-sm btn-purple"
                  style={{ fontWeight: 700 }}
                >
                  {copied === "joinUrl" ? "✓ Tersalin!" : "📋 Salin Link"}
                </button>
                <button
                  type="button"
                  onClick={downloadQrPng}
                  className="btn btn-sm"
                  style={{ fontWeight: 700 }}
                >
                  ⬇️ Unduh QR (PNG)
                </button>
                <a href={joinUrl} target="_blank" rel="noopener" className="btn btn-sm">
                  ↗ Buka Halaman
                </a>
              </div>

              {/* Quota progress */}
              <div style={{ marginTop: "0.2rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                  <span>Kuota Peserta Bergabung</span>
                  <span style={{ color: participants.length >= batch.inhouseQuota ? "#dc2626" : "#0f766e" }}>
                    {participants.length} / {batch.inhouseQuota} orang
                  </span>
                </div>
                <div style={{ height: 8, background: "var(--chip)", borderRadius: 99, overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${quotaPct}%`,
                      height: "100%",
                      background: participants.length >= batch.inhouseQuota ? "#dc2626" : "#0d9488",
                      transition: "width 0.25s ease",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px dashed var(--border)", paddingTop: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <span className="adm-note" style={{ margin: 0 }}>
              Peserta yang join otomatis berstatus <strong>Lunas (PAID)</strong> &amp; ikut sistem sertifikat batch ini.
            </span>
            <form action={regenerateInhouseTokenAction}>
              <input type="hidden" name="programId" value={program.id} />
              <input type="hidden" name="batchId" value={batch.id} />
              <ConfirmButton
                className="btn btn-sm"
                style={{ fontSize: "0.72rem" }}
                message="Reset token QR & link join? Link/QR lama tidak akan bisa dipakai lagi oleh peserta baru."
              >
                🔄 Reset Token QR
              </ConfirmButton>
            </form>
          </div>
        </div>

        {/* Card 2: Info Cepat Batch In-House */}
        <div
          style={{
            background: "var(--white)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-md)",
            padding: "1.3rem",
          }}
        >
          <h3 style={{ margin: "0 0 0.8rem", fontSize: "1.02rem", fontWeight: 800 }}>⚙️ Pengaturan Cepat Batch</h3>
          <form action={updateInhouseQuotaAction} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <input type="hidden" name="programId" value={program.id} />
            <input type="hidden" name="batchId" value={batch.id} />
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "0.75rem" }}>
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Nama Perusahaan</label>
                <input
                  name="inhouseCompany"
                  defaultValue={batch.inhouseCompany ?? ""}
                  style={{ width: "100%", padding: "0.55rem 0.7rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)" }}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Kuota Peserta</label>
                <input
                  name="inhouseQuota"
                  type="number"
                  min={1}
                  defaultValue={batch.inhouseQuota}
                  style={{ width: "100%", padding: "0.55rem 0.7rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)" }}
                />
              </div>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Lokasi / Venue (jika Offline)</label>
              <input
                name="offlineVenue"
                defaultValue={batch.offlineVenue ?? ""}
                placeholder="Kantor klien / Hotel / Coworking Space"
                style={{ width: "100%", padding: "0.55rem 0.7rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Link Zoom (opsional)</label>
                <input
                  name="zoomLink"
                  defaultValue={batch.zoomLink ?? ""}
                  placeholder="https://zoom.us/j/..."
                  style={{ width: "100%", padding: "0.55rem 0.7rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)" }}
                />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700 }}>Link Grup WA Peserta</label>
                <input
                  name="waGroupLink"
                  defaultValue={batch.waGroupLink ?? ""}
                  placeholder="https://chat.whatsapp.com/..."
                  style={{ width: "100%", padding: "0.55rem 0.7rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)" }}
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.2rem" }}>
              <button type="submit" className="btn btn-sm btn-purple" style={{ fontWeight: 700 }}>
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Section: Invoice Corporate & Xendit */}
      <div
        style={{
          background: "var(--white)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-md)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "1.1rem 1.4rem",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.8rem",
            background: "linear-gradient(90deg, #f8fafc 0%, #ffffff 100%)",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 800 }}>🧾 Invoice Corporate (Xendit)</h3>
            <p className="adm-note" style={{ margin: "0.2rem 0 0" }}>
              Terbitkan tagihan resmi untuk perusahaan lengkap dengan rincian peserta, PPN opsional, cetak PDF, dan link bayar Xendit (VA Bank / QRIS / Kartu).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInvoiceForm(!showInvoiceForm)}
            className="btn btn-purple btn-sm"
            style={{ fontWeight: 700, padding: "0.55rem 1.1rem" }}
          >
            {showInvoiceForm ? "✕ Tutup Form Invoice" : "+ Terbitkan Invoice Baru"}
          </button>
        </div>

        {/* Form Terbitkan Invoice */}
        {showInvoiceForm && (
          <form
            action={createInhouseInvoiceAction}
            style={{
              padding: "1.4rem",
              borderBottom: "2px solid var(--border)",
              background: "#fafbff",
            }}
          >
            <input type="hidden" name="programId" value={program.id} />
            <input type="hidden" name="batchId" value={batch.id} />

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: "1rem", marginBottom: "1.2rem" }}>
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Nama Perusahaan / Klien *</label>
                <input
                  name="companyName"
                  required
                  defaultValue={batch.inhouseCompany ?? ""}
                  placeholder="PT Contoh Sejahtera"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Nama PIC *</label>
                <input
                  name="picName"
                  required
                  defaultValue={batch.inhousePicName ?? ""}
                  placeholder="Budi Santoso (HR Manager)"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Email PIC (untuk Xendit &amp; Invoice) *</label>
                <input
                  name="picEmail"
                  type="email"
                  required
                  defaultValue={batch.inhousePicEmail ?? ""}
                  placeholder="finance@perusahaan.co.id"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>WhatsApp PIC</label>
                <input
                  name="picWa"
                  defaultValue={batch.inhousePicWa ?? ""}
                  placeholder="0812xxxxxxxx"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0, gridColumn: "1 / -1" }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Alamat Perusahaan (tampil di dokumen Invoice, opsional)</label>
                <input
                  name="companyAddress"
                  defaultValue={batch.offlineVenue ?? ""}
                  placeholder="Jl. Sudirman Kav. 10, Jakarta Selatan"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              {/* Pricing Mode */}
              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Skema Harga</label>
                <select
                  name="pricingMode"
                  value={pricingMode}
                  onChange={(e) => {
                    const next = e.target.value as "PACKAGE" | "PER_PERSON";
                    setPricingMode(next);
                    setPriceInput(next === "PACKAGE" ? "10000000" : "500000");
                  }}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                >
                  <option value="PACKAGE">Harga Paket Total (Lump Sum)</option>
                  <option value="PER_PERSON">Harga per Orang (× Jumlah Peserta)</option>
                </select>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Jumlah Peserta (Orang) *</label>
                <input
                  name="participantCount"
                  type="number"
                  min={1}
                  required
                  value={participantCount}
                  onChange={(e) => setParticipantCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                  {pricingMode === "PER_PERSON" ? "Harga per Peserta (Rp) *" : "Harga Paket Total (Rp) *"}
                </label>
                <input
                  name="priceInput"
                  inputMode="numeric"
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value.replace(/[^0-9]/g, ""))}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Diskon Corporate (Rp, opsional)</label>
                <input
                  name="discount"
                  inputMode="numeric"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value.replace(/[^0-9]/g, ""))}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Pajak / PPN (%)</label>
                <select
                  name="taxPercent"
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Number(e.target.value))}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                >
                  <option value={0}>Tanpa PPN (0%)</option>
                  <option value={11}>PPN 11%</option>
                  <option value={12}>PPN 12%</option>
                </select>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Jatuh Tempo Pembayaran *</label>
                <input
                  name="dueDate"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
                <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.35rem" }}>
                  {[7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDueDate(defaultDueDateStr(d))}
                      style={{
                        fontSize: "0.7rem",
                        padding: "0.15rem 0.5rem",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        background: "#fff",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      +{d} hari
                    </button>
                  ))}
                </div>
              </div>

              <div className="field" style={{ margin: 0 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>No. PO Perusahaan (opsional)</label>
                <input
                  name="poNumber"
                  placeholder="mis. PO/2026/HRD/042"
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>

              <div className="field" style={{ margin: 0, gridColumn: "1 / -1" }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 700 }}>Catatan Tambahan di Invoice (opsional)</label>
                <input
                  name="notes"
                  placeholder="mis. Termasuk modul digital, e-sertifikat resmi, dan sesi konsultasi 1 jam."
                  style={{ width: "100%", padding: "0.6rem 0.75rem", borderRadius: "var(--r-sm)", border: "1px solid var(--border)", background: "#fff" }}
                />
              </div>
            </div>

            {/* Live Invoice Summary */}
            <div
              style={{
                background: "#fff",
                border: "1px solid var(--border)",
                borderRadius: "var(--r-sm)",
                padding: "1rem 1.2rem",
                marginBottom: "1rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "1rem",
              }}
            >
              <div style={{ fontSize: "0.84rem", color: "var(--ink-soft)", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                <div>Subtotal ({participantCount} peserta): <strong>{rupiah(calcSubtotal)}</strong></div>
                {calcDiscount > 0 && <div style={{ color: "#15803d" }}>Diskon: -{rupiah(calcDiscount)}</div>}
                {calcTax > 0 && <div>PPN ({taxPercent}%): +{rupiah(calcTax)}</div>}
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--ink-faint)", textTransform: "uppercase" }}>
                  Total Tagihan Xendit
                </div>
                <div style={{ fontSize: "1.45rem", fontWeight: 900, color: "var(--purple)" }}>
                  {rupiah(calcTotal)}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.8rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", fontWeight: 600, cursor: "pointer" }}>
                <input type="checkbox" name="sendNow" defaultChecked />
                Langsung kirim link invoice ke WhatsApp &amp; Email PIC
              </label>

              <button type="submit" className="btn btn-purple" style={{ fontWeight: 700, padding: "0.65rem 1.4rem" }}>
                Terbitkan Invoice Xendit →
              </button>
            </div>
          </form>
        )}

        {/* List of Issued Invoices */}
        <div style={{ padding: "1.2rem 1.4rem" }}>
          {invoices.length === 0 ? (
            <div style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--ink-faint)" }}>
              Belum ada invoice yang diterbitkan untuk batch In-House ini. Klik <strong>+ Terbitkan Invoice Baru</strong> di atas.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {invoices.map((inv) => {
                const invoicePageUrl = `${baseUrl.replace(/\/+$/, "")}/invoice/inhouse/${inv.id}`;
                return (
                  <div
                    key={inv.id}
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: "var(--r-sm)",
                      padding: "1rem 1.15rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "1rem",
                      background: inv.status === "PAID" ? "#f0fdf4" : "#fff",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <strong style={{ fontFamily: "monospace", fontSize: "0.95rem" }}>{inv.invoiceNumber}</strong>
                        <span
                          className={`badge ${
                            inv.status === "PAID" ? "g" : inv.status === "PENDING" ? "y" : "dim"
                          }`}
                        >
                          {inv.status === "PAID" ? "✓ LUNAS" : inv.status === "PENDING" ? "⏳ MENUNGGU BAYAR" : inv.status}
                        </span>
                        {inv.poNumber && (
                          <span className="badge dim" style={{ fontSize: "0.7rem" }}>
                            PO: {inv.poNumber}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: "0.86rem", fontWeight: 700 }}>
                        {inv.companyName} · {inv.participantCount} Peserta ·{" "}
                        <span style={{ color: "var(--purple)" }}>{rupiah(inv.totalAmount)}</span>
                        {inv.taxPercent > 0 ? ` (termasuk PPN ${inv.taxPercent}%)` : ""}
                      </div>
                      <div className="adm-note" style={{ margin: 0 }}>
                        PIC: {inv.picName} ({inv.picEmail}{inv.picWa ? ` · ${inv.picWa}` : ""}) &middot; Jatuh tempo:{" "}
                        {new Date(inv.dueDate).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", alignItems: "center" }}>
                      <a href={invoicePageUrl} target="_blank" rel="noopener" className="btn btn-sm btn-purple" style={{ fontWeight: 700 }}>
                        Lihat Invoice
                      </a>
                      <a href={`/api/invoice/inhouse/${inv.id}/pdf`} className="btn btn-sm" style={{ fontWeight: 700 }}>
                        Unduh PDF
                      </a>
                      <button
                        type="button"
                        onClick={() => copyText(`inv-${inv.id}`, invoicePageUrl)}
                        className="btn btn-sm"
                      >
                        {copied === `inv-${inv.id}` ? "✓ Tersalin" : "📋 Salin Link Invoice"}
                      </button>
                      {inv.invoiceUrl && inv.status === "PENDING" && (
                        <a href={inv.invoiceUrl} target="_blank" rel="noopener" className="btn btn-sm">
                          💳 Xendit
                        </a>
                      )}
                      {inv.status === "PENDING" && (
                        <>
                          <form action={resendInhouseInvoiceAction}>
                            <input type="hidden" name="invoiceId" value={inv.id} />
                            <input type="hidden" name="programId" value={program.id} />
                            <input type="hidden" name="batchId" value={batch.id} />
                            <button type="submit" className="btn btn-sm">
                              📲 Kirim Ulang
                            </button>
                          </form>
                          <form action={markInhouseInvoicePaidAction}>
                            <input type="hidden" name="invoiceId" value={inv.id} />
                            <input type="hidden" name="programId" value={program.id} />
                            <input type="hidden" name="batchId" value={batch.id} />
                            <ConfirmButton
                              className="btn btn-sm"
                              style={{ background: "#16a34a", color: "#fff", border: "none", fontWeight: 700 }}
                              message={`Tandai invoice ${inv.invoiceNumber} (${rupiah(inv.totalAmount)}) sebagai LUNAS?`}
                            >
                              ✓ Tandai Lunas
                            </ConfirmButton>
                          </form>
                          <form action={cancelInhouseInvoiceAction}>
                            <input type="hidden" name="invoiceId" value={inv.id} />
                            <input type="hidden" name="programId" value={program.id} />
                            <input type="hidden" name="batchId" value={batch.id} />
                            <ConfirmButton
                              className="btn btn-sm btn-danger"
                              message={`Batalkan invoice ${inv.invoiceNumber}?`}
                            >
                              Batal
                            </ConfirmButton>
                          </form>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Section: Peserta yang Sudah Bergabung */}
      <div
        style={{
          background: "var(--white)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-md)",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: "1rem 1.4rem", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 800 }}>
            👥 Peserta Bergabung ({participants.length} / {batch.inhouseQuota})
          </h3>
          <span className="adm-note" style={{ margin: 0 }}>
            Status sertifikat batch: <strong>{batch.certPublished ? "Dirilis" : "Ditahan"}</strong>
          </span>
        </div>

        {participants.length === 0 ? (
          <div style={{ textAlign: "center", padding: "2rem 1rem", color: "var(--ink-faint)" }}>
            Belum ada peserta yang bergabung lewat QR / Link. Bagikan link atau QR Code di atas kepada peserta.
          </div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Nama Lengkap</th>
                  <th>Kontak</th>
                  <th>Instansi / Divisi</th>
                  <th>Status</th>
                  <th>Sertifikat</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td style={{ fontSize: "0.82rem" }}>
                      <div>{p.email}</div>
                      <div className="muted">{p.whatsapp}</div>
                    </td>
                    <td style={{ fontSize: "0.84rem" }}>{p.institution || "-"}</td>
                    <td>
                      <span className={`badge ${p.status === "PASSED" || p.status === "PAID" ? "g" : "dim"}`}>
                        {p.status}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem" }}>
                      {p.certNumber ? (
                        <a href={`/sertifikat/${p.certNumber}`} target="_blank" rel="noopener" style={{ color: "var(--purple)", fontWeight: 700 }}>
                          {p.certNumber}
                        </a>
                      ) : (
                        <span className="muted">Belum terbit</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

