package org.kilocraft.saqbol;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.util.Consumer;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONException;
import org.json.JSONObject;

/** FCM token and the on/off/denied state the web page shows (same states as Web Push: lib/push.ts). */
final class Push {
    private static final String PREFS = "push";

    private Push() {}

    /** FirebaseApp is auto-initialised only when the APK was built with google-services.json. */
    static boolean supported(Context c) {
        return !FirebaseApp.getApps(c).isEmpty();
    }

    static boolean notificationsAllowed(Context c) {
        return NotificationManagerCompat.from(c).areNotificationsEnabled();
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void markAsked(Context c) {
        prefs(c).edit().putBoolean("asked", true).apply();
    }

    static void setOn(Context c, boolean on) {
        prefs(c).edit().putBoolean("on", on).apply();
    }

    static void saveToken(Context c, String token) {
        prefs(c).edit().putString("token", token).apply();
    }

    @Nullable
    static String cachedToken(Context c) {
        return prefs(c).getString("token", null);
    }

    static String state(Activity a) {
        if (!supported(a)) return "unsupported";
        boolean allowed = notificationsAllowed(a);
        if (allowed && prefs(a).getBoolean("on", false) && cachedToken(a) != null) return "on";
        if (!allowed) {
            // Android 13+: after a second "Don't allow" the system stops showing the dialog.
            boolean blocked = Build.VERSION.SDK_INT < 33
                    || (prefs(a).getBoolean("asked", false)
                        && !a.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS));
            if (blocked) return "denied";
        }
        return "off";
    }

    static JSONObject stateJson(Activity a) throws JSONException {
        String s = state(a);
        JSONObject o = new JSONObject().put("state", s);
        if ("on".equals(s)) o.put("token", cachedToken(a));
        return o;
    }

    static void fetchToken(Context c, Consumer<String> ok, Consumer<String> fail) {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
            if (t.isSuccessful() && t.getResult() != null) {
                saveToken(c, t.getResult());
                ok.accept(t.getResult());
            } else {
                fail.accept(t.getException() == null ? "unknown" : t.getException().getMessage());
            }
        });
    }
}
