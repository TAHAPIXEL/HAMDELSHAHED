package ir.hamdel.app;

import android.content.Intent;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** پل وب به سرویس اعلان‌های پس‌زمینه و دریافت هدف بازشدن از لمس اعلان */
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

    @PluginMethod
    public void stop(PluginCall call) {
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
}
