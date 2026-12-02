// ----------------------------------------------------------------------------
//  رمزنگاری بکاپ و خروجی‌ها (WebCrypto)
//  - کلید: PBKDF2-SHA256 با نمک تصادفی از «رمز عبور جداگانه‌ی بکاپ»
//  - رمزنگاری: AES-256-GCM با IV تصادفی؛ هر تغییری در فایل، رمزگشایی را رد می‌کند
//  - رمز بکاپ جایی ذخیره نمی‌شود. اگر فراموش شود، بکاپ قابل بازیابی نیست.
// ----------------------------------------------------------------------------

const ITERATIONS = 600_000;
const MIN_PASSPHRASE = 8;
const MAGIC = "HAMDEL-VAULT";

export interface VaultEnvelope {
  magic: typeof MAGIC;
  v: 1;
  kdf: "PBKDF2-SHA256";
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase: string, salt: Uint8Array, iter: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: iter, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function passphraseProblem(passphrase: string): string | null {
  if (passphrase.trim().length < MIN_PASSPHRASE) return `رمز بکاپ باید دست‌کم ${MIN_PASSPHRASE} نویسه باشد.`;
  return null;
}

export async function encryptVault(plain: string, passphrase: string): Promise<string> {
  const problem = passphraseProblem(passphrase);
  if (problem) throw new Error(problem);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain)));
  const env: VaultEnvelope = {
    magic: MAGIC,
    v: 1,
    kdf: "PBKDF2-SHA256",
    iter: ITERATIONS,
    salt: toB64(salt),
    iv: toB64(iv),
    ct: toB64(ct),
  };
  return JSON.stringify(env);
}

export function isVaultText(text: string): boolean {
  return text.includes(`"${MAGIC}"`);
}

export async function decryptVault(text: string, passphrase: string): Promise<string> {
  let env: VaultEnvelope;
  try {
    env = JSON.parse(text) as VaultEnvelope;
  } catch {
    throw new Error("فایل بکاپ معتبر نیست.");
  }
  if (env.magic !== MAGIC || env.v !== 1 || env.kdf !== "PBKDF2-SHA256") throw new Error("فایل بکاپ معتبر نیست.");
  if (!Number.isInteger(env.iter) || env.iter < 100_000 || env.iter > 2_000_000) throw new Error("فایل بکاپ معتبر نیست.");
  const key = await deriveKey(passphrase, fromB64(env.salt), env.iter);
  try {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(env.iv) as BufferSource }, key, fromB64(env.ct) as BufferSource);
    return dec.decode(pt);
  } catch {
    throw new Error("رمز بکاپ اشتباه است یا فایل آسیب دیده است.");
  }
}
