// جایگزین next/server برای اجرای Edge Function.
// در Next.js، after() کار پس‌زمینه را بعد از پاسخ اجرا می‌کند.
// در Supabase Edge، همان کار با EdgeRuntime.waitUntil انجام می‌شود.
// خطای کار پس‌زمینه هرگز به پاسخ اصلی نمی‌رسد.

type Task = (() => unknown) | Promise<unknown>;

export function after(task: Task): void {
  const run = async () => {
    try {
      await (typeof task === "function" ? task() : task);
    } catch (err) {
      console.error("background task failed:", err);
    }
  };
  const p = run();
  const edge = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  edge?.waitUntil?.(p);
}
