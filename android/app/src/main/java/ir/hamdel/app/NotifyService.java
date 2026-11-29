package ir.hamdel.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.content.pm.ServiceInfo;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * دریافت اعلان‌ها وقتی برنامه بسته یا در پس‌زمینه است.
 * یک حلقه‌ی long-poll به همان /api/notifications/poll که وب استفاده می‌کند می‌زند.
 * وقتی برنامه روی صفحه باز است، اعلان‌ها را بنر داخلی نشان می‌دهد و اینجا اعلان سیستمی نمی‌سازد.
 * صدا فقط صدای پیش‌فرض خود دستگاه است؛ برنامه هیچ فایل صوتی اختصاصی ندارد.
 */
public class NotifyService extends Service {

    public static final String ACTION_START = "ir.hamdel.app.NOTIFY_START";
    public static final String EXTRA_TOKEN = "token";
    public static final String EXTRA_BASE = "base";

    private static final String LINK_CHANNEL = "hamdel_link";
    private static final int LINK_NOTIF_ID = 4419;
    private static final String CH_ALERT = "hamdel_alert";     // صدا + لرزش
    private static final String CH_SOUND = "hamdel_sound";     // صدا، بدون لرزش
    private static final String CH_VIBRATE = "hamdel_vibrate"; // لرزش، بدون صدا
    private static final String CH_SILENT = "hamdel_silent";   // بی‌صدا و بی‌لرزش

    private volatile boolean running = false;
    private Thread worker;
    private String token = "";
    private String base = "";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || !ACTION_START.equals(intent.getAction())) {
            // اجرای مجدد توسط سیستم بدون نشست: خودش را متوقف کن
            stopSelf();
            return START_NOT_STICKY;
        }
        String t = intent.getStringExtra(EXTRA_TOKEN);
        String b = intent.getStringExtra(EXTRA_BASE);
        if (t == null || t.isEmpty() || b == null || b.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        ensureChannels();
        startForegroundCompat(linkNotification());

        boolean sameSession = running && t.equals(token) && b.equals(base);
        if (sameSession) return START_NOT_STICKY;
        token = t;
        base = b;
        restartWorker();
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        if (worker != null) worker.interrupt();
        super.onDestroy();
    }

    private void restartWorker() {
        running = false;
        if (worker != null) worker.interrupt();
        running = true;
        worker = new Thread(this::loop, "hamdel-notify");
        worker.setDaemon(true);
        worker.start();
    }

    private void startForegroundCompat(Notification n) {
        if (Build.VERSION.SDK_INT >= 34) {
            // specialUse: بدون سقف زمانی dataSync در اندروید ۱۵
            startForeground(LINK_NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(LINK_NOTIF_ID, n);
        }
    }

    /* ---------- حلقه‌ی دریافت ---------- */

    private void loop() {
        Long after = null;
        long backoff = 1000;
        while (running) {
            try {
                String q = after == null ? "" : "?after=" + after + "&wait=20";
                HttpURLConnection c = (HttpURLConnection) new URL(base + "/api/notifications/poll" + q).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(40000);
                c.setRequestProperty("Authorization", "Bearer " + token);
                c.setRequestProperty("Accept", "application/json");
                c.setUseCaches(false);
                int code = c.getResponseCode();
                if (code == 401 || code == 403) {
                    // نشست پایان یافته است
                    running = false;
                    c.disconnect();
                    if (Build.VERSION.SDK_INT >= 33) {
                        stopForeground(STOP_FOREGROUND_REMOVE);
                    } else {
                        stopForeground(true);
                    }
                    stopSelf();
                    return;
                }
                if (code != 200) throw new IllegalStateException("HTTP " + code);
                String body = read(c);
                c.disconnect();

                JSONObject data = new JSONObject(body);
                after = data.optLong("head", after == null ? 0 : after);
                JSONObject palette = data.optJSONObject("palette");
                JSONArray items = data.optJSONArray("items");
                if (items != null && items.length() > 0 && !MainActivity.isResumed()) {
                    for (int i = 0; i < items.length(); i++) {
                        postItem(items.getJSONObject(i), palette);
                    }
                }
                backoff = 1000;
            } catch (InterruptedException e) {
                return;
            } catch (Exception e) {
                if (!running) return;
                try {
                    Thread.sleep(backoff);
                } catch (InterruptedException ie) {
                    return;
                }
                backoff = Math.min(backoff * 2, 15000);
            }
        }
    }

    private static String read(HttpURLConnection c) throws Exception {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
        }
        return sb.toString();
    }

    /* ---------- ساخت اعلان با تم کاربر ---------- */

    private void postItem(JSONObject it, JSONObject palette) {
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
        String category = it.optString("category", "");
        String title = it.optString("title", "همدل");
        String text = it.optString("body", "");
        String chatId = it.isNull("chatId") ? "" : it.optString("chatId", "");
        String view = it.optString("view", "chats");
        String tag = it.optString("tag", "");
        boolean silent = it.optBoolean("silent", false);
        boolean vibrate = it.optBoolean("vibrate", true);

        int accent = colorOf(palette, "accent", 0xFF58B662);
        boolean dark = palette != null && "dark".equals(palette.optString("mode"));
        String label = categoryLabel(category);

        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra(MainActivity.EXTRA_CHAT, chatId);
        open.putExtra(MainActivity.EXTRA_VIEW, view);
        int reqId = (tag + "|" + it.optString("id", "")).hashCode();
        PendingIntent pi = PendingIntent.getActivity(this, reqId, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        String initial = title.trim().isEmpty() ? "ه" : title.trim().substring(0, 1);
        Bitmap avatar = avatar(initial, accent, dark);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, channelFor(silent, vibrate))
                .setSmallIcon(getApplicationInfo().icon)
                .setColor(accent)
                .setColorized(false)
                .setLargeIcon(avatar)
                .setSubText(label)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text).setBigContentTitle(title))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setGroup("hamdel")
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true)
                .setPriority(silent ? NotificationCompat.PRIORITY_DEFAULT : NotificationCompat.PRIORITY_HIGH);

        // از اندروید ۸ صدا و لرزش از کانال خوانده می‌شود؛ در نسخه‌های قدیمی‌تر باید خود اعلان تعیین کند
        if (Build.VERSION.SDK_INT < 26) {
            int defaults = 0;
            if (!silent) defaults |= NotificationCompat.DEFAULT_SOUND;
            if (vibrate) defaults |= NotificationCompat.DEFAULT_VIBRATE;
            b.setDefaults(defaults);
        }
        // هم‌گفتگو (tag) جایگزین می‌شود؛ بقیه کنار هم می‌مانند
        String key = tag.isEmpty() ? it.optString("id", "") : tag;
        NotificationManagerCompat.from(this).notify(key, key.hashCode(), b.build());
    }

    private String channelFor(boolean silent, boolean vibrate) {
        if (silent) return vibrate ? CH_VIBRATE : CH_SILENT;
        return vibrate ? CH_ALERT : CH_SOUND;
    }

    private static String categoryLabel(String c) {
        switch (c) {
            case "msg_private": return "پیام‌های خصوصی";
            case "msg_group": return "پیام‌های گروه";
            case "msg_channel": return "پست‌های کانال";
            case "notices": return "اطلاعیه‌ها";
            case "homework": return "تکالیف";
            case "exams": return "آزمون‌ها";
            case "classes": return "کلاس‌های آنلاین";
            default: return "همدل";
        }
    }

    private static int colorOf(JSONObject p, String key, int fallback) {
        if (p == null) return fallback;
        try {
            return Color.parseColor(p.optString(key, ""));
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    /** آواتار دایره‌ای با رنگ تاکیدی تم و حرف اول اعلان */
    private static Bitmap avatar(String letter, int accent, boolean dark) {
        int size = 192;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(accent);
        cv.drawCircle(size / 2f, size / 2f, size / 2f, p);
        p.setColor(dark ? 0xFF0B0D10 : 0xFFFFFFFF);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        p.setTextSize(size * 0.46f);
        android.graphics.Rect r = new android.graphics.Rect();
        p.getTextBounds(letter, 0, letter.length(), r);
        cv.drawText(letter, size / 2f, size / 2f - r.exactCenterY(), p);
        return bmp;
    }

    /* ---------- کانال‌ها و اعلان ثابت سرویس ---------- */

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel link = new NotificationChannel(LINK_CHANNEL, "اتصال اعلان‌ها", NotificationManager.IMPORTANCE_MIN);
        link.setDescription("نشان می‌دهد همدل برای دریافت اعلان‌ها آماده است");
        link.setShowBadge(false);
        nm.createNotificationChannel(link);

        Uri defaultSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

        NotificationChannel alert = new NotificationChannel(CH_ALERT, "اعلان‌ها", NotificationManager.IMPORTANCE_HIGH);
        alert.setSound(defaultSound, attrs);
        alert.enableVibration(true);
        alert.setDescription("صدای پیش‌فرض گوشی و لرزش");

        NotificationChannel sound = new NotificationChannel(CH_SOUND, "اعلان‌ها (بی‌لرزش)", NotificationManager.IMPORTANCE_HIGH);
        sound.setSound(defaultSound, attrs);
        sound.enableVibration(false);

        NotificationChannel vib = new NotificationChannel(CH_VIBRATE, "اعلان‌ها (فقط لرزش)", NotificationManager.IMPORTANCE_DEFAULT);
        vib.setSound(null, null);
        vib.enableVibration(true);

        NotificationChannel quiet = new NotificationChannel(CH_SILENT, "اعلان‌ها (بی‌صدا)", NotificationManager.IMPORTANCE_LOW);
        quiet.setSound(null, null);
        quiet.enableVibration(false);

        nm.createNotificationChannels(java.util.Arrays.asList(alert, sound, vib, quiet));
    }

    private Notification linkNotification() {
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, LINK_CHANNEL)
                .setSmallIcon(getApplicationInfo().icon)
                .setContentTitle("همدل اعلان‌ها را دریافت می‌کند")
                .setContentIntent(pi)
                .setOngoing(true)
                .setSilent(true)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .build();
    }
}
