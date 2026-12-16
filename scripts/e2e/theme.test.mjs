// آزمون یکدستی تیره‌ها و نام پوسته‌ها: همه‌ی سطوح تیره‌ی پیش‌فرض یک پایه دارند، اعلان‌ها هم‌رنگ برنامه‌اند،
// مقدار قدیمی زمینه‌ی گفتگو تبدیل می‌شود، و در نام‌ها کلمه‌ی «ایتا» نیست (شناسه‌ها بدون تغییر)
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, ".e2e-build");
mkdirSync(out, { recursive: true });
for (const name of ["theme", "notify"]) {
  let js = ts.transpileModule(readFileSync(join(root, "src/lib", `${name}.ts`), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
  writeFileSync(join(out, `${name}.mjs`), js);
}
const theme = await import(join(out, "theme.mjs"));
const notify = await import(join(out, "notify.mjs"));

let pass = 0;
let fail = 0;
const results = [];
function test(name, fn) {
  try {
    fn();
    pass++;
    results.push(`PASS  ${name}`);
  } catch (err) {
    fail++;
    results.push(`FAIL  ${name}\n      ${err.message}`);
  }
}
const vars = (s) => theme.themeVars(s).vars;

test("default dark: app, chat and wallpaper use the same base colour", () => {
  const v = vars(theme.DEFAULT_THEME);
  assert.equal(v["--t-bg"], "#161616");
  assert.equal(v["--t-wallpaper-bg"], v["--t-bg"]);
});

test("default dark: palette used by notifications equals the app colours", () => {
  const v = vars(theme.DEFAULT_THEME);
  const p = notify.paletteOf(theme.DEFAULT_THEME);
  assert.equal(p.bg, v["--t-bg"]);
  assert.equal(p.surface, v["--t-surface"]);
  assert.equal(p.mode, "dark");
});

test("pure black preset is black everywhere (app, chat, notifications)", () => {
  const mid = theme.presetValues("midnight");
  const v = vars({ ...theme.DEFAULT_THEME, ...mid });
  assert.equal(v["--t-bg"], "#000000");
  assert.equal(v["--t-wallpaper-bg"], "#000000");
  const p = notify.paletteOf({ ...theme.DEFAULT_THEME, ...mid });
  assert.equal(p.bg, "#000000");
});

test("old dark chat colour (#0b0c0e) is migrated to the dark base when loaded", () => {
  const n = theme.normalizeTheme({ mode: "dark", chatBg: "#0b0c0e" });
  assert.equal(n.chatBg, "#161616");
});

test("old dark chat colour is also migrated when passed straight to themeVars", () => {
  const v = vars({ mode: "dark", chatBg: "#0b0c0e" });
  assert.equal(v["--t-wallpaper-bg"], "#161616");
});

test("light mode keeps its own chat colour", () => {
  const n = theme.normalizeTheme({ mode: "light" });
  assert.equal(n.chatBg, "#e4ebe6");
});

test("a deliberately chosen dark chat colour is kept", () => {
  const n = theme.normalizeTheme({ mode: "dark", chatBg: "#0e1621" });
  assert.equal(n.chatBg, "#0e1621");
});

test("no dark preset falls back to the old #0b0c0e chat colour", () => {
  for (const p of theme.THEME_PRESETS) {
    if (p.values.mode === "dark") assert.notEqual(p.values.chatBg, "#0b0c0e", p.id);
  }
});

test("preset names contain neither ایتا nor Eitaa/eitaa", () => {
  for (const p of theme.THEME_PRESETS) {
    assert.ok(!p.label.includes("ایتا"), p.label);
    assert.ok(!/eitaa/i.test(p.label), p.label);
  }
});

test("preset labels are unique (no two themes share a name)", () => {
  const labels = theme.THEME_PRESETS.map((p) => p.label);
  assert.equal(new Set(labels).size, labels.length, labels.join(" | "));
});

test("default dark: scrim and ink follow the same ordinary-dark family (no AMOLED black)", () => {
  const v = vars(theme.DEFAULT_THEME);
  assert.equal(v["--t-scrim"], v["--t-bg"]);
  assert.equal(v["--t-ink"], v["--t-surface"]);
  for (const k of ["--t-bg", "--t-surface", "--t-surface-2", "--t-surface-3", "--t-nav", "--t-ink", "--t-scrim", "--t-wallpaper-bg"]) {
    const hex = v[k];
    const sum = [1, 3, 5].reduce((a, i) => a + parseInt(hex.slice(i, i + 2), 16), 0);
    assert.ok(sum >= 45, `${k} = ${hex} is near-black`);
  }
});

test("midnight keeps its pure-black surfaces", () => {
  const v = vars({ ...theme.DEFAULT_THEME, ...theme.presetValues("midnight") });
  assert.equal(v["--t-bg"], "#000000");
  assert.equal(v["--t-scrim"], "#000000");
});

test("preset ids are unchanged (stored themes keep working)", () => {
  const ids = theme.THEME_PRESETS.map((p) => p.id);
  assert.ok(ids.includes("eitaa-dark"));
  assert.ok(ids.includes("eitaa-light"));
  assert.equal(theme.DEFAULT_THEME.presetId, "eitaa-dark");
});

console.log(results.join("\n"));
console.log(`\ntheme: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
