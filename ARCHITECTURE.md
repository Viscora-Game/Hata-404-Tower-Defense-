# HATA 404 · Tower Defense — Mimari Kılavuz

Derleme aracı (`npm` / bundler) gerektirmeden hem yerel sunucu/önizleme panellerinde (`http://`) hem de doğrudan çift tıklamayla (`file://`) ve gömülü önizleme çerçevelerinde sorunsuz çalışacak şekilde katmanlı modüler yapıya ayrılmıştır.

Tüm modüller tek global kök (`window.H404`) altında toplanır ve katman sırasıyla yüklenir:

`data` → `core` → `render` → `ui` → `input` → `main`

## Klasör Yapısı

```text
index.html                  — Yalnızca semantik HTML iskeleti ve katmanlı script/CSS bağlantıları
styles/
  tokens.css                — Tema değişkenleri, reset, mekanik tuş (.key), LED, 7-segment, LCD, PCB kartı
  hud.css                   — Sol/sağ oyun rayları, savunma slotları, bilgi şeridi, toast, kaldır menüsü
  screens.css               — Ana ekran, bölümler, brifing, yetenek ağacı, yazıcı/terminal sonuç, responsive
src/
  namespace.js              — window.H404 kök nesnesi, paylaşılan yardımcılar ($, d2, fmtTime, esc) ve state
  data/
    enemies.js              — Düşman istatistikleri (ENEMY), dönüş hızları (SPIN), brifing özetleri & sızıntı ipuçları
    defenses.js             — Savunma tanımları (DEF), 7 kademeli yetenek ağacı (TREE), maliyet & OC sabitleri
    stages.js               — Harita üreticileri (latticeMap, genMap), donanım parçaları, HP_MUL ve 18 bölüm
  core/
    save.js                 — localStorage kaydı (antivirus-savunmasi-v3), kilit kontrolleri, dstats / sysStats / statList
    map.js                  — Harita grafı ve Dijkstra uzaklık hesabı (buildMap, chooseNext, nearestEdge)
    audio.js                — Prosedürel WebAudio ses sentezleyici (Snd, SFX, buzz)
    view.js                 — 1600×900 dünya kamerası, DPR ölçekleme ve koordinat dönüşümleri
    simulation.js           — Oyun döngüsü mantığı: dalga üretimi, yerleştirme, hız aşırtma, çatışma, fizik, bölüm sonu
  render/
    primitives.js           — Renk/vektör çizim yardımcıları, prosedürel PCB dokusu, 7-segment gösterge motoru
    units.js                — Savunma çizimleri, ağaç düğüm simgeleri, düşman sprite önbelleği ve donanım kartları
    board.js                — Bölüm devre kartı (PCB) arka plan ve port üreticisi (önbellekli)
    scene.js                — Ana oyun sahnesi çizimi (veri akışı, çekirdek, savunmalar, düşmanlar, mermi/efektler)
  ui/
    icons.js                — Arayüz SVG simgeleri
    hud.js                  — Sol ray 7-segment HUD kanvası, sağ ray slotları, LCD bilgi şeridi, toast ve popover
    mobo.js                 — Etkileşimli anakart haritası (45° veri yolları, genişleme yuvaları, sağ alt-bölüm paneli)
    screens.js              — Ekran yöneticisi, ana işlemci ekranı ve haritalı brifing
    upgrades.js             — Yetenek ağacı arayüzü, PCB bağlantı çizgileri ve canlı birim önizlemesi
    result.js               — Zafer yazıcı raporu (renderWin) ve CRT çekirdek hatası terminali (renderLose)
  input.js                  — Fare/dokunmatik harita kontrolleri, klavye kısayolları, tam ekran ve pencere olayları
  main.js                   — Sprite ön-hazırlama, ana ekrana giriş ve requestAnimationFrame döngüsü
```

## Yeni Donanım Parçası veya Kart Ekleme (Ölçeklenme)

1. **Hazır taslak parçaları (`PLANNED_PARTS`) oyuna açmak:** `src/data/stages.js` içindeki `PLANNED_PARTS` dizisinde Claude'un tasarlaması için 5 taslak parça hazırdır (`sound`, `bios`, `psu`, `router`, `raid`) ve her birinin gerçekçi donanım çizimi `src/render/units.js` (`drawHW`) içinde mevcuttur. Bir taslağı oynanabilir yapmak için `PART_META` dizisine taşıyıp `tint`, `map` alanlarını eklemeniz ve `STAGES` dizisine alt bölümlerini tanımlamanız yeterlidir.
2. **Yeni kart / bölge eklemek:** `BOARDS` dizisine yeni bir kart (`id`, `code`, `name`, `rev`, `chip`, `colors`, `zones`, `emptySlots`) ekleyin ve yeni parçaları `board:'...'` ile bağlayın. Üstteki kart seçim sekmeleri (`#moboTabs`) otomatik güncellenir; ekran hiçbir zaman sıkışmaz.

## Durum Yönetimi Kuralı

Değişken çalışma zamanı referansları (`state.save`, `state.G`, `state.clock`, `state.menuBg`, `state.resToken`, `state.heroDraw`, `state.homeDraw`) her zaman `H404.state` üzerinden okunur ve yazılır. Modüller bu değerleri açılışta ilkel değer olarak kopyalamaz.
