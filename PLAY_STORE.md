# Play Store'a Çıkış Rehberi

Oyun bir **PWA** (yüklenebilir web uygulaması) olarak hazır: `manifest.webmanifest`, simgeler, çevrimdışı çalışma (`sw.js`) ve gizlilik sayfası (`privacy.html`) projede var. Play Store'a, bu web sitesini saran bir Android paketi (**TWA**: Trusted Web Activity) olarak çıkar. Uygulama açıldığında adres çubuğu görünmez; oyun tam ekran ve yatay açılır.

## 1. Oyunu internete koy (GitHub Pages)

1. GitHub'da depoyu aç: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
2. Birkaç dakika sonra şu adresler açılmalı:
   - Oyun: `https://viscora-game.github.io/Hata-404-Tower-Defense-/`
   - Gizlilik: `https://viscora-game.github.io/Hata-404-Tower-Defense-/privacy.html` ← Play Console bu adresi ister.
3. Telefonda Chrome ile oyunu aç. Menüde **"Uygulamayı yükle"** çıkıyorsa PWA hazırdır.

## 2. Android paketi üret (PWABuilder)

1. <https://www.pwabuilder.com> → oyun adresini yapıştır → **Package For Stores → Android**.
2. Ayarlar:
   - **Package ID:** `com.cybercoreinteractive.hata404`. Sonradan değiştirilemez.
   - **App name:** `HATA 404 · Tower Defense`, **Launcher name:** `HATA 404`
   - **Display mode:** `fullscreen`, **Orientation:** `landscape`
   - **Signing key:** "Create new"
3. İndirilen zipte şunlar var:
   - `.aab` dosyası: Play'e yüklenecek paket.
   - **İmzalama anahtarı** (`signing.keystore` + şifreler): **Kaybetme ve GitHub'a koyma.** Güncellemeler aynı anahtarla imzalanmak zorunda.
   - `assetlinks.json`: bir sonraki adımda kullanılacak.

## 3. Alan adı doğrulaması (adres çubuğunu gizlemek için)

TWA, adres çubuğunu ancak site ile uygulamanın aynı sahibe ait olduğu doğrulanırsa gizler. Doğrulama dosyası alan adının **kök dizininde** olmalı. Proje sitesi bir alt klasörde olduğu için ayrı bir depo gerekir:

1. GitHub'da `Viscora-Game` altında **`viscora-game.github.io`** adlı yeni bir public depo oluştur.
2. İçine şunları ekle:
   - `.well-known/assetlinks.json`: PWABuilder'ın verdiği dosya.
   - `.nojekyll`: boş dosya. Bu olmadan GitHub, nokta ile başlayan klasörü yayımlamaz.
3. `https://viscora-game.github.io/.well-known/assetlinks.json` adresi açılıyorsa doğrulama tamamdır.
4. Play Console'da uygulamayı oluşturduktan sonra **Kurulum → Uygulama imzalama** sayfasındaki SHA-256 parmak izini de `assetlinks.json` içine ekle. Play, paketi kendi anahtarıyla yeniden imzalar.

## 4. Play Console

- **Geliştirici hesabı:** <https://play.google.com/console>, tek seferlik 25 USD.
  - Geliştirici adı: **CyberCore Interactive**
  - İletişim e-postası: **viscoragames@gmail.com** (mağazada herkese açık görünür)
  - Hesap sahibi: Hamza Eren KARKIN. Kimlik doğrulaması bu isimle yapılır.
- **Kişisel hesaplar için kural:** Yeni kişisel hesaplar üretime çıkmadan önce **en az 12 test kullanıcısıyla 14 gün kapalı test** yapmak zorunda. Kapalı test kanalı açıp arkadaşlarını ekle.
- **Mağaza kaydı** (`store/` klasöründe hazır):
  - Uygulama simgesi 512×512: `store/icon-512.png`
  - Öne çıkan görsel 1024×500: `store/feature-1024x500.png`
  - Telefon ekran görüntüleri: en az 2 adet, 16:9 yatay. Oyundan al: ana ekran, savaş, anakart haritası, yetenek ağacı.
  - Kısa açıklama (80 karakter): *Bilgisayarın içinde virüslere karşı kule savunması. Çekirdeği koru!*
- **Gizlilik politikası URL'si:** `…/privacy.html` adresi.
- **Veri güvenliği formu:**
  - "Uygulamanız kullanıcı verisi topluyor veya paylaşıyor mu?" → **Hayır**
  - Aktarım sırasında şifreleme → Evet (HTTPS)
  - Veri silme isteği → Gerek yok, veri toplanmıyor.
- **Reklamlar:** İçermiyor.
- **İçerik derecelendirmesi anketi:** Şiddet olarak yalnızca soyut/çizgi film tarzı virüs yok etme var. Kan, korku, kumar, kullanıcı etkileşimi ve konum paylaşımı yok. Muhtemel sonuç: **PEGI 3 / Herkes**.
- **Hedef kitle:** Ana kitleyi 13+ seçmek en kolayı. "Çocuklar" seçilirse Aileler politikası ek inceleme getirir.
- **Uygulama kategorisi:** Oyun → Strateji.

## 5. Güncelleme yayımlamak

- Oyun kodu web'den yüklendiği için çoğu güncelleme **yeni paket gerektirmez**. Değişikliği `main`'e gönder ve `sw.js` içindeki `VERSION` değerini artır, örneğin `h404-v1.0.1`. Oyuncular bir sonraki açılışta yeni sürümü alır.
- Yeni dosya eklersen `sw.js` içindeki `ASSETS` listesine de yaz.
- `src/ui/settings.js` içindeki `VERSION` değeri, oyundaki Ayarlar → Hakkında sekmesinde görünür.
- Simge, uygulama adı veya paket ayarı değişirse PWABuilder'da **aynı imzalama anahtarıyla** yeni `.aab` üret ve sürüm kodunu artırarak yükle.

## Alternatif: Tamamen çevrimdışı paket (Capacitor)

Oyunu bir web adresine bağlamak istemezsen [Capacitor](https://capacitorjs.com) ile tüm dosyalar APK'nın içine gömülebilir. Bu yolda Android Studio gerekir ve her güncellemede yeni paket yüklemek zorunlu olur. Kod tarafında değişiklik gerekmez: oyun derleme aracı kullanmadığı için klasör olduğu gibi `www/` olarak kopyalanır.
