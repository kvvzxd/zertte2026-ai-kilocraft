package org.kilocraft.saqbol;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/** FCM delivery. The server sends data-only messages so the app always builds the notification itself. */
public class PushService extends FirebaseMessagingService {
    @Override
    public void onNewToken(@NonNull String token) {
        // The page re-registers the cached token with the server on its next start (lib/push.ts).
        Push.saveToken(this, token);
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> data = message.getData();
        String title = data.get("title");
        String body = data.get("body");
        RemoteMessage.Notification n = message.getNotification();
        if (title == null && n != null) title = n.getTitle();
        if (body == null && n != null) body = n.getBody();
        Notifications.show(this, title == null ? "SaqBol" : title, body == null ? "" : body, data.get("url"), data.get("tag"));
    }
}
