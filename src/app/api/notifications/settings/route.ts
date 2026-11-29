import { NO_STORE, errorResponse, readJson } from "@/lib/server/http";
import { normalizeNotifySettings } from "@/lib/notify";
import { pushPublicKey, readSettings, writeSettings } from "@/lib/server/notify";
import { requireViewer } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** GET: تنظیمات اعلان‌های کاربر و کلید عمومی Web Push */
export async function GET(req: Request) {
  try {
    const viewer = await requireViewer(req);
    const settings = await readSettings(viewer);
    return Response.json({ settings, vapidPublicKey: pushPublicKey() }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PUT: ذخیره‌ی تنظیمات (ورودی با مقدار پیش‌فرض ترکیب و اعتبارسنجی می‌شود) */
export async function PUT(req: Request) {
  try {
    const viewer = await requireViewer(req);
    const body = await readJson<Record<string, unknown>>(req);
    const current = await readSettings(viewer);
    // هر دسته و ساعت سکوت جداگانه ادغام می‌شوند تا تغییر یک گزینه، بقیه‌ی مقادیر را پاک نکند
    const incomingCats = (body.categories && typeof body.categories === "object" ? body.categories : {}) as Record<string, object>;
    const cats: Record<string, object> = { ...current.categories };
    for (const [k, v] of Object.entries(incomingCats)) {
      if (k in current.categories && v && typeof v === "object") {
        cats[k] = { ...current.categories[k as keyof typeof current.categories], ...v };
      }
    }
    const merged = normalizeNotifySettings({
      ...current,
      ...body,
      quiet: { ...current.quiet, ...((body.quiet as object) ?? {}) },
      categories: cats,
    });
    await writeSettings(viewer, merged);
    return Response.json({ settings: merged, vapidPublicKey: pushPublicKey() }, { headers: NO_STORE });
  } catch (err) {
    return errorResponse(err);
  }
}
