import { after } from "next/server";
import webpush from "web-push";
import { query } from "@/db";
import {
  NOTIFY_CATEGORY_INFO,
  paletteOf,
  inQuietHours,
  type PollResult,
  normalizeNotifySettings,
  type NotifyCategory,
  type NotifySettings,
} from "@/lib/notify";
import type { Viewer } from "./session";

/**
 * موتور اعلان‌ها:
 * ۱) رویدادهای تازه (پیام، اطلاعیه، تکلیف، آزمون، شروع کلاس) به اعلان‌های هر گیرنده تبدیل می‌شوند
 *    (با رعایت تنظیمات گیرنده: کلیدها، دسته‌ها، ساعت سکوت، نمایش متن).
 * ۲) اعلان‌ها در hamdel_notifications صف می‌شوند؛ اپ اندروید و بنر داخل برنامه با poll آن را می‌گیرند.
 * ۳) برای مرورگر و ویندوز، همان اعلان با Web Push فرستاده می‌شود (حتی وقتی برنامه بسته است).
 * هر اعلان با شناسه‌ی dedupe یکتاست تا یک رویداد دو بار اعلان نشود.
 */

const RETENTION_SQL = `delete from hamdel_notifications where created_at < now() - interval '14 days'`;

interface UserInfo {
  id: string;
  name: string;
  role: string;
  grade: string;
  section: string;
  notify: unknown;
  theme: unknown;
}

interface Draft {
  dedupe: string;
  category: NotifyCategory;
  title: string;
  body: string;
  generic: string;
  chatId: string | null;
  tag: string;
  userIds: string[];
}

interface Inserted {
  id: string;
  user_id: string;
  category: string;
  title: string;
  body: string;
  chat_id: string | null;
  view: string;
  tag: string;
  silent: boolean;
  vibrate: boolean;
}

type SyncLike = { c: string; id: string; d?: unknown; del?: boolean };

const str = (v: unknown, max = 160) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

async function loadUsers(ids: string[]): Promise<Map<string, UserInfo>> {
  const map = new Map<string, UserInfo>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  const { rows } = await query<{ id: string; data: Record<string, unknown> }>(
    `select id, jsonb_build_object(
        'firstName', data->'firstName', 'lastName', data->'lastName', 'role', data->'role',
        'grade', data->'grade', 'section', data->'section', 'notify', data->'notify', 'theme', data->'theme'
      ) as data
       from hamdel_records
      where collection = 'users' and deleted = false and id = any($1::text[])`,
    [uniq],
  );
  for (const r of rows) {
    const d = r.data;
    map.set(r.id, {
      id: r.id,
      name: `${str(d.firstName, 40)} ${str(d.lastName, 40)}`.trim() || "کاربر همدل",
      role: String(d.role ?? "student"),
      grade: d.grade == null ? "" : String(d.grade),
      section: d.section == null ? "" : String(d.section),
      notify: d.notify,
      theme: d.theme,
    });
  }
  return map;
}

type Audience = { kind: "all" } | { kind: "students" } | { kind: "staff" } | { kind: "class"; grade: string; section: string };

async function audienceIds(a: Audience, exclude: string): Promise<string[]> {
  let extra = "";
  const params: unknown[] = [exclude];
  if (a.kind === "students") extra = `and data->>'role' = 'student'`;
  if (a.kind === "staff") extra = `and data->>'role' <> 'student'`;
  if (a.kind === "class") {
    extra = `and data->>'role' = 'student' and data->>'grade' = $2 and data->>'section' = $3`;
    params.push(a.grade, a.section);
  }
  const { rows } = await query<{ id: string }>(
    `select id from hamdel_records
      where collection = 'users' and deleted = false and id <> $1 ${extra}`,
    params,
  );
  return rows.map((r) => r.id);
}

/** صف اعلان‌ها را برای گیرندگان می‌سازد و درج می‌کند (تنظیمات هر گیرنده اعمال می‌شود) */
async function enqueue(drafts: Draft[]): Promise<Inserted[]> {
  if (drafts.length === 0) return [];
  const users = await loadUsers(drafts.flatMap((d) => d.userIds));
  const minute = minuteOfDayTehran(new Date());
  const rows: Record<string, unknown>[] = [];
  for (const d of drafts) {
    for (const uid of new Set(d.userIds)) {
      const u = users.get(uid);
      if (!u) continue;
      const s: NotifySettings = normalizeNotifySettings(u.notify);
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
        dedupe: d.dedupe,
      });
    }
  }
  if (rows.length === 0) return [];
  const col = (k: string) => rows.map((r) => r[k] as string);
  const { rows: inserted } = await query<Inserted>(
    `insert into hamdel_notifications (user_id, category, title, body, chat_id, view, tag, silent, vibrate, dedupe)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::boolean[], $9::boolean[], $10::text[])
     on conflict (user_id, dedupe) do nothing
     returning id, user_id, category, title, body, chat_id, view, tag, silent, vibrate`,
    [
      col("user_id"),
      col("category"),
      col("title"),
      col("body"),
      rows.map((r) => (r.chat_id as string | null) ?? null),
      col("view"),
      col("tag"),
      rows.map((r) => r.silent as boolean),
      rows.map((r) => r.vibrate as boolean),
      col("dedupe"),
    ],
  );
  return inserted;
}

function minuteOfDayTehran(d: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  const [h, m] = parts.split(":").map(Number);
  return (h % 24) * 60 + m;
}

async function sendWebPush(rows: Inserted[]): Promise<void> {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || rows.length === 0) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@hamdel.ir", pub, priv);
  const ids = [...new Set(rows.map((r) => r.user_id))];
  const { rows: subs } = await query<{ endpoint: string; user_id: string; p256dh: string; auth: string }>(
    `select endpoint, user_id, p256dh, auth from hamdel_push_subs where user_id = any($1::text[])`,
    [ids],
  );
  if (subs.length === 0) return;
  const users = await loadUsers(ids);
  const byUser = new Map<string, Inserted[]>();
  for (const r of rows) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  await Promise.all(
    subs.flatMap((sub) =>
      (byUser.get(sub.user_id) ?? []).map((r) =>
        webpush
          .sendNotification(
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
              palette: paletteOf(users.get(sub.user_id)?.theme),
            }),
            { TTL: 3600, urgency: "normal" },
          )
          .catch(async (err: { statusCode?: number }) => {
            // اشتراک منقضی یا لغوشده: پاک می‌شود
            if (err?.statusCode === 404 || err?.statusCode === 410) {
              await query(`delete from hamdel_push_subs where endpoint = $1`, [sub.endpoint]);
            }
          }),
      ),
    ),
  );
}

async function deliver(drafts: Draft[]): Promise<void> {
  const inserted = await enqueue(drafts);
  await sendWebPush(inserted);
  if (Math.random() < 0.05) await query(RETENTION_SQL);
}

async function loadChats(ids: string[]): Promise<Map<string, { type: string; title: string; memberIds: string[] }>> {
  const map = new Map<string, { type: string; title: string; memberIds: string[] }>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (uniq.length === 0) return map;
  const { rows } = await query<{ id: string; data: Record<string, unknown> }>(
    `select id, data from hamdel_records where collection = 'chats' and deleted = false and id = any($1::text[])`,
    [uniq],
  );
  for (const r of rows) {
    const members = Array.isArray(r.data.memberIds) ? (r.data.memberIds as unknown[]).map(String) : [];
    map.set(r.id, { type: String(r.data.type ?? "group"), title: str(r.data.title, 80), memberIds: members });
  }
  return map;
}

function messageBody(m: Record<string, unknown>): string {
  const text = str(m.text, 160);
  if (text) return text;
  const media = m.media as { kind?: string; name?: string } | undefined;
  if (media?.kind === "voice") return "🎤 پیام صوتی";
  if (media?.kind === "file") return `📎 ${str(media.name, 60) || "فایل"}`;
  if (m.image) return "🖼 تصویر";
  if (m.poll) return "📊 نظرسنجی";
  return "پیام جدید";
}

/** رویدادهای یک درخواست همگام‌سازی را به اعلان تبدیل می‌کند (پس از پاسخ به کاربر اجرا می‌شود) */
async function draftsFromOps(ops: SyncLike[]): Promise<Draft[]> {
  const live = ops.filter((o) => !o.del && o.d && typeof o.d === "object") as { c: string; id: string; d: Record<string, unknown> }[];
  const out: Draft[] = [];

  const msgs = live.filter((o) => o.c === "messages" && !o.d.deleted);
  if (msgs.length) {
    const chats = await loadChats(msgs.map((o) => String(o.d.chatId)));
    const users = await loadUsers(msgs.map((o) => String(o.d.senderId)));
    for (const o of msgs) {
      const chat = chats.get(String(o.d.chatId));
      if (!chat) continue;
      const senderId = String(o.d.senderId);
      const sender = users.get(senderId)?.name ?? "کاربر همدل";
      const recipients = chat.memberIds.filter((m) => m !== senderId);
      if (recipients.length === 0) continue;
      const category: NotifyCategory = chat.type === "direct" ? "msg_private" : chat.type === "channel" ? "msg_channel" : "msg_group";
      const body = messageBody(o.d);
      const isDirect = chat.type === "direct";
      out.push({
        dedupe: `msg:${o.id}`,
        category,
        title: isDirect ? sender : chat.title || "گفتگو",
        body: isDirect ? body : `${sender}: ${body}`,
        generic: isDirect ? "پیام جدید" : `پیام جدید از ${sender}`,
        chatId: String(o.d.chatId),
        tag: `chat:${String(o.d.chatId)}`,
        userIds: recipients,
      });
    }
  }

  for (const o of live.filter((x) => x.c === "notices")) {
    const aud = o.d.audience === "students" ? { kind: "students" as const } : o.d.audience === "staff" ? { kind: "staff" as const } : { kind: "all" as const };
    out.push({
      dedupe: `notice:${o.id}`,
      category: "notices",
      title: str(o.d.title, 80) || "اطلاعیه‌ی جدید",
      body: str(o.d.body, 160),
      generic: "اطلاعیه‌ی جدید",
      chatId: null,
      tag: `notice:${o.id}`,
      userIds: await audienceIds(aud, String(o.d.createdBy ?? "")),
    });
  }

  for (const o of live.filter((x) => x.c === "homeworks")) {
    const grade = String(o.d.grade ?? "");
    const section = String(o.d.section ?? "");
    out.push({
      dedupe: `hw:${o.id}`,
      category: "homework",
      title: `تکلیف جدید: ${str(o.d.title, 80) || "بدون عنوان"}`,
      body: str(o.d.description, 160) || `کلاس ${grade}-${section}`,
      generic: "تکلیف جدید",
      chatId: null,
      tag: `hw:${o.id}`,
      userIds: await audienceIds({ kind: "class", grade, section }, String(o.d.createdBy ?? "")),
    });
  }

  for (const o of live.filter((x) => x.c === "exams" && x.d.status === "published")) {
    const grade = String(o.d.grade ?? "");
    const section = String(o.d.section ?? "");
    out.push({
      dedupe: `exam:${o.id}`,
      category: "exams",
      title: `آزمون جدید: ${str(o.d.title, 80) || "آزمون"}`,
      body: `کلاس ${grade}-${section}`,
      generic: "آزمون جدید",
      chatId: null,
      tag: `exam:${o.id}`,
      userIds: await audienceIds({ kind: "class", grade, section }, String(o.d.createdBy ?? "")),
    });
  }
  return out;
}

/** فراخوانی از همگام‌سازی: پس از پاسخ به کاربر اجرا می‌شود و خطایش پاسخ را خراب نمی‌کند */
export function scheduleSyncNotifications(ops: SyncLike[]): void {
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

/** شروع کلاس زنده: اعلان به دانش‌آموزان همان پایه و شعبه */
export function scheduleClassStartNotice(viewer: Viewer, roomId: string, title: string): void {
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
          title: `کلاس زنده شروع شد: ${title}`,
          body: `${viewer.name || "مدرس"} · ${info.label}`,
          generic: "کلاس زنده شروع شد",
          chatId: null,
          tag: `class:${roomId}`,
          userIds: ids,
        },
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

/**
 * خواندن اعلان‌های تازه‌ی کاربر (long-poll).
 * after = null → فقط شناسه‌ی آخرین اعلان برمی‌گردد (برای شروع بدون اعلان‌های قدیمی).
 */
export async function pollNotifications(viewer: Viewer, afterId: number | null, waitMs: number): Promise<PollResult> {
  if (viewer.dev) return { items: [], head: 0, palette: paletteOf(null) };
  const headOf = async () => {
    const { rows } = await query<{ head: string }>(
      `select coalesce(max(id), 0)::text as head from hamdel_notifications where user_id = $1`,
      [viewer.id],
    );
    return Number(rows[0]?.head ?? 0);
  };
  // تم در لحظه‌ی پاسخ خوانده می‌شود (نه در شروع انتظار طولانی): اگر کاربر تم را عوض کند،
  // اعلانی که بعد از آن می‌رسد با رنگ تازه نشان داده شود
  const paletteNow = async () => {
    const { rows } = await query<{ theme: unknown }>(
      `select data->'theme' as theme from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
      [viewer.id],
    );
    return paletteOf(rows[0]?.theme);
  };
  if (afterId === null) return { items: [], head: await headOf(), palette: await paletteNow() };

  const deadline = Date.now() + waitMs;
  for (;;) {
    const { rows } = await query<{
      id: string;
      category: string;
      title: string;
      body: string;
      chat_id: string | null;
      view: string;
      tag: string;
      silent: boolean;
      vibrate: boolean;
    }>(
      `select id::text, category, title, body, chat_id, view, tag, silent, vibrate
         from hamdel_notifications
        where user_id = $1 and id > $2
        order by id asc limit 20`,
      [viewer.id, afterId],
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
          vibrate: r.vibrate,
        })),
        head: rows.length ? Number(rows[rows.length - 1].id) : afterId,
        palette: await paletteNow(),
      };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

export async function saveSubscription(viewer: Viewer, sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  if (viewer.dev) return;
  if (typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 2048) {
    throw new Error("bad endpoint");
  }
  await query(
    `insert into hamdel_push_subs (endpoint, user_id, p256dh, auth) values ($1, $2, $3, $4)
     on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [sub.endpoint, viewer.id, sub.keys.p256dh, sub.keys.auth],
  );
}

export async function removeSubscription(viewer: Viewer, endpoint: string) {
  await query(`delete from hamdel_push_subs where endpoint = $1 and user_id = $2`, [endpoint, viewer.id]);
}

export async function readSettings(viewer: Viewer): Promise<NotifySettings> {
  if (viewer.dev) return normalizeNotifySettings(null);
  const { rows } = await query<{ notify: unknown }>(
    `select data->'notify' as notify from hamdel_records where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id],
  );
  return normalizeNotifySettings(rows[0]?.notify);
}

export async function writeSettings(viewer: Viewer, next: NotifySettings): Promise<void> {
  if (viewer.dev) return;
  await query(
    `update hamdel_records
        set data = jsonb_set(data, '{notify}', $2::jsonb, true),
            rev = nextval('hamdel_rev_seq'),
            updated_at = now()
      where collection = 'users' and id = $1 and deleted = false`,
    [viewer.id, JSON.stringify(next)],
  );
}

export function pushPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || null;
}
