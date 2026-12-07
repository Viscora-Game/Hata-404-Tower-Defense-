/* =====================================================================
 *  İNGİLİZCE ARAYÜZ SÖZLÜĞÜ
 *  Anahtar: koddaki Türkçe metin · Değer: İngilizce karşılığı.
 *  {x} yer tutucuları L(metin, { x }) ile doldurulur.
 *  Dil 'en' ise index.html'deki sabit metinler de buradan çevrilir.
 * ===================================================================== */
((H404) => {
  'use strict';

  Object.assign(H404.EN, {
    /* --- genel tuşlar --- */
    'Ses':'Sound', 'Ses kapalı':'Muted', 'Ayarlar':'Settings', 'Tam ekran':'Fullscreen', 'Tam ekrandan çık':'Exit fullscreen',
    'Oyna':'Play', 'Devam':'Continue', 'Tekrar oyna':'Play again', 'Bölümler':'Stages', 'Ağaç':'Tree', 'Geri':'Back',
    'Başlat':'Start', 'Tarama':'Scan', 'Tekrar':'Replay', 'Yeniden dene':'Try again', 'Ana ekran':'Home',
    'Yetenek ağacı':'Skill tree', 'Sıfırla':'Reset', 'Kilitli':'Locked', 'Bilgi':'Info', 'Kapat':'Close', '%{p}':'{p}%',
    'Tüm ilerleme ve puanlar silinsin mi?':'Delete all progress and points?',
    'Bu sayfada tam ekran açılamıyor.':'Fullscreen is not available on this page.',

    /* --- yerleştirme / savaş --- */
    'Hak kalmadı':'No slots left', 'Kanalın içine kur':'Place inside the channel', 'Kavşağa çok yakın':'Too close to a junction',
    'Başka bir kanal birimine yakın':'Too close to another channel unit', 'Alan dışı':'Out of bounds',
    'Yolun üstüne kurulamaz':'Cannot build on the path', 'Çok yakın':'Too close', 'Port/çekirdeğe yakın':'Too close to a port/core',
    '{n}: {c} bölümünü geçince açılır.':'{n}: unlocks after clearing stage {c}.',
    '{n}: hakkın doldu. Yetenek ağacında Sürüm 3 +1 hak verir.':'{n}: no slots left. Version 3 in the skill tree gives +1 slot.',
    'Önce en az bir savunma yerleştir.':'Place at least one defense first.',
    'Yankı: yok edilince bir kez yarı canla geri döner.':'Echo: returns once with half health after being destroyed.',
    'Bootkit: zırhlı. Zayıf vuruşlar az işler; Manyetik Ray zırhı deler.':'Bootkit: armored. Weak hits barely work; the Railgun pierces armor.',
    'Aşırı gerilim: ara ara ani hız patlaması yapar.':'Power Surge: bursts forward with sudden speed now and then.',
    'DDoS: beşli sıkışık sürüler. Alan hasarı kullan.':'DDoS: tight swarms of five. Use area damage.',
    'Kopyalayıcı: çabuk öldürülmezse kendini çoğaltır.':'Replicator: copies itself unless killed quickly.',
    'Casus yazılım: görünmez. Sezgisel Analiz ya da Tam Tarama ile ortaya çıkar.':'Spyware: invisible. Revealed by Heuristic Analysis or Full Scan.',
    'Bot ağı: yok edilince 3 küçük bota bölünür.':'Botnet: splits into 3 little bots when destroyed.',
    'Truva atı: yavaş ama dayanıklı.':'Trojan Horse: slow but tough.',
    'Rootkit: önce kalkanı kırılmalı. Kalkanı varken yavaşlamaz.':'Rootkit: break its shield first. It cannot be slowed while shielded.',
    'Kripto madenci: çevresindeki tehditleri onarır. Önce onu vur.':'Crypto Miner: repairs nearby threats. Take it out first.',
    'Mantık bombası: yok edildiği yerde yakındaki savunmaları 2 sn bozar. Uzakta patlat.':'Logic Bomb: jams nearby defenses for 2 s where it dies. Pop it far away.',
    'Komuta sunucusu geldi: ilerlerken sürekli bot üretir.':'Command Server incoming: keeps spawning bots as it moves.',
    'Fidye yazılımı geldi. Çekirdeğe ulaşırsa 25 bütünlük götürür.':'Ransomware incoming. Takes 25 integrity if it reaches the core.',
    'SIFIRINCI GÜN geldi: zırhlı, evre değiştirdikçe kalkanlanır ve yakındaki savunmaları bozar.':'ZERO-DAY incoming: armored, shields up at each phase and jams nearby defenses.',
    'Sıfırıncı Gün evre {p}: kalkan açıldı, yakındaki savunmalar bozuldu.':'Zero-Day phase {p}: shield up, nearby defenses jammed.',
    'Güvenlik duvarı çöktü, 8 sn sonra onarılacak.':'Firewall collapsed, it will be repaired in 8 s.',
    'Bir güvenlik duvarı aşındı ve çöktü.':'A firewall wore down and collapsed.',

    /* --- HUD --- */
    '<div>Sağdan savunma seç, haritaya dokunarak yerleştir. Hazır olunca <b>Başlat</b>.</div>':'<div>Pick a defense on the right, tap the map to place it. When ready, press <b>Start</b>.</div>',
    '<div>Bir savunmaya <b>dokun: hız aşırt</b> — {s} sn boyunca hızlanır, sonra kısa süre ısınır.</div>':'<div><b>Tap a defense to overclock</b> — it speeds up for {s} s, then overheats briefly.</div>',
    'BÜTÜNLÜK':'CORE', 'KALAN':'LEFT', 'DALGA':'WAVE', 'SÜRE':'TIME',
    'Stres Testi':'Stress Test', 'Sonsuz dalga · sistem dayanıklılık testi':'Endless waves · system stress benchmark',
    'Stres Testi · Dalga {w}':'Stress Test · Wave {w}',
    'Stres Testi: 6-3 İşlemci temizlenince açılır.':'Stress Test: unlocks after clearing 6-3 Processor.',
    'STRES TESTİ RAPORU':'STRESS TEST REPORT', 'YENİ REKOR':'NEW RECORD', 'TEST BİTTİ':'TEST ENDED', 'REKOR':'RECORD',

    /* --- istatistikler --- */
    'Bütünlük':'Integrity', 'Şarj':'Charges', 'Aşırtma':'Overclock', 'Bekleme':'Cooldown', 'Yavaşlatma':'Slow', 'Yakma':'Burn',
    'Dayanıklılık':'Durability', 'Tutma':'Hold', 'Kapasite':'Capacity', 'İşlem':'Process', 'Soğutma':'Cooling', 'Alan':'Area',
    'İtme':'Push', 'Hedef':'Targets', 'Menzil':'Range', 'Hız':'Speed', 'Destek':'Boost', 'Hasar':'Damage', 'Ajan':'Agents',
    'Yarıçap':'Radius', 'Sıçrama':'Bounces', 'Hak':'Slots',

    /* --- ana ekran / brifing --- */
    'ÇEKİRDEK':'CORE', 'Tehdit':'Threats', 'Süre':'Time', 'Giriş portu':'Entry ports', 'Patron':'Bosses', 'yok':'none',
    'En iyi':'Best', 'Tehditler':'Threats',

    /* --- anakart haritası --- */
    'TEMİZ':'CLEAN', 'AKTİF':'ACTIVE', 'DOKUN':'TAP', 'TIKLA':'CLICK', 'KİLİTLİ':'LOCKED', 'TASLAK':'DRAFT', 'BOŞ YUVA':'EMPTY SLOT', 'PARÇA':'PART',
    '{d}/{t} temiz':'{d}/{t} clean', 'Alt Bölümler':'Sub-stages', '{n} tehdit':'{n} threats', '{n} patron':'{n} bosses',
    'SIRADAKİ':'NEXT', 'AÇIK':'OPEN', '{n} temizlenince açılır.':'Unlocks when {n} is cleared.',
    'ANTIVIRUS-SAVUNMA':'ANTIVIRUS-DEFENSE', '3V LİTYUM':'3V LITHIUM',

    /* --- sonuç ekranları --- */
    'BÖLÜM':'STAGE', 'TARİH':'DATE', 'TEMİZLENEN':'CLEANED', 'KAZANILAN':'EARNED', 'TOPLAM':'TOTAL', 'SAVUNMA':'DEFENSE',
    'TARAMA RAPORU':'SCAN REPORT', 'KUSURSUZ':'PERFECT', '*** ÇEKİRDEK HATASI ***':'*** CORE FAILURE ***',
    'bölüm ........ {c} {n}':'stage ........ {c} {n}',
    'süre ......... {t}  (%{p} ilerleme)':'time ......... {t}  ({p}% progress)',
    'temizlenen ... {k}':'cleaned ...... {k}',
    'en etkili .... {n} (%{p})':'top defense .. {n} ({p}%)', 'EN ETKİLİ':'TOP DEFENSE',
    '-- sızıntı dökümü --':'-- leak dump --',
    'kurtarılan puan: +{e}':'points recovered: +{e}',
    'Savunmaları girişlerin birleştiği noktalara topla.':'Group your defenses where the entrances merge.',
    '> öneri: {t}':'> tip: {t}',
    '> yetenek ağacında harcanabilir puan var.':'> you have points to spend in the skill tree.',
    '> yeniden başlatmaya hazır ':'> ready to reboot ',

    /* --- yetenek ağacı --- */
    'Sistem':'System', 'Çekirdek · Tam Tarama · hız aşırtma':'Core · Full Scan · overclock',
    '<b style="color:var(--text)">{c}</b> bölümünü geçince açılır.':'Unlocks after clearing <b style="color:var(--text)">{c}</b>.',
    'Bu savunmanın dalı, {c} bölümünü temizleyince açılır.':'This defense\'s branch unlocks when you clear {c}.',
    'SEÇİM':'CHOICE', 'KADEME':'TIER', '+1 HAK':'+1 SLOT', 'kapalı':'closed',
    'Seçim {n} · iki yoldan biri':'Choice {n} · one of two paths', 'Kademe {n}':'Tier {n}', 'Kademe {a}–{b}':'Tiers {a}–{b}',
    'Kurulunca değişim':'Change when installed', 'Tahmini değişim':'Estimated change',
    'Özel davranış yükseltmesi':'Special behavior upgrade', 'Diğer seçenek ⇄':'Other option ⇄', 'Kurulu':'Installed',
    'Diğer yol seçildi. Yukarıdan sıfırlayıp değiştirebilirsin.':'The other path was chosen. Reset above to change it.',
    'Bu seçim <b>{n}</b> yolunu kapatır. Değiştirmek için ağacı sıfırlaman gerekir.':'This choice closes the <b>{n}</b> path. You will need to reset the tree to change it.',
    'Onayla · {c} puan':'Confirm · {c} pts', 'Vazgeç':'Cancel',
    'Bu yolu seç · {c} puan':'Choose this path · {c} pts', 'Kur · {c} puan':'Install · {c} pts',
    '{c} puan eksik':'{c} pts short', '{n} {g} geçilince açılır · {c} P':'Unlocks after {n} {g} · {c} P',
    'Önce önceki kademe · {c} puan':'Previous tier first · {c} pts', 'VEYA':'OR',

    /* --- ayarlar --- */
    '7 Aralık 2026':'7 December 2026', 'Veri':'Data', 'Gizlilik':'Privacy', 'Hakkında':'About',
    'Uygulama modunda oyun zaten tam ekran.':'The game is already fullscreen in app mode.',
    'Tarayıcı çubuklarını gizler, ekranı yatay kilitler.':'Hides the browser bars and locks landscape.',
    'Bu tarayıcı desteklemiyor. iPhone\'da: Paylaş → <b>Ana Ekrana Ekle</b> ile tam ekran açılır.':'Not supported by this browser. On iPhone: Share → <b>Add to Home Screen</b> for fullscreen.',
    'YOK':'N/A', 'SİSTEM YAPILANDIRMASI':'SYSTEM CONFIGURATION', 'Dil':'Language',
    'Varsayılan: cihaz dili.':'Default: device language.',
    'Ses efektleri':'Sound effects', 'Kule, patlama ve arayüz sesleri.':'Tower, explosion and interface sounds.',
    'Arka plan ambiyansı':'Ambient synth', 'Kısık donanım nabzı; savaşta hafif hızlanır.':'Subtle hardware pulse; speeds up slightly in battle.',
    'Titreşim':'Vibration', 'Çekirdeğe hasar ve satın almada kısa titreşim.':'Short vibration on core damage and purchases.',
    'Ekran sarsıntısı':'Screen shake', 'Patron ve büyük patlamalarda kamera sarsılır.':'The camera shakes on bosses and big explosions.',
    'KAYIT BELLEĞİ (CMOS)':'SAVE MEMORY (CMOS)', 'Kayıt yeri':'Save location',
    'Yalnızca bu cihaz · yerel depolama':'This device only · local storage', 'YEREL':'LOCAL', 'İlerleme':'Progress',
    '{n} / {t} bölüm geçildi · {p} yama puanı':'{n} / {t} stages cleared · {p} patch points',
    'İlerlemeyi sıfırla':'Reset progress',
    'Bölümler, puanlar ve yetenek ağacı silinir. Ayarlar korunur. Geri alınamaz.':'Stages, points and the skill tree are erased. Settings are kept. Cannot be undone.',
    'GİZLİLİK POLİTİKASI':'PRIVACY POLICY', 'Tam metni ayrı sayfada aç ›':'Open the full text on a separate page ›',
    'SİSTEM BİLGİSİ':'SYSTEM INFO', 'Oyun':'Game', 'Stüdyo':'Studio', 'Geliştirici':'Developer', 'İletişim':'Contact',
    'Emin misin? Tekrar bas':'Sure? Press again', 'İlerleme sıfırlandı.':'Progress reset.',

    /* --- index.html sabit metinleri --- */
    'Savunma':'Defense', 'Temizle':'Clear', 'Kaldır':'Remove', 'Yama':'Patch', 'ANAKART':'MOTHERBOARD',
    'Parçaya dokun · alt bölümleri sağdan seç':'Tap a part · pick sub-stages on the right',
    'Ana kart':'Board', 'Sonraki':'Next', 'Duraklatıldı':'Paused',
    'Hazırlıktaysan yetenek ağacına bakmak için menüye dönebilirsin.':'During setup you can return to the menu to check the skill tree.',
    'Yetenek ağacına bakıp kurduğun düzene geri dönebilirsin.':'Check the skill tree and come back to your layout.',
    'Savaş sürerken yükseltme yapılamaz.':'Upgrades are locked during battle.',
    'Menü':'Menu', 'Baştan':'Restart', 'Ayarları':'Setup', 'Oynamak için telefonu yatay çevir.':'Turn your phone sideways to play.',
    'Hız (F)':'Speed (F)', 'Duraklat (Esc)':'Pause (Esc)',
    'Bilgisayarın içinde geçen kule savunma oyunu: antivirüs savunmalarıyla virüsleri çekirdeğe ulaşmadan durdur.':
      'A tower defense game set inside a computer: stop the viruses with antivirus defenses before they reach the core.',

    /* --- parça inceleme görünümü --- */
    'Anakart':'Motherboard', 'Bir parçaya dokun · içine yakınlaş':'Tap a part · zoom inside', '{n} · tasarım aşamasında':'{n} · in design', 'Sektör A':'Sector A', 'Sektör B':'Sector B', 'Sektör C':'Sector C', 'Test modu açık: tüm bölümler açıldı':'Test mode on: all stages unlocked', 'Test modu kapalı':'Test mode off', 'Bir işarete dokun · ayrıntılar sağda':'Tap a marker · details on the right',
    'USB Konnektörü':'USB Connector', 'Denetleyici Yonga':'Controller Chip', 'NAND Bellek':'NAND Memory',
    'Virüsün ilk temas noktası: enfeksiyon veri hatlarından içeri sızıyor.':'First point of contact: the infection seeps in through the data lines.',
    'Tüm trafiği yöneten beyin. Ele geçerse veri akışı bozulur.':'The brain routing all traffic. If it falls, the data flow is corrupted.',
    'Verilerin saklandığı hücreler. Burası düşerse sürücü kaybedilir.':'The cells where data lives. If this falls, the drive is lost.',
    'NAND Flaş Dizisi':'NAND Flash Array', 'DRAM Önbellek':'DRAM Cache', 'NVMe Denetleyici':'NVMe Controller',
    'Verinin yazıldığı flaş blokları. Virüs önce burada yuvalanıyor.':'The flash blocks where data is written. The virus nests here first.',
    'Hızlı önbellek katmanı. Bozulursa her okuma zehirlenir.':'The fast cache layer. If corrupted, every read gets poisoned.',
    'Tüm kanalları yöneten çok çekirdekli beyin. Son kale.':'The multi-core brain managing every channel. The last stronghold.',
  });

  // index.html'deki sabit metinler: metin düğümleri, title ve meta açıklaması.
  // Türkçe asılları bir kez toplanır; dil değişince bunlardan yeniden yazılır.
  const EN = H404.EN, items = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, t = n.nodeValue.trim();
    if (t && EN[t] != null) items.push({ get:() => n.nodeValue, put:v => { n.nodeValue = v; }, tr:n.nodeValue, en:n.nodeValue.replace(t, EN[t]) });
  }
  for (const el of document.querySelectorAll('[title]')) {
    if (EN[el.title] != null) items.push({ put:v => { el.title = v; }, tr:el.title, en:EN[el.title] });
  }
  const md = document.querySelector('meta[name="description"]');
  if (md && EN[md.content] != null) items.push({ put:v => { md.content = v; }, tr:md.content, en:EN[md.content] });

  H404.onLang(l => { for (const it of items) it.put(l === 'en' ? it.en : it.tr); });
})(window.H404);
