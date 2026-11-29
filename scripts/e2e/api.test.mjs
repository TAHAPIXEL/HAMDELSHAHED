// آزمون یکپارچه‌ی API روی سرور واقعی (Next.js) و پایگاه‌داده‌ی PostgreSQL (PGlite)
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const DEV = { phone: "09000000000", password: "dev-test-pass" };
const STAFF_KEY = "staff-test-key";
const WIPE_PASS = "wipe-test";

let passed = 0;
const results = [];

async function req(method, path, { token, body, form, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function check(name, fn) {
  try {
    await fn();
    passed++;
    results.push(`PASS  ${name}`);
  } catch (err) {
    results.push(`FAIL  ${name}\n      ${err.message}`);
    throw err;
  }
}

const uid = () => Math.random().toString(36).slice(2, 10);

async function main() {
  let devToken;
  let principalToken;
  let teacherToken;
  let studentA;
  let studentB;
  let tokenA;
  let tokenB;
  const nat = () => String(Math.floor(1e9 + Math.random() * 9e9));
  const phone = () => `09${String(Math.floor(1e8 + Math.random() * 9e8))}`;

  await check("health: database and storage status", async () => {
    const r = await req("GET", "/api/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.database, "postgres");
  });

  await check("launch state is completely empty (no users, chats, notices, …)", async () => {
    const d = await req("POST", "/api/auth/login", { body: DEV });
    assert.equal(d.status, 200);
    assert.equal(d.json.dev, true);
    devToken = d.json.token;
    const s = await req("GET", "/api/state", { token: devToken });
    assert.equal(s.status, 200);
    assert.deepEqual(s.json.rows, []);
    assert.equal(s.json.head, 0);
  });

  await check("state requires a session", async () => {
    const r = await req("GET", "/api/state");
    assert.equal(r.status, 401);
  });

  await check("wrong developer credentials are rejected", async () => {
    const r = await req("POST", "/api/auth/login", { body: { phone: DEV.phone, password: "nope" } });
    assert.equal(r.status, 401);
  });

  await check("staff registration without the staff key is refused", async () => {
    const r = await req("POST", "/api/auth/register", {
      body: { user: { role: "principal", firstName: "م", lastName: "د", phone: phone(), password: "1234" } },
    });
    assert.equal(r.status, 403);
  });

  await check("staff registration with a wrong staff key is refused", async () => {
    const r = await req("POST", "/api/auth/register", {
      body: { staffKey: "wrong", user: { role: "principal", firstName: "م", lastName: "د", phone: phone(), password: "1234" } },
    });
    assert.equal(r.status, 403);
    assert.match(r.json.error, /کد ثبت‌نام کادر/);
  });

  await check("first principal registers with the staff key (first admin path)", async () => {
    const p = phone();
    const r = await req("POST", "/api/auth/register", {
      body: { staffKey: STAFF_KEY, user: { role: "principal", staffRole: "principal", firstName: "علی", lastName: "مدیری", phone: p, password: "1234" } },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.user.role, "principal");
    const l = await req("POST", "/api/auth/login", { body: { phone: p, password: "1234" } });
    assert.equal(l.status, 200);
    principalToken = l.json.token;
    assert.equal(l.json.user.id, r.json.user.id);
  });

  await check("duplicate phone is rejected (409)", async () => {
    const p = phone();
    const body = { staffKey: STAFF_KEY, user: { role: "teacher", staffRole: "teacher", firstName: "الف", lastName: "ب", phone: p, password: "1111" } };
    assert.equal((await req("POST", "/api/auth/register", { body })).status, 200);
    const again = await req("POST", "/api/auth/register", { body });
    assert.equal(again.status, 409);
  });

  await check("manager creates a teacher without the staff key", async () => {
    const p = phone();
    const r = await req("POST", "/api/auth/register", {
      token: principalToken,
      body: { user: { role: "teacher", staffRole: "teacher", firstName: "معلم", lastName: "نمونه", phone: p, password: "2222" } },
    });
    assert.equal(r.status, 200);
    const l = await req("POST", "/api/auth/login", { body: { phone: p, password: "2222" } });
    teacherToken = l.json.token;
  });

  await check("student registration validates grade, section and national id", async () => {
    const bad = await req("POST", "/api/auth/register", {
      body: { user: { role: "student", firstName: "س", lastName: "ت", phone: phone(), password: "1234", grade: 6, section: "1", nationalId: nat(), fatherName: "پ", address: "ا" } },
    });
    assert.equal(bad.status, 400);
    const bad2 = await req("POST", "/api/auth/register", {
      body: { user: { role: "student", firstName: "س", lastName: "ت", phone: phone(), password: "1234", grade: 7, section: "1", nationalId: "123" } },
    });
    assert.equal(bad2.status, 400);
  });

  await check("student self-registration and login", async () => {
    studentA = { phone: phone(), password: "1234", nationalId: nat() };
    const r = await req("POST", "/api/auth/register", {
      body: { user: { role: "student", firstName: "رضا", lastName: "الف", fatherName: "پدر", nationalId: studentA.nationalId, address: "خیابان ۱", phone: studentA.phone, password: studentA.password, grade: 7, section: "1" } },
    });
    assert.equal(r.status, 200);
    studentA.id = r.json.user.id;
    const bad = await req("POST", "/api/auth/login", { body: { phone: studentA.phone, password: "9999" } });
    assert.equal(bad.status, 401);
    const ok = await req("POST", "/api/auth/login", { body: { phone: studentA.phone, password: studentA.password } });
    assert.equal(ok.status, 200);
    tokenA = ok.json.token;
  });

  await check("second student registers (same class)", async () => {
    studentB = { phone: phone(), password: "5678", nationalId: nat() };
    const r = await req("POST", "/api/auth/register", {
      body: { user: { role: "student", firstName: "نیلوفر", lastName: "ب", fatherName: "پدر", nationalId: studentB.nationalId, address: "ا", phone: studentB.phone, password: studentB.password, grade: 7, section: "1" } },
    });
    assert.equal(r.status, 200);
    studentB.id = r.json.user.id;
    tokenB = (await req("POST", "/api/auth/login", { body: { phone: studentB.phone, password: studentB.password } })).json.token;
  });

  await check("students cannot see others' private fields", async () => {
    const s = await req("GET", "/api/state", { token: tokenA });
    const users = s.json.rows.filter((r) => r.c === "users");
    const mine = users.find((r) => r.id === studentA.id);
    const other = users.find((r) => r.id === studentB.id);
    assert.ok(mine.d.phone && mine.d.password, "own record keeps phone/password");
    assert.equal(other.d.phone, undefined);
    assert.equal(other.d.password, undefined);
    assert.equal(other.d.nationalId, undefined);
    assert.equal(other.d.address, undefined);
  });

  // ── کلاس آنلاین (LiveKit) ─────────────────────────────────────────────────
  const claims = (token) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));

  await check("classroom: only staff start a class; students get 403", async () => {
    const r = await req("POST", "/api/classroom", { token: tokenA, body: { room: "7-1", action: "start", title: "ریاضی تست" } });
    assert.equal(r.status, 403);
  });

  await check("classroom: invalid room id is refused", async () => {
    const r = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-9", action: "start" } });
    assert.equal(r.status, 400);
  });

  await check("classroom: a student cannot read another class", async () => {
    const r = await req("GET", "/api/classroom?room=8-1", { token: tokenA });
    assert.equal(r.status, 403);
  });

  await check("classroom: a token is refused before the class starts", async () => {
    const r = await req("POST", "/api/classroom/token", { token: tokenA, body: { room: "7-1" } });
    assert.equal(r.status, 409);
  });

  await check("classroom: teacher starts the class and the state shows it live", async () => {
    const r = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "start", title: "ریاضی تست" } });
    assert.equal(r.status, 200);
    const s = await req("GET", "/api/classroom?room=7-1", { token: teacherToken });
    assert.equal(s.json.live, true);
    assert.equal(s.json.maxListeners, 100);
  });

  await check("classroom: a title is required and becomes the class name", async () => {
    const none = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-2", action: "start", title: "   " } });
    assert.equal(none.status, 400);
    const s = await req("GET", "/api/classroom?room=7-1", { token: teacherToken });
    assert.equal(s.json.title, "ریاضی تست");
    assert.match(s.json.joinToken, /^[a-z0-9]{12}$/);
    globalThis.__joinToken = s.json.joinToken;
  });

  await check("classroom link: a section student enters without a code", async () => {
    const r = await req("POST", "/api/classroom/join", { token: tokenA, body: { token: globalThis.__joinToken } });
    assert.equal(r.status, 200);
    assert.equal(r.json.needsCode, false);
    assert.equal(r.json.roomId, "7-1");
  });

  await check("classroom link: a bad token is refused", async () => {
    assert.equal((await req("POST", "/api/classroom/join", { token: tokenA, body: { token: "aaaaaaaaaaaa" } })).status, 410);
    assert.equal((await req("POST", "/api/classroom/join", { token: tokenA, body: { token: "x" } })).status, 404);
  });

  await check("classroom: student token is listen-only (no publish rights)", async () => {
    const r = await req("POST", "/api/classroom/token", { token: tokenA, body: { room: "7-1" } });
    assert.equal(r.status, 200);
    assert.equal(r.json.canPublish, false);
    const v = claims(r.json.token).video;
    assert.equal(v.room, "class-7-1");
    assert.equal(v.roomJoin, true);
    assert.equal(v.canSubscribe, true);
    assert.equal(v.canPublish, false);
    assert.ok(!v.canPublishSources || v.canPublishSources.length === 0);
  });

  await check("classroom: teacher token can publish all sources", async () => {
    const r = await req("POST", "/api/classroom/token", { token: teacherToken, body: { room: "7-1" } });
    assert.equal(r.status, 200);
    assert.equal(r.json.canPublish, true);
    const v = claims(r.json.token).video;
    assert.equal(v.canPublish, true);
    assert.equal(v.canPublishSources.length, 3);
  });

  await check("classroom: a student of another class gets no token", async () => {
    const r = await req("POST", "/api/classroom/token", { token: tokenA, body: { room: "8-1" } });
    assert.equal(r.status, 403);
  });

  await check("classroom: only the teacher grants speaking", async () => {
    const r = await req("POST", "/api/classroom", { token: tokenB, body: { room: "7-1", action: "speak", userId: studentA.id, allowed: true } });
    assert.equal(r.status, 403);
  });

  await check("classroom: teacher cannot grant speaking to himself", async () => {
    const self = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "speak", userId: (await req("GET", "/api/classroom?room=7-1", { token: teacherToken })).json.teacherId, allowed: true } });
    assert.equal(self.status, 400);
  });

  await check("classroom: teacher grants speaking to a student", async () => {
    const r = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "speak", userId: studentA.id, allowed: true } });
    assert.equal(r.status, 200);
  });

  await check("classroom: unknown action is refused", async () => {
    const r = await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "hack" } });
    assert.equal(r.status, 400);
  });

  await check("classroom: teacher ends the class for everyone", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "end" } })).status, 200);
    const s = await req("GET", "/api/classroom?room=7-1", { token: tokenA });
    assert.equal(s.json.live, false);
    assert.equal((await req("POST", "/api/classroom/token", { token: tokenA, body: { room: "7-1" } })).status, 409);
    assert.equal((await req("POST", "/api/classroom/join", { token: tokenA, body: { token: globalThis.__joinToken } })).status, 410);
  });

  // ── پیش‌نویس‌ها (ماندگار، فقط برای صاحب) ───────────────────────────────────
  await check("drafts: owner's draft is stored; other students and staff never see it", async () => {
    const id = `${studentA.id}:chat:c_draft_${uid()}`;
    const w = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "drafts", id, d: { id, userId: studentA.id, scope: "chat", key: "c", payload: "پیش‌نویس", updatedAt: Date.now() } }] } });
    assert.equal(w.status, 200, JSON.stringify(w.json));
    const own = await req("GET", "/api/state", { token: tokenA });
    assert.ok(own.json.rows.some((r) => r.c === "drafts" && r.id === id), "owner sees the draft");
    const other = await req("GET", "/api/state", { token: tokenB });
    assert.ok(!other.json.rows.some((r) => r.c === "drafts" && r.id === id), "student B must not see it");
    const staff = await req("GET", "/api/state", { token: teacherToken });
    assert.ok(!staff.json.rows.some((r) => r.c === "drafts" && r.id === id), "staff must not see it");
  });

  await check("drafts: a user cannot write or overwrite someone else's draft", async () => {
    const foreign = `${studentB.id}:chat:evil`;
    const a = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "drafts", id: foreign, d: { id: foreign, userId: studentB.id, scope: "chat", key: "evil", payload: "x", updatedAt: 1 } }] } });
    assert.equal(a.status, 403);
    const mine = `${studentA.id}:chat:spoof`;
    const b = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "drafts", id: mine, d: { id: mine, userId: studentB.id, scope: "chat", key: "spoof", payload: "x", updatedAt: 1 } }] } });
    assert.equal(b.status, 403, "userId must match the writer");
  });

  await check("drafts: oversized payload is refused", async () => {
    const id = `${studentA.id}:exam:huge`;
    const r = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "drafts", id, d: { id, userId: studentA.id, scope: "exam", key: "huge", payload: "ا".repeat(70_000), updatedAt: 1 } }] } });
    assert.equal(r.status, 413);
  });

  // ── چت کلاس آنلاین (ماندگار در پایگاه‌داده) ────────────────────────────────
  await check("class chat: teacher starts the class; a classmate's message is stored and history returns it", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "start", title: "ریاضی تست" } })).status, 200);
    const id = `${studentA.id}-${uid()}`;
    const r = await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id, text: "سلام کلاس" } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenB });
    assert.equal(h.status, 200);
    assert.equal(h.json.chatOpen, true);
    const m = h.json.messages.find((x) => x.id === id);
    assert.ok(m, "classmate reads the stored message");
    assert.equal(m.text, "سلام کلاس");
    assert.equal(m.userId, studentA.id);
  });

  await check("class chat: sender name comes from the session, not the request", async () => {
    const id = `${studentA.id}-${uid()}`;
    await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id, text: "نام", name: "جعلی" } });
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenA });
    const m = h.json.messages.find((x) => x.id === id);
    assert.ok(m && m.name !== "جعلی");
  });

  await check("class chat: retrying the same message stores it once", async () => {
    const id = `${studentA.id}-${uid()}`;
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id, text: "یک‌بار" } })).status, 200);
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id, text: "یک‌بار" } })).status, 200);
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenA });
    assert.equal(h.json.messages.filter((x) => x.id === id).length, 1);
  });

  await check("class chat: a student of another class cannot read or write it", async () => {
    assert.equal((await req("GET", "/api/classroom/chat?room=8-1", { token: tokenA })).status, 403);
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "8-1", id: `x-${uid()}`, text: "x" } })).status, 403);
  });

  await check("class chat: only the teacher can close or open it", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: tokenA, body: { room: "7-1", action: "chat", open: false } })).status, 403);
  });

  await check("class chat: teacher closes it; students are refused and the state shows closed", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "chat", open: false } })).status, 200);
    const s = await req("GET", "/api/classroom?room=7-1", { token: tokenA });
    assert.equal(s.json.chatOpen, false);
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenB });
    assert.equal(h.json.chatOpen, false, "a newly joining student sees the closed state");
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id: `c-${uid()}`, text: "بسته" } })).status, 403);
  });

  await check("class chat: teacher reopens it and students can write again", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "chat", open: true } })).status, 200);
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenB, body: { room: "7-1", id: `o-${uid()}`, text: "باز" } })).status, 200);
  });

  await check("class chat: bad message id and empty text are refused", async () => {
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id: "bad id!", text: "x" } })).status, 400);
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id: `e-${uid()}`, text: "   " } })).status, 400);
  });

  await check("class chat: ending the class deletes its chat; new messages are refused", async () => {
    const id = `${studentA.id}-${uid()}`;
    await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id, text: "پیش از پایان" } });
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "end" } })).status, 200);
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenA });
    assert.equal(h.status, 200);
    assert.ok(!h.json.messages.some((x) => x.id === id), "the ended class chat must be purged");
    assert.equal((await req("POST", "/api/classroom/chat", { token: tokenA, body: { room: "7-1", id: `z-${uid()}`, text: "بعد" } })).status, 409);
  });

  await check("class: a new class after the end starts with an empty chat", async () => {
    assert.equal((await req("POST", "/api/classroom", { token: teacherToken, body: { room: "7-1", action: "start", title: "ریاضی تازه" } })).status, 200);
    const h = await req("GET", "/api/classroom/chat?room=7-1", { token: tokenA });
    assert.equal(h.status, 200);
    assert.equal(h.json.messages.length, 0, "zero messages from the previous session");
  });

  await check("class: another staff member joins as host and can end the class; students cannot", async () => {
    const t = await req("POST", "/api/classroom/token", { token: principalToken, body: { room: "7-1" } });
    assert.equal(t.status, 200, JSON.stringify(t.json));
    assert.equal(t.json.canPublish, true, "staff who joins gets full host rights");
    assert.equal((await req("POST", "/api/classroom", { token: tokenA, body: { room: "7-1", action: "end" } })).status, 403);
    assert.equal((await req("POST", "/api/classroom", { token: principalToken, body: { room: "7-1", action: "end" } })).status, 200);
  });

  let groupId;
  let secretChatId;
  await check("group chat: members see messages, non-members do not", async () => {
    groupId = `g_${uid()}`;
    const group = { id: groupId, type: "group", title: "کلاس", memberIds: [studentA.id, studentB.id], createdBy: studentA.id, createdAt: Date.now(), lastActivity: Date.now() };
    const w = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "chats", id: groupId, d: group }] } });
    assert.equal(w.status, 200, JSON.stringify(w.json));
    const msg = { id: `m_${uid()}`, chatId: groupId, senderId: studentA.id, text: "سلام", createdAt: Date.now() };
    const m = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id: msg.id, d: msg }] } });
    assert.equal(m.status, 200);
    const secret = { id: `c_${uid()}`, type: "direct", title: "", memberIds: [studentB.id, "u_other_member"], createdBy: studentB.id, createdAt: Date.now(), lastActivity: Date.now(), directKey: "x" };
    secretChatId = secret.id;
    await req("POST", "/api/state/sync", { token: tokenB, body: { ops: [{ c: "chats", id: secret.id, d: secret }] } });
    const sa = await req("GET", "/api/state", { token: tokenA });
    assert.ok(sa.json.rows.some((r) => r.c === "messages" && r.id === msg.id));
    assert.ok(!sa.json.rows.some((r) => r.c === "chats" && r.id === secret.id), "student A must not see B's direct chat");
  });

  await check("staff: a principal sees a student group they are not in; a non-top staff cannot delete it", async () => {
    const pr = await req("GET", "/api/state", { token: principalToken });
    assert.ok(pr.json.rows.some((r) => r.c === "chats" && r.id === groupId), "principal must see the group");
    const del = await req("POST", "/api/state/sync", { token: teacherToken, body: { ops: [{ c: "chats", id: groupId, del: true }] } });
    assert.equal(del.status, 403, "teacher is not the creator and not top staff");
  });

  // ---- اعلان‌ها ----
  let notifyHead = 0;
  await check("notifications: settings default to on and the endpoint answers", async () => {
    const r = await req("GET", "/api/notifications/settings", { token: tokenB });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.settings.enabled, true);
    assert.equal(r.json.settings.categories.msg_group.on, true);
    assert.equal(r.json.settings.categories.msg_group.sound, true);
  });

  await check("notifications: poll without a cursor starts from the head (no old items)", async () => {
    const r = await req("GET", "/api/notifications/poll", { token: tokenB });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.deepEqual(r.json.items, []);
    assert.equal(typeof r.json.head, "number");
    notifyHead = r.json.head;
  });

  await check("notifications: a group message reaches the other member, never the sender", async () => {
    const id = `m_${uid()}`;
    const send = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id, d: { id, chatId: groupId, senderId: studentA.id, text: "تکلیف فردا", createdAt: Date.now() } }] } });
    assert.equal(send.status, 200);
    const got = await req("GET", `/api/notifications/poll?after=${notifyHead}&wait=10`, { token: tokenB });
    assert.equal(got.status, 200);
    const item = got.json.items.find((x) => x.tag === `chat:${groupId}`);
    assert.ok(item, "student B must be notified");
    assert.equal(item.category, "msg_group");
    assert.ok(item.body.includes("تکلیف فردا"), "preview is on by default");
    const mine = await req("GET", `/api/notifications/poll?after=${notifyHead}&wait=0`, { token: tokenA });
    assert.ok(!mine.json.items.some((x) => x.tag === `chat:${groupId}`), "the sender is not notified");
    notifyHead = got.json.head;
    const again = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id, d: { id, chatId: groupId, senderId: studentA.id, text: "تکلیف فردا", createdAt: Date.now() } }] } });
    assert.equal(again.status, 200);
    await new Promise((r) => setTimeout(r, 1500));
    const dup = await req("GET", `/api/notifications/poll?after=${notifyHead}&wait=0`, { token: tokenB });
    assert.equal(dup.json.items.filter((x) => x.tag === `chat:${groupId}`).length, 0, "the same message is announced once");
  });

  await check("notifications: a muted category is not queued; hidden preview uses the generic text", async () => {
    const off = await req("PUT", "/api/notifications/settings", { token: tokenB, body: { categories: { msg_group: { on: false } } } });
    assert.equal(off.status, 200);
    assert.equal(off.json.settings.categories.msg_group.on, false);
    const id1 = `m_${uid()}`;
    await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id: id1, d: { id: id1, chatId: groupId, senderId: studentA.id, text: "خاموش", createdAt: Date.now() } }] } });
    await new Promise((r) => setTimeout(r, 1500));
    const none = await req("GET", `/api/notifications/poll?after=${notifyHead}&wait=0`, { token: tokenB });
    assert.equal(none.json.items.filter((x) => x.tag === `chat:${groupId}`).length, 0, "muted category stays silent");
    await req("PUT", "/api/notifications/settings", { token: tokenB, body: { categories: { msg_group: { on: true } }, showPreview: false } });
    const id2 = `m_${uid()}`;
    await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id: id2, d: { id: id2, chatId: groupId, senderId: studentA.id, text: "راز", createdAt: Date.now() } }] } });
    const hid = await req("GET", `/api/notifications/poll?after=${notifyHead}&wait=10`, { token: tokenB });
    const item = hid.json.items.find((x) => x.tag === `chat:${groupId}`);
    assert.ok(item, "notified again after turning it back on");
    assert.ok(!item.body.includes("راز"), "hidden preview does not show the message text");
    await req("PUT", "/api/notifications/settings", { token: tokenB, body: { showPreview: true } });
    notifyHead = hid.json.head;
  });

  await check("notifications: invalid quiet-hour times are ignored; valid ones are saved", async () => {
    const bad = await req("PUT", "/api/notifications/settings", { token: tokenB, body: { quiet: { enabled: true, from: "25:00", to: "07:00" } } });
    assert.equal(bad.json.settings.quiet.from, "23:00", "bad time keeps the default");
    assert.equal(bad.json.settings.quiet.enabled, true);
    const ok = await req("PUT", "/api/notifications/settings", { token: tokenB, body: { quiet: { enabled: false, from: "22:30", to: "06:45" } } });
    assert.equal(ok.json.settings.quiet.from, "22:30");
    assert.equal(ok.json.settings.quiet.enabled, false);
  });

  await check("notifications: a partial category change keeps its sibling fields and other categories", async () => {
    const before = await req("GET", "/api/notifications/settings", { token: tokenB });
    const cat = before.json.settings.categories.msg_group;
    const r = await req("PUT", "/api/notifications/settings", { token: tokenB, body: { categories: { msg_group: { on: false } } } });
    const after = r.json.settings;
    assert.equal(after.categories.msg_group.on, false, "the changed field is saved");
    assert.equal(after.categories.msg_group.sound, cat.sound, "sound is untouched");
    assert.equal(after.categories.msg_group.vibrate, cat.vibrate, "vibrate is untouched");
    assert.deepEqual(after.categories.msg_private, before.json.settings.categories.msg_private, "other categories are untouched");
    const again = await req("GET", "/api/notifications/settings", { token: tokenB });
    assert.equal(again.json.settings.categories.msg_group.on, false, "the change persists");
    await req("PUT", "/api/notifications/settings", { token: tokenB, body: { categories: { msg_group: { on: true } } } });
  });

  await check("notifications: poll requires a session", async () => {
    assert.equal((await req("GET", "/api/notifications/poll")).status, 401);
  });

  await check("a student cannot post a message as someone else", async () => {
    const fid = `m_${uid()}`;
    const r = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "messages", id: fid, d: { id: fid, chatId: groupId, senderId: studentB.id, text: "جعلی", createdAt: 1 } }] } });
    assert.equal(r.status, 403);
  });

  await check("a student cannot change another student's role or profile", async () => {
    const r = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentB.id, d: { id: studentB.id, role: "teacher", firstName: "x", lastName: "y", phone: studentB.phone, password: "1", createdAt: 1 } }] } });
    assert.equal(r.status, 403);
  });

  await check("a student cannot change their own role", async () => {
    const r = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { id: studentA.id, role: "principal", firstName: "x", lastName: "y", phone: studentA.phone, password: "1234", createdAt: 1 } }] } });
    assert.equal(r.status, 403);
  });

  await check("a student may update own profile (no role change)", async () => {
    const r = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { id: studentA.id, role: "student", firstName: "رضا", lastName: "ویرایش", phone: studentA.phone, password: "1234", grade: 7, section: "1", createdAt: 1 } }] } });
    assert.equal(r.status, 200);
  });

  await check("a student cannot submit attendance or exam answers for another student", async () => {
    const r1 = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "attendance", id: `2026-01-01:${studentB.id}`, d: { id: `2026-01-01:${studentB.id}`, date: "2026-01-01", studentId: studentB.id, status: "absent" } }] } });
    assert.equal(r1.status, 403);
    const r2 = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "subs", id: "s1", d: { id: "s1", examId: "e", studentId: studentB.id, answers: {}, startedAt: 1 } }] } });
    assert.equal(r2.status, 403);
  });

  await check("own attendance and read-state are allowed; others' read-state is not", async () => {
    const own = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "attendance", id: `2026-01-02:${studentA.id}`, d: { id: `2026-01-02:${studentA.id}`, date: "2026-01-02", studentId: studentA.id, status: "present", auto: true } }, { c: "seen", id: `${studentA.id}:${groupId}`, d: 123 }] } });
    assert.equal(own.status, 200);
    const bad = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "seen", id: `${studentB.id}:${groupId}`, d: 1 }] } });
    assert.equal(bad.status, 403);
  });

  await check("read receipts: chat members see each other's seen time, outsiders do not", async () => {
    // A عضو گروه است و زمان بازدیدش ثبت می‌شود؛ B (عضو گروه) باید آن را ببیند
    const seenKey = `${studentA.id}:${groupId}`;
    const sb = await req("GET", "/api/state", { token: tokenB });
    const seenByB = sb.json.rows.find((r) => r.c === "seen" && r.id === seenKey);
    assert.ok(seenByB, "group member B must see A's seen time for the group");
    assert.equal(seenByB.d, 123);
    // B در گفتگوی خصوصی‌ای است که A عضو آن نیست؛ زمان بازدید B در آن گفتگو نباید به A برسد
    const bKey = `${studentB.id}:${secretChatId}`;
    await req("POST", "/api/state/sync", { token: tokenB, body: { ops: [{ c: "seen", id: bKey, d: 456 }] } });
    const sa = await req("GET", "/api/state", { token: tokenA });
    assert.ok(!sa.json.rows.some((r) => r.c === "seen" && r.id === bKey), "outsider must not see seen time of a private chat");
  });

  await check("sync rejects malformed input", async () => {
    assert.equal((await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "nope", id: "1", d: {} }] } })).status, 400);
    assert.equal((await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "notices", id: "a", d: { id: "b", title: "t" } }] } })).status, 400);
    assert.equal((await req("POST", "/api/state/sync", { token: tokenA, body: { ops: "x" } })).status, 400);
  });

  await check("changes feed returns new rows after a cursor", async () => {
    const head = (await req("GET", "/api/state/changes?since=0", { token: tokenA })).json.head;
    const nid = `n_${uid()}`;
    await req("POST", "/api/state/sync", { token: devToken, body: { ops: [{ c: "notices", id: nid, d: { id: nid, title: "اطلاعیه", body: "متن", audience: "all", createdBy: "dev-root", createdAt: Date.now() } }] } });
    const ch = await req("GET", `/api/state/changes?since=${head}`, { token: tokenA });
    assert.ok(ch.json.changes.some((c) => c.c === "notices" && c.id === nid));
    const none = await req("GET", `/api/state/changes?since=${ch.json.head}`, { token: tokenA });
    assert.equal(none.json.changes.length, 0);
    assert.equal((await req("GET", "/api/state/changes?since=-1", { token: tokenA })).status, 400);
  });

  await check("upload: unsupported file type rejected (415)", async () => {
    const f = new FormData();
    f.append("file", new Blob(["hello world"], { type: "text/plain" }), "a.txt");
    const r = await req("POST", "/api/upload", { token: tokenA, form: f });
    assert.equal(r.status, 415);
  });

  await check("upload: real image bytes pass the sniff; storage config is checked", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    const f = new FormData();
    f.append("file", new Blob([png], { type: "image/png" }), "a.png");
    const r = await req("POST", "/api/upload", { token: tokenA, form: f });
    // بدون تنظیم Supabase باید 503 بدهد (نه 500 یا 415)
    assert.equal(r.status, 503);
  });

  await check("registration avatar upload works before login (purpose=registration)", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    const f = new FormData();
    f.append("purpose", "registration");
    f.append("file", new Blob([png], { type: "image/png" }), "avatar.png");
    const r = await req("POST", "/api/upload", { form: f });
    // بدون نشست پذیرفته می‌شود؛ بدون تنظیم Supabase در آزمون باید 503 بدهد (نه 401)
    assert.equal(r.status, 503);
  });

  await check("registration upload still refuses non-images", async () => {
    const f = new FormData();
    f.append("purpose", "registration");
    f.append("file", new Blob([Buffer.from("not an image")], { type: "text/plain" }), "a.txt");
    assert.equal((await req("POST", "/api/upload", { form: f })).status, 415);
  });

  await check("avatar must be a stored image: foreign URL is rejected, clearing is allowed", async () => {
    const base = { id: studentA.id, role: "student", firstName: "رضا", lastName: "ویرایش", phone: studentA.phone, password: "1234", grade: 7, section: "1", createdAt: 1 };
    const bad = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: "https://evil.example/x.png" } }] } });
    assert.equal(bad.status, 400);
    const clear = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: "" } }] } });
    assert.equal(clear.status, 200);
  });

  await check("inline avatar: real image bytes saved, forged or oversized rejected, other students see it", async () => {
    const base = { id: studentA.id, role: "student", firstName: "رضا", lastName: "ویرایش", phone: studentA.phone, password: "1234", grade: 7, section: "1", createdAt: 1 };
    const jpegB64 = Buffer.from("ffd8ffe000104a46494600010100000100010000ffdb", "hex").toString("base64");
    const good = `data:image/jpeg;base64,${jpegB64}`;
    const ok = await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: good } }] } });
    assert.equal(ok.status, 200);
    const forged = `data:image/jpeg;base64,${Buffer.from("not an image at all").toString("base64")}`;
    assert.equal((await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: forged } }] } })).status, 400);
    const huge = `data:image/jpeg;base64,${jpegB64}${"A".repeat(41000)}`;
    assert.equal((await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: huge } }] } })).status, 400);
    const sb = await req("GET", "/api/state", { token: tokenB });
    const seenByB = sb.json.rows.find((r) => r.c === "users" && r.id === studentA.id);
    assert.equal(seenByB.d.avatar, good, "another student receives the avatar");
    await req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d: { ...base, avatar: "" } }] } });
  });

  await check("theme: saved on the account, normalized, foreign wallpaper URLs rejected", async () => {
    const base = { id: studentA.id, role: "student", firstName: "رضا", lastName: "ویرایش", phone: studentA.phone, password: "1234", grade: 7, section: "1", createdAt: 1 };
    const save = (d) => req("POST", "/api/state/sync", { token: tokenA, body: { ops: [{ c: "users", id: studentA.id, d }] } });
    const theme = { presetId: "ocean", mode: "dark", accent: "#38bdf8", mine: "#0e7490", mineText: "", chatBg: "#0b2a3c", chatBg2: "#061722", chatAngle: 160, texture: "waves", textureColor: "#67e8f9", textureOpacity: 12, textureScale: 100, wallpaperUrl: "", wallpaperDim: 0 };
    assert.equal((await save({ ...base, theme })).status, 200);
    const sb = await req("GET", "/api/state", { token: tokenB });
    const seen = sb.json.rows.find((r) => r.c === "users" && r.id === studentA.id);
    assert.equal(seen.d.theme.texture, "waves", "theme is stored on the user record");
    assert.equal(seen.d.theme.accent, "#38bdf8");
    const junkTheme = { accent: "javascript:alert(1)", texture: "<img>", textureOpacity: 999 };
    assert.equal((await save({ ...base, theme: junkTheme })).status, 200, "garbage theme values are normalized, not fatal");
    const after = (await req("GET", "/api/state", { token: tokenB })).json.rows.find((r) => r.c === "users" && r.id === studentA.id);
    assert.equal(after.d.theme.accent, "#58b662");
    assert.equal(after.d.theme.texture, "none");
    assert.equal(after.d.theme.textureOpacity, 60);
    const evilTheme = { ...theme, wallpaperUrl: "https://evil.example/bg.jpg" };
    assert.equal((await save({ ...base, theme: evilTheme })).status, 400, "wallpaper must be a stored image");
    await save({ ...base });
  });

  await check("upload requires a session", async () => {
    const f = new FormData();
    f.append("file", new Blob(["x"], { type: "image/png" }), "a.png");
    assert.equal((await req("POST", "/api/upload", { form: f })).status, 401);
  });

  await check("wipe is restricted to managers and needs the wipe password", async () => {
    assert.equal((await req("POST", "/api/state/wipe/verify", { token: tokenA, body: { deletePassword: WIPE_PASS } })).status, 403);
    assert.equal((await req("POST", "/api/state/wipe/verify", { token: teacherToken, body: { deletePassword: WIPE_PASS } })).status, 403);
    assert.equal((await req("POST", "/api/state/wipe/verify", { token: devToken, body: { deletePassword: "bad" } })).status, 403);
    assert.equal((await req("POST", "/api/state/wipe/verify", { token: devToken, body: { deletePassword: WIPE_PASS } })).status, 200);
  });

  await check("logout invalidates the session token", async () => {
    const l = await req("POST", "/api/auth/login", { body: { phone: studentA.phone, password: studentA.password } });
    await req("POST", "/api/auth/logout", { token: l.json.token });
    assert.equal((await req("GET", "/api/state", { token: l.json.token })).status, 401);
  });

  await check("full wipe returns the site to zero data and ends all sessions", async () => {
    const r = await req("POST", "/api/state/wipe", { token: devToken, body: { deletePassword: WIPE_PASS } });
    assert.equal(r.status, 200);
    assert.ok(r.json.removedRecords > 0);
    assert.equal((await req("GET", "/api/state", { token: devToken })).status, 401);
    const d = await req("POST", "/api/auth/login", { body: DEV });
    const s = await req("GET", "/api/state", { token: d.json.token });
    assert.deepEqual(s.json.rows, []);
    // پس از پاک‌سازی ثبت‌نام دوباره‌ی یک کاربر با همان شماره ممکن است
    assert.equal((await req("POST", "/api/auth/login", { body: { phone: studentA.phone, password: studentA.password } })).status, 401);
  });
}


try {
  await main();
} catch {
  // ادامه‌ی گزارش
}
console.log(results.join("\n"));
console.log(`\n${passed} passed, ${results.filter((r) => r.startsWith("FAIL")).length} failed`);
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
