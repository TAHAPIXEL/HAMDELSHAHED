package ir.hamdel.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** پل وب به سرویس اعلان‌های پس‌زمینه، هدف لمس اعلان، و استثنای محدودیت باتری */
@CapacitorPlugin(name = "HamdelNotify")
public class HamdelNotifyPlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        String token = call.getString("token", "");
        String baseUrl = call.getString("baseUrl", "");
        if (token == null || token.isEmpty() || baseUrl == null || baseUrl.isEmpty()) {
            call.reject("نشست یا آدرس سرور مشخص نیست");
            return;
        }
        Intent i = new Intent(getContext(), NotifyService.class);
        i.setAction(NotifyService.ACTION_START);
        i.putExtra(NotifyService.EXTRA_TOKEN, token);
        i.putExtra(NotifyService.EXTRA_BASE, baseUrl);
        try {
            ContextCompat.startForegroundService(getContext(), i);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("سرویس اعلان اجرا نشد: " + e.getMessage());
        }
    }

    /** خروج از حساب: نشست پاک می‌شود تا سرویس دوباره بالا نیاید */
    @PluginMethod
    public void stop(PluginCall call) {
        NotifyService.forgetSession(getContext());
        getContext().stopService(new Intent(getContext(), NotifyService.class));
        call.resolve();
    }

    /** هدف لمس اعلان (وقتی برنامه از اعلان باز شده) را یک‌بار برمی‌گرداند */
    @PluginMethod
    public void takePendingOpen(PluginCall call) {
        JSObject o = new JSObject();
        String[] pending = MainActivity.takePendingOpen();
        if (pending != null) {
            o.put("chatId", pending[0].isEmpty() ? null : pending[0]);
            o.put("view", pending[1]);
        }
        call.resolve(o);
    }

    /** آیا همدل از محدودیت باتری مستثنا است؟ اگر نه، اعلان وقتی برنامه بسته است ممکن است دیر برسد */
    @PluginMethod
    public void batteryStatus(PluginCall call) {
        boolean ignored = true;
        if (Build.VERSION.SDK_INT >= 23) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            ignored = pm == null || pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
        }
        JSObject o = new JSObject();
        o.put("ignored", ignored);
        call.resolve(o);
    }

    /** دیالوگ سیستم برای مستثنا کردن همدل از محدودیت باتری */
    @PluginMethod
    public void requestIgnoreBattery(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
            call.resolve();
        } catch (RuntimeException e) {
            // برخی گوشی‌ها دیالوگ مستقیم ندارند: فهرست کلی محدودیت باتری را باز کن
            Intent list = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            list.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(list);
                call.resolve();
            } catch (RuntimeException e2) {
                call.reject("تنظیمات باتری باز نشد: " + e2.getMessage());
            }
        }
    }
}
