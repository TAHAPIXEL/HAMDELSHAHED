// ----------------------------------------------------------------------------
//  نقطه‌ی ورود خروجی: ساخت فایل و دانلود. کتابخانه‌های سنگین فقط هنگام کلیک لود می‌شوند.
// ----------------------------------------------------------------------------

import type { ExportDoc } from "./doc";
import { saveFile } from "@/lib/native";

export type ExportFormat = "pdf" | "word" | "excel";
export const FORMAT_LABEL: Record<ExportFormat, string> = { pdf: "PDF", word: "Word", excel: "Excel" };
const EXT: Record<ExportFormat, string> = { pdf: "pdf", word: "docx", excel: "xlsx" };

/** نام فایل خروجی، مثل «گزارش.docx» */
export function documentFileName(doc: ExportDoc, format: ExportFormat): string {
  return `${doc.file}.${EXT[format]}`;
}

/** ساخت فایل خروجی بدون ذخیره (برای رمزنگاری پیش از ذخیره) */
export async function renderDocument(doc: ExportDoc, format: ExportFormat): Promise<Blob> {
  return format === "pdf"
    ? (await import("./pdf")).renderPdf(doc)
    : format === "word"
      ? (await import("./word")).renderWord(doc)
      : (await import("./excel")).renderExcel(doc);
}

export async function exportDocument(doc: ExportDoc, format: ExportFormat): Promise<void> {
  const blob = await renderDocument(doc, format);
  await saveBlob(blob, documentFileName(doc, format));
}

export async function saveBlob(blob: Blob, name: string): Promise<void> {
  await saveFile(blob, name);
}

export type { ExportDoc } from "./doc";
