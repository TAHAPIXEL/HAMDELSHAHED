// ----------------------------------------------------------------------------
//  اسنپ‌شات خصوصی داده برای حالت آفلاین (فقط اپ اندروید)
//  - فایل در Directory.Data است؛ یعنی حافظه‌ی خصوصی اپ که در مدیر فایل گوشی دیده
//    نمی‌شود و با حذف اپ همراه آن پاک می‌شود.
//  - فقط برای مالک نشست ذخیره‌شده خوانده می‌شود.
//  - در حالت آفلاین فقط خواندنی است؛ هیچ تغییری از این فایل به سرور نمی‌رود.
// ----------------------------------------------------------------------------

import { isNativeApp } from "./platform";

export interface OfflineSnapshot {
  v: 1;
  owner: string;
  head: number;
  savedAt: number;
  cache: Record<string, unknown>;
}

const PATH = "hamdel/offline-v1.json";

export async function writeOfflineSnapshot(snap: OfflineSnapshot): Promise<void> {
  if (!isNativeApp()) return;
  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  await Filesystem.writeFile({
    path: PATH,
    data: JSON.stringify(snap),
    directory: Directory.Data,
    encoding: Encoding.UTF8,
    recursive: true,
  });
}

export async function readOfflineSnapshot(owner: string): Promise<OfflineSnapshot | null> {
  if (!isNativeApp() || !owner) return null;
  try {
    const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
    const res = await Filesystem.readFile({ path: PATH, directory: Directory.Data, encoding: Encoding.UTF8 });
    const snap = JSON.parse(String(res.data)) as OfflineSnapshot;
    if (snap?.v !== 1 || snap.owner !== owner || !snap.cache) return null;
    return snap;
  } catch {
    return null;
  }
}

export async function deleteOfflineSnapshot(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    await Filesystem.deleteFile({ path: PATH, directory: Directory.Data });
  } catch {
    // فایلی وجود نداشته است
  }
}
