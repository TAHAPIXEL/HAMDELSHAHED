import { normalizeTheme, themeVars } from "./theme";

/**
 * تنظیمات اعلان‌ها (مشترک بین سرور و کلاینت).
 * هر کاربر تنظیمات خودش را در users.data.notify ذخیره می‌کند.
 */

export const NOTIFY_CATEGORIES = [
  "msg_private",
  "msg_group",
  "msg_channel",
  "notices",
  "homework",
  "exams",
  "classes",
] as const;

export type NotifyCategory = (typeof NOTIFY_CATEGORIES)[number];

export const NOTIFY_CATEGORY_INFO: Record<NotifyCategory, { label: string; hint: string; view: string }> = {
  msg_private: { label: "پیام‌های خصوصی", hint: "گفتگوی یک‌به‌یک", view: "chats" },
  msg_group: { label: "پیام‌های گروه", hint: "گروه‌های کلاسی و کادری", view: "chats" },
  msg_channel: { label: "پست‌های کانال", hint: "کانال‌های مدرسه", view: "chats" },
  notices: { label: "اطلاعیه‌ها", hint: "اطلاعیه‌های جدید مدرسه", view: "notices" },
  homework: { label: "تکالیف", hint: "تکلیف جدید کلاس شما", view: "homework" },
  exams: { label: "آزمون‌ها", hint: "آزمون منتشرشده برای کلاس شما", view: "exams" },
  classes: { label: "کلاس‌های آنلاین", hint: "شروع کلاس زنده‌ی کلاس شما", view: "classes" },
};

export interface CategorySetting {
  on: boolean; // نمایش این دسته‌ی اعلان
  sound: boolean; // پخش صدای اعلان خود دستگاه
  vibrate: boolean; // لرزش
}

export interface NotifySettings {
  enabled: boolean; // کلید کلی اعلان‌ها
  showPreview: boolean; // نمایش متن پیام داخل اعلان
  inApp: boolean; // بنر داخل برنامه وقتی باز است
  quiet: { enabled: boolean; from: string; to: string }; // ساعت سکوت (بدون صدا و لرزش)
  categories: Record<NotifyCategory, CategorySetting>;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function defaultNotifySettings(): NotifySettings {
  const categories = {} as Record<NotifyCategory, CategorySetting>;
  for (const c of NOTIFY_CATEGORIES) categories[c] = { on: true, sound: true, vibrate: true };
  return {
    enabled: true,
    showPreview: true,
    inApp: true,
    quiet: { enabled: false, from: "23:00", to: "07:00" },
    categories,
  };
}

/** ورودی ناقص یا نامعتبر را با مقدار پیش‌فرض ترکیب می‌کند */
export function normalizeNotifySettings(raw: unknown): NotifySettings {
  const base = defaultNotifySettings();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  if (typeof r.enabled === "boolean") base.enabled = r.enabled;
  if (typeof r.showPreview === "boolean") base.showPreview = r.showPreview;
  if (typeof r.inApp === "boolean") base.inApp = r.inApp;
  if (r.quiet && typeof r.quiet === "object") {
    const q = r.quiet as Record<string, unknown>;
    if (typeof q.enabled === "boolean") base.quiet.enabled = q.enabled;
    if (typeof q.from === "string" && HHMM.test(q.from)) base.quiet.from = q.from;
    if (typeof q.to === "string" && HHMM.test(q.to)) base.quiet.to = q.to;
  }
  if (r.categories && typeof r.categories === "object") {
    const cats = r.categories as Record<string, unknown>;
    for (const c of NOTIFY_CATEGORIES) {
      const v = cats[c];
      if (!v || typeof v !== "object") continue;
      const s = v as Record<string, unknown>;
      if (typeof s.on === "boolean") base.categories[c].on = s.on;
      if (typeof s.sound === "boolean") base.categories[c].sound = s.sound;
      if (typeof s.vibrate === "boolean") base.categories[c].vibrate = s.vibrate;
    }
  }
  return base;
}

/** آیا کاربر در ساعت سکوت است؟ (مقایسه‌ی دقیقه‌ها، از نیمه‌شب می‌گذرد) */
export function inQuietHours(s: NotifySettings, minuteOfDay: number): boolean {
  if (!s.quiet.enabled) return false;
  const [fh, fm] = s.quiet.from.split(":").map(Number);
  const [th, tm] = s.quiet.to.split(":").map(Number);
  const from = fh * 60 + fm;
  const to = th * 60 + tm;
  if (from === to) return false;
  return from < to ? minuteOfDay >= from && minuteOfDay < to : minuteOfDay >= from || minuteOfDay < to;
}

/** رنگ‌های اعلان از تم انتخابی همان گیرنده گرفته می‌شود */
export interface Palette {
  accent: string;
  bg: string;
  surface: string;
  text: string;
  mode: "light" | "dark";
}

export interface InboxItem {
  id: string;
  category: string;
  title: string;
  body: string;
  chatId: string | null;
  view: string;
  tag: string;
  silent: boolean;
  vibrate: boolean;
}

export interface PollResult {
  items: InboxItem[];
  head: number;
  palette: Palette;
}

export function paletteOf(rawTheme: unknown): Palette {
  const t = normalizeTheme(rawTheme);
  const dark = t.mode === "dark";
  // همان متغیرهای پوسته‌ی برنامه: اعلان‌ها و صفحه‌ها دقیقاً یک رنگ دارند
  const v = themeVars(t).vars;
  return {
    accent: t.accent,
    bg: v["--t-bg"],
    surface: v["--t-surface"],
    text: dark ? "#f1f5f9" : "#0f172a",
    mode: t.mode,
  };
}

