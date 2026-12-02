"use client";

/**
 * کلاینت اعلان‌ها و دسترسی‌ها:
 * - وضعیت و درخواست مجوزها (اندروید: افزونه‌ی AppPermissions؛ مرورگر: API های استاندارد)
 * - اشتراک Web Push برای مرورگر و ویندوز
 * - حلقه‌ی poll برای بنر داخل برنامه (وقتی صفحه باز و قابل‌مشاهده است)
 * - همگام‌سازی با سرویس اعلان اندروید (وقتی برنامه بسته است)
 */

import { registerPlugin } from "@capacitor/core";
import { isNativeApp } from "./platform";
import { getToken } from "./store";
import { normalizeNotifySettings, type NotifySettings, type NotifyCategory, type PollResult } from "./notify";
import { apiUrl } from "./apiBase";

export type PermState = "granted" | "prompt" | "denied" | "unsupported";
export type PermKey = "notifications" | "microphone" | "camera";
export type PermStatus = Record<PermKey, PermState>;

interface AppPermissionsPlugin {
  status(): Promise<Record<PermKey, string>>;
  request(opts: { aliases: PermKey[] }): Promise<Record<PermKey, string>>;
  openSettings(): Promise<void>;
}
interface HamdelNotifyPlugin {
  takePendingOpen(): Promise<{ chatId?: string | null; view?: string }>;
  start(opts: { token: string; baseUrl: string }): Promise<void>;
  stop(): Promise<void>;
  batteryStatus(): Promise<{ ignored: boolean }>;
  requestIgnoreBattery(): Promise<void>;
}

const AppPerms = registerPlugin<AppPermissionsPlugin>("AppPermissions");
const NotifyNative = registerPlugin<HamdelNotifyPlugin>("HamdelNotify");

const toState = (v: string | undefined): PermState =>
  v === "granted" ? "granted" : v === "denied" ? "denied" : "prompt";

export const PERM_KEYS: PermKey[] = ["notifications", "microphone", "camera"];

/** وضعیت فعلی مجوزها */
export async function readPerms(): Promise<PermStatus> {
  if (isNativeApp()) {
    try {
      const r = await AppPerms.status();
      return { notifications: toState(r.notifications), microphone: toState(r.microphone), camera: toState(r.camera) };
    } catch {
      // افزونه‌ی مجوزها در این نسخه‌ی برنامه نیست (مثلاً APK قدیمی): دروازه نباید کاربر را قفل کند
      return { notifications: "unsupported", microphone: "unsupported", camera: "unsupported" };
    }
  }
  const out: PermStatus = { notifications: "unsupported", microphone: "prompt", camera: "prompt" };
  if (typeof window !== "undefined" && "Notification" in window) {
    const n = Notification.permission;
    out.notifications = n === "granted" ? "granted" : n === "denied" ? "denied" : "prompt";
  }
  for (const name of ["microphone", "camera"] as const) {
    try {
      const st = await navigator.permissions?.query({ name: name as PermissionName });
      out[name] = st ? toState(st.state) : "prompt";
    } catch {
      out[name] = "prompt";
    }
  }
  return out;
}

/** درخواست مجوزهای داده‌شده و برگرداندن وضعیت تازه */
export async function requestPerms(keys: PermKey[]): Promise<PermStatus> {
  if (isNativeApp()) {
    try {
      await AppPerms.request({ aliases: keys });
    } catch {
      // ادامه: وضعیت واقعی از readPerms خوانده می‌شود
    }
    return readPerms();
  }
  if (keys.includes("notifications") && "Notification" in window && Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      // مرورگر اجازه نداد
    }
  }
  for (const k of keys.filter((k) => k === "microphone" || k === "camera")) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(k === "microphone" ? { audio: true } : { video: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      // کاربر رد کرد یا دستگاه ندارد
    }
  }
  return readPerms();
}

/** صفحه‌ی تنظیمات برنامه روی اندروید (بخش مجوزها) */
export async function openAppSettings(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await AppPerms.openSettings();
  } catch {
    // افزونه در دسترس نیست
  }
}

/** پشتیبانی Web Push در این محیط */
export function pushSupported(): boolean {
  return !isNativeApp() && typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** ثبت اشتراک Web Push همین مرورگر/دستگاه (فقط وقتی اجازه‌ی اعلان داده شده) */
export async function ensurePushSubscription(vapidPublicKey: string | null): Promise<boolean> {
  if (!pushSupported() || !vapidPublicKey || Notification.permission !== "granted") return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(vapidPublicKey) });
    }
    const json = sub.toJSON();
    await fetch(apiUrl("/api/notifications/push"), {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${getToken() ?? ""}` },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
    });
    return true;
  } catch {
    return false;
  }
}

/** وضعیت اشتراک Web Push همین دستگاه */
export async function pushSubscribed(): Promise<boolean> {
  if (!pushSupported()) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    return !!(await reg.pushManager.getSubscription());
  } catch {
    return false;
  }
}

/* ---------- تنظیمات (کش محلی + سرور) ---------- */

const CACHE_KEY = "hamdel.v1.notify";

export function cachedNotifySettings(): NotifySettings {
  try {
    return normalizeNotifySettings(JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null"));
  } catch {
    return normalizeNotifySettings(null);
  }
}

function cacheSettings(s: NotifySettings) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(s));
  } catch {
    // حافظه پر است
  }
}

async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    cache: "no-store",
    headers: { "content-type": "application/json", Authorization: `Bearer ${getToken() ?? ""}`, ...(init.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error || "خطا در ارتباط با سرور");
  return data;
}

export async function fetchNotifySettings(): Promise<{ settings: NotifySettings; vapidPublicKey: string | null }> {
  const r = await authed<{ settings: NotifySettings; vapidPublicKey: string | null }>("/api/notifications/settings");
  const settings = normalizeNotifySettings(r.settings);
  cacheSettings(settings);
  return { settings, vapidPublicKey: r.vapidPublicKey };
}

export async function saveNotifySettings(
  patch: Partial<Omit<NotifySettings, "categories" | "quiet">> & {
    quiet?: Partial<NotifySettings["quiet"]>;
    categories?: Partial<Record<NotifyCategory, Partial<NotifySettings["categories"][NotifyCategory]>>>;
  },
): Promise<NotifySettings> {
  const r = await authed<{ settings: NotifySettings }>("/api/notifications/settings", {
    method: "PUT",
    body: JSON.stringify(patch),
  });
  const settings = normalizeNotifySettings(r.settings);
  cacheSettings(settings);
  return settings;
}

/* ---------- اعلان داخل برنامه (poll) ---------- */

export type InboxBatch = PollResult;

/** گوش دادن به اعلان‌های تازه وقتی صفحه قابل‌مشاهده است؛ برگرداننده‌ی تابع توقف */
export function startInbox(onBatch: (b: InboxBatch) => void): () => void {
  let stopped = false;
  let after: number | null = null;
  let ctrl: AbortController | null = null;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const loop = async () => {
    let backoff = 1000;
    while (!stopped) {
      if (document.visibilityState !== "visible") {
        await sleep(2000);
        continue;
      }
      try {
        ctrl = new AbortController();
        const q = after === null ? "" : `?after=${after}&wait=20`;
        const res = await fetch(apiUrl(`/api/notifications/poll${q}`), {
          cache: "no-store",
          signal: ctrl.signal,
          headers: { Authorization: `Bearer ${getToken() ?? ""}` },
        });
        if (res.status === 401) return; // نشست پایان یافته
        if (!res.ok) throw new Error("poll");
        const data = (await res.json()) as PollResult;
        after = data.head;
        if (data.items.length > 0 && !stopped) onBatch({ ...data });
        backoff = 1000;
      } catch {
        if (stopped) return;
        await sleep(backoff);
        backoff = Math.min(backoff * 2, 15000);
      } finally {
        ctrl = null;
      }
    }
  };
  void loop();
  return () => {
    stopped = true;
    ctrl?.abort();
  };
}

/* ---------- سرویس پس‌زمینه‌ی اندروید ---------- */

/** هدف لمس اعلان از برنامه‌ی اندروید؛ یک‌بار مصرف */
export async function takeNativeOpen(): Promise<{ chatId: string | null; view: string } | null> {
  if (!isNativeApp()) return null;
  try {
    const r = await NotifyNative.takePendingOpen();
    if (!r.view) return null;
    return { chatId: r.chatId ?? null, view: r.view };
  } catch {
    return null;
  }
}

export async function startNativeNotify(): Promise<void> {
  const token = getToken();
  if (!isNativeApp() || !token) return;
  try {
    await NotifyNative.start({ token, baseUrl: window.location.origin });
  } catch {
    // افزونه در دسترس نیست
  }
}

export async function stopNativeNotify(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await NotifyNative.stop();
  } catch {
    // ignore
  }
}

/** آیا همدل از محدودیت باتری اندروید مستثنا است؟ (فقط در APK؛ در مرورگر «unsupported») */
export async function batteryExempt(): Promise<boolean | "unsupported"> {
  if (!isNativeApp()) return "unsupported";
  try {
    const r = await NotifyNative.batteryStatus();
    return r.ignored === true;
  } catch {
    return "unsupported";
  }
}

/** دیالوگ سیستم برای مستثنا کردن همدل از محدودیت باتری */
export async function requestBatteryExemption(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await NotifyNative.requestIgnoreBattery();
  } catch {
    // ignore
  }
}
