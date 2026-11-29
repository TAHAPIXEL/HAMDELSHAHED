"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing, MessagesSquare, Megaphone, BookOpen, ClipboardList, Video, Smartphone } from "lucide-react";
import { isNativeApp } from "@/lib/native";
import {
  NOTIFY_CATEGORIES,
  NOTIFY_CATEGORY_INFO,
  paletteOf,
  type NotifyCategory,
  type NotifySettings,
} from "@/lib/notify";
import {
  batteryExempt,
  ensurePushSubscription,
  fetchNotifySettings,
  requestBatteryExemption,
  openAppSettings,
  pushSubscribed,
  pushSupported,
  readPerms,
  requestPerms,
  saveNotifySettings,
  cachedNotifySettings,
  type PermState,
} from "@/lib/notifyClient";
import { useThemeSettings } from "./Appearance";
import { Modal, useToast } from "./ui";

const ICONS: Record<NotifyCategory, React.ReactNode> = {
  msg_private: <MessagesSquare className="size-[18px]" />,
  msg_group: <MessagesSquare className="size-[18px]" />,
  msg_channel: <Megaphone className="size-[18px]" />,
  notices: <Megaphone className="size-[18px]" />,
  homework: <BookOpen className="size-[18px]" />,
  exams: <ClipboardList className="size-[18px]" />,
  classes: <Video className="size-[18px]" />,
};

/** کلید روشن/خاموش با رنگ تاکیدی تم */
function Switch({ on, onChange, disabled, label }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40"
      style={{ background: on ? "var(--t-accent)" : "var(--t-line-strong)" }}
    >
      <span
        className="absolute top-[3px] size-[22px] rounded-full bg-white shadow-md transition-all duration-200"
        style={{ left: on ? "calc(100% - 25px)" : "3px" }}
      />
    </button>
  );
}

function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-black text-slate-800 dark:text-slate-100">{title}</div>
        {desc && <div className="mt-0.5 text-[11.5px] leading-5 font-semibold text-slate-400">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 px-1 text-[12px] font-black text-slate-500 dark:text-slate-400">{title}</h2>
      <div className="card divide-y divide-line overflow-hidden dark:divide-white/5">{children}</div>
    </section>
  );
}

const PERM_LABEL: Record<PermState, string> = {
  granted: "مجاز",
  denied: "بسته",
  prompt: "اجازه نداده",
  unsupported: "پشتیبانی نمی‌شود",
};

/** صفحه‌ی تمام‌صفحه‌ی «اعلان‌ها» در پروفایل */
export function NotificationsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const { settings: theme } = useThemeSettings();
  const [s, setS] = useState<NotifySettings>(() => cachedNotifySettings());
  const [vapid, setVapid] = useState<string | null>(null);
  const [notifyPerm, setNotifyPerm] = useState<PermState>("prompt");
  const [pushOn, setPushOn] = useState(false);
  const [batt, setBatt] = useState<boolean | "unsupported">("unsupported");
  const native = isNativeApp();
  const palette = paletteOf(theme);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    (async () => {
      try {
        const r = await fetchNotifySettings();
        if (alive) {
          setS(r.settings);
          setVapid(r.vapidPublicKey);
        }
      } catch {
        // از کش محلی استفاده می‌شود
      }
      const p = await readPerms();
      if (alive) setNotifyPerm(p.notifications);
      const sub = await pushSubscribed();
      if (alive) setPushOn(sub);
    })();
    return () => {
      alive = false;
    };
  }, [open]);

  // وضعیت استثنای باتری: هنگام باز شدن و هر بار که کاربر از تنظیمات دستگاه برمی‌گردد
  useEffect(() => {
    if (!open || !native) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void batteryExempt().then(setBatt);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [open, native]);

  const update = async (patch: Parameters<typeof saveNotifySettings>[0], optimistic: NotifySettings) => {
    const prev = s;
    setS(optimistic);
    try {
      const saved = await saveNotifySettings(patch);
      setS(saved);
    } catch {
      setS(prev);
      toast("error", "ذخیره نشد؛ دوباره تلاش کنید");
    }
  };

  const setMaster = (enabled: boolean) => {
    void update({ enabled }, { ...s, enabled });
    if (enabled && !native && notifyPerm !== "granted") void enableNotify();
  };

  const setCat = (c: NotifyCategory, field: "on" | "sound" | "vibrate", v: boolean) => {
    const next = { ...s, categories: { ...s.categories, [c]: { ...s.categories[c], [field]: v } } };
    void update({ categories: { [c]: { [field]: v } } }, next);
  };

  const enableNotify = async () => {
    const p = await requestPerms(["notifications"]);
    setNotifyPerm(p.notifications);
    if (p.notifications === "granted" && !native) {
      const ok = await ensurePushSubscription(vapid);
      setPushOn(ok);
    }
    if (p.notifications === "denied" && native) {
      toast("info", "اجازه‌ی اعلان بسته است؛ از تنظیمات برنامه فعالش کنید");
      void openAppSettings();
    }
  };

  const enablePush = async () => {
    if (notifyPerm !== "granted") {
      await enableNotify();
      return;
    }
    const ok = await ensurePushSubscription(vapid);
    setPushOn(ok);
    if (ok) toast("success", "اعلان‌ها وقتی برنامه بسته است هم فعال شد");
  };

  const setQuiet = (patch: Partial<NotifySettings["quiet"]>) => {
    void update({ quiet: patch }, { ...s, quiet: { ...s.quiet, ...patch } });
  };

  const sampleCat = NOTIFY_CATEGORY_INFO.msg_private;

  return (
    <Modal open={open} onClose={onClose} title="اعلان‌ها" icon={<Bell className="size-4 text-accent" />} page>
      <div className="space-y-1">
        {/* کلید کلی */}
        <div className="card mb-5 flex items-center gap-3.5 p-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            {s.enabled ? <BellRing className="size-6" /> : <BellOff className="size-6" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-black text-slate-800 dark:text-slate-100">دریافت اعلان‌ها</div>
            <div className="mt-0.5 text-[11.5px] font-semibold text-slate-400">
              {s.enabled ? "اعلان‌ها روشن است" : "همه‌ی اعلان‌ها خاموش است"}
            </div>
          </div>
          <Switch on={s.enabled} onChange={setMaster} label="دریافت اعلان‌ها" />
        </div>

        <Section title="دسترسی و دستگاه">
          <Row title="مجوز اعلان دستگاه" desc={native ? "اجازه‌ی نمایش اعلان در اندروید" : "اجازه‌ی نمایش اعلان در مرورگر"}>
            {notifyPerm === "granted" ? (
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11.5px] font-black text-emerald-600 dark:text-emerald-400">{PERM_LABEL.granted}</span>
            ) : (
              <button type="button" onClick={enableNotify} className="rounded-xl bg-accent px-3.5 py-2 text-[12px] font-black text-on-accent">
                فعال‌سازی
              </button>
            )}
          </Row>
          {native ? (
            <Row title="وقتی برنامه بسته است" desc="سرویس پس‌زمینه‌ی همدل اعلان‌ها را حتی وقتی برنامه بسته است می‌آورد">
              <span className="flex items-center gap-1 text-[11.5px] font-black text-accent">
                <Smartphone className="size-4" /> فعال
              </span>
            </Row>
          ) : pushSupported() ? (
            <Row title="وقتی برنامه بسته است" desc="اعلان حتی وقتی مرورگر یا برنامه بسته است">
              {pushOn ? (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11.5px] font-black text-emerald-600 dark:text-emerald-400">فعال</span>
              ) : (
                <button type="button" onClick={enablePush} className="rounded-xl bg-accent px-3.5 py-2 text-[12px] font-black text-on-accent">
                  فعال‌سازی
                </button>
              )}
            </Row>
          ) : null}
          {native && batt !== "unsupported" && (
            <Row
              title="محدودیت باتری"
              desc={
                batt
                  ? "همدل از محدودیت باتری مستثنا است؛ اعلان‌ها وقتی برنامه بسته است هم به‌موقع می‌رسند"
                  : "برای اعلان به‌موقع وقتی برنامه بسته است، همدل را از محدودیت باتری مستثنا کنید"
              }
            >
              {batt ? (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11.5px] font-black text-emerald-600 dark:text-emerald-400">مستثنا</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void requestBatteryExemption()}
                  className="rounded-xl bg-accent px-3.5 py-2 text-[12px] font-black text-on-accent"
                >
                  اجازه
                </button>
              )}
            </Row>
          )}
        </Section>

        <Section title="نمایش">
          <Row title="نمایش متن پیام در اعلان" desc="اگر خاموش باشد، فقط نام فرستنده و «پیام جدید» دیده می‌شود">
            <Switch on={s.showPreview} onChange={(v) => void update({ showPreview: v }, { ...s, showPreview: v })} label="نمایش متن پیام" />
          </Row>
          <Row title="بنر داخل برنامه" desc="وقتی برنامه باز است، اعلان جدید بالای صفحه نشان داده شود">
            <Switch on={s.inApp} onChange={(v) => void update({ inApp: v }, { ...s, inApp: v })} label="بنر داخل برنامه" />
          </Row>
        </Section>

        <Section title="دسته‌ها: چه اعلانی بیاید، و چطور بیاید">
          {NOTIFY_CATEGORIES.map((c) => {
            const cat = s.categories[c];
            const info = NOTIFY_CATEGORY_INFO[c];
            return (
              <div key={c} className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">{ICONS[c]}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-black text-slate-800 dark:text-slate-100">{info.label}</div>
                    <div className="text-[11.5px] font-semibold text-slate-400">{info.hint}</div>
                  </div>
                  <Switch on={cat.on} onChange={(v) => setCat(c, "on", v)} label={`نمایش ${info.label}`} />
                </div>
                <div className={`mt-3 flex gap-2 pr-12 transition ${cat.on ? "" : "opacity-40"}`}>
                  <Chip on={cat.sound} disabled={!cat.on} onClick={() => setCat(c, "sound", !cat.sound)} label="صدا" />
                  <Chip on={cat.vibrate} disabled={!cat.on} onClick={() => setCat(c, "vibrate", !cat.vibrate)} label="لرزش" />
                </div>
              </div>
            );
          })}
        </Section>

        <Section title="ساعت سکوت">
          <Row title="ساعت سکوت" desc="در این ساعت‌ها اعلان بدون صدا و لرزش می‌آید (ساعت تهران)">
            <Switch on={s.quiet.enabled} onChange={(v) => setQuiet({ enabled: v })} label="ساعت سکوت" />
          </Row>
          {s.quiet.enabled && (
            <div className="grid grid-cols-2 gap-3 px-4 py-3.5">
              <label className="flex flex-col gap-1 text-[12px] font-bold text-slate-500 dark:text-slate-400">
                از ساعت
                <input
                  type="time"
                  value={s.quiet.from}
                  onChange={(e) => e.target.value && setQuiet({ from: e.target.value })}
                  className="rounded-xl border border-line-strong bg-surface px-3 py-2 text-[14px] font-bold text-slate-800 outline-none dark:bg-ink dark:text-slate-100"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-bold text-slate-500 dark:text-slate-400">
                تا ساعت
                <input
                  type="time"
                  value={s.quiet.to}
                  onChange={(e) => e.target.value && setQuiet({ to: e.target.value })}
                  className="rounded-xl border border-line-strong bg-surface px-3 py-2 text-[14px] font-bold text-slate-800 outline-none dark:bg-ink dark:text-slate-100"
                />
              </label>
            </div>
          )}
        </Section>

        {/* نمونه‌ی اعلان با تم فعلی */}
        <section className="mb-6">
          <h2 className="mb-2 px-1 text-[12px] font-black text-slate-500 dark:text-slate-400">نمونه‌ی اعلان با تم شما</h2>
          <div
            className="rounded-[22px] p-4"
            style={{
              background: palette.bg,
            }}
          >
            <div
              className="flex items-center gap-3 rounded-[20px] p-3.5"
              style={{
                background: palette.surface,
                color: palette.text,
                border: `1px solid ${palette.accent}55`,
                boxShadow: `0 14px 40px -14px ${palette.accent}88`,
              }}
            >
              <span
                className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-[20px] font-black"
                style={{ background: palette.accent, color: palette.mode === "dark" ? "#0b0d10" : "#ffffff" }}
              >
                ه
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold" style={{ color: palette.accent }}>
                  {sampleCat.label}
                </span>
                <span className="block truncate text-[14px] font-black">همدل</span>
                <span className="block truncate text-[12.5px] opacity-75">
                  {s.showPreview ? "سلام! تکلیف فردا یادتان نرود." : "پیام جدید"}
                </span>
              </span>
            </div>
          </div>
          <p className="mt-2 px-1 text-[11.5px] leading-6 font-semibold text-slate-400">
            صدای اعلان همان صدای پیش‌فرض خود دستگاه است و اعلان‌ها با رنگ تم انتخابی شما نمایش داده می‌شوند.
          </p>
        </section>
      </div>
    </Modal>
  );
}

function Chip({ on, onClick, label, disabled }: { on: boolean; onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={`rounded-full px-3.5 py-1.5 text-[12px] font-black transition active:scale-95 ${
        on ? "bg-accent text-on-accent" : "bg-surface-2 text-slate-500 dark:bg-white/5 dark:text-slate-400"
      }`}
    >
      {label}
    </button>
  );
}
