const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

(async () => {
  const prog = await prisma.program.findUnique({ where: { slug: "ebook-membangun-game-3d" } });
  if (!prog) throw new Error("program ebook tidak ada");
  const existing = await prisma.lmsModule.findFirst({
    where: { programId: prog.id, title: "Buku Lengkap — 98 Halaman" },
  });
  if (existing) {
    console.log("modul sudah ada:", existing.id);
    return;
  }
  const mod = await prisma.lmsModule.create({
    data: {
      programId: prog.id,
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
    include: { lessons: true },
  });
  console.log("OK modul:", mod.id, "lesson:", mod.lessons[0].id, mod.lessons[0].fileUrl);
})().catch((e) => { console.error(e); process.exit(1); });
