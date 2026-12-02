// بارگذار تابع Edge با نام «api» (نسخه‌ی ۲)
// کد سرور در سطح ماژول به process.env نیاز دارد. اگر این متغیر global در اجراکننده نباشد، بارگذاری از همان ابتدا خطا می‌دهد.
// اینجا در صورت نبود، یک process سازگار با Deno.env ساخته می‌شود؛ مقدارهای نوشته‌شده (مثلاً DATABASE_URL) هم ذخیره می‌شوند.
type EnvProc = { env: Record<string, string | undefined> };
const g = globalThis as unknown as { process?: EnvProc };
if (!g.process || !g.process.env) {
  // نسخه‌ی Node از process (nextTick، versions و…) را از node:process می‌گیریم و env را سازگار با Deno.env می‌کنیم
  const np = (await import("node:process")).default as unknown as Record<string, unknown>;
  const store: Record<string, string | undefined> = {};
  const env = new Proxy(store, {
    get: (t, k) => (typeof k !== "string" ? undefined : k in t ? t[k] : Deno.env.get(k)),
    set: (t, k, v) => {
      t[String(k)] = v;
      return true;
    },
    has: (t, k) => String(k) in t || Deno.env.get(String(k)) !== undefined,
    deleteProperty: (t, k) => {
      delete t[String(k)];
      return true;
    },
  }) as Record<string, string | undefined>;
  g.process = Object.assign({}, np, { env }) as unknown as EnvProc;
}
await import("https://raw.githubusercontent.com/TAHAPIXEL/HAMDELSHAHED/c9592c90cb9d1030739b49ddb4d96ec2d65730a0/supabase/functions/dist/api.js");
