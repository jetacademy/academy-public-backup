/**
 * Seed: Bikin Game 3D (pelatihan, waiting list) + Ebook Membangun Game 3D.
 *
 * Jalankan:
 *   EBOOK_PRICE=149000 EBOOK_PRICE_OLD=249000 npx tsx prisma/seed-game-3d.ts
 *
 * Harga ebook wajib dari env — tidak dikarang di sini.
 */
import { PrismaClient } from "@prisma/client";
import { GAME3D_SLUG, EBOOK_GAME3D_SLUG, ebookDeliverables } from "../src/lib/game3d";

const prisma = new PrismaClient();

const bookPrice = Number(process.env.EBOOK_PRICE || 0);
if (!bookPrice) {
  console.error("EBOOK_PRICE belum diset. Contoh: EBOOK_PRICE=149000 EBOOK_PRICE_OLD=249000 npx tsx prisma/seed-game-3d.ts");
  process.exit(1);
}
const bookPriceOld = Number(process.env.EBOOK_PRICE_OLD || 0) || null;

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
    imageUrl: "/game3d/stadion.webp",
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

  await upsertProgram(EBOOK_GAME3D_SLUG, {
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
