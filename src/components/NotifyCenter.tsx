"use client";

import { useEffect, useRef, useState } from "react";
import { NOTIFY_CATEGORY_INFO, type Palette, type PollResult } from "@/lib/notify";
import { cachedNotifySettings, startInbox, startNativeNotify, takeNativeOpen } from "@/lib/notifyClient";

export interface OpenTarget {
  chatId: string | null;
  view: string;
}

/**
 * مرکز اعلان داخل برنامه:
 * - بنر بالای صفحه با رنگ‌های تم همان کاربر وقتی برنامه باز است
 * - گوش دادن به اعلان‌ها (poll) و راه‌اندازی سرویس پس‌زمینه‌ی اندروید
 * - باز کردن گفتگو یا بخش مربوط با لمس اعلان
 */
export default function NotifyCenter({ onOpen }: { onOpen: (t: OpenTarget) => void }) {
  const [toast, setToast] = useState<{ item: { chatId: string | null; view: string; category: string; title: string; body: string }; palette: Palette } | null>(null);
  const openRef = useRef(onOpen);
  useEffect(() => {
    openRef.current = onOpen;
  });

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const show = (b: PollResult) => {
      if (!cachedNotifySettings().inApp) return;
      const item = b.items[b.items.length - 1];
      setToast({ item, palette: b.palette });
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setToast(null), 5200);
    };
    const stopInbox = startInbox(show);
    void startNativeNotify();
    const onSw = (e: MessageEvent) => {
      const d = e.data as { type?: string; chatId?: string | null; view?: string } | null;
      if (d?.type === "hamdel-open") openRef.current({ chatId: d.chatId ?? null, view: d.view ?? "chats" });
    };
    navigator.serviceWorker?.addEventListener("message", onSw);
    // لمس اعلان اندروید: هم وقتی برنامه سرد راه می‌افتد و هم وقتی از قبل باز است
    const takeNative = () =>
      void takeNativeOpen().then((t) => {
        if (t) openRef.current(t);
      });
    takeNative();
    window.addEventListener("hamdel-open", takeNative);
    return () => {
      stopInbox();
      clearTimeout(hideTimer);
      navigator.serviceWorker?.removeEventListener("message", onSw);
      window.removeEventListener("hamdel-open", takeNative);
    };
  }, []);

  if (!toast) return null;
  const { item, palette } = toast;
  const dark = palette.mode === "dark";
  const label = NOTIFY_CATEGORY_INFO[item.category as keyof typeof NOTIFY_CATEGORY_INFO]?.label ?? "همدل";
  const initial = (item.title.trim().charAt(0) || "ه").toString();

  return (
    <button
      type="button"
      onClick={() => {
        setToast(null);
        openRef.current({ chatId: item.chatId, view: item.view });
      }}
      className="anim-fade-up fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[95] mx-auto flex w-[min(92vw,440px)] items-center gap-3 rounded-[22px] p-3.5 text-right transition active:scale-[0.98]"
      style={{
        background: palette.surface,
        color: palette.text,
        border: `1px solid ${palette.accent}55`,
        boxShadow: `0 18px 50px -14px ${palette.accent}88, 0 8px 24px rgba(0,0,0,0.28)`,
      }}
      aria-label="باز کردن اعلان"
    >
      <span
        className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-[20px] font-black"
        style={{ background: palette.accent, color: dark ? "#0b0d10" : "#ffffff" }}
      >
        {initial}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold" style={{ color: palette.accent }}>
          {label}
        </span>
        <span className="block truncate text-[14px] font-black">{item.title}</span>
        <span className="block truncate text-[12.5px] opacity-75">{item.body}</span>
      </span>
    </button>
  );
}
