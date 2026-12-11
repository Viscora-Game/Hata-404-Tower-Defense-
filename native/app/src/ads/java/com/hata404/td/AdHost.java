package com.hata404.td;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.widget.TextView;

import androidx.annotation.NonNull;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * Ayrı işlemde (":ads") çalışan reklam penceresi: gereken ülkelerde izin ekranı → yükle → göster → sonucu oyuna bildir.
 * İş bitince işlem kapanır, oyunun belleğine ve hızına dokunmaz.
 */
public class AdHost extends Activity {
    static final int NO_AD = 2;
    private static final int TIMEOUT = 15_000;
    private static boolean suffix;

    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean started, earned, done;

    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        // İki işlem aynı WebView klasörünü kullanamaz
        if (Build.VERSION.SDK_INT >= 28 && !suffix) { suffix = true; WebView.setDataDirectorySuffix("ads"); }
        TextView t = new TextView(this);
        t.setText(getString(R.string.ad_wait));
        t.setTextColor(Color.rgb(230, 238, 224));
        t.setTextSize(16);
        t.setGravity(Gravity.CENTER);
        setContentView(t);
        if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null)
            getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());

        ConsentInformation ci = UserMessagingPlatform.getConsentInformation(this);
        h.postDelayed(() -> end(NO_AD), TIMEOUT);
        ci.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(),
                () -> {
                    // İzin ekranı açıkken oyuncu acele ettirilmez
                    if (ci.getConsentStatus() == ConsentInformation.ConsentStatus.REQUIRED) h.removeCallbacksAndMessages(null);
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, e -> go(ci));
                },
                e -> go(ci));
    }

    private void go(ConsentInformation ci) {
        if (started || done) return;
        if (!ci.canRequestAds()) { end(NO_AD); return; }
        started = true;
        h.removeCallbacksAndMessages(null);
        h.postDelayed(() -> end(NO_AD), TIMEOUT);
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
                .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G).build());
        new Thread(() -> MobileAds.initialize(getApplicationContext(), st -> runOnUiThread(this::load))).start();
    }

    private void load() {
        if (done) return;
        RewardedAd.load(this, BuildConfig.AD_UNIT, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdLoaded(@NonNull RewardedAd ad) { show(ad); }
            @Override public void onAdFailedToLoad(@NonNull LoadAdError e) { end(NO_AD); }
        });
    }

    private void show(RewardedAd ad) {
        if (done || isFinishing()) return;
        h.removeCallbacksAndMessages(null);
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdDismissedFullScreenContent() { end(earned ? RESULT_OK : RESULT_CANCELED); }
            @Override public void onAdFailedToShowFullScreenContent(@NonNull AdError e) { end(NO_AD); }
        });
        ad.show(this, item -> earned = true);
    }

    private void end(int code) {
        if (done) return;
        done = true;
        h.removeCallbacksAndMessages(null);
        setResult(code);
        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        h.removeCallbacksAndMessages(null);
        if (isFinishing()) h.postDelayed(() -> Process.killProcess(Process.myPid()), 1500);
    }
}
