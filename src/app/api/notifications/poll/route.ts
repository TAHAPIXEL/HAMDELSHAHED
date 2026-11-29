import { HttpError, NO_STORE, errorResponse } from "@/lib/server/http";
import { pollNotifications } from "@/lib/server/notify";
import { requireViewer } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** GET /api/notifications/poll?after=<id>&wait=<ثانیه>: اعلان‌های تازه‌ی کاربر (long-poll تا ۲۵ ثانیه) */
export async function GET(req: Request) {
  try {
    const viewer = await requireViewer(req);
    const params = new URL(req.url).searchParams;
    const rawAfter = params.get("after");
    let afterId: number | null = null;
    if (rawAfter !== null) {
      afterId = Number(rawAfter);
      if (!Number.isInteger(afterId) || afterId < 0) throw new HttpError(400, "پارامتر after نامعتبر است.");
    }
    const waitRaw = Number(params.get("wait") ?? "0");
    const waitSec = Number.isFinite(waitRaw) ? Math.min(Math.max(waitRaw, 0), 25) : 0;
    const result = await pollNotifications(viewer, afterId, waitSec * 1000);
    return Response.json(result, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
