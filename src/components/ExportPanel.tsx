"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Download, FileText, FileSpreadsheet, FileType2, FolderLock, Loader2, Upload } from "lucide-react";
import type { ExportDoc } from "@/lib/export/doc";
import { documentFileName, exportDocument, FORMAT_LABEL, renderDocument, type ExportFormat } from "@/lib/export";
import { isNativeApp, saveFile } from "@/lib/native";
import { saveToHamdelFolder } from "@/lib/hamdelFolder";
import { openVaultFile, sealExport, sealedExportFileName } from "@/lib/exportVault";
import { passphraseProblem } from "@/lib/vault";
import { Btn, Field, Modal, PasswordInput, useToast } from "./ui";

const noopSubscribe = () => () => {};
/** در اپ اندروید true است؛ در رندر سرور false می‌ماند تا عدم‌تطابق هیدریشن پیش نیاید */
const useNative = () => useSyncExternalStore(noopSubscribe, () => isNativeApp(), () => false);

type PassJob = { title: string; hint: string; confirmLabel: string; twoFields: boolean; run: (pass: string) => Promise<void> };

/** پنجره‌ی رمز: برای رمزنگاری دو بار رمز می‌گیرد، برای بازکردن یک بار */
function PassDialog({ job, onClose }: { job: PassJob | null; onClose: () => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [err, setErr] = useState("");
  const [working, setWorking] = useState(false);

  const reset = () => {
    setP1("");
    setP2("");
    setErr("");
  };
  const close = () => {
    if (working) return;
    reset();
    onClose();
  };
  const submit = async () => {
    if (!job || working) return;
    const problem = passphraseProblem(p1);
    if (problem) return setErr(problem);
    if (job.twoFields && p1 !== p2) return setErr("تکرار رمز با رمز اول یکسان نیست");
    setWorking(true);
    setErr("");
    try {
      await job.run(p1);
      reset();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "انجام نشد");
    } finally {
      setWorking(false);
    }
  };

  return (
    <Modal open={!!job} onClose={close} title={job?.title ?? ""}>
      <div className="space-y-4">
        <p className="text-[12.5px] font-semibold leading-6 text-slate-400">{job?.hint}</p>
        <Field label="رمز" required error={err || undefined}>
          <PasswordInput value={p1} onChange={setP1} numeric={false} autoFocus onEnter={job?.twoFields ? undefined : submit} />
        </Field>
        {job?.twoFields && (
          <Field label="تکرار رمز" required>
            <PasswordInput value={p2} onChange={setP2} numeric={false} onEnter={submit} />
          </Field>
        )}
        <Btn className="w-full" onClick={submit} disabled={working}>
          {working ? <Loader2 className="size-4 animate-spin" /> : null}
          {job?.confirmLabel}
        </Btn>
      </div>
    </Modal>
  );
}

/** سه دکمه‌ی PDF / Word / Excel برای یک سند. build هنگام کلیک داده را می‌خواند. */
export function ExportButtons({ build, disabled }: { build: () => ExportDoc | null; disabled?: boolean }) {
  const toast = useToast();
  const native = useNative();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [job, setJob] = useState<PassJob | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runWeb = async (doc: ExportDoc, format: ExportFormat) => {
    setBusy(format);
    try {
      await exportDocument(doc, format);
      toast("success", `فایل ${FORMAT_LABEL[format]} آماده شد`);
    } catch (e) {
      console.error(e);
      toast("error", `ساخت فایل ${FORMAT_LABEL[format]} انجام نشد`);
    } finally {
      setBusy(null);
    }
  };

  const start = (format: ExportFormat) => {
    const doc = build();
    if (!doc) {
      toast("error", "داده‌ای برای خروجی پیدا نشد");
      return;
    }
    if (!native) {
      void runWeb(doc, format);
      return;
    }
    // اپ: خروجی فقط رمزدار در پوشه‌ی HAMDEL ذخیره می‌شود
    setJob({
      title: `خروجی ${FORMAT_LABEL[format]} رمزدار`,
      hint: "فایل با این رمز رمزنگاری و در پوشه‌ی HAMDEL روی گوشی ذخیره می‌شود. این رمز ذخیره نمی‌شود؛ بدون آن فایل باز نمی‌شود.",
      confirmLabel: "رمزنگاری و ذخیره",
      twoFields: true,
      run: async (pass) => {
        const blob = await renderDocument(doc, format);
        const sealed = await sealExport(blob, documentFileName(doc, format), pass);
        const path = await saveToHamdelFolder(sealedExportFileName(), sealed);
        toast("success", `خروجی رمزدار در پوشه‌ی HAMDEL ذخیره شد (${path})`);
      },
    });
  };

  const onPickSealed = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const text = await f.text();
    setJob({
      title: "باز کردن فایل رمزدار",
      hint: `رمز فایل «${f.name}» را وارد کنید تا فایل خروجی آماده شود.`,
      confirmLabel: "باز کردن و اشتراک‌گذاری",
      twoFields: false,
      run: async (pass) => {
        const opened = await openVaultFile(text, pass);
        if (opened.kind !== "export") throw new Error("این فایل خروجی گزارش نیست؛ فایل پشتیبان را در بخش مدیریت وارد کنید.");
        await saveFile(opened.blob, opened.name);
        toast("success", "فایل خروجی باز شد");
      },
    });
  };

  const items: { f: ExportFormat; icon: React.ReactNode; cls: string }[] = [
    { f: "pdf", icon: <FileText className="size-4" />, cls: "text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10" },
    { f: "word", icon: <FileType2 className="size-4" />, cls: "text-blue-600 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-500/10" },
    { f: "excel", icon: <FileSpreadsheet className="size-4" />, cls: "text-emerald-600 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10" },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button
          key={it.f}
          type="button"
          disabled={disabled || busy !== null}
          onClick={() => start(it.f)}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[12.5px] font-black transition disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 ${it.cls}`}
        >
          {busy === it.f ? <Loader2 className="size-4 animate-spin" /> : native ? <FolderLock className="size-4" /> : it.icon}
          <span>{FORMAT_LABEL[it.f]}</span>
          <Download className="size-3.5 opacity-50" />
        </button>
      ))}
      {native && (
        <>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[12.5px] font-black text-slate-600 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <Upload className="size-4" />
            <span>باز کردن خروجی رمزدار</span>
          </button>
          <input ref={fileRef} type="file" accept=".hamdel" className="hidden" onChange={onPickSealed} />
        </>
      )}
      <PassDialog job={job} onClose={() => setJob(null)} />
    </div>
  );
}
