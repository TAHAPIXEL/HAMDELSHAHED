// آزمون حالت آفلاین اپ اندروید: اسنپ‌شات خصوصی، فقط‌خواندنی، عدم خروج با خطای شبکه، و پاک‌شدن با خروج
// کلاینت کامپایل‌شده در برابر سرور واقعی اجرا می‌شود؛ فقط Capacitor (Filesystem) جایگزین شده است.
import assert from "node:assert/strict";

const LIVE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const DEAD = "http://127.0.0.1:9"; // پورت بسته: خطای شبکه (status 0)
const DEV = { phone: "09000000000", password: "dev-test-pass" };

let BASE = LIVE;
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (u, init) => {
  const url = typeof u === "string" && u.startsWith("/") ? BASE + u : u;
  calls.push({ url: String(url), method: init?.method ?? "GET" });
  return realFetch(url, init);
};

const storage = new Map();
const events = [];
globalThis.window = {
  Capacitor: { isNativePlatform: () => true },
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  },
  dispatchEvent: (e) => {
    events.push({ type: e.type, detail: e.detail });
    return true;
  },
  addEventListener() {},
  removeEventListener() {},
  location: { reload() {} },
};
globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };

const model = await import("../../.e2e-build/model.mjs");
const store = await import("../../.e2e-build/store.mjs");
const offline = await import("../../.e2e-build/offline.mjs");
const fsStub = await import("../../.e2e-build/fs-stub.mjs");
const { DB } = model;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nonGetCalls = () => calls.filter((c) => c.method !== "GET");
const errorsSeen = (msg) => events.filter((e) => e.type === "hamdel:error" && e.detail === msg).length;
const snapKey = "DATA:hamdel/offline-v1.json";
const readSnap = () => (fsStub.files.has(snapKey) ? JSON.parse(fsStub.files.get(snapKey)) : null);
async function waitFor(fn, timeout = 8000) {
  const start = Date.now();
  for (;;) {
    if (await fn()) return;
    if (Date.now() - start > timeout) throw new Error("timeout waiting for condition");
    await sleep(100);
  }
}

const results = [];
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    results.push(`PASS  ${name}`);
  } catch (err) {
    failed++;
    results.push(`FAIL  ${name}\n      ${err.message}`);
  }
}
const nat = () => String(Math.floor(1e9 + Math.random() * 9e9));
const phone = () => `09${String(Math.floor(1e8 + Math.random() * 9e8))}`;

let student;
await test("online: dev login hydrates and writes a private snapshot", async () => {
  const r = await model.login(DEV.phone, DEV.password);
  assert.equal(r.ok, true);
  const reg = await model.registerUser({
    role: "student", firstName: "آفلاین", lastName: "تست", fatherName: "پ", nationalId: nat(),
    address: "ا", phone: phone(), password: "1234", grade: 8, section: "2",
  });
  assert.equal(reg.ok, true, reg.error);
  student = reg.user;
  await waitFor(() => readSnap()?.cache?.users?.some((u) => u.id === student.id));
  const snap = readSnap();
  assert.equal(snap.v, 1);
  assert.equal(snap.owner, "dev");
  assert.ok(snap.savedAt > 0);
});

await test("the snapshot is stored in the private data directory, not in the shared folder", async () => {
  const keys = [...fsStub.files.keys()];
  assert.ok(keys.includes(snapKey));
  assert.ok(!keys.some((k) => k.startsWith("DOCUMENTS:") || k.startsWith("CACHE:")));
});

await test("offline: hydrate restores the last snapshot as read-only", async () => {
  BASE = DEAD;
  calls.length = 0;
  await store.hydrate();
  assert.equal(store.isReadOnly(), true);
  assert.ok(DB.users().some((u) => u.id === student.id), "student from snapshot is visible");
});

await test("offline: the session is kept (no logout on network error)", async () => {
  assert.ok(store.getToken(), "token still present");
  assert.ok(store.getSession(), "session still present");
});

await test("offline: local writes are refused and not queued", async () => {
  const before = DB.users().length;
  const fake = { id: "fake-offline", firstName: "x", role: "student" };
  store.setCollection("users", [...DB.users(), fake]);
  assert.equal(DB.users().length, before, "cache unchanged");
  assert.ok(errorsSeen(store.READ_ONLY_MSG) >= 1, "user is told why");
  store.cacheUpsert("users", fake);
  assert.equal(DB.users().length, before, "upsert also refused");
});

await test("offline: non-GET API calls fail fast with status 0", async () => {
  const before = nonGetCalls().length;
  await assert.rejects(store.api("/api/state", { method: "POST", body: {} }), (e) => e.status === 0);
  assert.equal(nonGetCalls().length, before, "no request reached the network");
});

await test("offline: the snapshot is not rewritten while read-only", async () => {
  const savedAt = readSnap().savedAt;
  await sleep(1800);
  assert.equal(readSnap().savedAt, savedAt);
});

await test("offline: no write request was sent at any point", async () => {
  await sleep(500);
  assert.equal(nonGetCalls().length, 0);
});

await test("snapshot owner check: another account cannot read this snapshot", async () => {
  assert.equal(await offline.readOfflineSnapshot("someone-else"), null);
  assert.ok(await offline.readOfflineSnapshot("dev"));
});

await test("snapshot validation: corrupt or wrong-version files are ignored", async () => {
  const good = fsStub.files.get(snapKey);
  fsStub.files.set(snapKey, "{not json");
  assert.equal(await offline.readOfflineSnapshot("dev"), null);
  fsStub.files.set(snapKey, JSON.stringify({ v: 2, owner: "dev", head: 0, savedAt: 1, cache: {} }));
  assert.equal(await offline.readOfflineSnapshot("dev"), null);
  fsStub.files.set(snapKey, good);
  assert.ok(await offline.readOfflineSnapshot("dev"));
});

await test("back online: hydrate leaves read-only and writes reach the server", async () => {
  BASE = LIVE;
  await store.hydrate();
  assert.equal(store.isReadOnly(), false);
  const extra = { role: "student", firstName: "بازگشت", lastName: "آنلاین", fatherName: "پ", nationalId: nat(), address: "ا", phone: phone(), password: "1234", grade: 8, section: "2" };
  const reg = await model.registerUser(extra);
  assert.equal(reg.ok, true, reg.error);
  await store.hydrate();
  assert.ok(DB.users().some((u) => u.id === reg.user.id), "server state contains the new record");
});

await test("no snapshot and no network: hydrate fails with status 0 instead of inventing data", async () => {
  fsStub.files.clear();
  BASE = DEAD;
  await assert.rejects(store.hydrate(), (e) => e.status === 0);
  BASE = LIVE;
});

await test("logout removes the snapshot and leaves read-only", async () => {
  await store.hydrate().catch(() => undefined);
  await waitFor(() => readSnap() !== null).catch(() => undefined);
  model.logout();
  await sleep(100);
  assert.equal(fsStub.files.has(snapKey), false, "snapshot deleted");
  assert.equal(store.isReadOnly(), false);
  assert.equal(store.getToken(), null);
});

console.log(results.join("\n"));
console.log(`\noffline: ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
