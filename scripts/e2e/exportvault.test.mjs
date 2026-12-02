// آزمون خروجی رمزدار: بایت‌ها دقیق برمی‌گردند، نام واقعی داخل رمز است، رمز اشتباه رد می‌شود، پشتیبان جدا شناخته می‌شود
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, ".e2e-build");
mkdirSync(out, { recursive: true });
for (const name of ["vault", "exportVault"]) {
  const src = readFileSync(join(root, "src/lib", `${name}.ts`), "utf8");
  let js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  js = js.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
  writeFileSync(join(out, `${name}.mjs`), js);
}
const ev = await import(join(out, "exportVault.mjs"));
const vault = await import(join(out, "vault.mjs"));

let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(ok ? "PASS " : "FAIL ", name); };

// فایل Word/Excel نمونه: بایت‌های تصادفی همراه با متن فارسی و بایت‌های غیرUTF8
const bytes = new Uint8Array(200_000);
for (let i = 0; i < bytes.length; i += 65536) crypto.getRandomValues(bytes.subarray(i, i + 65536));
bytes.set(new TextEncoder().encode("گزارش کارنامه"), 0);
const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });

const sealed = await ev.sealExport(blob, "کارنامه‌ی علی.docx", "رمز-خروجی-۱۲۳");
check("sealed file is a vault envelope", vault.isVaultText(sealed));
check("real file name is not visible in the sealed file", !sealed.includes("کارنامه") && !sealed.includes("docx"));
check("file content is not visible in the sealed file", !sealed.includes("گزارش"));

const opened = await ev.openVaultFile(sealed, "رمز-خروجی-۱۲۳");
check("opens as export", opened.kind === "export");
check("returns the real file name", opened.kind === "export" && opened.name === "کارنامه‌ی علی.docx");
check("returns the same mime type", opened.kind === "export" && opened.blob.type === blob.type);
if (opened.kind === "export") {
  const back = new Uint8Array(await opened.blob.arrayBuffer());
  check("bytes are identical after round trip", back.length === bytes.length && back.every((b, i) => b === bytes[i]));
}

let wrong = "";
try { await ev.openVaultFile(sealed, "رمز-غلط-۱۲۳"); } catch (e) { wrong = e.message; }
check("wrong passphrase is rejected", wrong.includes("اشتباه"));

const backupText = JSON.stringify({ version: 1, rows: [{ c: "users" }] });
const sealedBackup = await vault.encryptVault(backupText, "رمز-بکاپ-۱۲۳");
const asBackup = await ev.openVaultFile(sealedBackup, "رمز-بکاپ-۱۲۳");
check("a backup file is recognised as backup, not export", asBackup.kind === "backup" && asBackup.text === backupText);

const name1 = ev.sealedExportFileName();
const name2 = ev.sealedExportFileName();
check("sealed file names are random and carry no report name", name1 !== name2 && name1.endsWith(".hamdel") && !/[\u0600-\u06FF]/.test(name1));

console.log(`\nexportVault: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
