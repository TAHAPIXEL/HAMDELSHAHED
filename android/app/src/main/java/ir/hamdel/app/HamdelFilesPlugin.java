package ir.hamdel.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import androidx.annotation.RequiresApi;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * پوشه‌ی HAMDEL روی گوشی (Download/HAMDEL).
 *
 * - فایل‌ها از طریق MediaStore نوشته می‌شوند، پس با حذف برنامه پاک نمی‌شوند.
 * - فایل خالی «.nomedia» در پوشه است تا گالری و برنامه‌های رسانه‌ای آن را نشان ندهند.
 * - محتوا پیش از رسیدن به این افزونه در JavaScript رمزنگاری شده است؛ این کلاس فقط متن را می‌نویسد.
 * - اندروید ۱۰ و بالاتر: MediaStore بدون مجوز اضافه. نسخه‌های قدیمی‌تر: نوشتن مستقیم (مجوز WRITE_EXTERNAL_STORAGE تا SDK 28).
 */
@CapacitorPlugin(name = "HamdelFiles")
public class HamdelFilesPlugin extends Plugin {

    static final String FOLDER = "HAMDEL";
    private static final String NOMEDIA = ".nomedia";

    @PluginMethod
    public void saveText(PluginCall call) {
        String name = safeName(call.getString("name", ""));
        String text = call.getString("text", "");
        String mime = call.getString("mime", "application/octet-stream");
        if (name.isEmpty() || text == null || text.isEmpty()) {
            call.reject("نام یا محتوای فایل خالی است");
            return;
        }
        try {
            byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
            String where;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                where = writeMediaStore(name, mime, bytes);
            } else {
                where = writeLegacy(name, bytes);
            }
            JSObject out = new JSObject();
            out.put("path", where);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("ذخیره‌ی فایل در پوشه‌ی HAMDEL انجام نشد: " + e.getMessage());
        }
    }

    /** نام فایل: فقط حروف، عدد، خط تیره و نقطه؛ بدون مسیر */
    static String safeName(String raw) {
        String s = raw == null ? "" : raw.replaceAll("[^\\p{L}\\p{N}._-]", "_");
        s = s.replaceAll("^\\.+", "");
        return s.length() > 120 ? s.substring(s.length() - 120) : s;
    }

    static String stamp() {
        return new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private String writeMediaStore(String name, String mime, byte[] bytes) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        String relative = Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER + "/";
        ensureNoMediaQ(resolver, relative);

        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, name);
        v.put(MediaStore.Downloads.MIME_TYPE, mime);
        v.put(MediaStore.Downloads.RELATIVE_PATH, relative);
        v.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
        if (uri == null) throw new Exception("ورود فایل به MediaStore ممکن نشد");
        try (OutputStream os = resolver.openOutputStream(uri)) {
            if (os == null) throw new Exception("باز کردن فایل برای نوشتن ممکن نشد");
            os.write(bytes);
        } catch (Exception e) {
            resolver.delete(uri, null, null);
            throw e;
        }
        ContentValues done = new ContentValues();
        done.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver.update(uri, done, null, null);
        return relative + name;
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private void ensureNoMediaQ(ContentResolver resolver, String relative) throws Exception {
        String[] proj = { MediaStore.Downloads._ID };
        String sel = MediaStore.Downloads.DISPLAY_NAME + "=? AND " + MediaStore.Downloads.RELATIVE_PATH + "=?";
        String[] args = { NOMEDIA, relative };
        try (android.database.Cursor c = resolver.query(
                MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), proj, sel, args, null)) {
            if (c != null && c.moveToFirst()) return;
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, NOMEDIA);
        v.put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream");
        v.put(MediaStore.Downloads.RELATIVE_PATH, relative);
        Uri uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
        if (uri != null) {
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os != null) os.write(new byte[0]);
            }
        }
    }

    private String writeLegacy(String name, byte[] bytes) throws Exception {
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), FOLDER);
        if (!dir.exists() && !dir.mkdirs()) throw new Exception("ساخت پوشه ممکن نشد");
        File nomedia = new File(dir, NOMEDIA);
        if (!nomedia.exists()) nomedia.createNewFile();
        File target = new File(dir, name);
        try (FileOutputStream fos = new FileOutputStream(target)) {
            fos.write(bytes);
        }
        return target.getAbsolutePath();
    }
}
