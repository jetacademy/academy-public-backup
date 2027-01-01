// Format tanggal & rupiah gaya Indonesia

/** Ubah string datetime-local (Y-m-dTH:M dari form, yang dianggap UTC oleh JS) ke Date WIB.
 *  Input datetime-local tanpa timezone → di-parse JS sebagai UTC.
 *  Kita tambah +07:00 agar interpretasinya benar sebagai WIB. */
export function parseWIB(s: string): Date {
  // Hapus spasi, pastikan format YYYY-MM-DDTHH:MM
  const clean = s.trim();
  if (!clean) return new Date(NaN);
  // Jika belum ada timezone info, anggap WIB
  if (!/[+-]\d{2}:\d{2}$|Z$/i.test(clean)) {
    return new Date(clean + "+07:00");
  }
  return new Date(clean);
}

/** Format Date (UTC dari DB) → string untuk input datetime-local WIB.
 *  getHours/getMinutes mengembalikan waktu lokal server.
 *  Untuk konsistensi, paksa hitung manual sebagai UTC+7. */
export function toWIBInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  // Konversi UTC → WIB secara eksplisit
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return `${wib.getUTCFullYear()}-${p(wib.getUTCMonth() + 1)}-${p(wib.getUTCDate())}T${p(wib.getUTCHours())}:${p(wib.getUTCMinutes())}`;
}

export function formatJadwal(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d).replace(/\./g, ":") + " WIB";
}

export function formatHari(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

// Hari + tanggal singkat, mis. "Kamis, 30 Jul" — dipakai di tempat yang
// perlu menunjukkan tanggal batch terdekat secara jelas (bukan cuma nama hari).
export function formatHariTanggal(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export function formatJam(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d).replace(/\./g, ":") + " WIB";
}

export function rupiah(n: number): string {
  return "Rp " + n.toLocaleString("id-ID");
}

/** Harga 0 di Program = gratis hanya untuk WEBINAR; tipe lain harga 0 = belum diumumkan. */
export function isFreeProgram(p: { price: number; type: string }): boolean {
  return p.price === 0 && p.type === "WEBINAR";
}

export const PRICE_PENDING = "Harga menyusul";

export function getDaysLeft(scheduleAt: Date): number {
  const diff = (new Date(scheduleAt).getTime() - Date.now()) / 86_400_000;
  return diff < 1 && diff > -0.5 ? 0 : Math.max(0, Math.ceil(diff));
}

export function formatDaysLeftLabel(d: Date | string): string {
  const target = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(target.getTime())) return "";
  const diffDays = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Hari ini";
  if (diffDays === 1) return "Besok";
  return `${diffDays} hari lagi`;
}

export function formatInvoiceDate(d: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** Hitung selisih hari kalender WIB antara hari ini dan tanggal jatuh tempo invoice. */
export function getInvoiceDueNote(
  dueDate: Date,
  now: Date = new Date()
): { label: string; isOverdue: boolean; daysDiff: number } {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const dueDay = Math.floor((dueDate.getTime() + wibOffsetMs) / 86_400_000);
  const nowDay = Math.floor((now.getTime() + wibOffsetMs) / 86_400_000);
  const daysDiff = dueDay - nowDay;

  if (daysDiff < 0) {
    return {
      label: `Lewat jatuh tempo ${Math.abs(daysDiff)} hari`,
      isOverdue: true,
      daysDiff,
    };
  }
  if (daysDiff === 0) {
    return { label: "Jatuh tempo hari ini", isOverdue: false, daysDiff: 0 };
  }
  return {
    label: `Bayar dalam ${daysDiff} hari`,
    isOverdue: false,
    daysDiff,
  };
}

const TERBILANG_SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function terbilangInt(n: number): string {
  if (n < 12) return TERBILANG_SATUAN[n];
  if (n < 20) return `${terbilangInt(n - 10)} belas`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return rem ? `${TERBILANG_SATUAN[tens]} puluh ${terbilangInt(rem)}` : `${TERBILANG_SATUAN[tens]} puluh`;
  }
  if (n < 200) {
    const rem = n - 100;
    return rem ? `seratus ${terbilangInt(rem)}` : "seratus";
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    return rem ? `${TERBILANG_SATUAN[hundreds]} ratus ${terbilangInt(rem)}` : `${TERBILANG_SATUAN[hundreds]} ratus`;
  }
  if (n < 2000) {
    const rem = n - 1000;
    return rem ? `seribu ${terbilangInt(rem)}` : "seribu";
  }
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const rem = n % 1000;
    return rem ? `${terbilangInt(thousands)} ribu ${terbilangInt(rem)}` : `${terbilangInt(thousands)} ribu`;
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rem = n % 1_000_000;
    return rem ? `${terbilangInt(millions)} juta ${terbilangInt(rem)}` : `${terbilangInt(millions)} juta`;
  }
  if (n < 1_000_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000);
    const rem = n % 1_000_000_000;
    return rem ? `${terbilangInt(billions)} miliar ${terbilangInt(rem)}` : `${terbilangInt(billions)} miliar`;
  }
  const trillions = Math.floor(n / 1_000_000_000_000);
  const rem = n % 1_000_000_000_000;
  return rem ? `${terbilangInt(trillions)} triliun ${terbilangInt(rem)}` : `${terbilangInt(trillions)} triliun`;
}

/** Konversi nominal rupiah ke teks terbilang bahasa Indonesia dengan huruf kapital di awal. */
export function terbilangRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  const words = safe === 0 ? "nol" : terbilangInt(safe).replace(/\s+/g, " ").trim();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} rupiah`;
}


