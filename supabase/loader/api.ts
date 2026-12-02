// بارگذار تابع Edge با نام «api» (نسخه‌ی ۳)
// ۱) خطاهای مدیریت‌نشده را ثبت و مهار می‌کند تا کل worker بسته نشود (پاسخ‌ها خطای JSON دارند).
// ۲) کد سرور در سطح ماژول به process.env نیاز دارد؛ اگر process در اجراکننده نباشد، سازگار ساخته می‌شود.
const safeEnvGet = (k: string): string | undefined => {
  try {
    return Deno.env.get(k);
  } catch {
    return undefined;
  }
};
const onCrash = (kind: string, err: unknown) => {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(`[api] ${kind}: ${msg.slice(0, 500)}`);
};
globalThis.addEventListener("error", (e: ErrorEvent) => {
  onCrash("uncaught", e.error ?? e.message);
  e.preventDefault();
});
globalThis.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
  onCrash("unhandled", e.reason);
  e.preventDefault();
});
type EnvProc = { env: Record<string, string | undefined> };
const g = globalThis as unknown as { process?: EnvProc };
if (!g.process || !g.process.env) {
  // نسخه‌ی Node از process (nextTick، versions و…) را از node:process می‌گیریم و env را سازگار با Deno.env می‌کنیم
  const np = (await import("node:process")).default as unknown as Record<string, unknown>;
  const store: Record<string, string | undefined> = {};
  const env = new Proxy(store, {
    get: (t, k) => (typeof k !== "string" ? undefined : k in t ? t[k] : safeEnvGet(k)),
    set: (t, k, v) => {
      t[String(k)] = v;
      return true;
    },
    has: (t, k) => String(k) in t || safeEnvGet(String(k)) !== undefined,
    deleteProperty: (t, k) => {
      delete t[String(k)];
      return true;
    },
  }) as Record<string, string | undefined>;
  g.process = Object.assign({}, np, { env }) as unknown as EnvProc;
}
await import("https://raw.githubusercontent.com/TAHAPIXEL/HAMDELSHAHED/c9592c90cb9d1030739b49ddb4d96ec2d65730a0/supabase/functions/dist/api.js");
