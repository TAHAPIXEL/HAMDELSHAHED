# استقرار API روی Supabase Edge Function

## معماری
- اپ اندروید و وب (نسخه‌ی استاتیک) مستقیم به `https://musmyiwumgeffafxsmdd.supabase.co/functions/v1/api` وصل می‌شوند.
- کد سرور: `src/app/api/*` از طریق `supabase/functions/api/index.ts` (روتر) به یک فایل واحد بسته می‌شود:
  `supabase/functions/dist/api.js` (ساخت: `node scripts/edge/build.mjs`). این فایل در Git نگه داشته می‌شود.
- تابع Supabase با نام `api` یک بارگذار کوچک است (`supabase/loader/api.ts`) که `api.js` را از **یک commit ثابت** مخزن عمومی وارد می‌کند. این کار اندازه‌ی کد را برای deploy قابل‌انتقال نگه می‌دارد و هر نسخه قابل بازگشت است.
- `verify_jwt = false`: احراز هویت برنامه با توکن نشست خود روتر انجام می‌شود.

## متغیرها (Secrets روی پروژه‌ی `musmyiwumgeffafxsmdd`)
| نام | وضعیت | یادداشت |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` | خودکار | Supabase آن‌ها را به تابع می‌دهد. روتر `SUPABASE_DB_URL` را به `DATABASE_URL` نگاشت می‌کند. |
| `LIVEKIT_URL` | تنظیم شد | `wss://hamdelshahed-xm2ezvjp.livekit.cloud` (همان مقدار Vercel) |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | **لازم است** | در Vercel رمزنگاری‌شده یا حساس‌اند و خوانده نمی‌شوند. بدون آن‌ها کلاس آنلاین کار نمی‌کند؛ بقیه‌ی API کار می‌کند. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | تنظیم شد | کلیدهای جدید Web Push؛ کلید خصوصی فقط در Secrets است. |
| `VAPID_SUBJECT` | تنظیم شد | `https://hamdelshahed.vercel.app` |
| `PG_POOL_MAX` | تنظیم شد | `3` تا اتصال‌های مستقیم پایگاه‌داده در هر نمونه محدود شود. |

## استقرار
1. `node scripts/edge/build.mjs` و بررسی `git diff` (در CI هم بررسی می‌شود: `.github/workflows/edge.yml`).
2. commit و push فایل `dist/api.js`. آدرس commit را در `supabase/loader/api.ts` بگذارید.
3. تابع `api` را با بدنه‌ی بارگذار deploy کنید (`verify_jwt: false`).
4. بررسی سلامت: `GET /functions/v1/api/api/health` باید `200` با JSON برگرداند.

## بازگشت به نسخه‌ی قبلی
بارگذار را به commit قبلی برگردانید و دوباره deploy کنید. داده‌ها تغییری نمی‌کنند.

## یادداشت امنیتی
- جدول‌های `hamdel_*` RLS فعال دارند و هیچ policy ندارند: کلید anon یا authenticated به داده دسترسی ندارد؛ فقط تابع Edge (با اتصال سرور) دسترسی دارد.
- بوکت `hamdel-media` عمومی است (با انتخاب شما).
