/**
 * پوشه‌ی فایل‌های دستگاه: کش رسانه‌ها (توسط public/sw.js پر می‌شود).
 * هر دسته‌ی فایل کش جدا دارد تا کاربر بتواند همان دسته را واقعاً حذف کند.
 */

export type MediaCategoryId = "image" | "audio" | "video" | "file";

export const MEDIA_CATEGORIES: { id: MediaCategoryId; cache: string; label: string; hint: string }[] = [
  { id: "image", cache: "hamdel-img", label: "تصاویر و عکس‌ها", hint: "تصاویر گفتگوها و عکس پروفایل" },
  { id: "audio", cache: "hamdel-audio", label: "پیام‌های صوتی", hint: "ویس‌های گفتگوها" },
  { id: "video", cache: "hamdel-video", label: "ویدیوها", hint: "ویدیوهای ارسالی در گفتگوها" },
  { id: "file", cache: "hamdel-file", label: "فایل‌ها و اسناد", hint: "فایل‌های PDF، Word و سایر فایل‌ها" },
];

export interface MediaCategoryStat {
  id: MediaCategoryId;
  count: number;
  bytes: number;
}

export interface DeviceUsage {
  supported: boolean;
  /** کل فضای مصرفی این سایت روی دستگاه (شامل کش و داده‌ی ذخیره‌شده) */
  siteBytes: number;
  quotaBytes: number;
  categories: MediaCategoryStat[];
}

const hasCaches = () => typeof window !== "undefined" && "caches" in window;

export async function readDeviceUsage(): Promise<DeviceUsage> {
  let siteBytes = 0;
  let quotaBytes = 0;
  try {
    const est = await navigator.storage?.estimate?.();
    siteBytes = est?.usage ?? 0;
    quotaBytes = est?.quota ?? 0;
  } catch {
    // برخی مرورگرها برآورد فضا را نمی‌دهند
  }
  if (!hasCaches()) return { supported: false, siteBytes, quotaBytes, categories: [] };

  const categories: MediaCategoryStat[] = [];
  for (const cat of MEDIA_CATEGORIES) {
    let count = 0;
    let bytes = 0;
    try {
      const cache = await caches.open(cat.cache);
      const keys = await cache.keys();
      count = keys.length;
      for (const key of keys) {
        const res = await cache.match(key);
        bytes += Number(res?.headers.get("x-hamdel-size") ?? 0);
      }
    } catch {
      // کش این دسته هنوز ساخته نشده است
    }
    categories.push({ id: cat.id, count, bytes });
  }
  return { supported: true, siteBytes, quotaBytes, categories };
}

/** حذف واقعی یک دسته (یا همه‌ی دسته‌ها اگر id داده نشود) */
export async function clearMediaCache(id?: MediaCategoryId): Promise<void> {
  if (!hasCaches()) return;
  const targets = id ? MEDIA_CATEGORIES.filter((c) => c.id === id) : MEDIA_CATEGORIES;
  for (const cat of targets) {
    await caches.delete(cat.cache);
  }
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "۰ بایت";
  const units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : v < 10 ? 1 : 0;
  const s = v.toLocaleString("fa-IR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  return `${s} ${units[i]}`;
}
