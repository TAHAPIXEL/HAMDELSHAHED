// ساخت یک فایل واحد برای Supabase Edge Function از روتر API.
// - alias @/ از tsconfig خوانده می‌شود.
// - next/server با shim جایگزین می‌شود.
// - هر پکیج npm به صورت specifier «npm:name@version» باقی می‌ماند تا Deno آن را نصب کند.
// خروجی در supabase/functions/dist/api.js است و در Git می‌ماند (Edge با آدرس commit ثابت آن را بارگذاری می‌کند).
import { build } from "esbuild";
import { readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outFile = join(root, "supabase", "functions", "dist", "api.js");
mkdirSync(dirname(outFile), { recursive: true });

const shim = join(root, "supabase", "functions", "api", "shims", "next-server.ts");

function npmVersion(name) {
  const pkg = JSON.parse(readFileSync(join(root, "node_modules", name, "package.json"), "utf8"));
  return pkg.version;
}

const npmPlugin = {
  name: "npm-as-deno-specifiers",
  setup(b) {
    b.onResolve({ filter: /^next\/server$/ }, () => ({ path: shim }));
    b.onResolve({ filter: /^node:/ }, (args) => ({ path: args.path, external: true }));
    b.onResolve({ filter: /^[^./@]|^@[^/]+\// }, (args) => {
      // پکیج‌های npm (از جمله scope مانند @supabase/supabase-js)
      const parts = args.path.split("/");
      const name = args.path.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
      const sub = args.path.slice(name.length);
      return { path: `npm:${name}@${npmVersion(name)}${sub}`, external: true };
    });
  },
};

const result = await build({
  entryPoints: [join(root, "supabase", "functions", "api", "index.ts")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  outfile: outFile,
  tsconfig: join(root, "tsconfig.json"),
  logLevel: "warning",
  plugins: [npmPlugin],
  // @/ ... از tsconfig؛ باقی مسیرهای نسبی عادی هستند
  define: { "process.env.NODE_ENV": '"production"' },
});
if (result.errors.length) process.exit(1);
console.log(`edge bundle: ${outFile}`);
