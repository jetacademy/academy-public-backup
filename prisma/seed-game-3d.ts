/**
 * Seed: Bikin Game 3D (pelatihan, waiting list) + Ebook Membangun Game 3D.
 *
 * Jalankan:
 *   npx tsx prisma/seed-game-3d.ts   (harga default: 49.000, coret 149.000)
 *
 * Harga ebook ada di halaman /webadmin (default 49.000, coret 149.000).
 */
import { PrismaClient } from "@prisma/client";
import { GAME3D_SLUG, EBOOK_GAME3D_SLUG, ebookDeliverables } from "../src/lib/game3d";

const prisma = new PrismaClient();

const bookPrice = Number(process.env.EBOOK_PRICE || 49000);
const bookPriceOld = Number(process.env.EBOOK_PRICE_OLD || 149000) || null;

/** Jadwal pelatihan = 3 bulan dari sekarang (batch 1 menyusul). */
const schedulePlaceholder = () => new Date(Date.now() + 90 * 24 * 3600 * 1000);

async function upsertProgram(slug: string, data: Record<string, unknown>) {
  const old = await prisma.program.findUnique({ where: { slug } });
  if (old) {
    await prisma.programBatch.deleteMany({ where: { programId: old.id } });
    await prisma.program.delete({ where: { id: old.id } });
  }
  const p = await prisma.program.create({ data: { slug, ...data } as never });
  console.log(`✓ ${slug} (ID: ${p.id})`);
  return p;
}

async function main() {
  console.log("=== SEED: Bikin Game 3D + Ebook ===");

  await prisma.category.upsert({
    where: { slug: "game-3d" },
    create: { slug: "game-3d", name: "Game 3D & AI", isFeatured: true },
    update: {},
  });
  const category = await prisma.category.findUnique({ where: { slug: "game-3d" } });

  await upsertProgram(GAME3D_SLUG, {
    type: "WORKSHOP",
    title: "Bikin Game 3D dari Peta Kota Asli",
    tagline: "Peta Bekasi jadi dunia, dijalankan di browser — tanpa mengetik kode.",
    description:
      "Pelatihan membangun game 3D dunia terbuka dari peta OpenStreetMap: model dirapikan di Blender, lalu dijalankan dengan Three.js. Claude yang menulis kode, kamu yang mengarahkan. Batch 1 sedang disiapkan.",
    emoji: "🎮",
    imageUrl: "/api/uploads/1786200000-cover-program-game3d.webp",
    mentorName: "Tim Jetschool Academy",
    mentorBio: "Tim yang membangun proyek Jelajah Bekasi dan menulis panduannya.",
    materi: [
      "Menarik peta OpenStreetMap jadi data dunia yang bisa dimainkan",
      "Membuat model 3D dengan Tripo, merapikannya di Blender",
      "Merakit game dengan Three.js: kamera, karakter, kontrol",
      "Mengisi kota, detail lingkungan, suara, dan rilis ringan di HP",
    ],
    deliverables: [
      { label: "Sesi live dengan instruktur + tanya jawab saat praktik", value: 0 },
      { label: "Berkas proyek Jelajah Bekasi (peta, model, kode)", value: 0 },
      { label: "Rekaman sesi + e-sertifikat", value: 0 },
    ],
    guarantee: null,
    scheduleAt: schedulePlaceholder(),
    durationLabel: "Batch 1 — jadwal menyusul",
    price: 0,
    priceOld: null,
    certPrice: 0,
    seatsLeft: null,
    passingScore: 70,
    isActive: true,
    isFeatured: true,
    categoryId: category?.id ?? null,
  });

  const ebookProgram = await upsertProgram(EBOOK_GAME3D_SLUG, {
    type: "KELAS",
    title: "Ebook: Membangun Game 3D dengan Claude, Blender, dan Three.js",
    tagline: "98 halaman, 17 bab, prompt siap salin — mulai hari ini tanpa menunggu batch.",
    description:
      "Panduan lengkap dari peta OpenStreetMap sampai game jalan di browser, ditulis dari dokumen kerja proyek Jelajah Bekasi.",
    emoji: "📘",
    imageUrl: "/game3d/cover.png",
    mentorName: "Tim Jetschool Academy",
    mentorBio: "Tim yang membangun proyek Jelajah Bekasi dan menulis panduannya.",
    materi: ebookDeliverables,
    deliverables: ebookDeliverables.map((label) => ({ label, value: 0 })),
    guarantee: null,
    scheduleAt: new Date(),
    durationLabel: "Akses seumur hidup",
    price: bookPrice,
    priceOld: bookPriceOld,
    certPrice: 0,
    seatsLeft: null,
    isActive: true,
    isFeatured: false,
    categoryId: category?.id ?? null,
  });

  // Modul LMS ebook: satu bab buku, dibaca di LMS lewat pembaca anti-unduh.
  const ebookModuleExists = await prisma.lmsModule.findFirst({
    where: { programId: ebookProgram.id, title: "Buku Lengkap — 98 Halaman" },
    select: { id: true },
  });
  if (!ebookModuleExists) await prisma.lmsModule.create({
    data: {
      programId: ebookProgram.id,
      title: "Buku Lengkap — 98 Halaman",
      order: 0,
      lessons: {
        create: [
          {
            title: "Membangun Game 3D dengan Claude, Blender, dan Three.js",
            type: "PDF",
            fileUrl: "private:buku-membangun-game-3d.pdf",
            duration: "98 halaman",
            allowDownload: false,
            isPreview: false,
            order: 0,
          },
        ],
      },
    },
  });
  console.log("  + modul LMS + materi PDF privat (anti-unduh)");

  console.log("\n=== SELESAI ===");
  console.log("  /program/game-3d");
  console.log(`  /program/${EBOOK_GAME3D_SLUG} — Rp ${bookPrice.toLocaleString("id-ID")}`);
}

main()
  .catch((e) => {
    console.error("❌ Gagal:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
