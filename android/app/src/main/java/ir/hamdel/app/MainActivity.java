package ir.hamdel.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** extras که NotifyService هنگام لمس اعلان می‌گذارد */
    public static final String EXTRA_CHAT = "hamdel_chat";
    public static final String EXTRA_VIEW = "hamdel_view";

    /** آیا برنامه روی صفحه است (برای اینکه اعلان سیستمی تکراری نساخته شود) */
    private static volatile boolean resumed = false;
    /** هدف لمس اعلان که هنوز توسط وب خوانده نشده: [chatId, view] */
    private static volatile String[] pendingOpen = null;

    public static boolean isResumed() {
        return resumed;
    }

    /** برمی‌گرداند و پاک می‌کند */
    public static synchronized String[] takePendingOpen() {
        String[] p = pendingOpen;
        pendingOpen = null;
        return p;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // افزونه‌ها باید پیش از ساخت پل Capacitor ثبت شوند
        registerPlugin(ScreenSharePlugin.class);
        registerPlugin(ClassroomPlugin.class);
        registerPlugin(AppPermissionsPlugin.class);
        registerPlugin(HamdelNotifyPlugin.class);
        registerPlugin(HamdelFilesPlugin.class);
        super.onCreate(savedInstanceState);
        captureOpenIntent(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (captureOpenIntent(intent) && getBridge() != null) {
            // برنامه از قبل باز است: به وب خبر بده تا گفتگوی مربوطه باز شود
            WebView wv = getBridge().getWebView();
            if (wv != null) {
                wv.post(() -> wv.evaluateJavascript(
                        "window.dispatchEvent(new Event('hamdel-open'))", null));
            }
        }
    }

    private boolean captureOpenIntent(Intent intent) {
        if (intent == null || !intent.hasExtra(EXTRA_VIEW)) return false;
        String chat = intent.getStringExtra(EXTRA_CHAT);
        String view = intent.getStringExtra(EXTRA_VIEW);
        pendingOpen = new String[] { chat == null ? "" : chat, view == null ? "chats" : view };
        intent.removeExtra(EXTRA_VIEW);
        return true;
    }

    @Override
    public void onResume() {
        super.onResume();
        resumed = true;
    }

    /**
     * وقتی کلاس زنده است، WebView نباید با رفتن به پس‌زمینه متوقف شود:
     * تایمرها و پخش/ضبط رسانه‌ی صفحه‌ی کلاس ادامه می‌یابند (سرویس پیش‌زمینه مانع قطع فرایند می‌شود).
     */
    @Override
    public void onPause() {
        super.onPause();
        resumed = false;
        if (ClassroomService.active && getBridge() != null) {
            WebView wv = getBridge().getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }
}
