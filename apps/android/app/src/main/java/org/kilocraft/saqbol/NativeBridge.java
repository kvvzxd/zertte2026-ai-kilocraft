package org.kilocraft.saqbol;

import android.Manifest;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.provider.Settings;
import android.util.Log;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;

/**
 * window.SaqBolNative — injected only into https://saqbol.kilocraft.org main frames (WebMessageListener
 * with an origin allow-list, unlike addJavascriptInterface which every frame could reach).
 * Request:  {"id":"1","method":"pushEnable","args":{}}   Reply: {"id":"1","ok":true,"result":…}
 */
final class NativeBridge implements WebViewCompat.WebMessageListener {
    private static final String TAG = "SaqBolBridge";

    private final MainActivity activity;
    private final WebView web;
    @Nullable private JavaScriptReplyProxy pendingPushReply;
    @Nullable private String pendingPushId;

    NativeBridge(MainActivity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    void install() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Log.w(TAG, "WebView too old for WebMessageListener; native features off");
            return;
        }
        WebViewCompat.addWebMessageListener(web, "SaqBolNative", Collections.singleton(MainActivity.ORIGIN), this);
    }

    @Override
    public void onPostMessage(@NonNull WebView view, @NonNull WebMessageCompat message, @NonNull Uri sourceOrigin,
                              boolean isMainFrame, @NonNull JavaScriptReplyProxy reply) {
        if (!isMainFrame || message.getData() == null) return;
        String id = "";
        try {
            JSONObject req = new JSONObject(message.getData());
            id = req.optString("id");
            JSONObject args = req.optJSONObject("args");
            if (args == null) args = new JSONObject();
            dispatch(req.optString("method"), args, id, reply);
        } catch (Exception e) {
            fail(reply, id, "bad_request: " + e.getMessage());
        }
    }

    private void dispatch(String method, JSONObject args, String id, JavaScriptReplyProxy reply) throws JSONException {
        switch (method) {
            case "info":
                ok(reply, id, new JSONObject()
                        .put("platform", "android")
                        .put("version", BuildConfig.VERSION_NAME)
                        .put("push", Push.supported(activity))
                        .put("google", !BuildConfig.GOOGLE_WEB_CLIENT_ID.isEmpty()));
                break;
            case "pushState":
                ok(reply, id, Push.stateJson(activity));
                break;
            case "pushEnable":
                pushEnable(id, reply);
                break;
            case "pushDisable":
                Push.setOn(activity, false);
                ok(reply, id, Push.stateJson(activity));
                break;
            case "openNotificationSettings":
                openNotificationSettings();
                ok(reply, id, JSONObject.NULL);
                break;
            case "googleSignIn":
                googleSignIn(id, reply);
                break;
            case "share":
                share(args);
                ok(reply, id, true);
                break;
            case "clipboardRead":
                ok(reply, id, clipboardRead());
                break;
            case "clipboardWrite":
                clipboardWrite(args.optString("text"));
                ok(reply, id, true);
                break;
            default:
                fail(reply, id, "unknown_method");
        }
    }

    // ---- push (N3) ----

    private void pushEnable(String id, JavaScriptReplyProxy reply) throws JSONException {
        if (!Push.supported(activity)) {
            ok(reply, id, Push.stateJson(activity));
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            pendingPushId = id;
            pendingPushReply = reply;
            Push.markAsked(activity);
            activity.notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS);
            return;
        }
        finishPushEnable(id, reply);
    }

    void onNotificationPermission(boolean granted) {
        JavaScriptReplyProxy reply = pendingPushReply;
        String id = pendingPushId;
        pendingPushReply = null;
        pendingPushId = null;
        if (reply == null) return;
        try {
            if (granted) finishPushEnable(id, reply);
            else ok(reply, id, Push.stateJson(activity));
        } catch (JSONException e) {
            fail(reply, id, e.getMessage());
        }
    }

    private void finishPushEnable(String id, JavaScriptReplyProxy reply) throws JSONException {
        if (!Push.notificationsAllowed(activity)) {
            ok(reply, id, Push.stateJson(activity));
            return;
        }
        Push.fetchToken(activity, token -> {
            Push.setOn(activity, true);
            try {
                ok(reply, id, Push.stateJson(activity));
            } catch (JSONException e) {
                fail(reply, id, e.getMessage());
            }
        }, err -> fail(reply, id, "token: " + err));
    }

    private void openNotificationSettings() {
        Intent i;
        if (Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.getPackageName()));
        }
        activity.startActivity(i);
    }

    // ---- Google sign-in (N1): ID token for the web client → Better Auth signIn.social({ idToken }) ----

    private void googleSignIn(String id, JavaScriptReplyProxy reply) {
        if (BuildConfig.GOOGLE_WEB_CLIENT_ID.isEmpty()) {
            fail(reply, id, "unsupported");
            return;
        }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(BuildConfig.GOOGLE_WEB_CLIENT_ID).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(activity).getCredentialAsync(activity, request, new CancellationSignal(),
                ContextCompat.getMainExecutor(activity),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        Credential c = response.getCredential();
                        if (c instanceof CustomCredential
                                && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(c.getData());
                                ok(reply, id, new JSONObject().put("idToken", g.getIdToken()));
                            } catch (Exception e) {
                                fail(reply, id, "bad_credential");
                            }
                        } else {
                            fail(reply, id, "unexpected_credential");
                        }
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        Log.w(TAG, "google sign-in: " + e.getType() + " " + e.getMessage());
                        fail(reply, id, e instanceof GetCredentialCancellationException ? "cancelled" : "failed");
                    }
                });
    }

    // ---- share / clipboard (navigator.share and clipboard.readText are missing or blocked in WebView) ----

    private void share(JSONObject args) {
        String text = args.optString("text");
        String url = args.optString("url");
        String body = url.isEmpty() ? text : (text.isEmpty() ? url : text + "\n" + url);
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, body);
        String title = args.optString("title");
        if (!title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        activity.startActivity(Intent.createChooser(send, activity.getString(R.string.shareTitle)));
    }

    private String clipboardRead() {
        ClipboardManager cm = activity.getSystemService(ClipboardManager.class);
        if (cm == null || !cm.hasPrimaryClip()) return "";
        ClipData clip = cm.getPrimaryClip();
        if (clip == null || clip.getItemCount() == 0) return "";
        CharSequence t = clip.getItemAt(0).coerceToText(activity);
        return t == null ? "" : t.toString();
    }

    private void clipboardWrite(String text) {
        ClipboardManager cm = activity.getSystemService(ClipboardManager.class);
        if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("SaqBol", text));
    }

    // ---- replies (must be posted on the UI thread) ----

    private void ok(JavaScriptReplyProxy reply, String id, Object result) {
        post(reply, id, true, result, null);
    }

    private void fail(JavaScriptReplyProxy reply, String id, String error) {
        post(reply, id, false, null, error);
    }

    private void post(JavaScriptReplyProxy reply, String id, boolean ok, @Nullable Object result, @Nullable String error) {
        activity.runOnUiThread(() -> {
            try {
                JSONObject msg = new JSONObject().put("id", id).put("ok", ok);
                if (ok) msg.put("result", result == null ? JSONObject.NULL : result);
                else msg.put("error", error);
                reply.postMessage(msg.toString());
            } catch (JSONException | IllegalStateException e) {
                Log.w(TAG, "reply failed: " + e.getMessage());
            }
        });
    }
}
