package com.hata404.td;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;

/**
 * Ödüllü reklamın oyun tarafı. Reklam kütüphanesi bu işleme HİÇ yüklenmez: kendi gizli WebView'leri
 * oyunun çizimini yavaşlatıyordu (tablette 68 → 39 kare/sn). Her şey ayrı işlemdeki AdHost'ta olur.
 */
final class Ads {
    static final int REQ = 404;
    private final MainActivity act;

    Ads(MainActivity a) { act = a; }

    String state() {
        ConnectivityManager cm = (ConnectivityManager) act.getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkCapabilities c = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) ? "ready" : "wait";
    }

    @SuppressWarnings("deprecation")
    void show() { act.startActivityForResult(new Intent(act, AdHost.class), REQ); }

    void result(int req, int code) {
        if (req == REQ) act.js("H404.onAd&&H404.onAd(" + (code == Activity.RESULT_OK) + "," + (code == AdHost.NO_AD) + ")");
    }
}
