# HATA 404 — kendi Android kabuğu

Oyunu Chrome/TWA olmadan, uygulamanın kendi WebView penceresinde tam ekran açar. Oyun kodu depodan kopyalanır (`copyGame`).

- `gradlew bundleRelease` → Play AAB'si (imzasız; imza kullanıcıda). `gradlew assembleTrial` → yan yana kurulan deneme (`com.hata404.td.dev`, test reklamlı).
- JDK 17, `ANDROID_HOME=~/.bubblewrap/android_sdk`.
- Release: ilk açılış paketteki dosyalarla; servis çalışanı kurulunca oyun sitedeki güncel sürümü alır. Kabuk değişmedikçe yeni AAB gerekmez.

## AdMob (1.2.0'da açılacak)
Deneme paketi yalnız Google'ın test kimliklerini kullanır; geliştirirken gerçek birimlerle reklam izlenmez.

| Ne | Kimlik |
|---|---|
| Uygulama | `ca-app-pub-5810332619798187~8674778818` |
| Ödüllü | `ca-app-pub-5810332619798187/3422452137` |
| Geçiş (kullanılmıyor) | `ca-app-pub-5810332619798187/7653661987` |
| Banner (kullanılmıyor) | `ca-app-pub-5810332619798187/4120456138` |

## Reklam neden ayrı işlemde?
Reklam kütüphanesi oyunla aynı işlemde yüklenince gizli WebView'leri oyunun çizimini yavaşlatıyor (Redmi Pad 2: 68 → 39 kare/sn,
24.4 ve 25.5 sürümlerinde aynı). Bu yüzden `AdHost` ve `AdActivity` `:ads` işleminde çalışır, iş bitince kapanır. Geri alma.
