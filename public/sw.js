/* هَمدِل — پوشه‌ی فایل‌های دستگاه (کش رسانه‌ها)
 * تصاویر، پیام‌های صوتی، ویدیو و فایل‌های گفتگو و عکس پروفایل، بعد از اولین دریافت
 * در کش دستگاه می‌مانند تا باز شدن دوباره فوری باشد. هر نوع فایل در کش جدا نگهداری می‌شود
 * تا کاربر در «حذف فایل های همدل» بتواند هر دسته را جدا حذف کند.
 */
const MEDIA_PATH = "/storage/v1/object/public/";
const MAX_CACHE_BYTES = 60 * 1024 * 1024;
const CACHES = {
  image: "hamdel-img",
  audio: "hamdel-audio",
  video: "hamdel-video",
  file: "hamdel-file",
};
const ALL_CACHE_NAMES = Object.values(CACHES);

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function categoryOf(type) {
  if (!type) return "file";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  return "file";
}

function isMediaRequest(req) {
  if (req.method !== "GET") return false;
  try {
    const url = new URL(req.url);
    return url.pathname.includes(MEDIA_PATH);
  } catch {
    return false;
  }
}

async function findCached(url) {
  for (const name of ALL_CACHE_NAMES) {
    const cache = await caches.open(name);
    const hit = await cache.match(url);
    if (hit) return hit;
  }
  return null;
}

/** دریافت کامل فایل (بدون Range) و ذخیره در کش نوع خودش */
async function fetchAndStore(url) {
  const res = await fetch(new Request(url, { mode: "cors", credentials: "omit" }));
  if (!res.ok) return res;
  const blob = await res.blob();
  if (blob.size > MAX_CACHE_BYTES) return new Response(blob, { status: 200, headers: res.headers });
  const cat = categoryOf(blob.type || res.headers.get("content-type") || "");
  const headers = new Headers(res.headers);
  headers.set("content-type", blob.type || res.headers.get("content-type") || "application/octet-stream");
  headers.set("x-hamdel-size", String(blob.size));
  const stored = new Response(blob, { status: 200, headers });
  const cache = await caches.open(CACHES[cat]);
  await cache.put(url, stored.clone());
  return stored;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (!isMediaRequest(req)) return;

  // پخش صوت و ویدیو درخواست Range می‌فرستد؛ همان را از شبکه می‌گیریم و نسخه‌ی کامل را پشت‌صحنه کش می‌کنیم
  if (req.headers.has("range")) {
    event.waitUntil(
      (async () => {
        if (!(await findCached(req.url))) await fetchAndStore(req.url).catch(() => {});
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const hit = await findCached(req.url);
      if (hit) return hit;
      try {
        return await fetchAndStore(req.url);
      } catch {
        return fetch(req);
      }
    })(),
  );
});
