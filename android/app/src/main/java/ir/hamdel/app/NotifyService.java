package ir.hamdel.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * دریافت اعلان‌ها وقتی برنامه بسته یا در پس‌زمینه است.
 * یک حلقه‌ی long-poll به همان /api/notifications/poll که وب استفاده می‌کند می‌زند.
 * وقتی برنامه روی صفحه باز است، اعلان‌ها را بنر داخلی نشان می‌دهد و اینجا اعلان سیستمی نمی‌سازد.
 * صدا فقط صدای پیش‌فرض خود دستگاه است؛ برنامه هیچ فایل صوتی اختصاصی ندارد.
 *
 * نشست (توکن و آدرس) در حافظه‌ی برنامه ذخیره می‌شود تا اگر سیستم فرایند را بست،
 * سرویس با همان نشست برگردد. با خروج از حساب یا پاسخ ۴۰۱ نشست پاک می‌شود.
 */
public class NotifyService extends Service {

    public static final String ACTION_START = "ir.hamdel.app.NOTIFY_START";
    public static final String EXTRA_TOKEN = "token";
    public static final String EXTRA_BASE = "base";

    private static final String PREFS = "hamdel_notify";
    private static final String KEY_TOKEN = "token";
    private static final String KEY_BASE = "base";

    private static final String LINK_CHANNEL = "hamdel_link";
    private static final int LINK_NOTIF_ID = 4419;
    private static final int SUMMARY_ID = 4420;
    private static final String SUMMARY_TAG = "hamdel-summary";
    private static final String GROUP = "hamdel";
    private static final String CH_ALERT = "hamdel_alert";     // صدا + لرزش
    private static final String CH_SOUND = "hamdel_sound";     // صدا، بدون لرزش
    private static final String CH_VIBRATE = "hamdel_vibrate"; // لرزش، بدون صدا
    private static final String CH_SILENT = "hamdel_silent";   // بی‌صدا و بی‌لرزش

    private volatile boolean running = false;
    private Thread worker;
    private String token = "";
    private String base = "";

    /** پاک‌کردن نشست ذخیره‌شده (هنگام خروج از حساب) */
    static void forgetSession(Context ctx) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String t;
        String b;
        if (intent != null && ACTION_START.equals(intent.getAction())) {
            t = nz(intent.getStringExtra(EXTRA_TOKEN));
            b = nz(intent.getStringExtra(EXTRA_BASE));
            if (!t.isEmpty() && !b.isEmpty()) {
                prefs().edit().putString(KEY_TOKEN, t).putString(KEY_BASE, b).apply();
            }
        } else {
            // اجرای دوباره‌ی سیستم پس از قطع فرایند: همان نشست ذخیره‌شده
            SharedPreferences sp = prefs();
            t = nz(sp.getString(KEY_TOKEN, ""));
            b = nz(sp.getString(KEY_BASE, ""));
        }

        // پیش از هر چیز باید در پیش‌زمینه قرار بگیریم (محدودیت اندروید برای سرویس‌های پیش‌زمینه)
        ensureChannels();
        startForegroundCompat(linkNotification());

        if (t.isEmpty() || b.isEmpty()) {
            stopForegroundRemove();
            stopSelf();
            return START_NOT_STICKY;
        }

        boolean sameSession = running && t.equals(token) && b.equals(base);
        if (!sameSession) {
            token = t;
            base = b;
            restartWorker();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        if (worker != null) worker.interrupt();
        super.onDestroy();
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static String nz(String s) {
        return s == null ? "" : s;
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

    private void stopForegroundRemove() {
        if (Build.VERSION.SDK_INT >= 33) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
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
                    c.disconnect();
                    running = false;
                    forgetSession(this);
                    stopForegroundRemove();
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
                    refreshSummary(palette);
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
                .setSmallIcon(R.drawable.ic_stat_hamdel)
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
                .setGroup(GROUP)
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

    /**
     * وقتی چند اعلان از همدل باز است، یک خلاصه‌ی گروهی بی‌صدا کنار آن‌ها نشان داده می‌شود
     * (مثل برنامه‌های اصلی اندروید). صدا فقط از خود اعلان‌ها می‌آید، نه از خلاصه.
     */
    private void refreshSummary(JSONObject palette) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null || Build.VERSION.SDK_INT < 23) return;

        List<String> lines = new ArrayList<>();
        int count = 0;
        for (StatusBarNotification sbn : nm.getActiveNotifications()) {
            Notification n = sbn.getNotification();
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
            if (!GROUP.equals(n.getGroup())) continue;
            count++;
            if (lines.size() < 5) {
                CharSequence t = n.extras.getCharSequence(Notification.EXTRA_TITLE);
                CharSequence x = n.extras.getCharSequence(Notification.EXTRA_TEXT);
                String line = (t == null ? "" : t.toString()) + (x == null || x.length() == 0 ? "" : "  ·  " + x);
                lines.add(line.trim());
            }
        }
        if (count < 2) {
            NotificationManagerCompat.from(this).cancel(SUMMARY_TAG, SUMMARY_ID);
            return;
        }

        int accent = colorOf(palette, "accent", 0xFF58B662);
        String headline = count + " اعلان جدید";

        NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle()
                .setBigContentTitle("همدل · " + headline)
                .setSummaryText("همدل");
        for (String line : lines) inbox.addLine(line);

        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, SUMMARY_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification summary = new NotificationCompat.Builder(this, CH_SILENT)
                .setSmallIcon(R.drawable.ic_stat_hamdel)
                .setColor(accent)
                .setContentTitle("همدل")
                .setContentText(headline)
                .setStyle(inbox)
                .setGroup(GROUP)
                .setGroupSummary(true)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true)
                .build();
        NotificationManagerCompat.from(this).notify(SUMMARY_TAG, SUMMARY_ID, summary);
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
        Rect r = new Rect();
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

        nm.createNotificationChannels(Arrays.asList(alert, sound, vib, quiet));
    }

    private Notification linkNotification() {
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, LINK_CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_hamdel)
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
