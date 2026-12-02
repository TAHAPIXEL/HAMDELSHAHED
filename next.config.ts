import type { NextConfig } from "next";

// نسخه‌ی وب (Vercel): ساخت پویا با مسیرهای API — بدون تغییر.
// نسخه‌ی اپ (APK): خروجی استاتیک؛ مسیرهای API کنار گذاشته می‌شوند
// و منطق داده مستقیم از Supabase می‌آید (ساخت با scripts/build-native.mjs).
const native = process.env.HAMDEL_NATIVE === "1";

const nextConfig: NextConfig = native
  ? { output: "export", images: { unoptimized: true }, trailingSlash: false }
  : {};

export default nextConfig;
