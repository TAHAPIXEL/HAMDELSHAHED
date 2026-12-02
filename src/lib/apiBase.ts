// ----------------------------------------------------------------------------
//  آدرس پایه‌ی API
//  - وب (Vercel): متغیر خالی است و مسیرها نسبی می‌مانند (/api/...).
//  - اپ اندروید: NEXT_PUBLIC_API_BASE به Supabase Edge Function اشاره می‌کند.
//  Next.js این متغیر را در زمان ساخت داخل کد قرار می‌دهد.
// ----------------------------------------------------------------------------

const RAW = (process.env.NEXT_PUBLIC_API_BASE ?? "").trim().replace(/\/+$/, "");

export const API_BASE = RAW;

/** آدرس کامل یک مسیر API (مثلاً /api/state) را برمی‌گرداند. */
export function apiUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}
