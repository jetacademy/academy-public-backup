import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import sharp from "sharp";
import { INVOICE_ISSUER, type InhouseInvoiceViewModel } from "@/lib/invoice-company";

// A4 Portrait in PDF points (1 pt = 1/72 inch)
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

// Executive Editorial Palette (matches web invoice stylesheet)
const C = {
  ink: rgb(17 / 255, 19 / 255, 34 / 255),          // #111322
  inkSoft: rgb(75 / 255, 82 / 255, 99 / 255),      // #4B5263
  inkMuted: rgb(123 / 255, 130 / 255, 150 / 255),  // #7B8296
  navy: rgb(27 / 255, 26 / 255, 85 / 255),         // #1B1A55
  gold: rgb(200 / 255, 146 / 255, 46 / 255),       // #C8922E
  goldDark: rgb(146 / 255, 99 / 255, 21 / 255),    // #926315
  line: rgb(228 / 255, 231 / 255, 240 / 255),      // #E4E7F0
  lineLight: rgb(238 / 255, 240 / 255, 246 / 255), // #EEF0F6
  surface: rgb(247 / 255, 248 / 255, 252 / 255),   // #F7F8FC
  surfaceHead: rgb(246 / 255, 247 / 255, 250 / 255),
  surfaceWarm: rgb(250 / 255, 249 / 255, 246 / 255),
  warmBorder: rgb(234 / 255, 230 / 255, 220 / 255),
  white: rgb(1, 1, 1),
  // Semantic status colors
  amberBg: rgb(255 / 255, 251 / 255, 235 / 255),
  amberBorder: rgb(253 / 255, 230 / 255, 138 / 255),
  amberText: rgb(146 / 255, 64 / 255, 14 / 255),
  amberDot: rgb(217 / 255, 119 / 255, 6 / 255),
  greenBg: rgb(236 / 255, 253 / 255, 245 / 255),
  greenBorder: rgb(167 / 255, 243 / 255, 208 / 255),
  greenText: rgb(6 / 255, 95 / 255, 70 / 255),
  greenDot: rgb(16 / 255, 185 / 255, 129 / 255),
  redBg: rgb(254 / 255, 242 / 255, 242 / 255),
  redBorder: rgb(254 / 255, 202 / 255, 202 / 255),
  redText: rgb(153 / 255, 27 / 255, 27 / 255),
  redDot: rgb(220 / 255, 38 / 255, 38 / 255),
};

/**
 * Standard PDF Type-1 fonts use WinAnsi encoding. Sanitize any exotic Unicode
 * characters (e.g. emojis, curly arrows, unsupported glyphs) so pdf-lib never
 * throws during text measurement or drawing.
 */
function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, "-")
    .replace(/\u2014/g, " - ")
    .replace(/\u2022/g, "\u00B7")
    .replace(/\u2192/g, "->")
    .replace(/\u2713|\u2714/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizeWinAnsi(text);
  if (!safe) return [];
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(" ").filter(Boolean);
    if (words.length === 0) continue;
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Break overly long unbroken tokens (e.g. long email/URL)
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function drawTrackedText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  tracking: number,
  color: ReturnType<typeof rgb>,
  align: "left" | "right" | "center" = "left"
): number {
  const safe = sanitizeWinAnsi(text);
  const chars = [...safe];
  let totalW = 0;
  for (let i = 0; i < chars.length; i++) {
    totalW += font.widthOfTextAtSize(chars[i], size);
    if (i < chars.length - 1) totalW += tracking;
  }

  let cursorX = x;
  if (align === "right") cursorX = x - totalW;
  else if (align === "center") cursorX = x - totalW / 2;

  for (let i = 0; i < chars.length; i++) {
    page.drawText(chars[i], { x: cursorX, y, size, font, color });
    cursorX += font.widthOfTextAtSize(chars[i], size) + tracking;
  }
  return totalW;
}

async function tryEmbedPublicPng(doc: PDFDocument, publicRelPath: string): Promise<PDFImage | null> {
  try {
    const cleanRel = publicRelPath.replace(/^\/+/, "");
    const absPath = path.join(process.cwd(), "public", cleanRel);
    const raw = await readFile(absPath);
    // Normalize through sharp so any PNG/WebP/JPEG variant embeds cleanly in pdf-lib
    const pngBytes = await sharp(raw).png().toBuffer();
    return await doc.embedPng(pngBytes);
  } catch {
    return null;
  }
}

export async function generateInhouseInvoicePdf(vm: InhouseInvoiceViewModel): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${vm.invoiceNumber} — ${vm.companyName}`);
  doc.setAuthor(INVOICE_ISSUER.legalName);
  doc.setSubject(`Invoice In-House Training ${vm.invoiceNumber}`);
  doc.setCreator("Jetschool Academy Billing System");

  const page = doc.addPage([PAGE_W, PAGE_H]);

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const fontMonoBold = await doc.embedFont(StandardFonts.CourierBold);

  // Load visual assets in parallel
  const [logoImg, signatureImg, qrPngBuf] = await Promise.all([
    tryEmbedPublicPng(doc, INVOICE_ISSUER.logoPath),
    tryEmbedPublicPng(doc, INVOICE_ISSUER.signaturePath),
    QRCode.toBuffer(vm.qrTargetUrl, {
      type: "png",
      width: 220,
      margin: 1,
      color: { dark: "#111322", light: "#FFFFFF" },
    }).catch(() => null),
  ]);
  const qrImg = qrPngBuf ? await doc.embedPng(qrPngBuf) : null;

  // =========================================================================
  // 1. TOP DUAL-TONE ARCHITECTURAL ACCENT BAR
  // =========================================================================
  const barH = 5;
  const navyW = PAGE_W * 0.78;
  page.drawRectangle({ x: 0, y: PAGE_H - barH, width: navyW, height: barH, color: C.navy });
  page.drawRectangle({ x: navyW, y: PAGE_H - barH, width: PAGE_W - navyW, height: barH, color: C.gold });

  // =========================================================================
  // 2. EXECUTIVE LETTERHEAD (LEFT: BRAND & LEGAL INFO, RIGHT: INVOICE TITLE)
  // =========================================================================
  const headerTopY = PAGE_H - 36;
  let brandTextX = MARGIN;

  if (logoImg) {
    const logoH = 44;
    const logoW = (logoImg.width / logoImg.height) * logoH;
    page.drawImage(logoImg, {
      x: MARGIN,
      y: headerTopY - logoH + 2,
      width: logoW,
      height: logoH,
    });
    const divX = MARGIN + logoW + 12;
    page.drawLine({
      start: { x: divX, y: headerTopY - logoH + 4 },
      end: { x: divX, y: headerTopY },
      thickness: 0.9,
      color: C.line,
    });
    brandTextX = divX + 12;
  }

  // Brand lockup
  const brandMainW = drawTrackedText(
    page,
    INVOICE_ISSUER.brandMain,
    brandTextX,
    headerTopY - 10,
    fontBold,
    12.5,
    1.1,
    C.ink
  );
  drawTrackedText(
    page,
    INVOICE_ISSUER.brandSub,
    brandTextX + brandMainW + 5,
    headerTopY - 10,
    fontRegular,
    12.5,
    1.2,
    C.inkSoft
  );

  page.drawText(sanitizeWinAnsi(INVOICE_ISSUER.legalName), {
    x: brandTextX,
    y: headerTopY - 23.5,
    size: 8.5,
    font: fontBold,
    color: C.ink,
  });
  page.drawText(sanitizeWinAnsi(INVOICE_ISSUER.address), {
    x: brandTextX,
    y: headerTopY - 34.5,
    size: 7.7,
    font: fontRegular,
    color: C.inkSoft,
  });
  page.drawText(
    sanitizeWinAnsi(`${INVOICE_ISSUER.email}  \u00B7  ${INVOICE_ISSUER.whatsapp}  \u00B7  ${INVOICE_ISSUER.website}`),
    {
      x: brandTextX,
      y: headerTopY - 45,
      size: 7.5,
      font: fontRegular,
      color: C.inkMuted,
    }
  );

  // Right side: Eyebrow + INVOICE + Number + Status Badge
  const rightX = PAGE_W - MARGIN;
  drawTrackedText(
    page,
    "CORPORATE TRAINING INVOICE",
    rightX,
    headerTopY - 2,
    fontBold,
    6.6,
    1.1,
    C.goldDark,
    "right"
  );
  drawTrackedText(page, "INVOICE", rightX, headerTopY - 25, fontBold, 22, 2.2, C.ink, "right");

  const invNumSafe = sanitizeWinAnsi(vm.invoiceNumber);
  const invNumW = fontMonoBold.widthOfTextAtSize(invNumSafe, 9.4);
  page.drawText(invNumSafe, {
    x: rightX - invNumW,
    y: headerTopY - 39.5,
    size: 9.4,
    font: fontMonoBold,
    color: C.navy,
  });

  // Status badge pill
  const statusBg = vm.isPaid ? C.greenBg : vm.isExpired ? C.redBg : C.amberBg;
  const statusBorder = vm.isPaid ? C.greenBorder : vm.isExpired ? C.redBorder : C.amberBorder;
  const statusTextCol = vm.isPaid ? C.greenText : vm.isExpired ? C.redText : C.amberText;
  const statusDotCol = vm.isPaid ? C.greenDot : vm.isExpired ? C.redDot : C.amberDot;

  const badgeLabel = sanitizeWinAnsi(vm.isPaid ? "LUNAS \u00B7 TERVERIFIKASI" : vm.statusLabel);
  const badgeFontSize = 6.8;
  const badgeTracking = 0.6;
  const badgeTextW =
    [...badgeLabel].reduce((acc, ch) => acc + fontBold.widthOfTextAtSize(ch, badgeFontSize), 0) +
    Math.max(0, badgeLabel.length - 1) * badgeTracking;
  const badgeW = badgeTextW + 24;
  const badgeH = 16.5;
  const badgeX = rightX - badgeW;
  const badgeY = headerTopY - 62.5;

  page.drawRectangle({
    x: badgeX,
    y: badgeY,
    width: badgeW,
    height: badgeH,
    color: statusBg,
    borderColor: statusBorder,
    borderWidth: 0.75,
  });
  page.drawCircle({
    x: badgeX + 9,
    y: badgeY + badgeH / 2,
    size: 2.3,
    color: statusDotCol,
  });
  drawTrackedText(
    page,
    badgeLabel,
    badgeX + 15.5,
    badgeY + 5.7,
    fontBold,
    badgeFontSize,
    badgeTracking,
    statusTextCol
  );

  // Structural hairline below letterhead
  const headerBottomY = headerTopY - 78;
  page.drawLine({
    start: { x: MARGIN, y: headerBottomY },
    end: { x: PAGE_W - MARGIN, y: headerBottomY },
    thickness: 1.5,
    color: C.ink,
  });

  // =========================================================================
  // 3. TWO-COLUMN METADATA BAND (BILL TO + DATES & AMOUNT SUMMARY)
  // =========================================================================
  const metaTopY = headerBottomY - 20;
  const leftColW = 268;
  const rightColX = MARGIN + 292;
  const rightColW = CONTENT_W - 292;

  // --- Left: Bill To ---
  drawTrackedText(page, "DITAGIHKAN KEPADA", MARGIN, metaTopY, fontBold, 6.8, 1.0, C.inkMuted);

  let leftY = metaTopY - 16;
  const companyLines = wrapText(vm.companyName, fontBold, 11.2, leftColW);
  for (const line of companyLines) {
    page.drawText(line, { x: MARGIN, y: leftY, size: 11.2, font: fontBold, color: C.ink });
    leftY -= 14.5;
  }

  if (vm.companyAddress) {
    leftY -= 1;
    const addrLines = wrapText(vm.companyAddress, fontRegular, 8.2, leftColW);
    for (const line of addrLines) {
      page.drawText(line, { x: MARGIN, y: leftY, size: 8.2, font: fontRegular, color: C.inkSoft });
      leftY -= 11.8;
    }
  }

  leftY -= 6;
  const picRows: Array<[string, string, boolean]> = [
    ["UP / PIC", vm.picName, true],
    ["Email", vm.picEmail, false],
  ];
  if (vm.picWa) picRows.push(["WhatsApp", vm.picWa, false]);

  for (const [label, val, boldVal] of picRows) {
    page.drawText(label, { x: MARGIN, y: leftY, size: 7.8, font: fontRegular, color: C.inkMuted });
    const valLines = wrapText(val, boldVal ? fontBold : fontRegular, 8.1, leftColW - 52);
    for (let i = 0; i < valLines.length; i++) {
      page.drawText(valLines[i], {
        x: MARGIN + 52,
        y: leftY - i * 11,
        size: 8.1,
        font: boldVal ? fontBold : fontRegular,
        color: boldVal ? C.ink : C.inkSoft,
      });
    }
    leftY -= Math.max(1, valLines.length) * 11.5 + 1.5;
  }

  // --- Right: Dates & Highlighted Total ---
  let rightY = metaTopY;
  const metaRows: Array<{ label: string; value: string; color?: ReturnType<typeof rgb> }> = [
    { label: "Tanggal Terbit", value: vm.issuedDateFormatted },
    {
      label: "Jatuh Tempo",
      value: vm.dueDateFormatted,
      color: vm.isPaid ? C.greenText : vm.dueNote?.isOverdue ? C.redText : C.amberText,
    },
  ];
  if (vm.poNumber) metaRows.push({ label: "No. PO Klien", value: vm.poNumber });
  if (vm.paidDateFormatted) {
    metaRows.push({ label: "Tanggal Lunas", value: vm.paidDateFormatted, color: C.greenText });
  }

  for (let i = 0; i < metaRows.length; i++) {
    const row = metaRows[i];
    page.drawText(row.label, {
      x: rightColX,
      y: rightY,
      size: 8,
      font: fontRegular,
      color: C.inkMuted,
    });
    const safeVal = sanitizeWinAnsi(row.value);
    const valW = fontBold.widthOfTextAtSize(safeVal, 8.2);
    page.drawText(safeVal, {
      x: rightColX + rightColW - valW,
      y: rightY,
      size: 8.2,
      font: fontBold,
      color: row.color ?? C.ink,
    });

    if (i < metaRows.length - 1) {
      page.drawLine({
        start: { x: rightColX, y: rightY - 5.5 },
        end: { x: rightColX + rightColW, y: rightY - 5.5 },
        thickness: 0.5,
        color: C.lineLight,
      });
    }
    rightY -= 16.5;
  }

  // Executive Total Tagihan Callout Strip
  const boxH = 46;
  const boxY = rightY - boxH + 8;
  page.drawRectangle({
    x: rightColX,
    y: boxY,
    width: rightColW,
    height: boxH,
    color: C.surface,
    borderColor: C.line,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: rightColX,
    y: boxY,
    width: 3,
    height: boxH,
    color: C.navy,
  });

  drawTrackedText(page, "TOTAL TAGIHAN", rightColX + 12, boxY + boxH - 13.5, fontBold, 6.6, 0.9, C.inkMuted);
  if (vm.dueNote) {
    const dueLabel = sanitizeWinAnsi(vm.dueNote.label);
    const dueW = fontBold.widthOfTextAtSize(dueLabel, 6.8);
    page.drawText(dueLabel, {
      x: rightColX + rightColW - 10 - dueW,
      y: boxY + boxH - 13.5,
      size: 6.8,
      font: fontBold,
      color: vm.dueNote.isOverdue ? C.redText : C.amberText,
    });
  } else if (vm.isPaid) {
    const paidTag = "Lunas";
    const paidW = fontBold.widthOfTextAtSize(paidTag, 7);
    page.drawText(paidTag, {
      x: rightColX + rightColW - 10 - paidW,
      y: boxY + boxH - 13.5,
      size: 7,
      font: fontBold,
      color: C.greenText,
    });
  }

  page.drawText(sanitizeWinAnsi(vm.totalFormatted), {
    x: rightColX + 12,
    y: boxY + 11.5,
    size: 14.5,
    font: fontBold,
    color: C.navy,
  });

  const metaBottomY = Math.min(leftY, boxY) - 14;

  // =========================================================================
  // 4. ITEMIZED ACCOUNTING TABLE
  // =========================================================================
  const tableTopY = metaBottomY;
  const headH = 24;
  const col1X = MARGIN + 8;
  const col1W = 266;
  const col2CenterX = MARGIN + 316;
  const col3RightX = MARGIN + 416;
  const col4RightX = PAGE_W - MARGIN - 8;

  // Top heavy line + header fill
  page.drawRectangle({
    x: MARGIN,
    y: tableTopY - headH,
    width: CONTENT_W,
    height: headH,
    color: C.surfaceHead,
  });
  page.drawLine({
    start: { x: MARGIN, y: tableTopY },
    end: { x: PAGE_W - MARGIN, y: tableTopY },
    thickness: 1.4,
    color: C.ink,
  });
  page.drawLine({
    start: { x: MARGIN, y: tableTopY - headH },
    end: { x: PAGE_W - MARGIN, y: tableTopY - headH },
    thickness: 0.75,
    color: C.line,
  });

  const headTextY = tableTopY - 15.2;
  drawTrackedText(page, "DESKRIPSI LAYANAN", col1X, headTextY, fontBold, 6.8, 0.9, C.inkSoft);
  drawTrackedText(page, "KUOTA", col2CenterX, headTextY, fontBold, 6.8, 0.9, C.inkSoft, "center");
  drawTrackedText(page, "HARGA SATUAN", col3RightX, headTextY, fontBold, 6.8, 0.9, C.inkSoft, "right");
  drawTrackedText(page, "JUMLAH", col4RightX, headTextY, fontBold, 6.8, 0.9, C.inkSoft, "right");

  // Row content
  let rowY = tableTopY - headH - 17;
  const firstLineY = rowY;

  const titleLines = wrapText(vm.serviceTitle, fontBold, 9.6, col1W);
  for (const line of titleLines) {
    page.drawText(line, { x: col1X, y: rowY, size: 9.6, font: fontBold, color: C.ink });
    rowY -= 13.2;
  }

  rowY -= 4;
  const specRows: Array<[string, string]> = [
    ["Batch", vm.batchLabel],
    ["Jadwal", vm.scheduleLabel],
  ];
  if (vm.venueLabel) specRows.push(["Lokasi", vm.venueLabel]);
  specRows.push(["Fasilitas", vm.inclusionsLabel]);

  const specLabelW = 46;
  for (const [specLabel, specVal] of specRows) {
    page.drawText(specLabel, {
      x: col1X,
      y: rowY,
      size: 7.7,
      font: fontBold,
      color: C.inkMuted,
    });
    const valLines = wrapText(specVal, fontRegular, 7.9, col1W - specLabelW);
    for (let i = 0; i < valLines.length; i++) {
      page.drawText(valLines[i], {
        x: col1X + specLabelW,
        y: rowY - i * 11,
        size: 7.9,
        font: fontRegular,
        color: C.inkSoft,
      });
    }
    rowY -= Math.max(1, valLines.length) * 11 + 3;
  }

  // Columns 2, 3, 4 aligned with service title top line
  const qtySafe = sanitizeWinAnsi(vm.qtyLabel);
  const qtyW = fontBold.widthOfTextAtSize(qtySafe, 8.6);
  page.drawText(qtySafe, {
    x: col2CenterX - qtyW / 2,
    y: firstLineY,
    size: 8.6,
    font: fontBold,
    color: C.ink,
  });

  const unitSafe = sanitizeWinAnsi(vm.unitPriceLabel);
  const unitW = fontRegular.widthOfTextAtSize(unitSafe, 8.6);
  page.drawText(unitSafe, {
    x: col3RightX - unitW,
    y: firstLineY,
    size: 8.6,
    font: fontRegular,
    color: C.inkSoft,
  });

  const subSafe = sanitizeWinAnsi(vm.subtotalFormatted);
  const subW = fontBold.widthOfTextAtSize(subSafe, 9.2);
  page.drawText(subSafe, {
    x: col4RightX - subW,
    y: firstLineY,
    size: 9.2,
    font: fontBold,
    color: C.ink,
  });

  const tableBottomY = rowY - 8;
  page.drawLine({
    start: { x: MARGIN, y: tableBottomY },
    end: { x: PAGE_W - MARGIN, y: tableBottomY },
    thickness: 0.9,
    color: C.line,
  });

  // =========================================================================
  // 5. FINANCIAL SUMMARY & TERBILANG BAND
  // =========================================================================
  const summaryTopY = tableBottomY - 18;
  const terbilangW = 264;
  const ledgerX = MARGIN + 292;
  const ledgerW = CONTENT_W - 292;

  // --- Left: Terbilang + Notes ---
  const terbilangLines = wrapText(vm.terbilang, fontItalic, 8.6, terbilangW - 22);
  const terbilangBoxH = 22 + terbilangLines.length * 11.5;
  const terbilangBoxY = summaryTopY - terbilangBoxH + 8;

  page.drawRectangle({
    x: MARGIN,
    y: terbilangBoxY,
    width: terbilangW,
    height: terbilangBoxH,
    color: C.surfaceWarm,
    borderColor: C.warmBorder,
    borderWidth: 0.75,
  });
  page.drawRectangle({
    x: MARGIN,
    y: terbilangBoxY,
    width: 2.6,
    height: terbilangBoxH,
    color: C.gold,
  });
  drawTrackedText(page, "TERBILANG", MARGIN + 11, terbilangBoxY + terbilangBoxH - 12.5, fontBold, 6.4, 1.0, C.goldDark);
  for (let i = 0; i < terbilangLines.length; i++) {
    page.drawText(terbilangLines[i], {
      x: MARGIN + 11,
      y: terbilangBoxY + terbilangBoxH - 25 - i * 11.5,
      size: 8.6,
      font: fontItalic,
      color: C.ink,
    });
  }

  let leftSummaryBottomY = terbilangBoxY;
  if (vm.notes) {
    const noteLines = wrapText(vm.notes, fontRegular, 7.8, terbilangW - 14);
    const noteTopY = terbilangBoxY - 12;
    drawTrackedText(page, "CATATAN", MARGIN, noteTopY, fontBold, 6.5, 0.9, C.inkMuted);
    let ny = noteTopY - 12;
    for (const line of noteLines.slice(0, 4)) {
      page.drawText(line, { x: MARGIN, y: ny, size: 7.8, font: fontRegular, color: C.inkSoft });
      ny -= 10.8;
    }
    leftSummaryBottomY = ny;
  }

  // --- Right: Ledger Totals ---
  let ledgerY = summaryTopY - 2;
  const ledgerRows: Array<{ label: string; value: string; color?: ReturnType<typeof rgb> }> = [
    { label: "Subtotal", value: vm.subtotalFormatted },
  ];
  if (vm.discount > 0) {
    ledgerRows.push({ label: "Diskon Corporate", value: `- ${vm.discountFormatted}`, color: C.greenText });
  }
  if (vm.taxPercent > 0) {
    ledgerRows.push({ label: `PPN (${vm.taxPercent}%)`, value: vm.taxFormatted });
  }

  for (const r of ledgerRows) {
    page.drawText(r.label, { x: ledgerX, y: ledgerY, size: 8.4, font: fontRegular, color: C.inkSoft });
    const vSafe = sanitizeWinAnsi(r.value);
    const vw = fontBold.widthOfTextAtSize(vSafe, 8.6);
    page.drawText(vSafe, {
      x: ledgerX + ledgerW - vw,
      y: ledgerY,
      size: 8.6,
      font: fontBold,
      color: r.color ?? C.ink,
    });
    ledgerY -= 16;
  }

  // Heavy double-weight divider above grand total
  page.drawLine({
    start: { x: ledgerX, y: ledgerY + 4 },
    end: { x: ledgerX + ledgerW, y: ledgerY + 4 },
    thickness: 1.5,
    color: C.ink,
  });

  ledgerY -= 15;
  drawTrackedText(page, "TOTAL TAGIHAN", ledgerX, ledgerY + 1.5, fontBold, 8, 0.7, C.ink);
  const grandSafe = sanitizeWinAnsi(vm.totalFormatted);
  const grandW = fontBold.widthOfTextAtSize(grandSafe, 13.5);
  page.drawText(grandSafe, {
    x: ledgerX + ledgerW - grandW,
    y: ledgerY,
    size: 13.5,
    font: fontBold,
    color: C.navy,
  });

  // =========================================================================
  // 6. LOWER BAND: PAYMENT QR CARD + AUTHORIZED DIRECTOR SIGNATURE
  //    Pinned cleanly toward the lower portion of the A4 page (never collides)
  // =========================================================================
  const footerLineY = 50;
  const lowerMinTop = footerLineY + 148;
  const naturalLowerTop = Math.min(leftSummaryBottomY, ledgerY) - 24;
  const lowerTopY = Math.min(naturalLowerTop, Math.max(lowerMinTop, 215));

  page.drawLine({
    start: { x: MARGIN, y: lowerTopY },
    end: { x: PAGE_W - MARGIN, y: lowerTopY },
    thickness: 0.75,
    color: C.line,
  });

  // --- Left: Payment Methods + QR Card ---
  const payCardW = 306;
  const payCardH = 92;
  const payCardY = lowerTopY - 16 - payCardH;

  page.drawRectangle({
    x: MARGIN,
    y: payCardY,
    width: payCardW,
    height: payCardH,
    color: C.surface,
    borderColor: C.line,
    borderWidth: 0.75,
  });

  let payTextX = MARGIN + 14;
  let payTextW = payCardW - 28;

  if (qrImg) {
    const qrBoxSize = 68;
    const qrBoxX = MARGIN + 12;
    const qrBoxY = payCardY + (payCardH - qrBoxSize) / 2;
    page.drawRectangle({
      x: qrBoxX,
      y: qrBoxY,
      width: qrBoxSize,
      height: qrBoxSize,
      color: C.white,
      borderColor: C.line,
      borderWidth: 0.75,
    });
    page.drawImage(qrImg, {
      x: qrBoxX + 3,
      y: qrBoxY + 3,
      width: qrBoxSize - 6,
      height: qrBoxSize - 6,
    });
    payTextX = qrBoxX + qrBoxSize + 12;
    payTextW = payCardW - (payTextX - MARGIN) - 12;
  }

  drawTrackedText(
    page,
    vm.paymentTitle.toUpperCase(),
    payTextX,
    payCardY + payCardH - 18,
    fontBold,
    6.8,
    0.8,
    C.navy
  );

  const payDescLines = wrapText(vm.paymentDescription, fontRegular, 7.4, payTextW);
  let pdy = payCardY + payCardH - 31;
  for (const line of payDescLines.slice(0, 4)) {
    page.drawText(line, { x: payTextX, y: pdy, size: 7.4, font: fontRegular, color: C.inkSoft });
    pdy -= 10.5;
  }

  page.drawText(sanitizeWinAnsi(vm.qrCaption), {
    x: payTextX,
    y: payCardY + 11,
    size: 7,
    font: fontBold,
    color: C.goldDark,
  });

  // --- Right: Director Signature Block ---
  const sigCenterX = PAGE_W - MARGIN - 86;
  const sigTopY = lowerTopY - 20;

  const cityDate = sanitizeWinAnsi(`${INVOICE_ISSUER.city}, ${vm.issuedDateFormatted}`);
  page.drawText(cityDate, {
    x: sigCenterX - fontRegular.widthOfTextAtSize(cityDate, 8) / 2,
    y: sigTopY,
    size: 8,
    font: fontRegular,
    color: C.inkSoft,
  });

  const hormat = "Hormat kami,";
  page.drawText(hormat, {
    x: sigCenterX - fontRegular.widthOfTextAtSize(hormat, 8) / 2,
    y: sigTopY - 12.5,
    size: 8,
    font: fontRegular,
    color: C.inkSoft,
  });

  const sigLineY = sigTopY - 72;
  if (signatureImg) {
    const maxSigH = 50;
    const maxSigW = 128;
    const scale = Math.min(maxSigW / signatureImg.width, maxSigH / signatureImg.height);
    const drawW = signatureImg.width * scale;
    const drawH = signatureImg.height * scale;
    page.drawImage(signatureImg, {
      x: sigCenterX - drawW / 2,
      y: sigLineY + (52 - drawH) / 2 + 2,
      width: drawW,
      height: drawH,
    });
  }

  page.drawLine({
    start: { x: sigCenterX - 76, y: sigLineY },
    end: { x: sigCenterX + 76, y: sigLineY },
    thickness: 0.9,
    color: C.ink,
  });

  const signerName = sanitizeWinAnsi(INVOICE_ISSUER.signerName);
  page.drawText(signerName, {
    x: sigCenterX - fontBold.widthOfTextAtSize(signerName, 9.2) / 2,
    y: sigLineY - 13,
    size: 9.2,
    font: fontBold,
    color: C.ink,
  });

  const signerRole = sanitizeWinAnsi(INVOICE_ISSUER.signerTitle);
  page.drawText(signerRole, {
    x: sigCenterX - fontRegular.widthOfTextAtSize(signerRole, 7.8) / 2,
    y: sigLineY - 24,
    size: 7.8,
    font: fontRegular,
    color: C.inkSoft,
  });

  const signerCo = sanitizeWinAnsi(INVOICE_ISSUER.legalName);
  page.drawText(signerCo, {
    x: sigCenterX - fontRegular.widthOfTextAtSize(signerCo, 7.3) / 2,
    y: sigLineY - 34.5,
    size: 7.3,
    font: fontRegular,
    color: C.inkMuted,
  });

  // =========================================================================
  // 7. SUBTLE PAID SEAL WATERMARK (ONLY WHEN PAID)
  // =========================================================================
  if (vm.isPaid) {
    const cx = PAGE_W * 0.56;
    const cy = lowerTopY + 40;
    const rad = (10 * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Helper: place a rotated rectangle centered at (cx, cy)
    const drawCenteredRotatedRect = (w: number, h: number, borderWidth: number, opacity: number) => {
      const dx = -w / 2;
      const dy = -h / 2;
      page.drawRectangle({
        x: cx + dx * cos - dy * sin,
        y: cy + dx * sin + dy * cos,
        width: w,
        height: h,
        borderColor: C.greenText,
        borderWidth,
        borderOpacity: opacity,
        rotate: degrees(10),
      });
    };

    drawCenteredRotatedRect(122, 38, 1.8, 0.2);
    drawCenteredRotatedRect(114, 30, 0.7, 0.16);

    const stampWord = "LUNAS";
    const stampSize = 18;
    const stampW = fontBold.widthOfTextAtSize(stampWord, stampSize);
    const tx = -stampW / 2;
    const ty = -stampSize * 0.34;
    page.drawText(stampWord, {
      x: cx + tx * cos - ty * sin,
      y: cy + tx * sin + ty * cos,
      size: stampSize,
      font: fontBold,
      color: C.greenText,
      opacity: 0.22,
      rotate: degrees(10),
    });
  }

  // =========================================================================
  // 8. PINNED PRECISION FOOTER
  // =========================================================================
  page.drawLine({
    start: { x: MARGIN, y: footerLineY },
    end: { x: PAGE_W - MARGIN, y: footerLineY },
    thickness: 0.75,
    color: C.line,
  });

  const footLeft = sanitizeWinAnsi(
    `${INVOICE_ISSUER.legalName}  \u00B7  ${INVOICE_ISSUER.ahuNumber}  \u00B7  ${INVOICE_ISSUER.website}`
  );
  const footRight = sanitizeWinAnsi(`Ref: ${vm.invoiceNumber} / ${vm.id}`);
  const footLeftW = fontRegular.widthOfTextAtSize(footLeft, 6.7);
  const footRightW = fontRegular.widthOfTextAtSize(footRight, 6.6);

  page.drawText(footLeft, {
    x: MARGIN,
    y: footerLineY - 13.5,
    size: 6.7,
    font: fontRegular,
    color: C.inkMuted,
  });

  if (footLeftW + footRightW + 18 <= CONTENT_W) {
    page.drawText(footRight, {
      x: PAGE_W - MARGIN - footRightW,
      y: footerLineY - 13.5,
      size: 6.6,
      font: fontRegular,
      color: C.inkMuted,
    });
  } else {
    page.drawText(footRight, {
      x: MARGIN,
      y: footerLineY - 23.5,
      size: 6.5,
      font: fontRegular,
      color: C.inkMuted,
    });
  }

  return await doc.save();
}
