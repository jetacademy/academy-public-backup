import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { getMemberSession } from "@/lib/member-auth";
import { resolvePrivateLessonFile } from "@/lib/lms-files";

export const dynamic = "force-dynamic";

/**
 * GET /api/lms/file/:registrationId/:lessonId
 * Menyajikan PDF materi privat hanya untuk pemilik registrasi yang berhak.
 * Respons selalu `inline` + `no-store` supaya tidak bisa dijadikan tautan unduhan.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ registrationId: string; lessonId: string }> }
) {
  const { registrationId, lessonId } = await params;

  const session = await getMemberSession();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });

  const reg = await prisma.registration.findUnique({
    where: { id: registrationId },
    select: {
      email: true,
      whatsapp: true,
      status: true,
      programId: true,
      program: { select: { price: true, certPrice: true } },
    },
  });
  if (!reg || (reg.email !== session && reg.whatsapp !== session)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { fileUrl: true, isPreview: true, module: { select: { programId: true } } },
  });
  if (!lesson || lesson.module.programId !== reg.programId) {
    return new NextResponse("Not Found", { status: 404 });
  }

  // Gerbang akses sama dengan halaman LMS.
  const paid = reg.status === "PAID" || reg.status === "PASSED";
  const lockedByPrice = reg.program.price > 0 && !paid && !lesson.isPreview;
  const lockedByCert = reg.program.price === 0 && reg.program.certPrice > 0 && !paid;
  if (lockedByPrice || lockedByCert) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const filePath = resolvePrivateLessonFile(lesson.fileUrl ?? "");
  if (!filePath) return new NextResponse("Not Found", { status: 404 });

  let buffer: Buffer;
  try {
    // ponytail: baca utuh ke memori (buku ±9 MB) — pindah ke streaming bila buku >50 MB
    buffer = await readFile(/* turbopackIgnore: true */ filePath);
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.length),
      "Content-Disposition": 'inline; filename="materi.pdf"',
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
