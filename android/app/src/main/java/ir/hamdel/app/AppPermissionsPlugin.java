package ir.hamdel.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;

/**
 * وضعیت و درخواست دسترسی‌های همدل روی اندروید.
 * alias ها با نام کلیدهای وب (notifications, microphone, camera) یکی هستند.
 * وضعیت: granted | denied | prompt
 *  - denied یعنی دیگر نمی‌شود از داخل برنامه درخواست داد؛ باید از تنظیمات دستگاه فعال شود.
 */
@CapacitorPlugin(
        name = "AppPermissions",
        permissions = {
                @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications"),
                @Permission(strings = {Manifest.permission.RECORD_AUDIO}, alias = "microphone"),
                @Permission(strings = {Manifest.permission.CAMERA}, alias = "camera"),
        })
public class AppPermissionsPlugin extends Plugin {

    private static final String[] ALIASES = {"notifications", "microphone", "camera"};

    private String stateOf(String alias) {
        if ("notifications".equals(alias)) {
            if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) return "granted";
            // پیش از اندروید ۱۳ اعلان‌ها با تنظیمات برنامه بسته می‌شوند و درخواست جداگانه‌ای وجود ندارد
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return "denied";
            PermissionState st = getPermissionState(alias);
            return st == PermissionState.DENIED ? "denied" : "prompt";
        }
        PermissionState st = getPermissionState(alias);
        if (st == PermissionState.GRANTED) return "granted";
        if (st == PermissionState.DENIED) return "denied";
        return "prompt";
    }

    private JSObject snapshot() {
        JSObject o = new JSObject();
        for (String a : ALIASES) o.put(a, stateOf(a));
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(snapshot());
    }

    @PluginMethod
    public void request(PluginCall call) {
        List<String> wanted = new ArrayList<>();
        JSONArray arr = call.getArray("aliases");
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                String a = arr.optString(i, "");
                if (!a.isEmpty() && !wanted.contains(a)) wanted.add(a);
            }
        }
        List<String> toAsk = new ArrayList<>();
        for (String a : wanted) {
            // فقط آنچه هنوز داده نشده و از داخل برنامه قابل درخواست است
            if (stateOf(a).equals("prompt")) toAsk.add(a);
        }
        if (toAsk.isEmpty()) {
            // هیچ دیالوگی لازم نیست؛ باید همین‌جا پاسخ داد، وگرنه Capacitor هرگز کال را برنمی‌گرداند
            call.resolve(snapshot());
            return;
        }
        requestPermissionForAliases(toAsk.toArray(new String[0]), call, "onPermissionResult");
    }

    @PermissionCallback
    private void onPermissionResult(PluginCall call) {
        call.resolve(snapshot());
    }

    /** صفحه‌ی اطلاعات برنامه در تنظیمات دستگاه؛ کاربر مجوزها را دستی فعال می‌کند */
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", getContext().getPackageName(), null));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("صفحه‌ی تنظیمات برنامه باز نشد: " + e.getMessage());
        }
    }
}
