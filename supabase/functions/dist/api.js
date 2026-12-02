var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/app/api/auth/login/route.ts
var route_exports = {};
__export(route_exports, {
  POST: () => POST,
  dynamic: () => dynamic
});

// src/db/index.ts
import { Pool, types } from "npm:pg@8.20.0";

// src/db/schema.ts
var SCHEMA_SQL = `
begin;
select pg_advisory_xact_lock(724211);

-- \u0647\u0645\u0647\u200C\u06CC \u062F\u0627\u062F\u0647\u200C\u0647\u0627\u06CC \u0633\u0627\u0645\u0627\u0646\u0647 (\u06A9\u0627\u0631\u0628\u0631\u0627\u0646\u060C \u06AF\u0641\u062A\u06AF\u0648\u0647\u0627\u060C \u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u060C \u0622\u0632\u0645\u0648\u0646\u200C\u0647\u0627\u060C \u062A\u06A9\u0627\u0644\u06CC\u0641\u060C \u062D\u0636\u0648\u0631\u060C \u0627\u0637\u0644\u0627\u0639\u06CC\u0647\u200C\u0647\u0627\u060C \u2026)
-- \u0647\u0631 \u0631\u06A9\u0648\u0631\u062F \u06CC\u06A9 \u0631\u062F\u06CC\u0641 \u0627\u0633\u062A\u061B rev \u0634\u0645\u0627\u0631\u0647\u200C\u06CC \u062A\u0631\u062A\u06CC\u0628 \u062A\u063A\u06CC\u06CC\u0631 \u0628\u0631\u0627\u06CC \u0647\u0645\u06AF\u0627\u0645\u200C\u0633\u0627\u0632\u06CC \u0628\u06CC\u0646 \u06A9\u0627\u0631\u0628\u0631\u0627\u0646 \u0627\u0633\u062A.
create table if not exists hamdel_records (
  collection text not null,
  id         text not null,
  data       jsonb not null,
  rev        bigint not null,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index if not exists hamdel_records_rev_idx on hamdel_records (rev);

-- \u0634\u0645\u0627\u0631\u0647\u200C\u06CC \u062A\u0644\u0641\u0646 \u0647\u0631 \u06A9\u0627\u0631\u0628\u0631 \u0641\u0639\u0627\u0644 \u06CC\u06A9\u062A\u0627\u0633\u062A (\u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u0647\u0645\u200C\u0632\u0645\u0627\u0646 \u062F\u0648 \u06A9\u0627\u0631\u0628\u0631 \u0628\u0627 \u06CC\u06A9 \u0634\u0645\u0627\u0631\u0647 \u0645\u0645\u06A9\u0646 \u0646\u06CC\u0633\u062A)
create unique index if not exists hamdel_users_phone_uq
  on hamdel_records ((data->>'phone'))
  where collection = 'users' and deleted = false;

create sequence if not exists hamdel_rev_seq;

-- \u0646\u0634\u0633\u062A\u200C\u0647\u0627\u06CC \u0648\u0631\u0648\u062F (\u062A\u0648\u06A9\u0646 \u0628\u0647 \u0635\u0648\u0631\u062A \u0647\u0634 \u0630\u062E\u06CC\u0631\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F)
create table if not exists hamdel_sessions (
  token_hash   text primary key,
  user_id      text not null,
  is_dev       boolean not null default false,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null
);
create index if not exists hamdel_sessions_expires_idx on hamdel_sessions (expires_at);

-- \u0641\u0647\u0631\u0633\u062A \u0641\u0627\u06CC\u0644\u200C\u0647\u0627\u06CC \u062A\u0635\u0648\u06CC\u0631\u06CC \u06A9\u0647 \u062F\u0631 Supabase Storage \u0630\u062E\u06CC\u0631\u0647 \u0634\u062F\u0647\u200C\u0627\u0646\u062F (\u0628\u0631\u0627\u06CC \u067E\u0627\u06A9\u200C\u0633\u0627\u0632\u06CC \u06A9\u0627\u0645\u0644)
create table if not exists hamdel_media (
  path       text primary key,
  public_url text not null,
  created_at timestamptz not null default now()
);

-- \u062F\u0633\u062A\u0631\u0633\u06CC \u0645\u0633\u062A\u0642\u06CC\u0645 \u0627\u0632 \u06A9\u0644\u06CC\u062F\u0647\u0627\u06CC \u0639\u0645\u0648\u0645\u06CC (anon / authenticated) \u0628\u0647 \u062C\u062F\u0627\u0648\u0644 \u0628\u0633\u062A\u0647 \u0627\u0633\u062A\u061B
-- \u0641\u0642\u0637 \u0633\u0631\u0648\u0631 \u0628\u0627 \u0627\u062A\u0635\u0627\u0644 \u0645\u0633\u062A\u0642\u06CC\u0645 PostgreSQL \u0628\u0647 \u062F\u0627\u062F\u0647\u200C\u0647\u0627 \u062F\u0633\u062A\u0631\u0633\u06CC \u062F\u0627\u0631\u062F.
-- \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646: \u0648\u0636\u0639\u06CC\u062A \u0627\u062A\u0627\u0642 \u0647\u0631 \u06A9\u0644\u0627\u0633 (\u0634\u0646\u0627\u0633\u0647\u200C\u06CC \u0627\u062A\u0627\u0642 \xAB\u067E\u0627\u06CC\u0647-\u0634\u0639\u0628\u0647\xBB\u060C \u0645\u062B\u0644\u0627\u064B 9-1)
create table if not exists hamdel_live_rooms (
  room_id    text primary key,
  teacher_id text not null,
  live       boolean not null default false,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- \u062D\u0627\u0636\u0631\u06CC\u0646 \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646: \u062F\u0633\u062A \u0628\u0627\u0644\u0627\u060C \u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u0635\u062D\u0628\u062A \u0648 \u0622\u062E\u0631\u06CC\u0646 \u0632\u0645\u0627\u0646 \u062F\u06CC\u062F\u0647\u200C\u0634\u062F\u0646
create table if not exists hamdel_live_members (
  room_id   text not null,
  user_id   text not null,
  name      text not null default '',
  hand      boolean not null default false,
  speaking  boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- \u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u0633\u06CC\u06AF\u0646\u0627\u0644\u200C\u062F\u0647\u06CC WebRTC (\u067E\u06CC\u0634\u0646\u0647\u0627\u062F\u060C \u067E\u0627\u0633\u062E\u060C ICE) \u0628\u06CC\u0646 \u0645\u062F\u0631\u0633 \u0648 \u0647\u0631 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632.
-- \u067E\u0633 \u0627\u0632 \u062E\u0648\u0627\u0646\u062F\u0647\u200C\u0634\u062F\u0646 \u062D\u0630\u0641 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F.
create table if not exists hamdel_signals (
  id         bigserial primary key,
  room_id    text not null,
  from_id    text not null,
  to_id      text not null,
  kind       text not null,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists hamdel_signals_to_idx on hamdel_signals (to_id, id);

-- \u0648\u0636\u0639\u06CC\u062A \u0686\u062A \u06A9\u0644\u0627\u0633 (\u0628\u0627\u0632/\u0628\u0633\u062A\u0647) \u0631\u0648\u06CC \u062E\u0648\u062F \u0627\u062A\u0627\u0642 \u0630\u062E\u06CC\u0631\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F \u062A\u0627 \u0648\u0631\u0648\u062F \u062F\u0648\u0628\u0627\u0631\u0647\u200C\u06CC \u0645\u062F\u0631\u0633 \u06CC\u0627 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632 \u0647\u0645\u0627\u0646 \u0631\u0627 \u0628\u0628\u06CC\u0646\u062F
alter table hamdel_live_rooms add column if not exists chat_open boolean not null default true;
-- \u0639\u0646\u0648\u0627\u0646 \u06A9\u0644\u0627\u0633 (\u0627\u0644\u0632\u0627\u0645\u06CC)\u060C \u0646\u0648\u0639 \u06A9\u0644\u0627\u0633 (\u067E\u0627\u06CC\u0647/\u0634\u0639\u0628\u0647 \u06CC\u0627 \u0622\u0632\u0627\u062F) \u0648 \u0644\u06CC\u0646\u06A9 \u0648\u0631\u0648\u062F \u06CC\u06A9\u062A\u0627 \u06A9\u0647 \u0628\u0627 \u067E\u0627\u06CC\u0627\u0646 \u06A9\u0644\u0627\u0633 \u0628\u0627\u0637\u0644 \u0645\u06CC\u200C\u0634\u0648\u062F
alter table hamdel_live_rooms add column if not exists title text not null default '';
alter table hamdel_live_rooms add column if not exists kind text not null default 'section';
alter table hamdel_live_rooms add column if not exists join_token text;
create unique index if not exists hamdel_live_rooms_token_idx on hamdel_live_rooms (join_token) where join_token is not null;

-- \u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u0686\u062A \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646\u061B \u0627\u0631\u0633\u0627\u0644 \u0632\u0646\u062F\u0647 \u0627\u0632 LiveKit \u0645\u06CC\u200C\u0631\u0648\u062F \u0648 \u0627\u06CC\u0646 \u062C\u062F\u0648\u0644 \u062A\u0627\u0631\u06CC\u062E\u0686\u0647\u200C\u06CC \u0645\u0627\u0646\u062F\u06AF\u0627\u0631 \u0627\u0633\u062A
create table if not exists hamdel_live_chat (
  id         text primary key,
  room_id    text not null,
  user_id    text not null,
  name       text not null default '',
  body       text not null,
  created_at bigint not null
);
create index if not exists hamdel_live_chat_room_idx on hamdel_live_chat (room_id, created_at);

-- \u0635\u0641 \u0627\u0639\u0644\u0627\u0646\u200C\u0647\u0627: \u0647\u0631 \u0627\u0639\u0644\u0627\u0646 \u0628\u0631\u0627\u06CC \u06CC\u06A9 \u06A9\u0627\u0631\u0628\u0631\u061B dedupe \u062C\u0644\u0648\u06CC \u0627\u0631\u0633\u0627\u0644 \u062F\u0648\u0628\u0627\u0631\u0647\u200C\u06CC \u06CC\u06A9 \u0631\u0648\u06CC\u062F\u0627\u062F \u0631\u0627 \u0645\u06CC\u200C\u06AF\u06CC\u0631\u062F
create table if not exists hamdel_notifications (
  id         bigserial primary key,
  user_id    text not null,
  category   text not null,
  title      text not null,
  body       text not null default '',
  chat_id    text,
  view       text not null default '',
  tag        text not null default '',
  silent     boolean not null default false,
  vibrate    boolean not null default false,
  dedupe     text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists hamdel_notifications_dedupe_uq on hamdel_notifications (user_id, dedupe);
create index if not exists hamdel_notifications_user_idx on hamdel_notifications (user_id, id);
create index if not exists hamdel_notifications_created_idx on hamdel_notifications (created_at);

-- \u0627\u0634\u062A\u0631\u0627\u06A9\u200C\u0647\u0627\u06CC Web Push \u0645\u0631\u0648\u0631\u06AF\u0631 \u0648 \u0648\u06CC\u0646\u062F\u0648\u0632 (\u0647\u0631 \u062F\u0633\u062A\u06AF\u0627\u0647 \u06CC\u06A9 endpoint)
create table if not exists hamdel_push_subs (
  endpoint   text primary key,
  user_id    text not null,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists hamdel_push_subs_user_idx on hamdel_push_subs (user_id);

alter table hamdel_notifications enable row level security;
alter table hamdel_push_subs enable row level security;
alter table hamdel_live_chat enable row level security;
alter table hamdel_live_rooms enable row level security;
alter table hamdel_live_members enable row level security;
alter table hamdel_signals enable row level security;
alter table hamdel_records enable row level security;
alter table hamdel_sessions enable row level security;
alter table hamdel_media enable row level security;

commit;
`;

// src/db/index.ts
types.setTypeParser(types.builtins.INT8, (v) => Number(v));
var globals = globalThis;
function createPool() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("\u0645\u062A\u063A\u06CC\u0631 DATABASE_URL \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  }
  const host = new URL(url).hostname;
  const isLocal = host === "127.0.0.1" || host === "localhost";
  const useSsl = !isLocal || process.env.PG_SSL === "true";
  const onVercel = Boolean(process.env.VERCEL);
  return new Pool({
    connectionString: url,
    ssl: useSsl ? { rejectUnauthorized: false } : void 0,
    max: Number(process.env.PG_POOL_MAX ?? (onVercel ? 3 : 10)),
    idleTimeoutMillis: 2e4,
    connectionTimeoutMillis: 1e4,
    allowExitOnIdle: onVercel
  });
}
function getPool() {
  globals.__hamdelPool ??= createPool();
  return globals.__hamdelPool;
}
function ensureSchema() {
  globals.__hamdelSchema ??= getPool().query(SCHEMA_SQL).then(() => void 0).catch((err) => {
    globals.__hamdelSchema = void 0;
    throw err;
  });
  return globals.__hamdelSchema;
}
async function query(text, params) {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return { rows: res.rows, rowCount: res.rowCount ?? 0 };
}

// src/lib/collections.ts
var COLLECTION_KINDS = {
  users: "array",
  chats: "array",
  messages: "array",
  exams: "array",
  subs: "array",
  attendance: "array",
  notices: "array",
  noticeReads: "record",
  perms: "array",
  seen: "record",
  homeworks: "array",
  hwsubs: "array",
  /** پیش‌نویس‌های هر کاربر (متن گفتگو، پاسخ آزمون و تکلیف) — فقط برای خود او دیده می‌شود */
  drafts: "array"
};
var COLLECTION_KEYS = Object.keys(COLLECTION_KINDS);
var isCollectionKey = (v) => typeof v === "string" && Object.prototype.hasOwnProperty.call(COLLECTION_KINDS, v);
var MANAGER_ROLES = ["developer", "principal", "edu_deputy", "cultural_deputy"];
var SENSITIVE_VIEWER_ROLES = [...MANAGER_ROLES, "teacher"];
var PRIVATE_USER_FIELDS = ["password", "nationalId", "address", "birthDate", "phone", "fatherName"];
var STAFF_ROLE_VALUES = [
  "teacher",
  "edu_deputy",
  "cultural_deputy",
  "tech_deputy",
  "counselor",
  "principal"
];
var REGISTRABLE_ROLES = ["student", ...STAFF_ROLE_VALUES];
var DEV_USER_ID = "dev-root";
var isManagerRole = (role) => MANAGER_ROLES.includes(role ?? "");
var isSensitiveViewerRole = (role) => SENSITIVE_VIEWER_ROLES.includes(role ?? "");
var isTopStaffRole = (role) => role === "principal" || role === "edu_deputy" || role === "developer";

// src/lib/secrets.ts
var STAFF_KEY_HASH = process.env.HAMDEL_STAFF_KEY_HASH?.trim() || "cb335f269ee1ad2666ed37d1ef5b47ac51be675275b2749a8807226e850068a9";
var DEV_LOGIN_HASH = process.env.HAMDEL_DEV_LOGIN_HASH?.trim() || "5d7e93b5b4e722847b43a975781ccf010b7eeac0017698171f8188aeaece2e1b";
var WIPE_HASH = process.env.HAMDEL_WIPE_HASH?.trim() || "408a5ee676694af19215cb22b2cd871e39c693f907933583ece00eda8d73ee16";
async function sha256(text) {
  const { createHash: createHash2 } = await import("node:crypto");
  return createHash2("sha256").update(text, "utf8").digest("hex");
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyStaffKey(input) {
  return safeEqual(await sha256(input.trim()), STAFF_KEY_HASH);
}
async function verifyDevLogin(phone, password) {
  return safeEqual(await sha256(`${phone.trim()}|${password.trim()}`), DEV_LOGIN_HASH);
}
async function verifyWipePassword(input) {
  return safeEqual(await sha256(input.trim()), WIPE_HASH);
}

// src/lib/server/http.ts
var NO_STORE = { "Cache-Control": "no-store" };
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function errorResponse(err) {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status, headers: NO_STORE });
  }
  const pgCode = err?.code;
  if (pgCode === "23505") {
    return Response.json(
      { error: "\u0627\u06CC\u0646 \u0645\u0642\u062F\u0627\u0631 (\u0645\u062B\u0644\u0627\u064B \u0634\u0645\u0627\u0631\u0647 \u062A\u0644\u0641\u0646) \u0642\u0628\u0644\u0627\u064B \u062B\u0628\u062A \u0634\u062F\u0647 \u0627\u0633\u062A." },
      { status: 409, headers: NO_STORE }
    );
  }
  console.error("[api]", err);
  return Response.json(
    { error: "\u062E\u0637\u0627\u06CC \u062F\u0627\u062E\u0644\u06CC \u0633\u0631\u0648\u0631\u061B \u0644\u0637\u0641\u0627\u064B \u062F\u0648\u0628\u0627\u0631\u0647 \u062A\u0644\u0627\u0634 \u06A9\u0646\u06CC\u062F." },
    { status: 500, headers: NO_STORE }
  );
}
async function readJson(req) {
  let value;
  try {
    value = await req.json();
  } catch {
    throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
  return value;
}
function clientIp(req) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "unknown";
}
var hits = /* @__PURE__ */ new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new HttpError(429, "\u062A\u0639\u062F\u0627\u062F \u062F\u0631\u062E\u0648\u0627\u0633\u062A\u200C\u0647\u0627 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0627\u0633\u062A\u061B \u06A9\u0645\u06CC \u0635\u0628\u0631 \u06A9\u0646\u06CC\u062F.");
  }
  recent.push(now);
  hits.set(key, recent);
}

// src/lib/server/session.ts
import { createHash, randomBytes } from "node:crypto";
var SESSION_TTL_DAYS = 30;
var hashToken = (token) => createHash("sha256").update(token).digest("hex");
function bearerToken(req) {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,128})$/.exec(header);
  return match ? match[1] : null;
}
async function createSession(userId, dev) {
  const token = randomBytes(32).toString("base64url");
  await query(
    `insert into hamdel_sessions (token_hash, user_id, is_dev, expires_at)
     values ($1, $2, $3, now() + make_interval(days => $4))`,
    [hashToken(token), userId, dev, SESSION_TTL_DAYS]
  );
  await query(`delete from hamdel_sessions where expires_at < now()`);
  return token;
}
async function viewerFromRequest(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const { rows } = await query(
    `select s.user_id, s.is_dev, u.data
       from hamdel_sessions s
       left join hamdel_records u
         on u.collection = 'users' and u.id = s.user_id and u.deleted = false
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)]
  );
  const session = rows[0];
  if (!session) return null;
  if (session.is_dev) {
    return { id: DEV_USER_ID, role: "developer", dev: true, name: "\u0645\u062F\u06CC\u0631 \u0627\u0631\u0634\u062F" };
  }
  const data = session.data;
  if (!data) return null;
  return {
    id: session.user_id,
    role: String(data.role ?? "student"),
    dev: false,
    name: `${String(data.firstName ?? "")} ${String(data.lastName ?? "")}`.trim()
  };
}
async function requireViewer(req) {
  const viewer = await viewerFromRequest(req);
  if (!viewer) throw new HttpError(401, "\u0646\u0634\u0633\u062A \u0634\u0645\u0627 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A\u061B \u062F\u0648\u0628\u0627\u0631\u0647 \u0648\u0627\u0631\u062F \u0634\u0648\u06CC\u062F.");
  return viewer;
}
async function requireManager(req) {
  const viewer = await requireViewer(req);
  if (!isManagerRole(viewer.role)) {
    throw new HttpError(403, "\u0627\u06CC\u0646 \u0639\u0645\u0644\u06CC\u0627\u062A \u0641\u0642\u0637 \u0628\u0631\u0627\u06CC \u0645\u062F\u06CC\u0631\u06CC\u062A \u0645\u062F\u0631\u0633\u0647 \u0645\u062C\u0627\u0632 \u0627\u0633\u062A.");
  }
  return viewer;
}
async function destroySession(req) {
  const token = bearerToken(req);
  if (token) await query(`delete from hamdel_sessions where token_hash = $1`, [hashToken(token)]);
}

// src/app/api/auth/login/route.ts
var dynamic = "force-dynamic";
async function POST(req) {
  try {
    rateLimit(`login:${clientIp(req)}`, 30, 10 * 60 * 1e3);
    const body = await readJson(req);
    const phone = String(body.phone ?? "").trim();
    const password = String(body.password ?? "").trim();
    if (!phone || !password) throw new HttpError(400, "\u0634\u0645\u0627\u0631\u0647 \u062A\u0644\u0641\u0646 \u0648 \u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.");
    if (await verifyDevLogin(phone, password)) {
      const token2 = await createSession(DEV_USER_ID, true);
      return Response.json({ token: token2, dev: true, user: null }, { headers: NO_STORE });
    }
    const found = await query(
      `select id, data from hamdel_records
        where collection = 'users' and deleted = false and data->>'phone' = $1
        limit 1`,
      [phone]
    );
    const row = found.rows[0];
    if (!row) throw new HttpError(401, "\u06A9\u0627\u0631\u0628\u0631\u06CC \u0628\u0627 \u0627\u06CC\u0646 \u0634\u0645\u0627\u0631\u0647 \u062A\u0644\u0641\u0646 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F.");
    if (String(row.data.password ?? "") !== password) throw new HttpError(401, "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0627\u0634\u062A\u0628\u0627\u0647 \u0627\u0633\u062A.");
    const now = Date.now();
    await query(
      `update hamdel_records
          set data = jsonb_set(data, '{lastLoginAt}', to_jsonb($2::bigint)),
              rev = nextval('hamdel_rev_seq'),
              updated_at = now()
        where collection = 'users' and id = $1`,
      [row.id, now]
    );
    const token = await createSession(row.id, false);
    return Response.json(
      { token, dev: false, user: { ...row.data, id: row.id, lastLoginAt: now } },
      { headers: NO_STORE }
    );
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/auth/logout/route.ts
var route_exports2 = {};
__export(route_exports2, {
  POST: () => POST2,
  dynamic: () => dynamic2
});
var dynamic2 = "force-dynamic";
async function POST2(req) {
  try {
    await destroySession(req);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/auth/register/route.ts
var route_exports3 = {};
__export(route_exports3, {
  POST: () => POST3,
  dynamic: () => dynamic3
});
import { randomBytes as randomBytes2 } from "node:crypto";

// src/lib/server/storage.ts
import { randomUUID } from "node:crypto";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
var BUCKET = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "hamdel-media";
var MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
var CHAT_MIME = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/aac": "aac",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "text/plain": "txt",
  "application/zip": "zip",
  "application/vnd.rar": "rar",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};
var CHAT_MAX_BYTES = 25 * 1024 * 1024;
var VOICE_MAX_BYTES = 20 * 1024 * 1024;
var ALLOWED_MIME = Object.keys(CHAT_MIME);
var client = null;
function storageClient() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new HttpError(503, "\u0630\u062E\u06CC\u0631\u0647\u200C\u0633\u0627\u0632\u06CC \u062A\u0635\u0627\u0648\u06CC\u0631 \u0647\u0646\u0648\u0632 \u067E\u06CC\u06A9\u0631\u0628\u0646\u062F\u06CC \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  }
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
var bucketReady = null;
function ensureBucket() {
  bucketReady ??= (async () => {
    const s = storageClient();
    const existing = await s.storage.getBucket(BUCKET);
    if (!existing.error) {
      const upd = await s.storage.updateBucket(BUCKET, {
        public: true,
        fileSizeLimit: CHAT_MAX_BYTES,
        allowedMimeTypes: ALLOWED_MIME
      });
      if (upd.error) console.error("[storage bucket update]", upd.error.message);
      return;
    }
    const created = await s.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: CHAT_MAX_BYTES,
      allowedMimeTypes: ALLOWED_MIME
    });
    if (created.error && !/already exists|duplicate/i.test(created.error.message)) {
      throw created.error;
    }
  })().catch((err) => {
    bucketReady = null;
    throw err;
  });
  return bucketReady;
}
function storedImagePrefix() {
  const base = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  return base ? `${base}/storage/v1/object/public/${BUCKET}/` : null;
}
function isStoredImageUrl(url) {
  const prefix = storedImagePrefix();
  return typeof url === "string" && !!prefix && url.length <= 1e3 && url.startsWith(prefix) && url.length > prefix.length;
}
var AVATAR_MAX_CHARS = 4e4;
function isInlineAvatar(url) {
  if (typeof url !== "string" || url.length > AVATAR_MAX_CHARS) return false;
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!m) return false;
  const bytes = new Uint8Array(Buffer.from(m[2], "base64"));
  return sniffImage(bytes) !== null;
}
function sniffImage(b) {
  if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return "image/jpeg";
  if (b.length >= 4 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return "image/png";
  if (b.length >= 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80) {
    return "image/webp";
  }
  if (b.length >= 4 && b[0] === 71 && b[1] === 73 && b[2] === 70 && b[3] === 56) return "image/gif";
  return null;
}
var EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};
async function storageStatus() {
  try {
    const s = storageClient();
    const { data, error } = await s.storage.getBucket(BUCKET);
    if (error || !data) {
      return { ok: false, bucket: BUCKET, error: error?.message ?? "bucket not found" };
    }
    return { ok: true, bucket: BUCKET, public: data.public };
  } catch (err) {
    return { ok: false, bucket: BUCKET, error: err instanceof Error ? err.message : "unknown" };
  }
}
async function storeImage(bytes, mime) {
  try {
    await ensureBucket();
  } catch (err) {
    console.error("[storage bucket]", err instanceof Error ? err.message : err);
    throw new HttpError(503, "\u0641\u0636\u0627\u06CC \u0630\u062E\u06CC\u0631\u0647\u200C\u06CC \u062A\u0635\u0627\u0648\u06CC\u0631 \u062F\u0631 \u062F\u0633\u062A\u0631\u0633 \u0646\u06CC\u0633\u062A\u061B \u06A9\u0645\u06CC \u0628\u0639\u062F \u062F\u0648\u0628\u0627\u0631\u0647 \u062A\u0644\u0627\u0634 \u06A9\u0646\u06CC\u062F.");
  }
  const s = storageClient();
  const now = /* @__PURE__ */ new Date();
  const path = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${EXT[mime]}`;
  const { error } = await s.storage.from(BUCKET).upload(path, bytes, {
    contentType: mime,
    upsert: false,
    cacheControl: "31536000"
  });
  if (error) {
    console.error("[storage upload]", error.message);
    throw new HttpError(502, "\u0630\u062E\u06CC\u0631\u0647\u200C\u06CC \u062A\u0635\u0648\u06CC\u0631 \u062F\u0631 \u0641\u0636\u0627\u06CC \u0627\u0628\u0631\u06CC \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062F\u061B \u062F\u0648\u0628\u0627\u0631\u0647 \u062A\u0644\u0627\u0634 \u06A9\u0646\u06CC\u062F.");
  }
  const url = s.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  await query(
    `insert into hamdel_media (path, public_url) values ($1, $2) on conflict (path) do nothing`,
    [path, url]
  );
  return { path, url };
}
async function purgeAllMedia() {
  const { rows } = await query(`select path from hamdel_media`);
  if (rows.length === 0) return 0;
  const s = storageClient();
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100).map((r) => r.path);
    const { error } = await s.storage.from(BUCKET).remove(chunk);
    if (error) {
      console.error("[storage purge]", error.message);
      throw new HttpError(502, "\u062D\u0630\u0641 \u0641\u0627\u06CC\u0644\u200C\u0647\u0627\u06CC \u062A\u0635\u0648\u06CC\u0631\u06CC \u0646\u0627\u0645\u0648\u0641\u0642 \u0628\u0648\u062F\u061B \u062F\u0648\u0628\u0627\u0631\u0647 \u062A\u0644\u0627\u0634 \u06A9\u0646\u06CC\u062F.");
    }
  }
  await query(`delete from hamdel_media`);
  return rows.length;
}
function isStoredChatUrl(url) {
  const base = storedImagePrefix();
  return typeof url === "string" && !!base && url.length <= 1e3 && url.startsWith(`${base}chat/`) && url.length > base.length + 5;
}
async function createChatUpload(mime) {
  const ext = CHAT_MIME[mime];
  if (!ext) throw new HttpError(415, "\u0627\u06CC\u0646 \u0646\u0648\u0639 \u0641\u0627\u06CC\u0644 \u067E\u0630\u06CC\u0631\u0641\u062A\u0647 \u0646\u0645\u06CC\u200C\u0634\u0648\u062F.");
  await ensureBucket();
  const base = storedImagePrefix();
  if (!base) throw new HttpError(503, "\u0630\u062E\u06CC\u0631\u0647\u200C\u0633\u0627\u0632\u06CC \u0641\u0627\u06CC\u0644 \u0647\u0646\u0648\u0632 \u067E\u06CC\u06A9\u0631\u0628\u0646\u062F\u06CC \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  const path = `chat/${randomUUID()}.${ext}`;
  const { data, error } = await storageClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[storage sign]", error?.message);
    throw new HttpError(503, "\u0622\u067E\u0644\u0648\u062F \u0641\u0627\u06CC\u0644 \u062F\u0631 \u0627\u06CC\u0646 \u0644\u062D\u0638\u0647 \u0645\u0645\u06A9\u0646 \u0646\u06CC\u0633\u062A\u061B \u06A9\u0645\u06CC \u0628\u0639\u062F \u062F\u0648\u0628\u0627\u0631\u0647 \u062A\u0644\u0627\u0634 \u06A9\u0646\u06CC\u062F.");
  }
  await query(
    `insert into hamdel_media (path, public_url) values ($1, $2) on conflict (path) do nothing`,
    [path, `${base}${path}`]
  );
  return { uploadUrl: data.signedUrl, url: `${base}${path}` };
}

// src/app/api/auth/register/route.ts
var dynamic3 = "force-dynamic";
var STR_FIELDS = ["firstName", "lastName", "fatherName", "nationalId", "address", "birthDate", "section", "bio"];
var MAX_LEN = 200;
function cleanText(v, field, required = false) {
  if (v === void 0 || v === null || v === "") {
    if (required) throw new HttpError(400, `\u0641\u06CC\u0644\u062F \xAB${field}\xBB \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A.`);
    return void 0;
  }
  if (typeof v !== "string") throw new HttpError(400, `\u0641\u06CC\u0644\u062F \xAB${field}\xBB \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.`);
  const t = v.trim();
  if (!t) {
    if (required) throw new HttpError(400, `\u0641\u06CC\u0644\u062F \xAB${field}\xBB \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A.`);
    return void 0;
  }
  if (t.length > MAX_LEN) throw new HttpError(400, `\u0641\u06CC\u0644\u062F \xAB${field}\xBB \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0637\u0648\u0644\u0627\u0646\u06CC \u0627\u0633\u062A.`);
  return t;
}
async function POST3(req) {
  try {
    rateLimit(`register:${clientIp(req)}`, 30, 10 * 60 * 1e3);
    const body = await readJson(req);
    const input = body.user;
    if (!input || typeof input !== "object") throw new HttpError(400, "\u0627\u0637\u0644\u0627\u0639\u0627\u062A \u06A9\u0627\u0631\u0628\u0631 \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
    const role = String(input.role ?? "");
    if (!REGISTRABLE_ROLES.includes(role)) {
      throw new HttpError(400, "\u0646\u0642\u0634 \u06A9\u0627\u0631\u0628\u0631\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    }
    const firstName = cleanText(input.firstName, "\u0646\u0627\u0645", true);
    const lastName = cleanText(input.lastName, "\u0646\u0627\u0645 \u062E\u0627\u0646\u0648\u0627\u062F\u06AF\u06CC", true);
    const phone = cleanText(input.phone, "\u0634\u0645\u0627\u0631\u0647 \u062A\u0644\u0641\u0646", true);
    const password = cleanText(input.password, "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631", true);
    if (!/^\d{7,15}$/.test(phone)) throw new HttpError(400, "\u0634\u0645\u0627\u0631\u0647 \u062A\u0644\u0641\u0646 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.");
    if (password.length > 100) throw new HttpError(400, "\u0631\u0645\u0632 \u0639\u0628\u0648\u0631 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0637\u0648\u0644\u0627\u0646\u06CC \u0627\u0633\u062A.");
    const viewer = await viewerFromRequest(req);
    const managed = Boolean(viewer && isManagerRole(viewer.role));
    if (role !== "student" && !managed) {
      const key = typeof body.staffKey === "string" ? body.staffKey : "";
      if (!key || !await verifyStaffKey(key)) {
        throw new HttpError(403, "\u06A9\u062F \u062B\u0628\u062A\u200C\u0646\u0627\u0645 \u06A9\u0627\u062F\u0631 \u0627\u0634\u062A\u0628\u0627\u0647 \u0627\u0633\u062A.");
      }
    }
    const record = {
      id: `u_${Date.now().toString(36)}${randomBytes2(4).toString("hex")}`,
      role,
      firstName,
      lastName,
      phone,
      password,
      createdAt: Date.now()
    };
    for (const f of STR_FIELDS) {
      const v = cleanText(input[f], f);
      if (v !== void 0) record[f] = v;
    }
    if (role === "student") {
      const grade = Number(input.grade);
      if (![7, 8, 9].includes(grade)) throw new HttpError(400, "\u067E\u0627\u06CC\u0647\u200C\u06CC \u062A\u062D\u0635\u06CC\u0644\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
      record.grade = grade;
      if (!record.section) throw new HttpError(400, "\u0634\u0639\u0628\u0647\u200C\u06CC \u06A9\u0644\u0627\u0633 \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A.");
      if (!/^\d{10}$/.test(String(record.nationalId ?? ""))) throw new HttpError(400, "\u06A9\u062F \u0645\u0644\u06CC \u0628\u0627\u06CC\u062F \u06F1\u06F0 \u0631\u0642\u0645 \u0628\u0627\u0634\u062F.");
    } else {
      const staffRole = String(input.staffRole ?? role);
      record.staffRole = staffRole;
    }
    if (typeof input.avatar === "string" && input.avatar) {
      if (!isInlineAvatar(input.avatar) && !isStoredImageUrl(input.avatar)) {
        throw new HttpError(400, "\u0622\u062F\u0631\u0633 \u062A\u0635\u0648\u06CC\u0631 \u067E\u0631\u0648\u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
      }
      record.avatar = input.avatar;
    }
    await query(
      `insert into hamdel_records (collection, id, data, rev, deleted, updated_at)
       values ('users', $1, $2::jsonb, nextval('hamdel_rev_seq'), false, now())`,
      [record.id, JSON.stringify(record)]
    );
    return Response.json({ user: record }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/classroom/route.ts
var route_exports4 = {};
__export(route_exports4, {
  GET: () => GET,
  POST: () => POST4,
  dynamic: () => dynamic4
});

// src/lib/server/classroom.ts
import { randomBytes as randomBytes3 } from "node:crypto";

// supabase/functions/api/shims/next-server.ts
function after(task) {
  const run = async () => {
    try {
      await (typeof task === "function" ? task() : task);
    } catch (err) {
      console.error("background task failed:", err);
    }
  };
  const p = run();
  const edge = globalThis.EdgeRuntime;
  edge?.waitUntil?.(p);
}

// src/lib/server/notify.ts
import webpush from "npm:web-push@3.6.7";

// src/lib/theme.ts
var TEXTURES = [
  { id: "none", label: "\u0628\u062F\u0648\u0646 \u0646\u0642\u0634" },
  { id: "doodle", label: "\u0646\u0642\u0634\u200C\u062F\u0627\u0631" },
  { id: "dots", label: "\u0646\u0642\u0637\u0647" },
  { id: "grid", label: "\u0634\u0637\u0631\u0646\u062C\u06CC" },
  { id: "waves", label: "\u0645\u0648\u062C" },
  { id: "diamonds", label: "\u0644\u0648\u0632\u06CC" },
  { id: "circles", label: "\u062F\u0627\u06CC\u0631\u0647" },
  { id: "hearts", label: "\u0642\u0644\u0628" },
  { id: "stars", label: "\u0633\u062A\u0627\u0631\u0647" },
  { id: "stripes", label: "\u0631\u0627\u0647\u200C\u0631\u0627\u0647" },
  { id: "noise", label: "\u062F\u0627\u0646\u0647\u200C\u0627\u06CC" }
];
var TEXTURE_IDS = TEXTURES.map((t) => t.id);
var HEX = /^#[0-9a-fA-F]{6}$/;
var BASE_DARK = {
  mode: "dark",
  accent: "#58b662",
  mine: "#6f3b86",
  mineText: "",
  other: "",
  otherText: "",
  appBg: "",
  surface: "",
  chatBg: "#0b0c0e",
  chatBg2: "",
  chatAngle: 135,
  texture: "doodle",
  textureColor: "",
  textureOpacity: 8,
  textureScale: 100,
  wallpaperUrl: "",
  wallpaperDim: 0
};
var BASE_LIGHT = {
  ...BASE_DARK,
  mode: "light",
  accent: "#4fa85c",
  mine: "#d9f2de",
  other: "#ffffff",
  chatBg: "#e4ebe6"
};
var DEFAULT_THEME = { presetId: "eitaa-dark", ...BASE_DARK };
var THEME_PRESETS = [
  { id: "eitaa-dark", label: "\u0627\u06CC\u062A\u0627 \u0634\u0628 \xB7 Eitaa Night", hint: "\u0633\u0628\u0632 \u0648 \u0628\u0646\u0641\u0634\u060C \u067E\u06CC\u0634\u200C\u0641\u0631\u0636 \u0627\u06CC\u062A\u0627", values: BASE_DARK },
  { id: "eitaa-light", label: "\u0627\u06CC\u062A\u0627 \u0631\u0648\u0632 \xB7 Eitaa Day", hint: "\u0633\u0628\u0632 \u0631\u0648\u0634\u0646\u060C \u067E\u06CC\u0634\u200C\u0641\u0631\u0636 \u0627\u06CC\u062A\u0627", values: BASE_LIGHT },
  {
    id: "tg-dark",
    label: "\u0634\u0628 \u0622\u0628\u06CC \xB7 Night Blue",
    hint: "\u0622\u0628\u06CC \u062A\u06CC\u0631\u0647 \u0628\u0627 \u062D\u0628\u0627\u0628 \u0622\u0628\u06CC",
    values: { ...BASE_DARK, accent: "#5b9cf6", mine: "#2b5278", chatBg: "#0e1621", texture: "doodle", textureOpacity: 7 }
  },
  {
    id: "tg-light",
    label: "\u0631\u0648\u0632 \u06A9\u0644\u0627\u0633\u06CC\u06A9 \xB7 Day Classic",
    hint: "\u0622\u0628\u06CC \u0628\u0627 \u062D\u0628\u0627\u0628 \u0633\u0628\u0632 \u0631\u0648\u0634\u0646",
    values: { ...BASE_LIGHT, accent: "#3390ec", mine: "#effdde", chatBg: "#dce6ee", textureOpacity: 7 }
  },
  {
    id: "midnight",
    label: "\u0634\u0628 \xB7 Night",
    hint: "\u0645\u0634\u06A9\u06CC \u06A9\u0627\u0645\u0644 \u0648 \u06A9\u0645\u200C\u0646\u0648\u0631",
    values: { ...BASE_DARK, accent: "#8b7cf6", mine: "#3b2f63", other: "#111111", appBg: "#000000", chatBg: "#000000", texture: "dots", textureOpacity: 14 }
  },
  {
    id: "ocean",
    label: "\u0622\u0628\u06CC \u062A\u06CC\u0631\u0647 \xB7 Dark Blue",
    hint: "\u0622\u0628\u06CC \u0639\u0645\u06CC\u0642 \u0628\u0627 \u0645\u0648\u062C",
    values: { ...BASE_DARK, accent: "#38bdf8", mine: "#0e7490", other: "#0f2735", appBg: "#071b26", surface: "#0c2331", chatBg: "#0b2a3c", chatBg2: "#061722", chatAngle: 160, texture: "waves", textureColor: "#67e8f9", textureOpacity: 12 }
  },
  {
    id: "forest",
    label: "\u0646\u0639\u0646\u0627\u06CC\u06CC \xB7 Dracula Mint",
    hint: "\u0633\u0628\u0632 \u062A\u06CC\u0631\u0647 \u0628\u0627 \u0644\u0648\u0632\u06CC",
    values: { ...BASE_DARK, accent: "#4ade80", mine: "#166534", other: "#1a2e22", appBg: "#0c1a12", surface: "#12241a", chatBg: "#0f2418", chatBg2: "#08130d", chatAngle: 170, texture: "diamonds", textureColor: "#86efac", textureOpacity: 9 }
  },
  {
    id: "sunset",
    label: "\u063A\u0631\u0648\u0628 \xB7 Sunset",
    hint: "\u0628\u0646\u0641\u0634 \u0648 \u0646\u0627\u0631\u0646\u062C\u06CC \u0628\u0627 \u0633\u062A\u0627\u0631\u0647",
    values: { ...BASE_DARK, accent: "#f97316", mine: "#9a3412", other: "#2a1b2e", appBg: "#140c1c", surface: "#1f1428", chatBg: "#3b1d4a", chatBg2: "#1a0c22", chatAngle: 180, texture: "stars", textureColor: "#fdba74", textureOpacity: 14 }
  },
  {
    id: "paper",
    label: "\u06A9\u0627\u063A\u0630\u06CC \xB7 Sepia",
    hint: "\u06A9\u0631\u0645 \u0631\u0648\u0634\u0646 \u0628\u0627 \u062E\u0637 \u0634\u0637\u0631\u0646\u062C\u06CC",
    values: { ...BASE_LIGHT, accent: "#b45309", mine: "#fde68a", other: "#fffdf6", appBg: "#faf6ec", surface: "#fffdf7", chatBg: "#f5efe0", texture: "grid", textureColor: "#a16207", textureOpacity: 12 }
  },
  {
    id: "pink",
    label: "\u0635\u0648\u0631\u062A\u06CC \xB7 Pink",
    hint: "\u0631\u0648\u0634\u0646 \u0628\u0627 \u0642\u0644\u0628",
    values: { ...BASE_LIGHT, accent: "#db2777", mine: "#fbcfe8", other: "#ffffff", appBg: "#fdf2f8", surface: "#ffffff", chatBg: "#fce7f3", chatBg2: "#fbcfe8", chatAngle: 160, texture: "hearts", textureColor: "#ec4899", textureOpacity: 16 }
  },
  {
    id: "neon",
    label: "\u0628\u062E\u0627\u0631 \u0646\u0626\u0648\u0646 \xB7 Vapor Neon",
    hint: "\u0645\u0634\u06A9\u06CC \u0628\u0627 \u062E\u0637 \u0641\u06CC\u0631\u0648\u0632\u0647\u200C\u0627\u06CC",
    values: { ...BASE_DARK, accent: "#22d3ee", mine: "#7c3aed", mineText: "#ffffff", other: "#18181b", appBg: "#050507", chatBg: "#050507", texture: "diamonds", textureColor: "#22d3ee", textureOpacity: 18, textureScale: 80 }
  },
  {
    id: "graphite",
    label: "\u062E\u0627\u06A9\u0633\u062A\u0631\u06CC \u0641\u0636\u0627\u06CC\u06CC \xB7 Space Grey",
    hint: "\u062E\u0627\u06A9\u0633\u062A\u0631\u06CC \u0645\u0627\u062A \u0628\u0627 \u062F\u0627\u06CC\u0631\u0647",
    values: { ...BASE_DARK, accent: "#d4d4d8", mine: "#3f3f46", other: "#27272a", appBg: "#111113", surface: "#18181b", chatBg: "#18181b", texture: "circles", textureColor: "#71717a", textureOpacity: 14 }
  },
  {
    id: "gold",
    label: "\u0637\u0644\u0627\u06CC\u06CC \xB7 Gold",
    hint: "\u0645\u0634\u06A9\u06CC \u0642\u0647\u0648\u0647\u200C\u0627\u06CC \u0628\u0627 \u0631\u0627\u0647\u200C\u0631\u0627\u0647",
    values: { ...BASE_DARK, accent: "#d4a017", mine: "#8a6d1d", other: "#1f1b12", appBg: "#120f09", surface: "#1b170e", chatBg: "#17130b", chatBg2: "#0c0a06", chatAngle: 200, texture: "stripes", textureColor: "#d4a017", textureOpacity: 9 }
  }
];
function safeImageUrl(v) {
  if (typeof v !== "string" || v.length > 1e3) return "";
  if (!/^https?:\/\/[^\s"'()\\<>]+$/.test(v)) return "";
  return v;
}
function normalizeTheme(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const D = DEFAULT_THEME;
  const color = (v, fb) => typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fb;
  const colorOrAuto = (v) => typeof v === "string" && HEX.test(v) ? v.toLowerCase() : "";
  const num = (v, fb, lo, hi) => typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fb;
  const str2 = (v, fb, max) => typeof v === "string" && v.length <= max ? v : fb;
  let texture = D.texture;
  if (typeof r.texture === "string") texture = TEXTURE_IDS.includes(r.texture) ? r.texture : "none";
  else if (typeof r.wallpaper === "string") texture = { doodle: "doodle", dots: "dots", solid: "none", image: "none" }[r.wallpaper] ?? "doodle";
  const mode = r.mode === "light" ? "light" : "dark";
  const isLight = mode === "light";
  return {
    presetId: str2(r.presetId, "custom", 40),
    mode,
    accent: color(r.accent, D.accent),
    mine: color(r.mine, "#6f3b86"),
    mineText: colorOrAuto(r.mineText),
    other: colorOrAuto(r.other),
    otherText: colorOrAuto(r.otherText),
    appBg: colorOrAuto(r.appBg),
    surface: colorOrAuto(r.surface),
    chatBg: color(r.chatBg, isLight ? "#e4ebe6" : "#0b0c0e"),
    chatBg2: colorOrAuto(r.chatBg2),
    chatAngle: num(r.chatAngle, D.chatAngle, 0, 360),
    texture,
    textureColor: colorOrAuto(r.textureColor),
    textureOpacity: num(r.textureOpacity, D.textureOpacity, 0, 60),
    textureScale: num(r.textureScale, D.textureScale, 40, 300),
    wallpaperUrl: safeImageUrl(r.wallpaperUrl),
    wallpaperDim: num(r.wallpaperDim, 0, 0, 80)
  };
}

// src/lib/notify.ts
var NOTIFY_CATEGORIES = [
  "msg_private",
  "msg_group",
  "msg_channel",
  "notices",
  "homework",
  "exams",
  "classes"
];
var NOTIFY_CATEGORY_INFO = {
  msg_private: { label: "\u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u062E\u0635\u0648\u0635\u06CC", hint: "\u06AF\u0641\u062A\u06AF\u0648\u06CC \u06CC\u06A9\u200C\u0628\u0647\u200C\u06CC\u06A9", view: "chats" },
  msg_group: { label: "\u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u06AF\u0631\u0648\u0647", hint: "\u06AF\u0631\u0648\u0647\u200C\u0647\u0627\u06CC \u06A9\u0644\u0627\u0633\u06CC \u0648 \u06A9\u0627\u062F\u0631\u06CC", view: "chats" },
  msg_channel: { label: "\u067E\u0633\u062A\u200C\u0647\u0627\u06CC \u06A9\u0627\u0646\u0627\u0644", hint: "\u06A9\u0627\u0646\u0627\u0644\u200C\u0647\u0627\u06CC \u0645\u062F\u0631\u0633\u0647", view: "chats" },
  notices: { label: "\u0627\u0637\u0644\u0627\u0639\u06CC\u0647\u200C\u0647\u0627", hint: "\u0627\u0637\u0644\u0627\u0639\u06CC\u0647\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F \u0645\u062F\u0631\u0633\u0647", view: "notices" },
  homework: { label: "\u062A\u06A9\u0627\u0644\u06CC\u0641", hint: "\u062A\u06A9\u0644\u06CC\u0641 \u062C\u062F\u06CC\u062F \u06A9\u0644\u0627\u0633 \u0634\u0645\u0627", view: "homework" },
  exams: { label: "\u0622\u0632\u0645\u0648\u0646\u200C\u0647\u0627", hint: "\u0622\u0632\u0645\u0648\u0646 \u0645\u0646\u062A\u0634\u0631\u0634\u062F\u0647 \u0628\u0631\u0627\u06CC \u06A9\u0644\u0627\u0633 \u0634\u0645\u0627", view: "exams" },
  classes: { label: "\u06A9\u0644\u0627\u0633\u200C\u0647\u0627\u06CC \u0622\u0646\u0644\u0627\u06CC\u0646", hint: "\u0634\u0631\u0648\u0639 \u06A9\u0644\u0627\u0633 \u0632\u0646\u062F\u0647\u200C\u06CC \u06A9\u0644\u0627\u0633 \u0634\u0645\u0627", view: "classes" }
};
var HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
function defaultNotifySettings() {
  const categories = {};
  for (const c of NOTIFY_CATEGORIES) categories[c] = { on: true, sound: true, vibrate: true };
  return {
    enabled: true,
    showPreview: true,
    inApp: true,
    quiet: { enabled: false, from: "23:00", to: "07:00" },
    categories
  };
}
function normalizeNotifySettings(raw) {
  const base = defaultNotifySettings();
  if (!raw || typeof raw !== "object") return base;
  const r = raw;
  if (typeof r.enabled === "boolean") base.enabled = r.enabled;
  if (typeof r.showPreview === "boolean") base.showPreview = r.showPreview;
  if (typeof r.inApp === "boolean") base.inApp = r.inApp;
  if (r.quiet && typeof r.quiet === "object") {
    const q = r.quiet;
    if (typeof q.enabled === "boolean") base.quiet.enabled = q.enabled;
    if (typeof q.from === "string" && HHMM.test(q.from)) base.quiet.from = q.from;
    if (typeof q.to === "string" && HHMM.test(q.to)) base.quiet.to = q.to;
  }
  if (r.categories && typeof r.categories === "object") {
    const cats = r.categories;
    for (const c of NOTIFY_CATEGORIES) {
      const v = cats[c];
      if (!v || typeof v !== "object") continue;
      const s = v;
      if (typeof s.on === "boolean") base.categories[c].on = s.on;
      if (typeof s.sound === "boolean") base.categories[c].sound = s.sound;
      if (typeof s.vibrate === "boolean") base.categories[c].vibrate = s.vibrate;
    }
  }
  return base;
}
function inQuietHours(s, minuteOfDay) {
  if (!s.quiet.enabled) return false;
  const [fh, fm] = s.quiet.from.split(":").map(Number);
  const [th, tm] = s.quiet.to.split(":").map(Number);
  const from = fh * 60 + fm;
  const to = th * 60 + tm;
  if (from === to) return false;
  return from < to ? minuteOfDay >= from && minuteOfDay < to : minuteOfDay >= from || minuteOfDay < to;
}
function paletteOf(rawTheme) {
  const t = normalizeTheme(rawTheme);
  const dark = t.mode === "dark";
  return {
    accent: t.accent,
    bg: t.appBg || (dark ? "#0f1115" : "#f4f6fb"),
    surface: t.surface || (dark ? "#1c2029" : "#ffffff"),
    text: dark ? "#f1f5f9" : "#0f172a",
    mode: t.mode
  };
}

// src/lib/server/notify.ts
var RETENTION_SQL = `delete from hamdel_notifications where created_at < now() - interval '14 days'`;
var str = (v, max = 160) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
async function loadUsers(ids) {
  const map = /* @__PURE__ */ new Map();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  const { rows } = await query(
    `select id, jsonb_build_object(
        'firstName', data->'firstName', 'lastName', data->'lastName', 'role', data->'role',
        'grade', data->'grade', 'section', data->'section', 'notify', data->'notify', 'theme', data->'theme'
      ) as data
       from hamdel_records
      where collection = 'users' and deleted = false and id = any($1::text[])`,
    [uniq]
  );
  for (const r of rows) {
    const d = r.data;
    map.set(r.id, {
      id: r.id,
      name: `${str(d.firstName, 40)} ${str(d.lastName, 40)}`.trim() || "\u06A9\u0627\u0631\u0628\u0631 \u0647\u0645\u062F\u0644",
      role: String(d.role ?? "student"),
      grade: d.grade == null ? "" : String(d.grade),
      section: d.section == null ? "" : String(d.section),
      notify: d.notify,
      theme: d.theme
    });
  }
  return map;
}
async function audienceIds(a, exclude) {
  let extra = "";
  const params = [exclude];
  if (a.kind === "students") extra = `and data->>'role' = 'student'`;
  if (a.kind === "staff") extra = `and data->>'role' <> 'student'`;
  if (a.kind === "class") {
    extra = `and data->>'role' = 'student' and data->>'grade' = $2 and data->>'section' = $3`;
    params.push(a.grade, a.section);
  }
  const { rows } = await query(
    `select id from hamdel_records
      where collection = 'users' and deleted = false and id <> $1 ${extra}`,
    params
  );
  return rows.map((r) => r.id);
}
async function enqueue(drafts) {
  if (drafts.length === 0) return [];
  const users = await loadUsers(drafts.flatMap((d) => d.userIds));
  const minute = minuteOfDayTehran(/* @__PURE__ */ new Date());
  const rows = [];
  for (const d of drafts) {
    for (const uid of new Set(d.userIds)) {
      const u = users.get(uid);
      if (!u) continue;
      const s = normalizeNotifySettings(u.notify);
      if (!s.enabled) continue;
      const cat = s.categories[d.category];
      if (!cat.on) continue;
      const silent = inQuietHours(s, minute) || !cat.sound;
      rows.push({
        user_id: uid,
        category: d.category,
        title: d.title,
        body: s.showPreview ? d.body : d.generic,
        chat_id: d.chatId,
        view: NOTIFY_CATEGORY_INFO[d.category].view,
        tag: d.tag,
        silent,
        vibrate: !silent && cat.vibrate,
        dedupe: d.dedupe
      });
    }
  }
  if (rows.length === 0) return [];
  const col = (k) => rows.map((r) => r[k]);
  const { rows: inserted } = await query(
    `insert into hamdel_notifications (user_id, category, title, body, chat_id, view, tag, silent, vibrate, dedupe)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::boolean[], $9::boolean[], $10::text[])
     on conflict (user_id, dedupe) do nothing
     returning id, user_id, category, title, body, chat_id, view, tag, silent, vibrate`,
    [
      col("user_id"),
      col("category"),
      col("title"),
      col("body"),
      rows.map((r) => r.chat_id ?? null),
      col("view"),
      col("tag"),
      rows.map((r) => r.silent),
      rows.map((r) => r.vibrate),
      col("dedupe")
    ]
  );
  return inserted;
}
function minuteOfDayTehran(d) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const [h, m] = parts.split(":").map(Number);
  return h % 24 * 60 + m;
}
async function sendWebPush(rows) {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || rows.length === 0) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@hamdel.ir", pub, priv);
  const ids = [...new Set(rows.map((r) => r.user_id))];
  const { rows: subs } = await query(
    `select endpoint, user_id, p256dh, auth from hamdel_push_subs where user_id = any($1::text[])`,
    [ids]
  );
  if (subs.length === 0) return;
  const users = await loadUsers(ids);
  const byUser = /* @__PURE__ */ new Map();
  for (const r of rows) byUser.set(r.user_id, [...byUser.get(r.user_id) ?? [], r]);
  await Promise.all(
    subs.flatMap(
      (sub) => (byUser.get(sub.user_id) ?? []).map(
        (r) => webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            id: r.id,
            title: r.title,
            body: r.body,
            tag: r.tag,
            category: r.category,
            view: r.view,
            chatId: r.chat_id,
            silent: r.silent,
            vibrate: r.vibrate,
            palette: paletteOf(users.get(sub.user_id)?.theme)
          }),
          { TTL: 3600, urgency: "normal" }
        ).catch(async (err) => {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await query(`delete from hamdel_push_subs where endpoint = $1`, [sub.endpoint]);
          }
        })
      )
    )
  );
}
async function deliver(drafts) {
  const inserted = await enqueue(drafts);
  await sendWebPush(inserted);
  if (Math.random() < 0.05) await query(RETENTION_SQL);
}
async function loadChats(ids) {
  const map = /* @__PURE__ */ new Map();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  const { rows } = await query(
    `select id, data from hamdel_records where collection = 'chats' and deleted = false and id = any($1::text[])`,
    [uniq]
  );
  for (const r of rows) {
    const members = Array.isArray(r.data.memberIds) ? r.data.memberIds.map(String) : [];
    map.set(r.id, { type: String(r.data.type ?? "group"), title: str(r.data.title, 80), memberIds: members });
  }
  return map;
}
function messageBody(m) {
  const text = str(m.text, 160);
  if (text) return text;
  const media = m.media;
  if (media?.kind === "voice") return "\u{1F3A4} \u067E\u06CC\u0627\u0645 \u0635\u0648\u062A\u06CC";
  if (media?.kind === "file") return `\u{1F4CE} ${str(media.name, 60) || "\u0641\u0627\u06CC\u0644"}`;
  if (m.image) return "\u{1F5BC} \u062A\u0635\u0648\u06CC\u0631";
  if (m.poll) return "\u{1F4CA} \u0646\u0638\u0631\u0633\u0646\u062C\u06CC";
  return "\u067E\u06CC\u0627\u0645 \u062C\u062F\u06CC\u062F";
}
async function draftsFromOps(ops) {
  const live = ops.filter((o) => !o.del && o.d && typeof o.d === "object");
  const out = [];
  const msgs = live.filter((o) => o.c === "messages" && !o.d.deleted);
  if (msgs.length) {
    const chats = await loadChats(msgs.map((o) => String(o.d.chatId)));
    const users = await loadUsers(msgs.map((o) => String(o.d.senderId)));
    for (const o of msgs) {
      const chat = chats.get(String(o.d.chatId));
      if (!chat) continue;
      const senderId = String(o.d.senderId);
      const sender = users.get(senderId)?.name ?? "\u06A9\u0627\u0631\u0628\u0631 \u0647\u0645\u062F\u0644";
      const recipients = chat.memberIds.filter((m) => m !== senderId);
      if (recipients.length === 0) continue;
      const category = chat.type === "direct" ? "msg_private" : chat.type === "channel" ? "msg_channel" : "msg_group";
      const body = messageBody(o.d);
      const isDirect = chat.type === "direct";
      out.push({
        dedupe: `msg:${o.id}`,
        category,
        title: isDirect ? sender : chat.title || "\u06AF\u0641\u062A\u06AF\u0648",
        body: isDirect ? body : `${sender}: ${body}`,
        generic: isDirect ? "\u067E\u06CC\u0627\u0645 \u062C\u062F\u06CC\u062F" : `\u067E\u06CC\u0627\u0645 \u062C\u062F\u06CC\u062F \u0627\u0632 ${sender}`,
        chatId: String(o.d.chatId),
        tag: `chat:${String(o.d.chatId)}`,
        userIds: recipients
      });
    }
  }
  for (const o of live.filter((x) => x.c === "notices")) {
    const aud = o.d.audience === "students" ? { kind: "students" } : o.d.audience === "staff" ? { kind: "staff" } : { kind: "all" };
    out.push({
      dedupe: `notice:${o.id}`,
      category: "notices",
      title: str(o.d.title, 80) || "\u0627\u0637\u0644\u0627\u0639\u06CC\u0647\u200C\u06CC \u062C\u062F\u06CC\u062F",
      body: str(o.d.body, 160),
      generic: "\u0627\u0637\u0644\u0627\u0639\u06CC\u0647\u200C\u06CC \u062C\u062F\u06CC\u062F",
      chatId: null,
      tag: `notice:${o.id}`,
      userIds: await audienceIds(aud, String(o.d.createdBy ?? ""))
    });
  }
  for (const o of live.filter((x) => x.c === "homeworks")) {
    const grade = String(o.d.grade ?? "");
    const section = String(o.d.section ?? "");
    out.push({
      dedupe: `hw:${o.id}`,
      category: "homework",
      title: `\u062A\u06A9\u0644\u06CC\u0641 \u062C\u062F\u06CC\u062F: ${str(o.d.title, 80) || "\u0628\u062F\u0648\u0646 \u0639\u0646\u0648\u0627\u0646"}`,
      body: str(o.d.description, 160) || `\u06A9\u0644\u0627\u0633 ${grade}-${section}`,
      generic: "\u062A\u06A9\u0644\u06CC\u0641 \u062C\u062F\u06CC\u062F",
      chatId: null,
      tag: `hw:${o.id}`,
      userIds: await audienceIds({ kind: "class", grade, section }, String(o.d.createdBy ?? ""))
    });
  }
  for (const o of live.filter((x) => x.c === "exams" && x.d.status === "published")) {
    const grade = String(o.d.grade ?? "");
    const section = String(o.d.section ?? "");
    out.push({
      dedupe: `exam:${o.id}`,
      category: "exams",
      title: `\u0622\u0632\u0645\u0648\u0646 \u062C\u062F\u06CC\u062F: ${str(o.d.title, 80) || "\u0622\u0632\u0645\u0648\u0646"}`,
      body: `\u06A9\u0644\u0627\u0633 ${grade}-${section}`,
      generic: "\u0622\u0632\u0645\u0648\u0646 \u062C\u062F\u06CC\u062F",
      chatId: null,
      tag: `exam:${o.id}`,
      userIds: await audienceIds({ kind: "class", grade, section }, String(o.d.createdBy ?? ""))
    });
  }
  return out;
}
function scheduleSyncNotifications(ops) {
  const job = async () => {
    try {
      const drafts = await draftsFromOps(ops);
      if (drafts.length) await deliver(drafts);
    } catch (err) {
      console.error("notify:", err);
    }
  };
  try {
    after(job);
  } catch {
    void job();
  }
}
function scheduleClassStartNotice(viewer, roomId, title) {
  const m = /^(\d)-(\d)$/.exec(roomId);
  if (!m) return;
  const job = async () => {
    try {
      const ids = await audienceIds({ kind: "class", grade: m[1], section: m[2] }, viewer.id);
      const info = NOTIFY_CATEGORY_INFO.classes;
      await deliver([
        {
          dedupe: `class:${roomId}:${Date.now()}`,
          category: "classes",
          title: `\u06A9\u0644\u0627\u0633 \u0632\u0646\u062F\u0647 \u0634\u0631\u0648\u0639 \u0634\u062F: ${title}`,
          body: `${viewer.name || "\u0645\u062F\u0631\u0633"} \xB7 ${info.label}`,
          generic: "\u06A9\u0644\u0627\u0633 \u0632\u0646\u062F\u0647 \u0634\u0631\u0648\u0639 \u0634\u062F",
          chatId: null,
          tag: `class:${roomId}`,
          userIds: ids
        }
      ]);
    } catch (err) {
      console.error("notify class:", err);
    }
  };
  try {
    after(job);
  } catch {
    void job();
  }
}
async function pollNotifications(viewer, afterId, waitMs) {
  if (viewer.dev) return { items: [], head: 0, palette: paletteOf(null) };
  const headOf = async () => {
    const { rows } = await query(
      `select coalesce(max(id), 0)::text as head from hamdel_notifications where user_id = $1`,
      [viewer.id]
    );
    return Number(rows[0]?.head ?? 0);
  };
  const paletteNow = async () => {
    const { rows } = await query(
      `select data->'theme' as theme from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
      [viewer.id]
    );
    return paletteOf(rows[0]?.theme);
  };
  if (afterId === null) return { items: [], head: await headOf(), palette: await paletteNow() };
  const deadline = Date.now() + waitMs;
  for (; ; ) {
    const { rows } = await query(
      `select id::text, category, title, body, chat_id, view, tag, silent, vibrate
         from hamdel_notifications
        where user_id = $1 and id > $2
        order by id asc limit 20`,
      [viewer.id, afterId]
    );
    if (rows.length > 0 || Date.now() >= deadline) {
      return {
        items: rows.map((r) => ({
          id: r.id,
          category: r.category,
          title: r.title,
          body: r.body,
          chatId: r.chat_id,
          view: r.view,
          tag: r.tag,
          silent: r.silent,
          vibrate: r.vibrate
        })),
        head: rows.length ? Number(rows[rows.length - 1].id) : afterId,
        palette: await paletteNow()
      };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}
async function saveSubscription(viewer, sub) {
  if (viewer.dev) return;
  if (typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 2048) {
    throw new Error("bad endpoint");
  }
  await query(
    `insert into hamdel_push_subs (endpoint, user_id, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [sub.endpoint, viewer.id, sub.keys.p256dh, sub.keys.auth]
  );
}
async function removeSubscription(viewer, endpoint) {
  await query(`delete from hamdel_push_subs where endpoint = $1 and user_id = $2`, [endpoint, viewer.id]);
}
async function readSettings(viewer) {
  if (viewer.dev) return normalizeNotifySettings(null);
  const { rows } = await query(
    `select data->'notify' as notify from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id]
  );
  return normalizeNotifySettings(rows[0]?.notify);
}
async function writeSettings(viewer, next) {
  if (viewer.dev) return;
  await query(
    `update hamdel_records
        set data = jsonb_set(data, '{notify}', $2::jsonb, true),
            rev = nextval('hamdel_rev_seq'),
            updated_at = now()
      where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id, JSON.stringify(next)]
  );
}
function pushPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

// src/lib/server/livekit.ts
import { AccessToken, RoomServiceClient, TrackSource } from "npm:livekit-server-sdk@2.20.1";
var MAX_LISTENERS = 100;
var ROOM_CAPACITY = MAX_LISTENERS + 20;
function liveConfig() {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret) return null;
  return { url, apiKey, apiSecret };
}
function requireConfig() {
  const cfg = liveConfig();
  if (!cfg) {
    throw new HttpError(503, "\u0633\u0631\u0648\u06CC\u0633 \u0635\u0648\u062A\u06CC \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646 \u0647\u0646\u0648\u0632 \u062A\u0646\u0638\u06CC\u0645 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A. \u0628\u0627 \u0645\u062F\u06CC\u0631 \u0633\u0627\u0645\u0627\u0646\u0647 \u062A\u0645\u0627\u0633 \u0628\u06AF\u06CC\u0631\u06CC\u062F.");
  }
  return cfg;
}
function liveRoomName(roomId) {
  return `class-${roomId}`;
}
function service(cfg) {
  const httpUrl = cfg.url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
  return new RoomServiceClient(httpUrl, cfg.apiKey, cfg.apiSecret);
}
var ALL_SOURCES = [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE];
async function openLiveRoom(roomId) {
  const cfg = requireConfig();
  await service(cfg).createRoom({
    name: liveRoomName(roomId),
    emptyTimeout: 60 * 10,
    maxParticipants: ROOM_CAPACITY
  });
}
async function closeLiveRoom(roomId) {
  const cfg = requireConfig();
  try {
    await service(cfg).deleteRoom(liveRoomName(roomId));
  } catch {
  }
}
async function setSpeakPermission(roomId, identity, allowed) {
  const cfg = requireConfig();
  try {
    await service(cfg).updateParticipant(liveRoomName(roomId), identity, {
      permission: {
        canSubscribe: true,
        canPublish: allowed,
        canPublishData: true,
        canPublishSources: allowed ? ALL_SOURCES : [],
        hidden: false,
        recorder: false
      }
    });
  } catch (err) {
    const status = err?.status;
    if (status !== 404) throw err;
  }
}
async function mintLiveToken(opts) {
  const cfg = requireConfig();
  const at = new AccessToken(cfg.apiKey, cfg.apiSecret, {
    identity: opts.identity,
    name: opts.name || "\u06A9\u0627\u0631\u0628\u0631",
    ttl: "6h",
    metadata: JSON.stringify({ teacher: opts.isTeacher })
  });
  at.addGrant({
    roomJoin: true,
    room: liveRoomName(opts.roomId),
    canSubscribe: true,
    canPublish: opts.isTeacher,
    canPublishData: true,
    canPublishSources: opts.isTeacher ? ALL_SOURCES : []
  });
  return { url: cfg.url, token: await at.toJwt() };
}

// src/lib/server/classroom.ts
var ROOM_RE = /^(7-[1-4]|8-[1-4]|9-[1-2]|free-[a-z0-9]{12})$/;
var TOKEN_RE = /^[a-z0-9]{12}$/;
var TOKEN_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function randomCode(len) {
  const bytes = randomBytes3(len);
  let out = "";
  for (let i = 0; i < len; i++) out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  return out;
}
function normalizeDigits(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 1632)).replace(/\D/g, "");
}
var CHAT_ID_RE = /^[A-Za-z0-9_.-]{1,96}$/;
var CHAT_MAX_CHARS = 1e3;
var CHAT_HISTORY = 300;
var isStaffViewer = (v) => v.role !== "student";
var isHostOf = (viewer, room) => !!room && (room.teacher_id === viewer.id || isStaffViewer(viewer));
function roomIdOf(raw) {
  const roomId = typeof raw === "string" ? raw.trim() : "";
  if (!ROOM_RE.test(roomId)) throw new HttpError(400, "\u0634\u0646\u0627\u0633\u0647\u200C\u06CC \u06A9\u0644\u0627\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  return roomId;
}
async function assertRoomAccess(viewer, roomId) {
  if (isStaffViewer(viewer)) return;
  if (roomId.startsWith("free-")) return;
  const res = await query(
    `select data->>'grade' as grade, data->>'section' as section
       from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id]
  );
  const me = res.rows[0];
  if (!me || `${me.grade}-${me.section}` !== roomId) {
    throw new HttpError(403, "\u0627\u06CC\u0646 \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646 \u0645\u0631\u0628\u0648\u0637 \u0628\u0647 \u06A9\u0644\u0627\u0633 \u0634\u0645\u0627 \u0646\u06CC\u0633\u062A.");
  }
}
async function roomRow(roomId) {
  const res = await query(
    `select room_id, teacher_id, live, chat_open, title, kind, join_token, (extract(epoch from started_at) * 1000)::bigint as started_ms
       from hamdel_live_rooms where room_id = $1`,
    [roomId]
  );
  return res.rows[0] ?? null;
}
async function purgeClassSession(roomId, removeRoom) {
  await query(`delete from hamdel_live_chat where room_id = $1`, [roomId]);
  await query(`delete from hamdel_live_members where room_id = $1`, [roomId]);
  await query(`delete from hamdel_signals where room_id = $1`, [roomId]);
  if (removeRoom) {
    await query(`delete from hamdel_live_rooms where room_id = $1`, [roomId]);
    return;
  }
  await query(
    `update hamdel_live_rooms set live = false, join_token = null, chat_open = true, updated_at = now() where room_id = $1`,
    [roomId]
  );
}
function requireTeacher(viewer, room) {
  if (!room || !isHostOf(viewer, room)) throw new HttpError(403, "\u0641\u0642\u0637 \u06A9\u0627\u062F\u0631 \u0645\u062F\u0631\u0633\u0647 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u0627\u06CC\u0646 \u06A9\u0627\u0631 \u0631\u0627 \u0627\u0646\u062C\u0627\u0645 \u062F\u0647\u062F.");
  return room;
}
async function getLiveState(viewer, rawRoom) {
  const roomId = roomIdOf(rawRoom);
  await assertRoomAccess(viewer, roomId);
  const room = await roomRow(roomId);
  let teacherName = "\u0645\u062F\u0631\u0633";
  if (room) {
    const t = await query(
      `select trim(coalesce(data->>'firstName','') || ' ' || coalesce(data->>'lastName','')) as name
         from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
      [room.teacher_id]
    );
    if (t.rows[0]?.name) teacherName = t.rows[0].name;
  }
  return {
    roomId,
    live: room?.live ?? false,
    chatOpen: room ? room.chat_open : true,
    teacherId: room?.teacher_id ?? null,
    teacherName,
    startedAt: room?.live ? Number(room.started_ms) : null,
    maxListeners: MAX_LISTENERS,
    title: room?.title ?? "",
    kind: room?.kind === "free" ? "free" : "section",
    // لینک ورود فقط برای مدرس همان کلاس زنده نمایش داده می‌شود
    joinToken: room?.live && isHostOf(viewer, room) ? room.join_token : null
  };
}
async function teacherNameOf(teacherId) {
  const t = await query(
    `select trim(coalesce(data->>'firstName','') || ' ' || coalesce(data->>'lastName','')) as name
       from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
    [teacherId]
  );
  return t.rows[0]?.name || "\u0645\u062F\u0631\u0633";
}
async function liveTokenFor(viewer, rawRoom, rawJoin) {
  const roomId = roomIdOf(rawRoom);
  await assertRoomAccess(viewer, roomId);
  const room = await roomRow(roomId);
  if (!room?.live) throw new HttpError(409, "\u06A9\u0644\u0627\u0633 \u0647\u0646\u0648\u0632 \u0634\u0631\u0648\u0639 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
  if (room.kind === "free" && !isHostOf(viewer, room)) {
    const tok = typeof rawJoin === "string" ? rawJoin.trim().toLowerCase() : "";
    if (!room.join_token || tok !== room.join_token) {
      throw new HttpError(403, "\u0628\u0631\u0627\u06CC \u0648\u0631\u0648\u062F \u0628\u0647 \u0627\u06CC\u0646 \u06A9\u0644\u0627\u0633\u060C \u0644\u06CC\u0646\u06A9 \u06A9\u0644\u0627\u0633 \u0631\u0627 \u0628\u0627\u0632 \u06A9\u0646\u06CC\u062F.");
    }
  }
  const isTeacher = isHostOf(viewer, room);
  const { url, token } = await mintLiveToken({
    roomId,
    identity: viewer.id,
    name: viewer.name,
    isTeacher
  });
  return { url, token, canPublish: isTeacher };
}
async function actLive(viewer, body) {
  const action = body.action;
  const newFree = action === "start" && body.kind === "free" && body.room === "new";
  const roomId = newFree ? `free-${randomCode(12)}` : roomIdOf(body.room);
  await assertRoomAccess(viewer, roomId);
  if (action === "start") {
    if (!isStaffViewer(viewer)) throw new HttpError(403, "\u0641\u0642\u0637 \u06A9\u0627\u062F\u0631 \u0645\u062F\u0631\u0633\u0647 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u06A9\u0644\u0627\u0633 \u0622\u0646\u0644\u0627\u06CC\u0646 \u0631\u0627 \u0634\u0631\u0648\u0639 \u06A9\u0646\u062F.");
    const title = typeof body.title === "string" ? body.title.trim().replace(/\s+/g, " ") : "";
    if (!title) throw new HttpError(400, "\u0639\u0646\u0648\u0627\u0646 \u06A9\u0644\u0627\u0633 \u0627\u0644\u0632\u0627\u0645\u06CC \u0627\u0633\u062A.");
    if (title.length > 80) throw new HttpError(400, "\u0639\u0646\u0648\u0627\u0646 \u06A9\u0644\u0627\u0633 \u062D\u062F\u0627\u06A9\u062B\u0631 \u06F8\u06F0 \u0646\u0648\u06CC\u0633\u0647 \u0627\u0633\u062A.");
    const kind = roomId.startsWith("free-") ? "free" : "section";
    const room = await roomRow(roomId);
    if (room?.live && room.teacher_id !== viewer.id) {
      throw new HttpError(409, "\u0627\u06CC\u0646 \u06A9\u0644\u0627\u0633 \u0647\u0645\u200C\u0627\u06A9\u0646\u0648\u0646 \u062A\u0648\u0633\u0637 \u0645\u062F\u0631\u0633 \u062F\u06CC\u06AF\u0631\u06CC \u062F\u0631 \u062D\u0627\u0644 \u0628\u0631\u06AF\u0632\u0627\u0631\u06CC \u0627\u0633\u062A.");
    }
    await openLiveRoom(roomId);
    await query(
      `insert into hamdel_live_rooms (room_id, teacher_id, live, started_at, updated_at, title, kind, join_token)
            values ($1, $2, true, now(), now(), $3, $4, $5)
       on conflict (room_id) do update
              set teacher_id = excluded.teacher_id,
                  started_at = case when hamdel_live_rooms.live then hamdel_live_rooms.started_at else now() end,
                  chat_open = case when hamdel_live_rooms.live then hamdel_live_rooms.chat_open else true end,
                  title = case when hamdel_live_rooms.live then hamdel_live_rooms.title else excluded.title end,
                  kind = excluded.kind,
                  join_token = case when hamdel_live_rooms.live and hamdel_live_rooms.join_token is not null
                                    then hamdel_live_rooms.join_token else excluded.join_token end,
                  live = true, updated_at = now()`,
      [roomId, viewer.id, title, kind, randomCode(12)]
    );
    if (!room?.live && kind === "section") scheduleClassStartNotice(viewer, roomId, title);
    return { room: roomId };
  }
  if (action === "end") {
    const room = requireTeacher(viewer, await roomRow(roomId));
    await closeLiveRoom(roomId);
    await purgeClassSession(room.room_id, room.kind === "free");
    return;
  }
  if (action === "chat") {
    requireTeacher(viewer, await roomRow(roomId));
    await query(`update hamdel_live_rooms set chat_open = $2, updated_at = now() where room_id = $1`, [roomId, body.open === true]);
    return;
  }
  if (action === "speak") {
    const room = requireTeacher(viewer, await roomRow(roomId));
    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId || userId === room.teacher_id) throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    await setSpeakPermission(roomId, userId, body.allowed === true);
    return;
  }
  throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
}
async function classChatHistory(viewer, rawRoom) {
  const roomId = roomIdOf(rawRoom);
  await assertRoomAccess(viewer, roomId);
  const room = await roomRow(roomId);
  const res = await query(
    `select id, user_id, name, body, created_at from (
       select id, user_id, name, body, created_at from hamdel_live_chat
        where room_id = $1 order by created_at desc, id desc limit $2
     ) recent order by created_at asc, id asc`,
    [roomId, CHAT_HISTORY]
  );
  return {
    chatOpen: room ? room.chat_open : true,
    messages: res.rows.map((r) => ({ id: r.id, userId: r.user_id, name: r.name, text: r.body, createdAt: r.created_at }))
  };
}
async function postClassChat(viewer, body) {
  const roomId = roomIdOf(body.room);
  await assertRoomAccess(viewer, roomId);
  const id = typeof body.id === "string" ? body.id : "";
  if (!CHAT_ID_RE.test(id)) throw new HttpError(400, "\u0634\u0646\u0627\u0633\u0647\u200C\u06CC \u067E\u06CC\u0627\u0645 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  const text = typeof body.text === "string" ? body.text.trim().slice(0, CHAT_MAX_CHARS) : "";
  if (!text) throw new HttpError(400, "\u0645\u062A\u0646 \u067E\u06CC\u0627\u0645 \u062E\u0627\u0644\u06CC \u0627\u0633\u062A.");
  rateLimit(`classchat:${viewer.id}`, 120, 6e4);
  const room = await roomRow(roomId);
  if (!room?.live) throw new HttpError(409, "\u06A9\u0644\u0627\u0633 \u0647\u0645\u200C\u0627\u06A9\u0646\u0648\u0646 \u0641\u0639\u0627\u0644 \u0646\u06CC\u0633\u062A.");
  const isTeacher = isHostOf(viewer, room);
  if (!isTeacher && !room.chat_open) throw new HttpError(403, "\u0686\u062A \u062A\u0648\u0633\u0637 \u0645\u062F\u0631\u0633 \u0628\u0633\u062A\u0647 \u0634\u062F\u0647 \u0627\u0633\u062A.");
  await query(
    `insert into hamdel_live_chat (id, room_id, user_id, name, body, created_at)
          values ($1, $2, $3, $4, $5, (extract(epoch from clock_timestamp()) * 1000)::bigint)
     on conflict (id) do nothing`,
    [id, roomId, viewer.id, viewer.name.slice(0, 60), text]
  );
}
async function resolveJoin(viewer, rawToken, rawCode) {
  const token = typeof rawToken === "string" ? rawToken.trim().toLowerCase() : "";
  if (!TOKEN_RE.test(token)) throw new HttpError(404, "\u0627\u06CC\u0646 \u0644\u06CC\u0646\u06A9 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.");
  rateLimit(`join:${viewer.id}`, 60, 6e4);
  const res = await query(
    `select room_id, teacher_id, live, chat_open, title, kind, join_token,
            (extract(epoch from started_at) * 1000)::bigint as started_ms
       from hamdel_live_rooms where join_token = $1 and live = true`,
    [token]
  );
  const room = res.rows[0];
  if (!room) throw new HttpError(410, "\u0627\u06CC\u0646 \u0644\u06CC\u0646\u06A9 \u062F\u06CC\u06AF\u0631 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A\u061B \u06A9\u0644\u0627\u0633 \u067E\u0627\u06CC\u0627\u0646 \u06CC\u0627\u0641\u062A\u0647 \u0627\u0633\u062A.");
  await assertRoomAccess(viewer, room.room_id);
  const kind = room.kind === "free" ? "free" : "section";
  const base = { roomId: room.room_id, title: room.title, kind, teacherName: await teacherNameOf(room.teacher_id) };
  if (kind !== "free") return { ...base, needsCode: false, name: null };
  const code = normalizeDigits(rawCode);
  if (!code) return { ...base, needsCode: true, name: null };
  const me = await query(
    `select data->>'nationalId' as nid,
            trim(coalesce(data->>'firstName','') || ' ' || coalesce(data->>'lastName','')) as name
       from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id]
  );
  const row = me.rows[0];
  if (!row?.nid || normalizeDigits(row.nid) !== code) {
    throw new HttpError(403, "\u06A9\u062F \u0645\u0644\u06CC \u0628\u0627 \u062D\u0633\u0627\u0628 \u0634\u0645\u0627 \u06CC\u06A9\u0633\u0627\u0646 \u0646\u06CC\u0633\u062A.");
  }
  return { ...base, needsCode: false, name: row.name || viewer.name };
}

// src/app/api/classroom/route.ts
var dynamic4 = "force-dynamic";
async function GET(req) {
  try {
    const viewer = await requireViewer(req);
    const room = new URL(req.url).searchParams.get("room");
    const state = await getLiveState(viewer, room);
    return Response.json(state, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
async function POST4(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    if (typeof body.action !== "string") throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    const res = await actLive(viewer, body);
    return Response.json(typeof res === "object" && res ? { ok: true, ...res } : { ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/classroom/chat/route.ts
var route_exports5 = {};
__export(route_exports5, {
  GET: () => GET2,
  POST: () => POST5,
  dynamic: () => dynamic5
});
var dynamic5 = "force-dynamic";
async function GET2(req) {
  try {
    const viewer = await requireViewer(req);
    const room = new URL(req.url).searchParams.get("room");
    const res = await classChatHistory(viewer, room);
    return Response.json(res, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
async function POST5(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    if (typeof body.room !== "string") throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    await postClassChat(viewer, body);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/classroom/join/route.ts
var route_exports6 = {};
__export(route_exports6, {
  POST: () => POST6,
  dynamic: () => dynamic6
});
var dynamic6 = "force-dynamic";
async function POST6(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    if (typeof body.token !== "string") throw new HttpError(404, "\u0627\u06CC\u0646 \u0644\u06CC\u0646\u06A9 \u0645\u0639\u062A\u0628\u0631 \u0646\u06CC\u0633\u062A.");
    const res = await resolveJoin(viewer, body.token, body.code);
    return Response.json(res, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/classroom/token/route.ts
var route_exports7 = {};
__export(route_exports7, {
  POST: () => POST7,
  dynamic: () => dynamic7
});
var dynamic7 = "force-dynamic";
async function POST7(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    if (typeof body.room !== "string") throw new HttpError(400, "\u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    const res = await liveTokenFor(viewer, body.room, body.joinToken);
    return Response.json(res, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/health/route.ts
var route_exports8 = {};
__export(route_exports8, {
  GET: () => GET3,
  dynamic: () => dynamic8
});
var dynamic8 = "force-dynamic";
async function GET3() {
  const started = Date.now();
  try {
    await query("select 1");
    return Response.json(
      {
        ok: true,
        database: "postgres",
        storage: process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? "supabase" : "missing",
        media: await storageStatus(),
        latencyMs: Date.now() - started
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/notifications/poll/route.ts
var route_exports9 = {};
__export(route_exports9, {
  GET: () => GET4,
  dynamic: () => dynamic9
});
var dynamic9 = "force-dynamic";
async function GET4(req) {
  try {
    const viewer = await requireViewer(req);
    const params = new URL(req.url).searchParams;
    const rawAfter = params.get("after");
    let afterId = null;
    if (rawAfter !== null) {
      afterId = Number(rawAfter);
      if (!Number.isInteger(afterId) || afterId < 0) throw new HttpError(400, "\u067E\u0627\u0631\u0627\u0645\u062A\u0631 after \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    }
    const waitRaw = Number(params.get("wait") ?? "0");
    const waitSec = Number.isFinite(waitRaw) ? Math.min(Math.max(waitRaw, 0), 25) : 0;
    const result = await pollNotifications(viewer, afterId, waitSec * 1e3);
    return Response.json(result, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/notifications/push/route.ts
var route_exports10 = {};
__export(route_exports10, {
  DELETE: () => DELETE,
  POST: () => POST8,
  dynamic: () => dynamic10
});
var dynamic10 = "force-dynamic";
async function POST8(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
    if (!endpoint || !p256dh || !auth || p256dh.length > 200 || auth.length > 200) {
      throw new HttpError(400, "\u0627\u0634\u062A\u0631\u0627\u06A9 \u0627\u0639\u0644\u0627\u0646 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    }
    await saveSubscription(viewer, { endpoint, keys: { p256dh, auth } });
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
async function DELETE(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    if (typeof body.endpoint === "string") await removeSubscription(viewer, body.endpoint);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/notifications/settings/route.ts
var route_exports11 = {};
__export(route_exports11, {
  GET: () => GET5,
  PUT: () => PUT,
  dynamic: () => dynamic11
});
var dynamic11 = "force-dynamic";
async function GET5(req) {
  try {
    const viewer = await requireViewer(req);
    const settings = await readSettings(viewer);
    return Response.json({ settings, vapidPublicKey: pushPublicKey() }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
async function PUT(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    const current = await readSettings(viewer);
    const incomingCats = body.categories && typeof body.categories === "object" ? body.categories : {};
    const cats = { ...current.categories };
    for (const [k, v] of Object.entries(incomingCats)) {
      if (k in current.categories && v && typeof v === "object") {
        cats[k] = { ...current.categories[k], ...v };
      }
    }
    const merged = normalizeNotifySettings({
      ...current,
      ...body,
      quiet: { ...current.quiet, ...body.quiet ?? {} },
      categories: cats
    });
    await writeSettings(viewer, merged);
    return Response.json({ settings: merged, vapidPublicKey: pushPublicKey() }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/state/route.ts
var route_exports12 = {};
__export(route_exports12, {
  GET: () => GET6,
  dynamic: () => dynamic12
});

// src/lib/server/records.ts
var MAX_OPS_PER_REQUEST = 400;
var MAX_RECORD_CHARS = 3e5;
var CHANGES_PAGE = 1e3;
function validateChatMedia(raw) {
  const m = raw;
  if (!m || typeof m !== "object" || m.kind !== "voice" && m.kind !== "file") {
    throw new HttpError(400, "\u0641\u0627\u06CC\u0644 \u067E\u06CC\u0627\u0645 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
  if (!isStoredChatUrl(m.url)) throw new HttpError(400, "\u0622\u062F\u0631\u0633 \u0641\u0627\u06CC\u0644 \u067E\u06CC\u0627\u0645 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  if (typeof m.name !== "string" || m.name.length > 200) throw new HttpError(400, "\u0646\u0627\u0645 \u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  if (typeof m.mime !== "string" || m.mime.length > 100) throw new HttpError(400, "\u0646\u0648\u0639 \u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  if (typeof m.size !== "number" || m.size <= 0 || m.size > CHAT_MAX_BYTES) throw new HttpError(400, "\u062D\u062C\u0645 \u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  if (m.duration !== void 0 && (typeof m.duration !== "number" || m.duration < 0 || m.duration > 36e3)) {
    throw new HttpError(400, "\u0645\u062F\u062A \u0648\u06CC\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
  if (m.wave !== void 0 && (!Array.isArray(m.wave) || m.wave.length > 64 || m.wave.some((v) => typeof v !== "number" || v < 0 || v > 1))) {
    throw new HttpError(400, "\u0634\u06A9\u0644 \u0645\u0648\u062C \u0648\u06CC\u0633 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
  }
}
var RESTRICTED = ["chats", "messages", "subs", "hwsubs", "attendance", "seen", "noticeReads", "drafts"];
var MAX_DRAFT_CHARS = 6e4;
var VISIBLE_SQL = `(
  r.deleted = true
  or r.collection not in ('chats','messages','subs','hwsubs','attendance','seen','noticeReads','drafts')
  or (r.collection = 'chats' and ((r.data->'memberIds') ? $1 or ($2 and r.data->>'type' <> 'direct')))
  or (r.collection = 'messages' and exists (
        select 1 from hamdel_records c
         where c.collection = 'chats' and c.id = r.data->>'chatId' and c.deleted = false
           and ((c.data->'memberIds') ? $1 or ($2 and c.data->>'type' <> 'direct'))
      ))
  -- \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0641\u0642\u0637 \u0628\u0631\u0627\u06CC \u0635\u0627\u062D\u0628\u0634 (\u062D\u062A\u06CC \u06A9\u0627\u062F\u0631 \u0648 \u0645\u062F\u06CC\u0631 \u0647\u0645 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u062F\u06CC\u06AF\u0631\u0627\u0646 \u0631\u0627 \u0646\u0645\u06CC\u200C\u0628\u06CC\u0646\u0646\u062F)
  or (r.collection = 'drafts' and r.data->>'userId' = $1)
  or (r.collection in ('subs','hwsubs') and ($3 or r.data->>'studentId' = $1))
  or (r.collection = 'attendance' and ($3 or r.data->>'studentId' = $1))
  or (r.collection = 'noticeReads' and ($3 or left(r.id, length($1) + 1) = $1 || ':'))
  -- \u0632\u0645\u0627\u0646 \u0622\u062E\u0631\u06CC\u0646 \u0628\u0627\u0632\u062F\u06CC\u062F \u06AF\u0641\u062A\u06AF\u0648: \u062E\u0648\u062F \u06A9\u0627\u0631\u0628\u0631\u060C \u06A9\u0627\u062F\u0631\u060C \u0648 \u0627\u0639\u0636\u0627\u06CC \u0647\u0645\u0627\u0646 \u06AF\u0641\u062A\u06AF\u0648 (\u0628\u0631\u0627\u06CC \u062A\u06CC\u06A9 \u062E\u0648\u0627\u0646\u062F\u0647\u200C\u0634\u062F\u0646)
  or (r.collection = 'seen' and (
        $3
        or left(r.id, length($1) + 1) = $1 || ':'
        or exists (
          select 1 from hamdel_records c
           where c.collection = 'chats' and c.deleted = false
             and c.id = substring(r.id from position(':' in r.id) + 1)
             and (c.data->'memberIds') ? $1
        )
      ))
)`;
function visibilityParams(viewer) {
  return [viewer.id, viewer.role !== "student", isSensitiveViewerRole(viewer.role)];
}
function shapeValue(viewer, collection, id, value) {
  if (collection !== "users" || !value || typeof value !== "object") return value;
  if (isSensitiveViewerRole(viewer.role) || viewer.id === id) return value;
  const copy = { ...value };
  for (const field of PRIVATE_USER_FIELDS) delete copy[field];
  return copy;
}
async function loadAll(viewer) {
  const head = await query(
    `select coalesce(max(rev), 0) as head from hamdel_records`
  );
  const { rows } = await query(
    `select r.collection, r.id, r.data, r.rev
       from hamdel_records r
      where r.deleted = false and ${VISIBLE_SQL}
      order by r.rev`,
    visibilityParams(viewer)
  );
  const out = [];
  for (const row of rows) {
    if (!isCollectionKey(row.collection)) continue;
    out.push({
      c: row.collection,
      id: row.id,
      d: shapeValue(viewer, row.collection, row.id, row.data),
      rev: row.rev
    });
  }
  return { head: head.rows[0]?.head ?? 0, rows: out };
}
async function changesSince(viewer, since) {
  const head = await query(
    `select coalesce(max(rev), 0) as head from hamdel_records`
  );
  const params = [...visibilityParams(viewer), since, CHANGES_PAGE + 1];
  const { rows } = await query(
    `select r.collection, r.id, r.data, r.rev, r.deleted
       from hamdel_records r
      where r.rev > $4 and ${VISIBLE_SQL}
      order by r.rev
      limit $5`,
    params
  );
  const hasMore = rows.length > CHANGES_PAGE;
  const page = hasMore ? rows.slice(0, CHANGES_PAGE) : rows;
  const changes = [];
  for (const row of page) {
    if (!isCollectionKey(row.collection)) continue;
    changes.push(
      row.deleted ? { c: row.collection, id: row.id, rev: row.rev, del: true } : {
        c: row.collection,
        id: row.id,
        d: shapeValue(viewer, row.collection, row.id, row.data),
        rev: row.rev
      }
    );
  }
  return { changes, head: head.rows[0]?.head ?? 0, hasMore };
}
function badOp(message = "\u062F\u0627\u062F\u0647\u200C\u06CC \u0627\u0631\u0633\u0627\u0644\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.") {
  return new HttpError(400, message);
}
async function applySyncOps(viewer, raw) {
  if (!Array.isArray(raw)) throw badOp();
  if (raw.length > MAX_OPS_PER_REQUEST) {
    throw new HttpError(413, "\u062A\u0639\u062F\u0627\u062F \u062A\u063A\u06CC\u06CC\u0631\u0627\u062A \u062F\u0631 \u06CC\u06A9 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0645\u062C\u0627\u0632 \u0627\u0633\u062A.");
  }
  const latest = /* @__PURE__ */ new Map();
  for (const item of raw) {
    if (!item || typeof item !== "object") throw badOp();
    const { c, id, d, del } = item;
    if (!isCollectionKey(c)) throw badOp("\u0628\u062E\u0634 \u062F\u0627\u062F\u0647\u200C\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    if (typeof id !== "string" || id.length === 0 || id.length > 160) throw badOp("\u0634\u0646\u0627\u0633\u0647\u200C\u06CC \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    const key = `${c}${id}`;
    if (del === true) {
      latest.set(key, { c, id, del: true });
      continue;
    }
    if (COLLECTION_KINDS[c] === "record") {
      if (typeof d !== "number" || !Number.isFinite(d)) throw badOp("\u0645\u0642\u062F\u0627\u0631 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    } else {
      if (!d || typeof d !== "object" || Array.isArray(d)) throw badOp();
      if (d.id !== id) throw badOp("\u0634\u0646\u0627\u0633\u0647\u200C\u06CC \u0631\u06A9\u0648\u0631\u062F \u0628\u0627 \u062F\u0627\u062F\u0647 \u0647\u0645\u200C\u062E\u0648\u0627\u0646 \u0646\u06CC\u0633\u062A.");
    }
    if (JSON.stringify(d).length > MAX_RECORD_CHARS) {
      throw new HttpError(413, "\u06CC\u06A9\u06CC \u0627\u0632 \u0631\u06A9\u0648\u0631\u062F\u0647\u0627 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0628\u0632\u0631\u06AF \u0627\u0633\u062A.");
    }
    latest.set(key, { c, id, d });
  }
  const ops = [...latest.values()];
  if (ops.length === 0) return 0;
  await enforceRules(viewer, ops);
  const { rows } = await query(
    `insert into hamdel_records (collection, id, data, rev, deleted, updated_at)
     select t.c, t.i, t.d::jsonb, nextval('hamdel_rev_seq'), t.dl, now()
       from unnest($1::text[], $2::text[], $3::text[], $4::boolean[]) as t(c, i, d, dl)
     on conflict (collection, id) do update
        set data = excluded.data,
            deleted = excluded.deleted,
            rev = excluded.rev,
            updated_at = excluded.updated_at
     returning rev`,
    [
      ops.map((o) => o.c),
      ops.map((o) => o.id),
      ops.map((o) => o.del ? "{}" : JSON.stringify(o.d)),
      ops.map((o) => o.del === true)
    ]
  );
  scheduleSyncNotifications(ops);
  return rows.reduce((max, r) => Math.max(max, r.rev), 0);
}
async function existingRows(ops) {
  const map = /* @__PURE__ */ new Map();
  const targets = ops.filter((o) => RESTRICTED.includes(o.c) || o.c === "users");
  if (targets.length === 0) return map;
  const { rows } = await query(
    `select r.collection, r.id, r.data, r.deleted
       from hamdel_records r
      where (r.collection, r.id) in (select * from unnest($1::text[], $2::text[]))`,
    [targets.map((o) => o.c), targets.map((o) => o.id)]
  );
  for (const r of rows) map.set(`${r.collection}${r.id}`, { data: r.data, deleted: r.deleted });
  return map;
}
async function enforceRules(viewer, ops) {
  const existing = await existingRows(ops);
  const manager = isManagerRole(viewer.role);
  const sensitive = isSensitiveViewerRole(viewer.role);
  for (const op of ops) {
    const key = `${op.c}${op.id}`;
    const before = existing.get(key);
    const prev = before && !before.deleted ? before.data : void 0;
    switch (op.c) {
      case "users": {
        if (op.del) {
          if (!manager) throw new HttpError(403, "\u0641\u0642\u0637 \u0645\u062F\u06CC\u0631\u06CC\u062A \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u062F \u06A9\u0627\u0631\u0628\u0631 \u0631\u0627 \u062D\u0630\u0641 \u06A9\u0646\u062F.");
          if (op.id === viewer.id) throw new HttpError(403, "\u062D\u0630\u0641 \u062D\u0633\u0627\u0628 \u062E\u0648\u062F\u062A\u0627\u0646 \u0645\u062C\u0627\u0632 \u0646\u06CC\u0633\u062A.");
          if (prev?.role === "developer") throw new HttpError(403, "\u062D\u0633\u0627\u0628 \u0645\u062F\u06CC\u0631 \u0627\u0631\u0634\u062F \u0642\u0627\u0628\u0644 \u062D\u0630\u0641 \u0646\u06CC\u0633\u062A.");
          break;
        }
        const next = op.d;
        if (next.role === "developer") throw new HttpError(403, "\u0646\u0642\u0634 \u0645\u062F\u06CC\u0631 \u0627\u0631\u0634\u062F \u0642\u0627\u0628\u0644 \u062A\u062E\u0635\u06CC\u0635 \u0646\u06CC\u0633\u062A.");
        if (next.avatar !== void 0 && next.avatar !== null && next.avatar !== "" && !isInlineAvatar(next.avatar) && !isStoredImageUrl(next.avatar)) {
          throw new HttpError(400, "\u0622\u062F\u0631\u0633 \u062A\u0635\u0648\u06CC\u0631 \u067E\u0631\u0648\u0641\u0627\u06CC\u0644 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
        }
        if (next.theme !== void 0 && next.theme !== null) {
          const theme = normalizeTheme(next.theme);
          if (theme.wallpaperUrl && !isStoredImageUrl(theme.wallpaperUrl)) {
            throw new HttpError(400, "\u0622\u062F\u0631\u0633 \u062A\u0635\u0648\u06CC\u0631 \u067E\u0633\u200C\u0632\u0645\u06CC\u0646\u0647\u200C\u06CC \u06AF\u0641\u062A\u06AF\u0648 \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
          }
          next.theme = theme;
        }
        if (manager) break;
        if (op.id !== viewer.id || !prev) {
          throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u0627\u06CC\u0646 \u06A9\u0627\u0631\u0628\u0631 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        }
        if (next.role !== prev.role || next.staffRole !== prev.staffRole) {
          throw new HttpError(403, "\u062A\u063A\u06CC\u06CC\u0631 \u0646\u0642\u0634 \u0648 \u0633\u0645\u062A \u0641\u0642\u0637 \u062A\u0648\u0633\u0637 \u0645\u062F\u06CC\u0631\u06CC\u062A \u0627\u0646\u062C\u0627\u0645 \u0645\u06CC\u200C\u0634\u0648\u062F.");
        }
        break;
      }
      case "chats": {
        if (op.del) {
          if (prev && (!chatAccess(prev, viewer) || !chatRemovable(prev, viewer))) {
            throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062D\u0630\u0641 \u0627\u06CC\u0646 \u06AF\u0641\u062A\u06AF\u0648 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
          }
          break;
        }
        if (sensitive) break;
        const next = op.d;
        if (prev) {
          if (!chatAccess(prev, viewer)) throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u0627\u06CC\u0646 \u06AF\u0641\u062A\u06AF\u0648 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        } else if (next.createdBy !== viewer.id) {
          throw new HttpError(403, "\u06AF\u0641\u062A\u06AF\u0648 \u0628\u0627\u06CC\u062F \u0628\u0647 \u0646\u0627\u0645 \u062E\u0648\u062F\u062A\u0627\u0646 \u0633\u0627\u062E\u062A\u0647 \u0634\u0648\u062F.");
        }
        break;
      }
      case "messages": {
        if (op.del) {
          if (!sensitive && prev && prev.senderId !== viewer.id) {
            throw new HttpError(403, "\u0641\u0642\u0637 \u067E\u06CC\u0627\u0645\u200C\u0647\u0627\u06CC \u062E\u0648\u062F\u062A\u0627\u0646 \u0631\u0627 \u0645\u06CC\u200C\u062A\u0648\u0627\u0646\u06CC\u062F \u062D\u0630\u0641 \u06A9\u0646\u06CC\u062F.");
          }
          break;
        }
        const next = op.d;
        if (next.media !== void 0 && next.media !== null) validateChatMedia(next.media);
        if (prev && prev.senderId !== next.senderId) throw new HttpError(403, "\u0641\u0631\u0633\u062A\u0646\u062F\u0647\u200C\u06CC \u067E\u06CC\u0627\u0645 \u0642\u0627\u0628\u0644 \u062A\u063A\u06CC\u06CC\u0631 \u0646\u06CC\u0633\u062A.");
        if (!prev && next.senderId !== viewer.id && !sensitive) {
          throw new HttpError(403, "\u067E\u06CC\u0627\u0645 \u0628\u0627\u06CC\u062F \u0628\u0647 \u0646\u0627\u0645 \u062E\u0648\u062F\u062A\u0627\u0646 \u062B\u0628\u062A \u0634\u0648\u062F.");
        }
        break;
      }
      case "subs":
      case "hwsubs":
      case "attendance": {
        if (op.del) {
          if (!sensitive && prev && prev.studentId !== viewer.id) throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062D\u0630\u0641 \u0646\u062F\u0627\u0631\u06CC\u062F.");
          break;
        }
        const next = op.d;
        const owner = next.studentId;
        if (!sensitive && owner !== viewer.id) throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062B\u0628\u062A \u0628\u0631\u0627\u06CC \u0627\u06CC\u0646 \u062F\u0627\u0646\u0634\u200C\u0622\u0645\u0648\u0632 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        if (!sensitive && prev && prev.studentId !== viewer.id) throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u0627\u06CC\u0646 \u0631\u06A9\u0648\u0631\u062F \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        break;
      }
      case "seen":
      case "noticeReads": {
        if (!sensitive && !op.id.startsWith(`${viewer.id}:`)) {
          throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u0627\u06CC\u0646 \u0648\u0636\u0639\u06CC\u062A \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        }
        break;
      }
      case "drafts": {
        if (prev && prev.userId !== viewer.id) throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062A\u063A\u06CC\u06CC\u0631 \u0627\u06CC\u0646 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        if (op.del) break;
        const next = op.d;
        if (next.userId !== viewer.id || !op.id.startsWith(`${viewer.id}:`)) {
          throw new HttpError(403, "\u0627\u062C\u0627\u0632\u0647\u200C\u06CC \u062B\u0628\u062A \u0627\u06CC\u0646 \u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0631\u0627 \u0646\u062F\u0627\u0631\u06CC\u062F.");
        }
        if (JSON.stringify(next.payload ?? null).length > MAX_DRAFT_CHARS) {
          throw new HttpError(413, "\u067E\u06CC\u0634\u200C\u0646\u0648\u06CC\u0633 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0628\u0632\u0631\u06AF \u0627\u0633\u062A.");
        }
        break;
      }
      default:
        break;
    }
  }
}
function chatAccess(chat, viewer) {
  const members = Array.isArray(chat.memberIds) ? chat.memberIds : [];
  if (members.includes(viewer.id) || chat.createdBy === viewer.id || chat.ownerId === viewer.id) return true;
  return viewer.role !== "student" && chat.type !== "direct";
}
function chatRemovable(chat, viewer) {
  if (chat.type === "direct") return true;
  return chat.createdBy === viewer.id || chat.ownerId === viewer.id || isTopStaffRole(viewer.role);
}
async function softDeleteAllRecords() {
  const { rowCount } = await query(
    `update hamdel_records
        set deleted = true, data = '{}'::jsonb, rev = nextval('hamdel_rev_seq'), updated_at = now()
      where deleted = false`
  );
  return rowCount;
}

// src/app/api/state/route.ts
var dynamic12 = "force-dynamic";
async function GET6(req) {
  try {
    const viewer = await requireViewer(req);
    const { head, rows } = await loadAll(viewer);
    return Response.json({ head, rows }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/state/changes/route.ts
var route_exports13 = {};
__export(route_exports13, {
  GET: () => GET7,
  dynamic: () => dynamic13
});
var dynamic13 = "force-dynamic";
async function GET7(req) {
  try {
    const viewer = await requireViewer(req);
    const raw = new URL(req.url).searchParams.get("since") ?? "0";
    const since = Number(raw);
    if (!Number.isInteger(since) || since < 0) throw new HttpError(400, "\u067E\u0627\u0631\u0627\u0645\u062A\u0631 since \u0646\u0627\u0645\u0639\u062A\u0628\u0631 \u0627\u0633\u062A.");
    const result = await changesSince(viewer, since);
    return Response.json(result, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/state/sync/route.ts
var route_exports14 = {};
__export(route_exports14, {
  POST: () => POST9,
  dynamic: () => dynamic14
});
var dynamic14 = "force-dynamic";
async function POST9(req) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson(req);
    const head = await applySyncOps(viewer, body.ops);
    return Response.json({ ok: true, head }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/state/wipe/route.ts
var route_exports15 = {};
__export(route_exports15, {
  POST: () => POST10,
  dynamic: () => dynamic15
});
var dynamic15 = "force-dynamic";
async function POST10(req) {
  try {
    await requireManager(req);
    const body = await readJson(req);
    const password = typeof body.deletePassword === "string" ? body.deletePassword : "";
    if (!password || !await verifyWipePassword(password)) {
      throw new HttpError(403, "\u0631\u0645\u0632 \u067E\u0627\u06A9\u200C\u0633\u0627\u0632\u06CC \u0627\u0634\u062A\u0628\u0627\u0647 \u0627\u0633\u062A.");
    }
    const removedFiles = await purgeAllMedia();
    const removedRecords = await softDeleteAllRecords();
    await query(`delete from hamdel_sessions`);
    return Response.json({ ok: true, removedRecords, removedFiles }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/state/wipe/verify/route.ts
var route_exports16 = {};
__export(route_exports16, {
  POST: () => POST11,
  dynamic: () => dynamic16
});
var dynamic16 = "force-dynamic";
async function POST11(req) {
  try {
    await requireManager(req);
    const body = await readJson(req);
    const password = typeof body.deletePassword === "string" ? body.deletePassword : "";
    if (!password || !await verifyWipePassword(password)) {
      throw new HttpError(403, "\u0631\u0645\u0632 \u067E\u0627\u06A9\u200C\u0633\u0627\u0632\u06CC \u0627\u0634\u062A\u0628\u0627\u0647 \u0627\u0633\u062A.");
    }
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/upload/route.ts
var route_exports17 = {};
__export(route_exports17, {
  POST: () => POST12,
  dynamic: () => dynamic17
});
var dynamic17 = "force-dynamic";
async function POST12(req) {
  try {
    const form = await req.formData().catch(() => null);
    const purpose = form?.get("purpose");
    if (purpose === "registration") {
      rateLimit(`upload-reg:${clientIp(req)}`, 20, 60 * 60 * 1e3);
    } else {
      await requireViewer(req);
      rateLimit(`upload:${clientIp(req)}`, 120, 10 * 60 * 1e3);
    }
    const file = form?.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "\u0641\u0627\u06CC\u0644\u06CC \u0627\u0631\u0633\u0627\u0644 \u0646\u0634\u062F\u0647 \u0627\u0633\u062A.");
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      throw new HttpError(413, "\u062D\u062C\u0645 \u062A\u0635\u0648\u06CC\u0631 \u0628\u0627\u06CC\u062F \u0628\u06CC\u0646 \u06F1 \u0628\u0627\u06CC\u062A \u0648 \u06F3 \u0645\u06AF\u0627\u0628\u0627\u06CC\u062A \u0628\u0627\u0634\u062F.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffImage(bytes);
    if (!mime) throw new HttpError(415, "\u0641\u0642\u0637 \u062A\u0635\u0648\u06CC\u0631 JPEG\u060C PNG\u060C WebP \u06CC\u0627 GIF \u067E\u0630\u06CC\u0631\u0641\u062A\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F.");
    const stored = await storeImage(bytes, mime);
    return Response.json({ url: stored.url, path: stored.path }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// src/app/api/upload/sign/route.ts
var route_exports18 = {};
__export(route_exports18, {
  POST: () => POST13,
  dynamic: () => dynamic18
});
var dynamic18 = "force-dynamic";
async function POST13(req) {
  try {
    await requireViewer(req);
    rateLimit(`upload-chat:${clientIp(req)}`, 300, 10 * 60 * 1e3);
    const body = await req.json().catch(() => null);
    const mime = typeof body?.mime === "string" ? body.mime.split(";")[0].trim().toLowerCase() : "";
    if (!CHAT_MIME[mime]) throw new HttpError(415, "\u0627\u06CC\u0646 \u0646\u0648\u0639 \u0641\u0627\u06CC\u0644 \u067E\u0630\u06CC\u0631\u0641\u062A\u0647 \u0646\u0645\u06CC\u200C\u0634\u0648\u062F.");
    const size = Number(body?.size);
    const limit = mime.startsWith("audio/") ? VOICE_MAX_BYTES : CHAT_MAX_BYTES;
    if (!Number.isFinite(size) || size <= 0 || size > limit) {
      throw new HttpError(413, "\u062D\u062C\u0645 \u0641\u0627\u06CC\u0644 \u0628\u06CC\u0634 \u0627\u0632 \u062D\u062F \u0645\u062C\u0627\u0632 \u0627\u0633\u062A.");
    }
    return Response.json(await createChatUpload(mime), { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

// supabase/functions/api/index.ts
var ROUTES = {
  "/api/auth/login": route_exports,
  "/api/auth/logout": route_exports2,
  "/api/auth/register": route_exports3,
  "/api/classroom": route_exports4,
  "/api/classroom/chat": route_exports5,
  "/api/classroom/join": route_exports6,
  "/api/classroom/token": route_exports7,
  "/api/health": route_exports8,
  "/api/notifications/poll": route_exports9,
  "/api/notifications/push": route_exports10,
  "/api/notifications/settings": route_exports11,
  "/api/state": route_exports12,
  "/api/state/changes": route_exports13,
  "/api/state/sync": route_exports14,
  "/api/state/wipe": route_exports15,
  "/api/state/wipe/verify": route_exports16,
  "/api/upload": route_exports17,
  "/api/upload/sign": route_exports18
};
var CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, x-hamdel-size",
  "Access-Control-Expose-Headers": "x-hamdel-size",
  "Access-Control-Max-Age": "600"
};
function apiPath(pathname) {
  const i = pathname.indexOf("/api/");
  const raw = i >= 0 ? pathname.slice(i) : pathname === "/api" ? "/api" : pathname;
  return raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
}
function withCors(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
function json(status, body) {
  return withCors(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } })
  );
}
async function handle(req) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const path = apiPath(new URL(req.url).pathname);
  const mod = ROUTES[path];
  if (!mod) return json(404, { error: "\u0645\u0633\u06CC\u0631 \u067E\u06CC\u062F\u0627 \u0646\u0634\u062F." });
  const method = req.method.toUpperCase();
  const fn = mod[method];
  if (!fn) return json(405, { error: "\u0631\u0648\u0634 \u062F\u0631\u062E\u0648\u0627\u0633\u062A \u067E\u0634\u062A\u06CC\u0628\u0627\u0646\u06CC \u0646\u0645\u06CC\u200C\u0634\u0648\u062F." });
  try {
    return withCors(await fn(req));
  } catch (err) {
    console.error("unhandled route error:", err);
    return json(500, { error: "\u062E\u0637\u0627\u06CC \u062F\u0627\u062E\u0644\u06CC \u0633\u0631\u0648\u0631." });
  }
}
var deno = globalThis.Deno;
if (deno) {
  const proc = globalThis.process;
  const dbUrl = deno.env.get("SUPABASE_DB_URL");
  if (proc && !proc.env.DATABASE_URL && dbUrl) proc.env.DATABASE_URL = dbUrl;
  const port = Number(deno.env.get("PORT"));
  if (port) deno.serve({ port }, handle);
  else deno.serve(handle);
}
export {
  apiPath,
  handle
};
