package org.kilocraft.saqbol;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

final class Notifications {
    private Notifications() {}

    /** N3: HIGH importance so attacks pop up like a real SMS/messenger notification. */
    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(c.getString(R.string.channelId),
                c.getString(R.string.channelName), NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(c.getString(R.string.channelDescription));
        ch.enableVibration(true);
        ch.setShowBadge(true);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(ch);
    }

    static void show(Context c, String title, String body, @Nullable String path, @Nullable String tag) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        ensureChannel(c);
        // X6: only internal paths — no open redirects through notifications.
        String safe = path != null && path.startsWith("/") && !path.startsWith("//") ? path : "/home";
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(MainActivity.ORIGIN + safe), c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int id = tag != null ? tag.hashCode() : (int) (System.currentTimeMillis() & 0x7fffffff);
        PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, c.getString(R.string.channelId))
                .setSmallIcon(R.drawable.ic_notification_icon) // N3: white silhouette, never a grey square
                .setColor(ContextCompat.getColor(c, R.color.brand))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setContentIntent(pi);
        try {
            NotificationManagerCompat.from(c).notify(tag, id, b.build());
        } catch (SecurityException e) {
            Log.w("SaqBol", "notification permission revoked");
        }
    }
}
