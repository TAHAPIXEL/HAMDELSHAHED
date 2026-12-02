// ساخت فایل‌های استاتیک برای APK.
// مسیرهای src/app/api فقط در این ساخت موقتاً کنار گذاشته می‌شوند و
// در هر حالت (موفق یا خطا) برمی‌گردند. خروجی به native-www کپی می‌شود.
import { spawnSync } from "node:child_process";
import { existsSync, renameSync, rmSync, mkdirSync, readdirSync, cpSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const apiDir = join(root, "src", "app", "api");
const holdDir = join(root, ".native-build", "api-hold");
const outDir = join(root, "out");
const webDir = join(root, "native-www");

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

// APK باید به سرور API (Supabase Edge Function) وصل شود؛ بدون آدرس، ساخت متوقف می‌شود.
const apiBase = (process.env.NEXT_PUBLIC_API_BASE ?? "").trim();
if (!/^https:\/\/[^/]+\/functions\/v1\/api$/.test(apiBase)) {
  fail("NEXT_PUBLIC_API_BASE باید آدرس https://<project>.supabase.co/functions/v1/api باشد.");
}

if (existsSync(holdDir)) fail(`پوشه‌ی ${holdDir} از ساخت قبلی مانده است؛ آن را بررسی کنید.`);
if (!existsSync(apiDir)) fail("src/app/api پیدا نشد.");

mkdirSync(join(root, ".native-build"), { recursive: true });
renameSync(apiDir, holdDir);
let status = 1;
try {
  rmSync(outDir, { recursive: true, force: true });
  const r = spawnSync("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, HAMDEL_NATIVE: "1" },
  });
  status = r.status ?? 1;
} finally {
  renameSync(holdDir, apiDir);
}
if (status !== 0) fail("ساخت استاتیک ناموفق بود.");
if (!existsSync(join(outDir, "index.html"))) fail("index.html در خروجی نیست.");

rmSync(webDir, { recursive: true, force: true });
mkdirSync(webDir, { recursive: true });
cpSync(outDir, webDir, { recursive: true });

function count(dir, ext) {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) n += count(p, ext);
    else if (name.endsWith(ext)) n += 1;
  }
  return n;
}
console.log(`native-www آماده شد: ${count(webDir, ".woff")} فونت، ${count(webDir, ".js")} فایل JS.`);
