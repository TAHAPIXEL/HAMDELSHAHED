// آزمون رمزنگاری بکاپ: رفت‌وبرگشت، رمز اشتباه، دستکاری فایل، رمز کوتاه
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = join(root, ".e2e-build");
mkdirSync(out, { recursive: true });
const src = readFileSync(join(root, "src/lib/vault.ts"), "utf8");
writeFileSync(join(out, "vault.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const v = await import(join(out, "vault.mjs"));

let pass = 0, fail = 0;
const check = (name, ok) => { ok ? pass++ : fail++; console.log(ok ? "PASS " : "FAIL ", name); };

const data = JSON.stringify({ users: [{ id: "u1", name: "علی" }], n: 42 });
const sealed = await v.encryptVault(data, "رمز-بکاپ-۱۲۳");
check("envelope marked as vault", v.isVaultText(sealed));
check("plaintext not visible in file", !sealed.includes("علی") && !sealed.includes("users"));
check("round trip restores exact data", (await v.decryptVault(sealed, "رمز-بکاپ-۱۲۳")) === data);
check("two encryptions differ (random salt/iv)", (await v.encryptVault(data, "رمز-بکاپ-۱۲۳")) !== sealed);

let wrong = "";
try { await v.decryptVault(sealed, "رمز-اشتباه"); } catch (e) { wrong = e.message; }
check("wrong passphrase is rejected", wrong.includes("اشتباه"));

const env = JSON.parse(sealed);
const flipped = { ...env, ct: env.ct.slice(0, -4) + (env.ct.slice(-4) === "AAAA" ? "BBBB" : "AAAA") };
let tamper = "";
try { await v.decryptVault(JSON.stringify(flipped), "رمز-بکاپ-۱۲۳"); } catch (e) { tamper = e.message; }
check("tampered ciphertext is rejected", tamper.length > 0);

let short = "";
try { await v.encryptVault(data, "abc"); } catch (e) { short = e.message; }
check("short passphrase is refused", short.includes("۸") || short.includes("8"));

let junk = "";
try { await v.decryptVault("not json", "رمز-بکاپ-۱۲۳"); } catch (e) { junk = e.message; }
check("non-vault file is rejected", junk.includes("معتبر"));

console.log(`\nvault: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
