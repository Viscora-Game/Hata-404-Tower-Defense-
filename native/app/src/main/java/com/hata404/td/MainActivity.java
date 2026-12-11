package com.hata404.td;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Oyunun tek penceresi. Sayfa, sitenin adresiyle açılır ama ilk açılışta dosyalar paketin içinden (assets/www) gelir:
 * internet gerekmez. Oyunun servis çalışanı kurulunca sonraki açılışlarda sitedeki güncel sürümü o yönetir.
 * Deneme paketinde servis çalışanı kapalıdır; hep paketteki oyun çalışır.
 */
public class MainActivity extends Activity {
    private WebView web;
    private Ads ads;

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Oyun 60 kareye göre ayarlı: 90-120 Hz ekranda kare hızı dalgalanmasın, pil boşa gitmesin
        WindowManager.LayoutParams hz = getWindow().getAttributes();
        Display scr = getWindowManager().getDefaultDisplay();
        Display.Mode cur = scr.getMode();
        for (Display.Mode m : scr.getSupportedModes())
            if (Math.round(m.getRefreshRate()) == 60 && m.getPhysicalWidth() == cur.getPhysicalWidth()
                    && m.getPhysicalHeight() == cur.getPhysicalHeight()) hz.preferredDisplayModeId = m.getModeId();
        getWindow().setAttributes(hz);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (BuildConfig.TRIAL) blockWorker();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher()
                .registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        ads = new Ads(this);
        open();
    }

    // Servis çalışanının istekleri WebViewClient'a uğramaz; deneme paketinde kurulmasını burada engelle
    private void blockWorker() {
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return missing(); }
        });
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(6, 20, 13));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        if (BuildConfig.TRIAL) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(), "HataNative");
        setContentView(web);
        hideBars();
        web.loadUrl(BuildConfig.SITE);
    }

    // ------------------ tam ekran ------------------
    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    // ------------------ yaşam döngüsü ------------------
    @Override
    protected void onPause() {
        // visibilitychange tetiklenir: savaş durur, ses kısılır
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        hideBars();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    // Geri tuşu önce oyuna sorulur (açık ekranı kapatır ya da savaşı duraklatır); ana ekrandaysa uygulama arkaya alınır
    // Android 13+: onBackPressed artık çağrılmaz (targetSdk 36), onCreate'te kaydedilen geri çağrısı kullanılır
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); }

    private void back() {
        web.evaluateJavascript("!!(window.H404&&H404.nativeBack&&H404.nativeBack())",
                r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int req, int code, Intent data) {
        super.onActivityResult(req, code, data);
        ads.result(req, code);
    }

    void js(String code) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    // ------------------ dosyalar ve bağlantılar ------------------
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "text/javascript"); MIME.put("css", "text/css");
        MIME.put("png", "image/png"); MIME.put("svg", "image/svg+xml"); MIME.put("ico", "image/x-icon");
        MIME.put("webmanifest", "application/manifest+json");
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (!u.startsWith(BuildConfig.SITE) || !"GET".equals(r.getMethod())) return null;
            String p = r.getUrl().getPath().substring(Uri.parse(BuildConfig.SITE).getPath().length());
            if (p.isEmpty()) p = "index.html";
            if (p.equals("sw.js")) return null;
            if (p.contains("..")) return null;
            int dot = p.lastIndexOf('.');
            String mime = MIME.get(dot < 0 ? "" : p.substring(dot + 1));
            if (mime == null) return null;
            try {
                WebResourceResponse res = new WebResourceResponse(mime,
                        mime.startsWith("image") ? null : "utf-8", getAssets().open("www/" + p));
                Map<String, String> h = new HashMap<>();
                // Paketteki dosya WebView önbelleğinde kalmasın: servis çalışanı sonra siteden tazesini alır
                h.put("Cache-Control", "no-store");
                res.setResponseHeaders(h);
                return res;
            } catch (IOException e) {
                return null;
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (u.equals(BuildConfig.SITE) || u.startsWith(BuildConfig.SITE + "?")) return false;
            // Gizlilik sayfası, e-posta vb. dışarıda açılır
            try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException ignored) { }
            return true;
        }

        // Android bellek için çizim sürecini kapatırsa uygulama çökmesin: pencere yeniden kurulur, kayıt durur
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            v.destroy();
            open();
            return true;
        }
    }

    // ------------------ oyunun çağırdığı köprü ------------------
    private final class Bridge {
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        // Savaş sürerken ekran kararmasın
        @JavascriptInterface public void keepOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        // Ödüllü reklam: 'none' bu pakette reklam yok · 'wait' yükleniyor · 'ready' gösterilebilir
        @JavascriptInterface public String adState() { return ads.state(); }
        // Sonuç H404.onAd(true|false) ile döner
        @JavascriptInterface public void showAd() { runOnUiThread(ads::show); }
    }
}
