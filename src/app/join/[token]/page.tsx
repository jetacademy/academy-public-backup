import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatJadwal } from "@/lib/format";
import InhouseJoinForm from "@/components/InhouseJoinForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const batch = await prisma.programBatch.findUnique({
    where: { inhouseInviteToken: token },
    include: { program: { select: { title: true } } },
  });
  if (!batch || batch.batchType !== "INHOUSE") {
    return { title: "Undangan Tidak Ditemukan" };
  }
  return {
    title: `Gabung In-House: ${batch.program.title} — ${batch.inhouseCompany || "Jetschool Academy"}`,
    robots: { index: false, follow: false },
  };
}

export default async function InhouseJoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const batch = await prisma.programBatch.findUnique({
    where: { inhouseInviteToken: token },
    include: {
      program: { select: { title: true, durationLabel: true, mentorName: true } },
      _count: { select: { registrations: true } },
    },
  });

  if (!batch || batch.batchType !== "INHOUSE") {
    notFound();
  }

  const companyName = batch.inhouseCompany || batch.name || "Peserta In-House";
  const maxQuota = batch.inhouseQuota ?? batch.seatsLeft ?? 50;
  const joinedCount = batch._count.registrations;
  const remaining = Math.max(0, maxQuota - joinedCount);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f0fdfa 0%, #f8fafc 45%, #f1f5f9 100%)",
        padding: "2rem 1rem 4rem",
        fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        {/* Brand Top */}
        <div style={{ textAlign: "center", marginBottom: "1.4rem" }}>
          <div style={{ fontWeight: 900, fontSize: "1.1rem", color: "#232176", letterSpacing: "-0.02em" }}>
            JETSCHOOL ACADEMY
          </div>
          <div
            style={{
              display: "inline-block",
              marginTop: "0.45rem",
              padding: "0.28rem 0.85rem",
              borderRadius: 99,
              background: "rgba(13, 148, 136, 0.12)",
              color: "#0f766e",
              fontSize: "0.75rem",
              fontWeight: 800,
              letterSpacing: "0.05em",
            }}
          >
            UNDANGAN KHUSUS IN-HOUSE TRAINING
          </div>
        </div>

        {/* Main Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 18,
            border: "1px solid #e2e8f0",
            boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
            overflow: "hidden",
          }}
        >
          {/* Batch Info Banner */}
          <div style={{ background: "#232176", color: "#ffffff", padding: "1.5rem 1.6rem" }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 700, opacity: 0.85, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              {companyName}
            </div>
            <h1 style={{ margin: "0.35rem 0 0.75rem", fontSize: "1.3rem", fontWeight: 900, lineHeight: 1.3 }}>
              {batch.program.title}
            </h1>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.86rem", opacity: 0.92 }}>
              <div>📅 {formatJadwal(batch.scheduleAt)}</div>
              {batch.hasOffline && batch.offlineVenue && <div>📍 {batch.offlineVenue}</div>}
              {!batch.hasOffline && <div>💻 Sesi Online Private</div>}
              <div>
                👥 Kuota tersisa: <strong>{remaining}</strong> dari {maxQuota} peserta
              </div>
            </div>
          </div>

          {/* Join Form */}
          <div style={{ padding: "1.6rem" }}>
            <p style={{ margin: "0 0 1.2rem", fontSize: "0.88rem", color: "#475569", lineHeight: 1.5 }}>
              Lengkapi data diri Anda di bawah ini untuk mendapatkan akses materi pelatihan dan penerbitan e-sertifikat resmi.
            </p>
            <InhouseJoinForm
              token={token}
              companyName={companyName}
              isFull={remaining <= 0}
              isClosed={!batch.isActive}
            />
          </div>
        </div>

        <p style={{ textAlign: "center", fontSize: "0.78rem", color: "#64748b", marginTop: "1.2rem" }}>
          Tautan ini bersifat privat khusus peserta {companyName}.
        </p>
      </div>
    </div>
  );
}

