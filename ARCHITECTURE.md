# HATA 404 · Tower Defense — Mimari Kılavuz

Derleme aracı (`npm` / bundler) gerektirmeden hem yerel sunucu/önizleme panellerinde (`http://`) hem de doğrudan çift tıklamayla (`file://`) ve gömülü önizleme çerçevelerinde sorunsuz çalışacak şekilde katmanlı modüler yapıya ayrılmıştır.

Tüm modüller tek global kök (`window.H404`) altında toplanır ve katman sırasıyla yüklenir:

`data` → `core` → `render` → `ui` → `input` → `main`

## Klasör Yapısı

```text
index.html                  — Yalnızca semantik HTML iskeleti ve katmanlı script/CSS bağlantıları
manifest.webmanifest        — PWA / Play Store (TWA) bildirimi: tam ekran, yatay, simgeler
sw.js                       — Servis çalışanı: çevrimdışı önbellek (sürüm: `node tools/release.js`)
privacy.html                — Herkese açık gizlilik politikası (Play Console URL'si)
PLAY_STORE.md               — Mağazaya çıkış adımları
icons/                      — icon.svg (kodla çizilmiş kaynak) ve ondan üretilen PNG simgeler
store/                      — Mağaza görselleri (512 simge, 1024×500 öne çıkan görsel)
styles/
  tokens.css                — Tema değişkenleri, reset, mekanik tuş (.key), LED, 7-segment, LCD, PCB kartı
  hud.css                   — Sol/sağ oyun rayları, savunma slotları, bilgi şeridi, toast, kaldır menüsü
  screens.css               — Ana ekran, bölümler, brifing, yetenek ağacı, yazıcı/terminal sonuç, responsive
  settings.css              — CMOS ayar ekranı: fosfor monitör, DIP anahtarları
src/
  namespace.js              — window.H404 kök nesnesi, paylaşılan yardımcılar ($, d2, fmtTime, esc) ve state
  i18n.js                   — Dil algılama (kayıttaki tercih → cihaz dili; tr* → TR, diğerleri → EN), L() çeviri işlevi, LOC
  lang/
    en-ui.js                — İngilizce arayüz sözlüğü (anahtar = Türkçe metin) ve index.html sabit metin çevirisi
    en-data.js              — Dil EN ise düşman, savunma, yetenek ağacı, parça ve bölüm adlarını İngilizceye çevirir
  data/
    enemies.js              — Düşman istatistikleri (ENEMY), dönüş hızları (SPIN), brifing özetleri & sızıntı ipuçları
    defenses.js             — Savunma tanımları (DEF), 9 kademeli yetenek ağacı (TREE), bellek ağacı (MEM_*), Bayt fiyatları ve RAM sabitleri, maliyet & OC sabitleri
    stages.js               — Harita üreticileri (latticeMap, genMap), donanım parçaları, HP_MUL ve 33 bölüm (11 parça × 3) + Tezgâh (sonsuz mod)
  core/
    save.js                 — localStorage kaydı (antivirus-savunmasi-v3), kilit kontrolleri, dstats / sysStats / statList
    map.js                  — Harita grafı ve Dijkstra uzaklık hesabı (buildMap, chooseNext, nearestEdge)
    audio.js                — Prosedürel WebAudio ses sentezleyici (Snd, SFX, buzz)
    view.js                 — 1600×900 dünya kamerası, DPR ölçekleme ve koordinat dönüşümleri
    simulation.js           — Oyun döngüsü mantığı: dalga üretimi, yerleştirme, hız aşırtma, çatışma, fizik, bölüm sonu
  render/
    primitives.js           — Renk/vektör çizim yardımcıları, prosedürel PCB dokusu, 7-segment gösterge motoru
    units.js                — Savunma çizimleri, düşman sprite önbelleği ve gerçekçi donanım kartları (drawHW)
    skillIcons.js           — Yetenek ağacı özgün simge haritası (SKILL_ICON_MAP) ve 64+ teknik düğüm simgesi
    board.js                — Bölüm devre kartı (PCB) arka plan ve port üreticisi (önbellekli)
    scene.js                — Ana oyun sahnesi çizimi (veri akışı, çekirdek, savunmalar, düşmanlar, mermi/efektler)
  ui/
    icons.js                — Arayüz SVG simgeleri
    hud.js                  — Sol ray 7-segment HUD kanvası, sağ ray slotları, LCD bilgi şeridi, toast ve popover
    mobo.js                 — Etkileşimli anakart haritası (45° veri yolları, genişleme yuvaları, sağ alt-bölüm paneli)
    screens.js              — Ekran yöneticisi, ana işlemci ekranı ve haritalı brifing
    upgrades.js             — Yetenek ağacı arayüzü, PCB bağlantı çizgileri ve canlı birim önizlemesi
    result.js               — Zafer yazıcı raporu (renderWin) ve CRT çekirdek hatası terminali (renderLose)
    settings.js             — Ayarlar (ses, titreşim, sarsıntı, tam ekran), veri sıfırlama, gizlilik, hakkında; VERSION
  input.js                  — Fare/dokunmatik harita kontrolleri, klavye kısayolları, tam ekran ve pencere olayları
  main.js                   — Sprite ön-hazırlama, ana ekrana giriş ve requestAnimationFrame döngüsü
```

## Yeni Donanım Parçası veya Kart Ekleme (Ölçeklenme)

1. **Taslak parça eklemek (`PLANNED_PARTS`):** Yeni bir parçayı önce `PLANNED_PARTS` dizisine (`planned:true`, `plannedStages`, `desc`) ekleyip anakartta "taslak" olarak gösterebilirsiniz; çizimi `drawHW` içine eklenir. Oynanabilir yapmak için `PART_META`'ya taşıyıp `tint`, `map` alanlarını verin ve `STAGES` dizisine alt bölümlerini yazın. Önceki 5 taslak (`sound`, `bios`, `psu`, `router`, `raid`) bu şekilde 7-1…11-3 bölümleri olarak oyuna alındı; dizi şu an boş.
   - Her yeni parça bir tehdit tanıtır: `echo` (Yankı), `bootkit` (zırh), `surge` (hız patlaması), `ddos` (sürü), `replica` (kopyalanma); son patron `zeroday`. Davranışları `ENEMY` bayraklarıyla (`echo`, `armor`, `dash`, `swarm`, `clone`, `phase`) `simulation.js` içinde işlenir.
   - Yeni savunmalar: `cool` (Sıvı Soğutma, alan yavaşlatma), `rail` (Manyetik Ray, zırh delici hat atışı), `rollback` (Sistem Geri Yükleme, geri itme). Sağ raf 3 sütundur.
   - Yetenek ağacı 9 kademedir; 8. kademe Seçim IV (`f4`), 9. kademe Sürüm 6'dır ve `TIER_GATE` ile 7-3 / 9-3 geçilince açılır.
   - Telefonda (yükseklik ≤ 430 px) ağaç iki sayfaya bölünür: kademe 1–5 ve 5–9. Yan tuşla ya da ağaçta yatay kaydırarak geçilir; sayfa hiç kaymaz, sağdaki kart kendi içinde kayar.
   - Dokunmatikte birim parmağın tam altına kurulur; nokta geçersizse `snapSpot` en yakın uygun yeri (≈34 px içinde) arar.
   - Hazırlıkta Duraklat → Yetenek ağacı açılabilir; dönüşte `sim.refreshPrep()` bölümü yeni değerlerle yeniden kurar ve oyuncunun savunmalarını aynı yerlere koyar.
   - `G.dmgBy`: `hurt()` o an işlenen savunma türünü (`by`) bilir ve verdiği gerçek hasarı toplar; Kum Havuzu yakaladığı tehdidin kalan canını alır. Sonuç raporlarındaki 'en etkili savunma' satırı buradan gelir.
   - Hız aşırtma ipucu: `save.ocUses < 3` iken savaşta bir savunmanın çevresinde 'DOKUN/TIKLA' halkası çizilir (`scene.drawOcTip`).
   - Can-bağımsız etkiler sınırlandırılmıştır: tüm sersemletmeler `stunE()` üzerinden geçer (bittikten sonra kısa bağışıklık, kalıcı kilit yok); Kum Havuzu yalnızca canı `hold × hasar çarpanı` altındaki tehditleri yakalar. Yeni bir anında öldürme / sersemletme etkisi eklerken bu kurala uyun, yoksa `HP_MUL` dengelemesi işe yaramaz.
   - `HP_MUL` değerleri, oyuncunun her bölüme gelişte biriktirdiği puana göre botla dengelenmiştir; bölüm eklerken aynı yöntemle yeniden dengeleyin.
2. **Yeni kart / bölge eklemek:** `BOARDS` dizisine yeni bir kart (`id`, `code`, `name`, `rev`, `chip`, `colors`, `zones`, `emptySlots`) ekleyin ve yeni parçaları `board:'...'` ile bağlayın. Üstteki kart seçim sekmeleri (`#moboTabs`) otomatik güncellenir; ekran hiçbir zaman sıkışmaz.

## Dil Desteği (TR / EN)

- Oyun cihaz/tarayıcı dilini algılar: Türkçe ise TR, diğer tüm dillerde EN. Oyuncu Ayarlar → Sistem → Dil ile değiştirebilir (`save.lang`). Değişim sayfa yeniden yüklenmeden uygulanır: veri çevirileri yama olarak saklanır, dile bağlı önbellekler `H404.onLang()` kancasıyla temizlenir.
- Kodda metinler Türkçe yazılır ve `L('Türkçe metin', { değişken })` ile sarılır; İngilizce karşılık `src/lang/en-ui.js` sözlüğüne aynı anahtarla eklenir. Sözlükte olmayan metin Türkçe görünür.
- Veri metinleri (düşman/savunma adları, ağaç düğümleri, bölüm alt başlıkları) `src/lang/en-data.js` içinde çevrilir. Yeni düşman, savunma, düğüm veya bölüm eklerken oraya da İngilizcesini yazın.
- Sayı ve tarih biçimi için `util.loc()` / `util.num()`, büyük harfe çevirmek için `util.up()` kullanın (`'tr-TR'` sabit yazmayın).

## Durum Yönetimi Kuralı

Değişken çalışma zamanı referansları (`state.save`, `state.G`, `state.clock`, `state.menuBg`, `state.resToken`, `state.heroDraw`, `state.homeDraw`) her zaman `H404.state` üzerinden okunur ve yazılır. Modüller bu değerleri açılışta ilkel değer olarak kopyalamaz.
