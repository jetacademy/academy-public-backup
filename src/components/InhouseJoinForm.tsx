"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function InhouseJoinForm({
  token,
  companyName,
  isFull,
  isClosed,
}: {
  token: string;
  companyName: string;
  isFull: boolean;
  isClosed: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState("");
  const [waGroupLink, setWaGroupLink] = useState<string | null>(null);

  if (isClosed) {
    return (
      <div style={{ padding: "1.5rem", borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", textAlign: "center" }}>
        <strong>Pendaftaran Ditutup</strong>
        <p style={{ margin: "0.4rem 0 0", fontSize: "0.88rem" }}>
          Tautan pendaftaran untuk batch In-House ini sedang dinonaktifkan oleh admin.
        </p>
      </div>
    );
  }

  if (status === "done") {
    return (
      <div style={{ textAlign: "center", padding: "1rem 0" }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: "#dcfce7",
            color: "#166534",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.6rem",
            margin: "0 auto 1rem",
            fontWeight: 900,
          }}
        >
          ✓
        </div>
        <h3 style={{ margin: "0 0 0.4rem", fontSize: "1.2rem", fontWeight: 800 }}>Berhasil Bergabung!</h3>
        <p style={{ margin: "0 0 1.4rem", fontSize: "0.9rem", color: "#475569", lineHeight: 1.55 }}>
          Akun Anda sudah terdaftar sebagai peserta resmi <strong>{companyName}</strong>. Anda dapat langsung membuka Dashboard Belajar untuk materi dan e-sertifikat.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          <button
            type="button"
            onClick={() => router.push("/member")}
            style={{
              width: "100%",
              padding: "0.85rem 1.2rem",
              borderRadius: 10,
              border: "none",
              background: "#232176",
              color: "#fff",
              fontWeight: 800,
              fontSize: "0.95rem",
              cursor: "pointer",
            }}
          >
            Masuk ke Dashboard Belajar →
          </button>
          {waGroupLink && (
            <a
              href={waGroupLink}
              target="_blank"
              rel="noopener"
              style={{
                width: "100%",
                padding: "0.8rem 1.2rem",
                borderRadius: 10,
                border: "1px solid #16a34a",
                background: "#f0fdf4",
                color: "#166534",
                fontWeight: 700,
                fontSize: "0.9rem",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
            >
              💬 Gabung Grup WhatsApp Peserta
            </a>
          )}
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("loading");
    try {
      const res = await fetch("/api/inhouse/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name, email, whatsapp, division }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mendaftar. Periksa kembali data Anda.");
        setStatus("idle");
        return;
      }
      setWaGroupLink(data.waGroupLink || null);
      setStatus("done");
    } catch {
      setError("Koneksi bermasalah. Silakan coba lagi.");
      setStatus("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {isFull && (
        <div style={{ padding: "0.85rem 1rem", borderRadius: 10, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: "0.84rem" }}>
          Kuota peserta baru sudah penuh. Jika Anda <strong>sudah pernah mendaftar sebelumnya</strong>, masukkan nomor WhatsApp Anda untuk masuk kembali.
        </div>
      )}

      {error && (
        <div style={{ padding: "0.85rem 1rem", borderRadius: 10, background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontSize: "0.86rem", fontWeight: 600 }}>
          {error}
        </div>
      )}

      <div>
        <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.35rem", color: "#1e293b" }}>
          Nama Lengkap (untuk e-Sertifikat) *
        </label>
        <input
          type="text"
          required
          minLength={3}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama lengkap sesuai sertifikat"
          style={{ width: "100%", padding: "0.75rem 0.9rem", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: "0.95rem", boxSizing: "border-box" }}
        />
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.35rem", color: "#1e293b" }}>
          Email Aktif *
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nama@perusahaan.co.id"
          style={{ width: "100%", padding: "0.75rem 0.9rem", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: "0.95rem", boxSizing: "border-box" }}
        />
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.35rem", color: "#1e293b" }}>
          Nomor WhatsApp *
        </label>
        <input
          type="tel"
          required
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="0812xxxxxxxx"
          style={{ width: "100%", padding: "0.75rem 0.9rem", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: "0.95rem", boxSizing: "border-box" }}
        />
        <div style={{ fontSize: "0.76rem", color: "#64748b", marginTop: "0.25rem" }}>
          Notifikasi akses kelas &amp; e-sertifikat akan dikirim ke nomor ini.
        </div>
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.35rem", color: "#1e293b" }}>
          Divisi / Departemen (opsional)
        </label>
        <input
          type="text"
          value={division}
          onChange={(e) => setDivision(e.target.value)}
          placeholder="mis. Marketing, HRD, Operasional"
          style={{ width: "100%", padding: "0.75rem 0.9rem", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: "0.95rem", boxSizing: "border-box" }}
        />
      </div>

      <button
        type="submit"
        disabled={status === "loading"}
        style={{
          marginTop: "0.4rem",
          width: "100%",
          padding: "0.9rem 1.2rem",
          borderRadius: 10,
          border: "none",
          background: status === "loading" ? "#94a3b8" : "#0d9488",
          color: "#ffffff",
          fontWeight: 800,
          fontSize: "0.98rem",
          cursor: status === "loading" ? "not-allowed" : "pointer",
        }}
      >
        {status === "loading" ? "Memproses Pendaftaran..." : "Gabung ke Batch Pelatihan →"}
      </button>
    </form>
  );
}

