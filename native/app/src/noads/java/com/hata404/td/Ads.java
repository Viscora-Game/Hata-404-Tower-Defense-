package com.hata404.td;

/** Reklamsız paket: oyun 'none' görür ve reklam düğmesini hiç göstermez. */
final class Ads {
    Ads(MainActivity a) { }
    String state() { return "none"; }
    void show() { }
    void result(int req, int code) { }
}
