import { basename, join } from "path";

/**
 * Materi privat (buku/PDF berbayar) TIDAK disimpan di public/, melainkan di
 * folder repo `private/books/`. Lesson.fileUrl memakai skema "private:<nama>.pdf"
 * sehingga satu-satunya jalan mengambil file adalah /api/lms/file/<registrationId>/<lessonId>
 * (cek sesi member + kepemilikan registrasi + gerbang bayar).
 */
export const PRIVATE_FILE_PREFIX = "private:";

export function isPrivateLessonFile(fileUrl: string | null | undefined): boolean {
  return !!fileUrl && fileUrl.startsWith(PRIVATE_FILE_PREFIX);
}

/** Path absolut file privat, atau null bila nama file tidak valid (anti path traversal). */
export function resolvePrivateLessonFile(fileUrl: string): string | null {
  if (!isPrivateLessonFile(fileUrl)) return null;
  const name = fileUrl.slice(PRIVATE_FILE_PREFIX.length);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/.test(name)) return null;
  return join(process.cwd(), "private", "books", basename(name));
}
