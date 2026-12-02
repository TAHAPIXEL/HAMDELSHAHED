// ----------------------------------------------------------------------------
//  روتر یکپارچه‌ی API روی Supabase Edge Functions
//  همه‌ی مسیرهای /api/* از همان handlerهای src/app/api استفاده می‌کنند.
//  خروجی این فایل با scripts/edge/build.mjs به یک فایل واحد bundle می‌شود.
// ----------------------------------------------------------------------------

import * as authLogin from "../../../src/app/api/auth/login/route";
import * as authLogout from "../../../src/app/api/auth/logout/route";
import * as authRegister from "../../../src/app/api/auth/register/route";
import * as classroom from "../../../src/app/api/classroom/route";
import * as classroomChat from "../../../src/app/api/classroom/chat/route";
import * as classroomJoin from "../../../src/app/api/classroom/join/route";
import * as classroomToken from "../../../src/app/api/classroom/token/route";
import * as health from "../../../src/app/api/health/route";
import * as notifPoll from "../../../src/app/api/notifications/poll/route";
import * as notifPush from "../../../src/app/api/notifications/push/route";
import * as notifSettings from "../../../src/app/api/notifications/settings/route";
import * as state from "../../../src/app/api/state/route";
import * as stateChanges from "../../../src/app/api/state/changes/route";
import * as stateSync from "../../../src/app/api/state/sync/route";
import * as stateWipe from "../../../src/app/api/state/wipe/route";
import * as stateWipeVerify from "../../../src/app/api/state/wipe/verify/route";
import * as upload from "../../../src/app/api/upload/route";
import * as uploadSign from "../../../src/app/api/upload/sign/route";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Handler = (req: Request) => Promise<Response> | Response;
type RouteModule = Partial<Record<Method, Handler>>;

const ROUTES: Record<string, RouteModule> = {
  "/api/auth/login": authLogin,
  "/api/auth/logout": authLogout,
  "/api/auth/register": authRegister,
  "/api/classroom": classroom,
  "/api/classroom/chat": classroomChat,
  "/api/classroom/join": classroomJoin,
  "/api/classroom/token": classroomToken,
  "/api/health": health,
  "/api/notifications/poll": notifPoll,
  "/api/notifications/push": notifPush,
  "/api/notifications/settings": notifSettings,
  "/api/state": state,
  "/api/state/changes": stateChanges,
  "/api/state/sync": stateSync,
  "/api/state/wipe": stateWipe,
  "/api/state/wipe/verify": stateWipeVerify,
  "/api/upload": upload,
  "/api/upload/sign": uploadSign,
};

// اپ اندروید (از فایل‌های محلی) و مرورگر باید بتوانند درخواست بفرستند.
// احراز هویت با توکن Bearer است، نه کوکی؛ پس Origin باز مشکلی ایجاد نمی‌کند.
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, x-hamdel-size",
  "Access-Control-Expose-Headers": "x-hamdel-size",
  "Access-Control-Max-Age": "600",
};

/** مسیر API را از آدرس کامل استخراج می‌کند (بدون پیشوند /functions/v1/<name>). */
export function apiPath(pathname: string): string {
  const i = pathname.indexOf("/api/");
  const raw = i >= 0 ? pathname.slice(i) : pathname === "/api" ? "/api" : pathname;
  return raw.length > 1 ? raw.replace(/\/+$/, "") : raw;
}

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function json(status: number, body: unknown): Response {
  return withCors(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } }),
  );
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const path = apiPath(new URL(req.url).pathname);
  const mod = ROUTES[path];
  if (!mod) return json(404, { error: "مسیر پیدا نشد." });
  const method = req.method.toUpperCase() as Method;
  const fn = mod[method];
  if (!fn) return json(405, { error: "روش درخواست پشتیبانی نمی‌شود." });
  try {
    return withCors(await fn(req));
  } catch (err) {
    console.error("unhandled route error:", err);
    return json(500, { error: "خطای داخلی سرور." });
  }
}

// فقط در محیط Deno/Supabase سرور راه می‌اندازد (در تایپ‌چک با tsc بدون خطا می‌ماند).
type DenoLike = {
  env: { get(key: string): string | undefined };
  serve(...args: unknown[]): unknown;
};
type ProcessLike = { env: Record<string, string | undefined> };
const deno = (globalThis as unknown as { Deno?: DenoLike }).Deno;
if (deno) {
  // Supabase اتصال مستقیم به پایگاه‌داده را با SUPABASE_DB_URL می‌دهد؛ کد از DATABASE_URL می‌خواند.
  const proc = (globalThis as unknown as { process?: ProcessLike }).process;
  const dbUrl = deno.env.get("SUPABASE_DB_URL");
  if (proc && !proc.env.DATABASE_URL && dbUrl) proc.env.DATABASE_URL = dbUrl;
  // روی Supabase بدون پورت صدا زده می‌شود؛ در آزمون محلی PORT تنظیم می‌شود.
  const port = Number(deno.env.get("PORT"));
  if (port) deno.serve({ port }, handle);
  else deno.serve(handle);
}
