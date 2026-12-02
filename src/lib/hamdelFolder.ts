// ----------------------------------------------------------------------------
//  پوشه‌ی HAMDEL روی گوشی (فقط اپ اندروید)
//  فایل‌ها پیش از رسیدن به اینجا رمزنگاری شده‌اند (src/lib/vault.ts).
//  در وب، همان دانلود مرورگر استفاده می‌شود.
// ----------------------------------------------------------------------------

import { registerPlugin } from "@capacitor/core";
import { isNativeApp } from "./platform";

interface HamdelFilesPlugin {
  saveText(o: { name: string; text: string; mime: string }): Promise<{ path: string }>;
}

const HamdelFiles = registerPlugin<HamdelFilesPlugin>("HamdelFiles");

/** ذخیره‌ی متن رمزدار در Download/HAMDEL. مسیر ذخیره را برمی‌گرداند. */
export async function saveToHamdelFolder(name: string, text: string): Promise<string> {
  if (!isNativeApp()) throw new Error("پوشه‌ی HAMDEL فقط در اپ اندروید است.");
  const res = await HamdelFiles.saveText({ name, text, mime: "application/octet-stream" });
  return res.path;
}
