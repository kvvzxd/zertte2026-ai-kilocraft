package org.kilocraft.saqbol;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** Full-screen WebView over the live site (PITFALLS N2) with the native bits a WebView lacks. */
public class MainActivity extends ComponentActivity {
    static final String ORIGIN = "https://" + BuildConfig.HOST;
    private static final String TAG = "SaqBol";
    private static final int BACKGROUND = 0xFFF4FAFF;

    private WebView web;
    private NativeBridge bridge;
    private volatile boolean painted;
    /** Space the page must keep clear: camera cutout and the navigation bar. */
    private Insets safe = Insets.NONE;
    /** The URL that failed while offline; reloaded as soon as the network is back. */
    @Nullable private String offlineTarget;
    @Nullable private ConnectivityManager.NetworkCallback netCallback;

    final ActivityResultLauncher<String> notificationPermission =
            registerForActivityResult(new ActivityResultContracts.RequestPermission(),
                    granted -> bridge.onNotificationPermission(granted));

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        long started = SystemClock.uptimeMillis();
        // N8: keep the splash until the page paints (max 3 s), so there is no white flash.
        splash.setKeepOnScreenCondition(() -> !painted && SystemClock.uptimeMillis() - started < 3000);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        Notifications.ensureChannel(this);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BACKGROUND);
        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        hideSystemBars();

        // The status bar is hidden; the navigation bar stays (transparent) because a hidden one needs two
        // swipes and the first one scrolls the page. Cutout + navigation bar go to CSS (--native-inset-*)
        // so page backgrounds still reach the edges; the keyboard shrinks the view instead.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            v.setPadding(0, 0, 0, ime);
            safe = Insets.of(Math.max(cut.left, nav.left), cut.top, Math.max(cut.right, nav.right),
                    ime > 0 ? 0 : Math.max(cut.bottom, nav.bottom));
            pushInsets();
            return WindowInsetsCompat.CONSUMED;
        });

        configureWebView();
        bridge = new NativeBridge(this, web);
        bridge.install();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // N8: hardware Back walks the page history instead of closing the app.
                if (offlineTarget == null && web.canGoBack()) {
                    web.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            String target = urlFromIntent(getIntent());
            web.loadUrl(target != null ? target : ORIGIN + "/");
        }
        watchNetwork();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        // Android 12+ stretches the whole WebView at the scroll edges, which reads as "the screen moves".
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // fake call rings without an extra tap
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false); // target=_blank → shouldOverrideUrlLoading → external app
        s.setUserAgentString(s.getUserAgentString() + " SaqBolApp/" + BuildConfig.VERSION_NAME);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, false);

        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debuggable);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (isOurs(u)) return false;
                if (!request.isForMainFrame()) return false;
                openExternal(u);
                return true;
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                painted = true;
                pushInsets();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                painted = true;
                pushInsets();
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame() && isOurs(request.getUrl())) showOffline(request.getUrl().toString());
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                recreate();
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.d(TAG + "Web", m.messageLevel() + " " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
    }

    static boolean isOurs(@Nullable Uri u) {
        return u != null && "https".equals(u.getScheme()) && BuildConfig.HOST.equals(u.getHost());
    }

    /** Builds the URL to open for a launcher, share, link or notification intent; null = keep the current page. */
    @Nullable
    private static String urlFromIntent(@Nullable Intent intent) {
        if (intent == null) return null;
        if (Intent.ACTION_SEND.equals(intent.getAction()) && "text/plain".equals(intent.getType())) {
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            StringBuilder url = new StringBuilder(ORIGIN).append("/check?text=").append(Uri.encode(text == null ? "" : text.toString()));
            if (subject != null && !subject.isEmpty()) url.append("&title=").append(Uri.encode(subject));
            return url.toString();
        }
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && isOurs(data)) return data.toString();
        return null;
    }

    @Override
    protected void onNewIntent(@NonNull Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String target = urlFromIntent(intent);
        if (target != null) web.loadUrl(target);
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.statusBars());
        c.show(WindowInsetsCompat.Type.navigationBars());
        c.setAppearanceLightNavigationBars(true); // dark buttons/pill on the light app background
        c.setAppearanceLightStatusBars(true);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void pushInsets() {
        if (web == null) return;
        float d = getResources().getDisplayMetrics().density;
        String js = String.format(Locale.ROOT,
                "(function(s){s.setProperty('--native-inset-top','%.1fpx');s.setProperty('--native-inset-bottom','%.1fpx');"
                        + "s.setProperty('--native-inset-left','%.1fpx');s.setProperty('--native-inset-right','%.1fpx');})"
                        + "(document.documentElement.style)",
                safe.top / d, safe.bottom / d, safe.left / d, safe.right / d);
        web.evaluateJavascript(js, null);
    }

    void openExternal(Uri u) {
        String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
        switch (scheme) {
            case "http": case "https": case "tel": case "mailto": case "sms": case "smsto": case "geo":
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException e) {
                    Log.w(TAG, "no app for " + scheme);
                }
                break;
            default:
                Log.w(TAG, "blocked scheme " + scheme); // intent:, javascript:, file: … never leave the app
        }
    }

    private void showOffline(String failedUrl) {
        offlineTarget = failedUrl;
        painted = true;
        String html = readAsset("offline.html").replace("{{RETRY}}", failedUrl.replace("\"", "%22"));
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    private void watchNetwork() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm == null) return;
        netCallback = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(@NonNull Network network) {
                runOnUiThread(() -> {
                    if (offlineTarget != null) {
                        String t = offlineTarget;
                        offlineTarget = null;
                        web.loadUrl(t);
                    }
                });
            }
        };
        cm.registerDefaultNetworkCallback(netCallback);
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) {
            return "<p>Offline</p>";
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onDestroy() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        if (cm != null && netCallback != null) cm.unregisterNetworkCallback(netCallback);
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
