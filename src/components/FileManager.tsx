"use client";

import { useCallback, useEffect, useState } from "react";
import { Image as ImageIcon, Music, Film, FileText, HardDrive, Trash2, Loader2, Check } from "lucide-react";
import {
  MEDIA_CATEGORIES,
  clearMediaCache,
  formatBytes,
  readDeviceUsage,
  type DeviceUsage,
  type MediaCategoryId,
} from "@/lib/mediaCache";
import { Btn, Modal, useToast } from "./ui";

const ICONS: Record<MediaCategoryId, React.ReactNode> = {
  image: <ImageIcon className="size-5" />,
  audio: <Music className="size-5" />,
  video: <Film className="size-5" />,
  file: <FileText className="size-5" />,
};

const TONES: Record<MediaCategoryId, string> = {
  image: "bg-sky-500/15 text-sky-500",
  audio: "bg-emerald-500/15 text-emerald-500",
  video: "bg-violet-500/15 text-violet-500",
  file: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
};

/** «حذف فایل های همدل»: نمایش فضای مصرفی به تفکیک نوع فایل و حذف واقعی هر دسته یا همه */
export function FileManagerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [usage, setUsage] = useState<DeviceUsage | null>(null);
  const [busy, setBusy] = useState<MediaCategoryId | "all" | null>(null);
  const [done, setDone] = useState<MediaCategoryId | "all" | null>(null);

  const refresh = useCallback(async () => {
    setUsage(await readDeviceUsage());
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    readDeviceUsage().then((u) => alive && setUsage(u));
    return () => {
      alive = false;
    };
  }, [open]);

  const remove = async (id?: MediaCategoryId) => {
    const key = id ?? "all";
    const label = id ? MEDIA_CATEGORIES.find((c) => c.id === id)?.label ?? "" : "همه‌ی فایل‌ها";
    if (!window.confirm(`«${label}» از این دستگاه حذف شود؟ فایل‌ها دوباره از سرور دریافت می‌شوند.`)) return;
    setBusy(key);
    try {
      await clearMediaCache(id);
      await refresh();
      setDone(key);
      toast("success", "فایل‌ها از دستگاه حذف شدند");
    } catch {
      toast("error", "حذف انجام نشد، دوباره تلاش کنید");
    } finally {
      setBusy(null);
    }
  };

  const mediaBytes = usage?.categories.reduce((s, c) => s + c.bytes, 0) ?? 0;
  const mediaCount = usage?.categories.reduce((s, c) => s + c.count, 0) ?? 0;

  return (
    <Modal open={open} onClose={onClose} title="حذف فایل های همدل" icon={<HardDrive className="size-4 text-accent" />} page>
      <div className="space-y-4">
        <div className="card p-5">
          <div className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">فضای مصرفی همدل روی این دستگاه</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-800 dark:text-slate-100">
              {usage ? formatBytes(mediaBytes) : "…"}
            </span>
            <span className="text-[12px] font-semibold text-slate-400">
              {usage ? `${mediaCount.toLocaleString("fa-IR")} فایل ذخیره‌شده` : ""}
            </span>
          </div>
          {usage && usage.siteBytes > 0 && (
            <div className="mt-2 text-[11.5px] font-semibold text-slate-400">
              کل داده‌ی سایت روی دستگاه: {formatBytes(usage.siteBytes)}
              {usage.quotaBytes > 0 ? ` از ${formatBytes(usage.quotaBytes)}` : ""}
            </div>
          )}
          {usage && !usage.supported && (
            <div className="mt-3 rounded-xl bg-amber-500/10 p-3 text-[12px] font-semibold text-amber-700 dark:text-amber-300">
              این مرورگر پوشه‌ی فایل‌ها را پشتیبانی نمی‌کند.
            </div>
          )}
        </div>

        <div className="card divide-y divide-line overflow-hidden dark:divide-white/5">
          {MEDIA_CATEGORIES.map((cat) => {
            const stat = usage?.categories.find((c) => c.id === cat.id);
            const isBusy = busy === cat.id;
            const isDone = done === cat.id;
            return (
              <div key={cat.id} className="flex items-center gap-3 p-4">
                <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${TONES[cat.id]}`}>
                  {ICONS[cat.id]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-black text-slate-800 dark:text-slate-100">{cat.label}</div>
                  <div className="mt-0.5 truncate text-[11.5px] font-semibold text-slate-400">
                    {usage ? `${formatBytes(stat?.bytes ?? 0)} · ${(stat?.count ?? 0).toLocaleString("fa-IR")} فایل` : "…"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => remove(cat.id)}
                  disabled={!!busy || !stat?.count}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold text-rose-600 transition hover:bg-rose-500/10 disabled:opacity-40 dark:text-rose-400"
                >
                  {isBusy ? <Loader2 className="size-4 animate-spin" /> : isDone ? <Check className="size-4" /> : <Trash2 className="size-4" />}
                  حذف
                </button>
              </div>
            );
          })}
        </div>

        <Btn kind="danger" className="w-full" loading={busy === "all"} disabled={!!busy || !mediaCount} onClick={() => remove()}>
          <Trash2 className="size-4" /> حذف همه‌ی فایل‌های همدل
        </Btn>
        <p className="px-1 text-[11.5px] leading-6 font-semibold text-slate-400">
          با حذف فایل‌ها، پیام‌ها و عکس‌ها پاک نمی‌شوند؛ فقط نسخه‌ی ذخیره‌شده در این دستگاه حذف می‌شود و در صورت نیاز دوباره دریافت می‌شود.
        </p>
      </div>
    </Modal>
  );
}
