"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Camera, CheckCircle2, Loader2, Mic, Settings, ShieldCheck, XCircle } from "lucide-react";
import { PERM_KEYS, openAppSettings, readPerms, requestPerms, type PermKey, type PermStatus } from "@/lib/notifyClient";
import { isNativeApp } from "@/lib/native";

/** کلیدی که می‌گوید کدام دسترسی‌ها قبلاً روی این دستگاه «مجاز» بوده‌اند (برای تشخیص حذف‌شدن) */
const GRANTED_BEFORE_KEY = "hamdel.v1.perms.grantedBefore";

/** ثبت سرویس‌ورکر کش و اعلان‌ها (فقط نسخه‌ی نهایی) */
function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
}

const ITEMS: { key: PermKey; title: string; desc: string; icon: React.ReactNode }[] = [
  { key: "notifications", title: "اعلان‌ها", desc: "خبر پیام‌های تازه، اطلاعیه‌ها، تکلیف و شروع کلاس، حتی وقتی برنامه بسته است", icon: <Bell className="size-5" /> },
  { key: "microphone", title: "میکروفون", desc: "ارسال پیام صوتی و شرکت در کلاس‌های آنلاین", icon: <Mic className="size-5" /> },
  { key: "camera", title: "دوربین", desc: "گرفتن عکس و تصویر در کلاس‌های آنلاین", icon: <Camera className="size-5" /> },
];

const TITLE_OF: Record<PermKey, string> = { notifications: "اعلان‌ها", microphone: "میکروفون", camera: "دوربین" };

type Phase = "checking" | "blocked" | "done";

/** دسترسی‌هایی که هنوز «مجاز» نیستند و روی این دستگاه قابل بررسی‌اند */
const missingOf = (p: PermStatus) => PERM_KEYS.filter((k) => p[k] !== "granted" && p[k] !== "unsupported");

function readGrantedBefore(): Partial<Record<PermKey, boolean>> {
  try {
    const raw = window.localStorage.getItem(GRANTED_BEFORE_KEY);
    const v = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    return { notifications: v.notifications === true, microphone: v.microphone === true, camera: v.camera === true };
  } catch {
    return {};
  }
}

function rememberGranted(p: PermStatus) {
  try {
    const prev = readGrantedBefore();
    const next: Record<string, boolean> = {};
    for (const k of PERM_KEYS) next[k] = prev[k] === true || p[k] === "granted";
    window.localStorage.setItem(GRANTED_BEFORE_KEY, JSON.stringify(next));
  } catch {
    // حافظه‌ی مرورگر در دسترس نیست؛ تشخیص حذف‌شدن کار نمی‌کند ولی بقیه‌ی بررسی‌ها ادامه دارد
  }
}

/**
 * دروازه‌ی دسترسی: پس از لودینگ و در هر بازگشت به برنامه، همه‌ی دسترسی‌های داده‌نشده دوباره درخواست می‌شوند.
 * اگر دسترسی‌ای قبلاً مجاز بوده و حالا نیست، به‌عنوان «حذف‌شده» نام برده می‌شود.
 * اگر بعد از درخواست هنوز چیزی مجاز نشده، راهنمای تنظیمات دستگاه نشان داده می‌شود تا کاربر دستی فعال کند.
 */
export default function PermissionGate() {
  useServiceWorker();
  const [phase, setPhase] = useState<Phase>("checking");
  const [perms, setPerms] = useState<PermStatus | null>(null);
  const [revoked, setRevoked] = useState<PermKey[]>([]);
  const [busy, setBusy] = useState(false);
  const phaseRef = useRef<Phase>("checking");

  const evaluate = (p: PermStatus) => {
    const before = readGrantedBefore();
    const lost = PERM_KEYS.filter((k) => before[k] === true && p[k] !== "granted" && p[k] !== "unsupported");
    rememberGranted(p);
    const missing = missingOf(p);
    const next: Phase = missing.length === 0 ? "done" : "blocked";
    phaseRef.current = next;
    setPerms(p);
    setRevoked(lost);
    setPhase(next);
  };

  /** یک بررسی کامل: خواندن وضعیت، درخواست دوباره‌ی موارد داده‌نشده، ارزیابی */
  const runCheck = async () => {
    const p0 = await readPerms();
    const missing = missingOf(p0);
    evaluate(missing.length === 0 ? p0 : await requestPerms(missing));
  };

  // بررسی هنگام باز شدن برنامه
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // هر بازگشت به برنامه (از پس‌زمینه یا از تنظیمات دستگاه): دوباره بررسی و درخواست
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void runCheck();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = async () => {
    setBusy(true);
    await runCheck();
    setBusy(false);
  };

  if (phase === "done") return null;
  const native = isNativeApp();

  // بررسی اولیه: فقط یک صفحه‌ی خالی با نشانگر، تا کاربر محتوای زیر را پیش از بررسی نبیند
  if (phase === "checking" || !perms) {
    return (
      <div role="status" aria-label="در حال بررسی دسترسی‌ها" className="fixed inset-0 z-[120] flex items-center justify-center bg-surface dark:bg-ink">
        <Loader2 className="size-6 animate-spin text-accent" />
      </div>
    );
  }

  const revokedText = revoked.map((k) => TITLE_OF[k]).join("، ");

  return (
    <div role="dialog" aria-modal="true" aria-label="دسترسی‌های همدل" className="fixed inset-0 z-[120] flex flex-col bg-surface dark:bg-ink">
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
        <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
          <span className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-accent/15 text-accent">
            <ShieldCheck className="size-8" />
          </span>
          <h1 className="text-xl font-black text-slate-800 dark:text-slate-100">دسترسی‌های لازم</h1>
          <p className="mt-2 text-[13px] leading-7 font-semibold text-slate-500 dark:text-slate-400">
            برای اینکه همدل کامل کار کند، این دسترسی‌ها لازم است.
          </p>

          {revoked.length > 0 && (
            <div role="alert" className="mt-5 w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-right text-[12.5px] leading-7 font-bold text-amber-800 dark:text-amber-300">
              دسترسی <b>{revokedText}</b> از این دستگاه حذف شده است. لطفاً دوباره فعالش کنید.
            </div>
          )}

          <ul className="mt-6 w-full space-y-3 text-right">
            {ITEMS.map((it) => {
              const s = perms[it.key];
              const isRevoked = revoked.includes(it.key);
              return (
                <li
                  key={it.key}
                  className={`card flex items-center gap-3 p-4 ${isRevoked ? "ring-1 ring-amber-500/60" : ""}`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-black text-slate-800 dark:text-slate-100">{it.title}</span>
                    <span className="mt-0.5 block text-[11.5px] leading-5 font-semibold text-slate-400">{it.desc}</span>
                  </span>
                  <span className="shrink-0">
                    {s === "granted" && <CheckCircle2 className="size-5 text-emerald-500" />}
                    {s === "denied" && <XCircle className="size-5 text-rose-500" />}
                    {s === "prompt" && (
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        {isRevoked ? "حذف شده" : "منتظر اجازه"}
                      </span>
                    )}
                    {s === "unsupported" && <span className="text-[11px] font-bold text-slate-400">پشتیبانی نمی‌شود</span>}
                  </span>
                </li>
              );
            })}
          </ul>

          {phase === "blocked" && (
            <div className="mt-5 w-full rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-right text-[12.5px] leading-7 font-semibold text-rose-700 dark:text-rose-300">
              {native ? (
                <>
                  بعضی دسترسی‌ها اجازه داده نشده‌اند. لطفاً از <b>تنظیمات دستگاه</b> وارد بخش <b>برنامه‌ها</b> شوید، برنامه‌ی
                  <b> همدل</b> را انتخاب کنید، بخش <b>مجوزها</b> را باز کنید و همه‌ی دسترسی‌های لازم را به‌صورت دستی فعال کنید.
                </>
              ) : (
                <>
                  بعضی دسترسی‌ها هنوز داده نشده‌اند. «بررسی دوباره» را بزنید تا مرورگر درخواست بدهد. اگر قبلاً بسته شده‌اند، روی آیکن
                  قفل کنار نشانی سایت بزنید، همه‌ی دسترسی‌های لازم را روی «مجاز» بگذارید و دوباره «بررسی دوباره» را بزنید.
                </>
              )}
            </div>
          )}

          {phase === "blocked" && (
            <div className="mt-8 w-full space-y-2.5">
              {native && (
                <button
                  type="button"
                  onClick={() => void openAppSettings()}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-[15px] font-black text-on-accent shadow-lg shadow-accent/25 transition active:scale-[0.98]"
                >
                  <Settings className="size-5" /> باز کردن تنظیمات برنامه
                </button>
              )}
              <button
                type="button"
                onClick={retry}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line-strong px-4 py-3 text-[14px] font-black text-slate-700 transition active:scale-[0.98] disabled:opacity-60 dark:text-slate-200"
              >
                {busy && <Loader2 className="size-4 animate-spin" />} بررسی دوباره
              </button>
              <button
                type="button"
                onClick={() => {
                  phaseRef.current = "done";
                  setPhase("done");
                }}
                className="w-full rounded-2xl px-4 py-3 text-[13px] font-bold text-slate-500 transition hover:bg-surface-2 dark:text-slate-400"
              >
                فعلاً ادامه می‌دهم
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
