// ----------------------------------------------------------------------------
//  خروجی‌های رمزدار (PDF / Word / Excel) برای پوشه‌ی HAMDEL
//  کل فایل و نام واقعی آن داخل همان پاکت رمز بکاپ (vault.ts) قرار می‌گیرد.
//  نام فایل روی گوشی تصادفی و بی‌اطلاع از محتواست؛ نام گزارش و دانش‌آموز هم دیده نمی‌شود.
// ----------------------------------------------------------------------------

import { encryptVault, decryptVault } from "./vault";

const KIND = "hamdel-export";

interface ExportPayload {
  kind: string;
  v: number;
  name: string;
  mime: string;
  data: string;
}

function bytesToB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function b64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** نام تصادفی و بی‌معنی برای فایل رمزدار روی گوشی */
export function sealedExportFileName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  return `export-${stamp}-${rand}.hamdel`;
}

/** فایل خروجی را با رمز بکاپ رمزنگاری می‌کند؛ نام واقعی فایل داخل رمز است. */
export async function sealExport(blob: Blob, name: string, passphrase: string): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const payload: ExportPayload = {
    kind: KIND,
    v: 1,
    name,
    mime: blob.type || "application/octet-stream",
    data: bytesToB64(bytes),
  };
  return encryptVault(JSON.stringify(payload), passphrase);
}

export type OpenedVault = { kind: "export"; name: string; blob: Blob } | { kind: "backup"; text: string };

/** فایل رمزدار را باز می‌کند: اگر خروجی گزارش باشد Blob و نام واقعی؛ در غیر این صورت متن پشتیبان. */
export async function openVaultFile(sealed: string, passphrase: string): Promise<OpenedVault> {
  const text = await decryptVault(sealed, passphrase);
  let parsed: Partial<ExportPayload> | null = null;
  try {
    parsed = JSON.parse(text) as Partial<ExportPayload>;
  } catch {
    parsed = null;
  }
  if (parsed && parsed.kind === KIND && parsed.v === 1 && typeof parsed.name === "string" && typeof parsed.data === "string") {
    const bytes = b64ToBytes(parsed.data);
    return {
      kind: "export",
      name: parsed.name,
      blob: new Blob([bytes as unknown as BlobPart], { type: parsed.mime ?? "application/octet-stream" }),
    };
  }
  return { kind: "backup", text };
}
