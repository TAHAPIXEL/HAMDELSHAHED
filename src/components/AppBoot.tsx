"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, Camera, CheckCircle2, FolderOpen, HardDrive, Mic, ShieldCheck, XCircle, Loader2 } from "lucide-react";

const DONE_KEY = "hamdel.v1.permissionsAsked";

type Status = "idle" | "asking" | "granted" | "denied" | "unsupported";

const ITEMS = [
  { id: "mic", icon: <Mic className="size-5" />, title: "میکروفون", desc: "ارسال پیام صوتی و شرکت در کلاس‌های آنلاین" },
  { id: "camera", icon: <Camera className="size-5" />, title: "دوربین", desc: "گرفتن عکس و تصویر در کلاس‌های آنلاین" },
  { id: "notify", icon: <Bell className="size-5" />, title: "اعلان‌ها", desc: "خبر پیام‌های تازه، اطلاعیه‌ها و شروع کلاس" },
  { id: "files", icon: <FolderOpen className="size-5" />, title: "فضای ذخیره‌ی فایل‌ها", desc: "نگه داشتن عکس و فایل‌های گفتگو روی دستگاه" },
] as const;

type ItemId = (typeof ITEMS)[number]["id"];

/** ثبت سرویس‌ورکر کش رسانه‌ها (فقط در نسخه‌ی نهایی) */
function useMediaWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
}

async function askMedia(kind: "audio" | "video"): Promise<Status> {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return "unsupported";
  try {
    const stream = await md.getUserMedia(kind === "audio" ? { audio: true } : { video: true });
    stream.getTracks().forEach((t) => t.stop());
    return "granted";
  } catch {
    return "denied";
  }
}

async function askNotify(): Promise<Status> {
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    const r = await Notification.requestPermission();
    return r === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

async function askStorage(): Promise<Status> {
  try {
    const ok = await navigator.storage?.persist?.();
    return ok ? "granted" : "denied";
  } catch {
    return "unsupported";
  }
}

/** صفحه‌ی اولین اجرا: یک‌بار همه‌ی دسترسی‌های لازم را درخواست می‌کند */
export default function AppBoot() {
  useMediaWorker();
  // وضعیت اولین اجرا از حافظه‌ی دستگاه خوانده می‌شود (روی سرور: نمایش داده نمی‌شود)
  const firstRun = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return !localStorage.getItem(DONE_KEY);
      } catch {
        return false;
      }
    },
    () => false,
  );
  const [dismissed, setDismissed] = useState(false);
  const show = firstRun && !dismissed;
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Record<ItemId, Status>>({
    mic: "idle",
    camera: "idle",
    notify: "idle",
    files: "idle",
  });

  const finish = () => {
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  const requestAll = async () => {
    setBusy(true);
    const set = (id: ItemId, s: Status) => setStatus((prev) => ({ ...prev, [id]: s }));
    set("mic", "asking");
    set("mic", await askMedia("audio"));
    set("camera", "asking");
    set("camera", await askMedia("video"));
    set("notify", "asking");
    set("notify", await askNotify());
    set("files", "asking");
    set("files", await askStorage());
    setBusy(false);
  };

  if (!show) return null;
  const allDone = Object.values(status).every((s) => s !== "idle" && s !== "asking");

  return (
    <div role="dialog" aria-modal="true" aria-label="دسترسی‌های همدل" className="fixed inset-0 z-[120] flex flex-col bg-surface dark:bg-ink">
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
        <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
          <span className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-accent/15 text-accent">
            <ShieldCheck className="size-8" />
          </span>
          <h1 className="text-xl font-black text-slate-800 dark:text-slate-100">خوش آمدید به هَمدِل</h1>
          <p className="mt-2 text-[13px] leading-7 font-semibold text-slate-500 dark:text-slate-400">
            برای کار کامل برنامه، به دسترسی‌های زیر نیاز داریم. هر کدام را جداگانه می‌توانید بپذیرید یا بعداً از تنظیمات مرورگر یا دستگاه تغییر دهید.
          </p>

          <ul className="mt-6 w-full space-y-3 text-right">
            {ITEMS.map((it) => {
              const s = status[it.id];
              return (
                <li key={it.id} className="card flex items-center gap-3 p-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-black text-slate-800 dark:text-slate-100">{it.title}</span>
                    <span className="mt-0.5 block text-[11.5px] leading-5 font-semibold text-slate-400">{it.desc}</span>
                  </span>
                  <span className="shrink-0">
                    {s === "asking" && <Loader2 className="size-5 animate-spin text-slate-400" />}
                    {s === "granted" && <CheckCircle2 className="size-5 text-emerald-500" />}
                    {(s === "denied" || s === "unsupported") && <XCircle className="size-5 text-rose-500" />}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-8 w-full space-y-2.5">
            {!allDone ? (
              <button
                type="button"
                onClick={requestAll}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-[15px] font-black text-on-accent shadow-lg shadow-accent/25 transition active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-5 animate-spin" /> : <HardDrive className="size-5" />}
                درخواست دسترسی‌ها
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-[15px] font-black text-on-accent shadow-lg shadow-accent/25 transition active:scale-[0.98]"
              >
                ادامه
              </button>
            )}
            {!allDone && (
              <button type="button" onClick={finish} className="w-full rounded-2xl px-4 py-3 text-[13px] font-bold text-slate-500 transition hover:bg-surface-2 dark:text-slate-400">
                بعداً
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
