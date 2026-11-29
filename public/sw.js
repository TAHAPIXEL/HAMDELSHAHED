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
  // تصویر اعلان ساخته‌شده‌ی خود سرویس‌ورکر (با رنگ‌های تم کاربر)
  if (req.method === "GET" && new URL(req.url).pathname.startsWith(NOTIF_PREFIX)) {
    event.respondWith(caches.open(NOTIF_CACHE).then((c) => c.match(req.url)).then((r) => r || fetch(req)));
    return;
  }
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

/* ---------- اعلان‌های Web Push: هم‌رنگ با تم کاربر ---------- */
const NOTIF_CACHE = "hamdel-notif";
const NOTIF_PREFIX = "/__notif/";

const CATEGORY_LABEL = {
  msg_private: "پیام خصوصی",
  msg_group: "گروه",
  msg_channel: "کانال",
  notices: "اطلاعیه",
  homework: "تکلیف",
  exams: "آزمون",
  classes: "کلاس زنده",
};

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = (text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.?$/, "…");
  }
  return lines;
}

/** کارت اعلان: پس‌زمینه‌ی تم کاربر + رنگ تاکیدی همان تم (بدون گرادیان‌های متضاد) */
async function renderNotifImage(data) {
  const p = data.palette || {};
  const W = 1040, H = 520;
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const accent = p.accent || "#4fa85c";
  ctx.fillStyle = p.bg || "#0f1115";
  ctx.fillRect(0, 0, W, H);
  // کارت مرکزی
  const r = 56;
  ctx.fillStyle = p.surface || "#1c2029";
  ctx.beginPath();
  ctx.roundRect(40, 40, W - 80, H - 80, r);
  ctx.fill();
  // نوار رنگ تاکیدی
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(40, 40, 16, H - 80, 8);
  ctx.fill();
  // دایره‌ی حرف اول
  const initial = (data.title || "ه").trim().charAt(0) || "ه";
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(W - 200, 170, 84, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.mode === "dark" ? "#0b0d10" : "#ffffff";
  ctx.font = "bold 92px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initial, W - 200, 176);
  // برچسب دسته و عنوان و متن
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.direction = "rtl";
  ctx.fillStyle = accent;
  ctx.font = "bold 38px sans-serif";
  ctx.fillText(CATEGORY_LABEL[data.category] || "همدل", W - 110, 110);
  ctx.fillStyle = p.text || "#f1f5f9";
  ctx.font = "bold 58px sans-serif";
  const titleLines = wrapLines(ctx, data.title || "", 620, 1);
  ctx.fillText(titleLines[0] || "", W - 110, 170);
  ctx.font = "44px sans-serif";
  ctx.fillStyle = (p.text || "#f1f5f9");
  const bodyLines = wrapLines(ctx, data.body || "", 760, 3);
  bodyLines.forEach((ln, i) => ctx.fillText(ln, W - 110, 270 + i * 66));
  ctx.font = "bold 30px sans-serif";
  ctx.fillStyle = accent;
  ctx.textAlign = "left";
  ctx.fillText("هَمدِل", 90, H - 110);
  return canvas.convertToBlob({ type: "image/png" });
}

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      try {
        data = event.data ? event.data.json() : {};
      } catch {
        data = { title: "همدل", body: "پیام جدید" };
      }
      const p = data.palette || {};
      const tag = data.tag || "hamdel";
      let image;
      try {
        const blob = await renderNotifImage(data);
        const url = NOTIF_PREFIX + encodeURIComponent(data.id || Date.now()) + ".png";
        const cache = await caches.open(NOTIF_CACHE);
        await cache.put(url, new Response(blob, { headers: { "content-type": "image/png" } }));
        image = url;
      } catch {
        image = undefined;
      }
      const options = {
        body: data.body || "",
        tag,
        renotify: true,
        icon: "/favicon-192.png",
        badge: "/favicon-192.png",
        image,
        silent: !!data.silent,
        vibrate: data.silent || !data.vibrate ? [] : [220, 110, 220],
        timestamp: Date.now(),
        dir: "rtl",
        lang: "fa",
        data: { view: data.view || "chats", chatId: data.chatId || null },
        // رنگ تاکیدی تم در اعلان‌های Android (در صورت پشتیبانی مرورگر)
        ...(p.accent ? { color: p.accent } : {}),
      };
      await self.registration.showNotification(data.title || "همدل", options);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data || {};
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const win = all.find((c) => "focus" in c);
      if (win) {
        await win.focus();
        win.postMessage({ type: "hamdel-open", view: target.view, chatId: target.chatId });
        return;
      }
      await self.clients.openWindow("/");
    })(),
  );
});
