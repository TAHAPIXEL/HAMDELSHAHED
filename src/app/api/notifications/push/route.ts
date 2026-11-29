import { HttpError, NO_STORE, errorResponse, readJson } from "@/lib/server/http";
import { removeSubscription, saveSubscription } from "@/lib/server/notify";
import { requireViewer } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** POST: ثبت اشتراک Web Push همین دستگاه */
export async function POST(req: Request) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson<{ endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }>(req);
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
    if (!endpoint || !p256dh || !auth || p256dh.length > 200 || auth.length > 200) {
      throw new HttpError(400, "اشتراک اعلان نامعتبر است.");
    }
    await saveSubscription(viewer, { endpoint, keys: { p256dh, auth } });
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

/** DELETE: حذف اشتراک این دستگاه (وقتی کاربر اعلان‌ها را خاموش می‌کند) */
export async function DELETE(req: Request) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson<{ endpoint?: unknown }>(req);
    if (typeof body.endpoint === "string") await removeSubscription(viewer, body.endpoint);
    return Response.json({ ok: true }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
