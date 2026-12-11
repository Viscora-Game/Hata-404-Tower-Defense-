/* =====================================================================
 *  VERİ — SAVUNMA BİRİMLERİ, YETENEK AĞACI VE HIZ AŞIRTMA SABİTLERİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const DEF = {
    scan:    { key:'1', name:'Tarayıcı',            job:'Atış',        color:'#8fb3d9', place:'free',
               desc:'Menzilindeki, çekirdeğe en yakın tehdidi hızlı atışlarla vurur.', base:{ count:3, dmg:7,  range:150, rate:.35 } },
    hunt:    { key:'2', name:'Avcı Ajan',           job:'Avcı',        color:'#e6e1d3', place:'free',
               desc:'Ajanlar üssün çevresindeki tehditleri kovalayıp vurur.',        base:{ count:2, dmg:5,  range:210, rate:.45, agents:3, speed:190 } },
    wall:    { key:'3', name:'Güvenlik Duvarı',     job:'Yavaşlatıcı', color:'#d19a52', place:'channel',
               desc:'Kanalın içine kurulur. Geçenleri yavaşlatır ve yakar, zamanla aşınır.', base:{ count:2, dmg:8, slow:.65, hp:260 } },
    bomb:    { key:'4', name:'Karantina',           job:'Alan',        color:'#b48ead', place:'free', unlock:'usb2',
               desc:'En kalabalık noktaya karantina paketi fırlatır.',               base:{ count:1, dmg:30, range:200, rate:2, radius:55 } },
    heur:    { key:'5', name:'Sezgisel Analiz',     job:'Tespit',      color:'#e5c07b', place:'free', unlock:'usb3',
               desc:'Çevresindeki gizli tehditleri görünür kılar, uzaktan ağır vurur.', base:{ count:1, dmg:40, range:240, rate:1, reveal:200 } },
    zap:     { key:'6', name:'Kısa Devre',          job:'Zincir',      color:'#a3d9c9', place:'free', unlock:'ssd3',
               desc:'Elektrik atlaması tehditten tehdide sıçrar.',                    base:{ count:1, dmg:16, range:170, rate:1.1, bounces:5 } },
    sandbox: { key:'7', name:'Kum Havuzu',          job:'Tuzak',       color:'#b9d66a', place:'channel', unlock:'net3',
               desc:'Kanala kurulur. Üstünden geçen hafif tehditleri hapseder; yalnızca canı tutma sınırının altında olanları alır. Dolunca işler ve boşalır.', base:{ count:1, cap:5, reload:4, hold:250 } },
    boost:   { key:'8', name:'Güncelleme Sunucusu', job:'Destek',      color:'#ff9a76', place:'free', unlock:'gpu3',
               desc:'Çevresindeki savunmaların atış hızını artırır.',                 base:{ count:1, range:125, buff:.3 } },
    cool:     { key:'9', name:'Sıvı Soğutma',        job:'Soğutma',     color:'#7fd4ff', place:'free', unlock:'cpu3',
               desc:'Çevresindeki tüm tehditleri soğutur: yavaşlatır ve sürekli az hasar verir.', base:{ count:1, range:115, slow:.3, dmg:4 } },
    rail:     { key:'0', name:'Manyetik Ray',        job:'Delici',      color:'#e9e2ff', place:'free', unlock:'sound3',
               desc:'Yavaş dolar; en dayanıklı tehdide hattaki herkesi delen, zırhı yok sayan bir atış yapar.', base:{ count:1, dmg:70, range:400, rate:3.4 } },
    rollback: { key:'-', name:'Sistem Geri Yükleme', job:'Geri itme',   color:'#e59cff', place:'free', unlock:'bios3',
               desc:'Çekirdeğe en yakın tehditleri geldikleri yola geri sarar.', base:{ count:1, range:170, rate:5.5, push:100, targets:3 } },
  };

  // Yetenek ağacı: her dal 9 kademe; 2., 4., 6. ve 8. kademeler iki seçenekli çataldır.
  // Sürüm kademeleri sayısal artış sağlar, çatallar davranış değiştirir.
  const TREE = {
    scan: { mul:1, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'pierce', name:'Delici atış',   eff:'Her atış hedefin yakınındaki 2 tehdide de %60 hasarla sıçrar' },
        { ic:'twin',   name:'Çift namlu',    eff:'Aynı anda iki farklı hedefe ateş eder' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'mark',  name:'İşaretleme',    eff:'Vurulan tehdit 2 sn boyunca her kaynaktan %25 fazla hasar alır' },
        { ic:'snipe', name:'Keskin nişan',  eff:'+%60 menzil, menzildeki en dayanıklı hedefi seçer' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'rapid', name:'Aşırı hız',  eff:'%50 daha hızlı atış' },
        { ic:'heavy', name:'Ağır mermi', eff:'+%70 hasar, %15 daha yavaş atış' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    hunt: { mul:1.1, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'swarm', name:'Sürü',      eff:'+2 ajan, ajan başına %20 daha az hasar' },
        { ic:'heavy', name:'Ağır ajan', eff:'1 ajan eksik, ajanlar 2,2× hasar verir' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'prey',   name:'Büyük av',      eff:'Ağır tehditlere (Truva atı, bot ağı, rootkit, bootkit, patronlar) 2× hasar' },
        { ic:'patrol', name:'Geniş devriye', eff:'Ajanlar %50 hızlı, devriye alanı %30 geniş' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 devriye alanı' },
      [ { ic:'swarm',  name:'Yedek ajan', eff:'+1 ajan' },
        { ic:'patrol', name:'Çevik ajan', eff:'Ajanlar %40 daha sık vurur' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    wall: { mul:1, nodes:[
      { ic:'wallup', name:'Sürüm 2', eff:'+%25 yakma ve dayanıklılık' },
      [ { ic:'thick', name:'Kalın duvar', eff:'2× dayanıklılık' },
        { ic:'fire',  name:'Ateş duvarı', eff:'3× yakma hasarı' } ],
      { ic:'wallup', name:'Sürüm 3', eff:'+%25 yakma ve dayanıklılık · daha çok Bayt ve RAM' },
      [ { ic:'repair', name:'Kendini onarır', eff:'Çökünce 8 sn sonra %60 dayanıklılıkla yeniden kurulur' },
        { ic:'freeze', name:'Dondurucu',      eff:'Yavaşlatma %65 yerine %88' } ],
      { ic:'wallup', name:'Sürüm 4', eff:'+%40 yakma ve dayanıklılık' },
      [ { ic:'thick', name:'Çelik çekirdek', eff:'+%70 dayanıklılık' },
        { ic:'fire',  name:'Erime',          eff:'2× yakma hasarı' } ],
      { ic:'wallup', name:'Sürüm 5', eff:'+%50 yakma ve dayanıklılık · daha çok Bayt ve RAM' } ] },
    bomb: { mul:1.3, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'wide',    name:'Geniş paket',   eff:'+%50 patlama yarıçapı' },
        { ic:'cluster', name:'Parçalı paket', eff:'Patlama çevresine 3 küçük paket daha saçar' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'linger', name:'Kalıcı alan',   eff:'Patlama yeri 3 sn boyunca yakar ve yavaşlatır' },
        { ic:'rapid',  name:'Hızlı yükleme', eff:'2× atış hızı, %25 daha az hasar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'wide',  name:'Şok dalgası',  eff:'+%35 patlama yarıçapı' },
        { ic:'rapid', name:'Seri yükleme', eff:'%40 daha hızlı atış' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    heur: { mul:1.3, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'wideeye',  name:'Geniş tarama', eff:'+%50 açığa çıkarma alanı' },
        { ic:'sigbreak', name:'İmza kırıcı',  eff:'Gizli tehditlere 2,2× hasar' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'ray',   name:'Delici ışın', eff:'Işın hattındaki tüm tehditleri vurur' },
        { ic:'multi', name:'Çoklu hedef', eff:'Aynı anda 3 hedefe ışın atar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'wideeye', name:'Geniş görüş', eff:'+%30 menzil ve açığa çıkarma alanı' },
        { ic:'ray',     name:'Yoğun ışın',  eff:'+%70 hasar' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    zap: { mul:1.5, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'longchain', name:'Uzun zincir',   eff:'+4 sıçrama' },
        { ic:'surge',     name:'Aşırı gerilim', eff:'1,8× hasar, 2 sıçrama eksik' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'stun',  name:'Sersemletme', eff:'Çarpılan tehdit 0,4 sn durur' },
        { ic:'stack', name:'Birikim',     eff:'Her sıçramada hasar %15 artar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'longchain', name:'Ağ zinciri',    eff:'+3 sıçrama' },
        { ic:'surge',     name:'Yüksek voltaj', eff:'+%60 hasar' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    sandbox: { mul:1.3, nodes:[
      { ic:'cap', name:'Sürüm 2', eff:'+2 kapasite' },
      [ { ic:'deep',   name:'Derin analiz', eff:'Ağır tehditleri de (boss hariç) hapseder' },
        { ic:'sticky', name:'Yapışkan',     eff:'Doluyken bile geçenleri %50 yavaşlatır' } ],
      { ic:'cap', name:'Sürüm 3', eff:'+2 kapasite · daha çok Bayt ve RAM' },
      [ { ic:'burst', name:'Geri besleme', eff:'Boşalırken çevresine güçlü bir patlama yayar' },
        { ic:'rapid', name:'Hızlı işlem',  eff:'İşleme süresi yarıya iner' } ],
      { ic:'capfast', name:'Sürüm 4', eff:'+3 kapasite · işleme %20 hızlı' },
      [ { ic:'deep',  name:'Büyük havuz',  eff:'+5 kapasite' },
        { ic:'rapid', name:'Anında işlem', eff:'İşleme süresi %40 kısalır' } ],
      { ic:'cap', name:'Sürüm 5', eff:'+4 kapasite · daha çok Bayt ve RAM' } ] },
    boost: { mul:1.4, nodes:[
      { ic:'buff', name:'Sürüm 2', eff:'+%10 hız desteği' },
      [ { ic:'wideband', name:'Geniş yayın', eff:'+%50 destek alanı' },
        { ic:'focus',    name:'Odak',        eff:'+%25 destek, %30 daha dar alan' } ],
      { ic:'buff', name:'Sürüm 3', eff:'+%10 destek · daha çok Bayt ve RAM' },
      [ { ic:'fan',      name:'Soğutma ağı',  eff:'Desteklediği savunmalar hız aşırtmadan 2× hızlı soğur' },
        { ic:'dmgpatch', name:'Hasar yaması', eff:'Desteklediği savunmalar +%25 hasar verir' } ],
      { ic:'buff', name:'Sürüm 4', eff:'+%15 destek · +%10 alan' },
      [ { ic:'focus',    name:'Güçlü sinyal', eff:'+%20 destek' },
        { ic:'wideband', name:'Geniş kapsam', eff:'+%40 destek alanı' } ],
      { ic:'buff', name:'Sürüm 5', eff:'+%20 destek · daha çok Bayt ve RAM' } ] },
    sys: { mul:1, sys:true, nodes:[
      { ic:'shield', name:'Çekirdek zırhı', eff:'+25 bütünlük' },
      [ { ic:'battery', name:'Yedek şarj',       eff:'+1 Tam Tarama şarjı' },
        { ic:'coins',   name:'Veri madenciliği', eff:'+%30 kazanılan Yama' } ],
      { ic:'fan', name:'Soğutma', eff:'Hız aşırtma bekleme süresi %25 kısalır' },
      [ { ic:'sink',  name:'Soğutucu blok', eff:'Hız aşırtma sonrası aşırı ısınma olmaz' },
        { ic:'turbo', name:'Turbo',         eff:'Hız aşırtma 2,5× yerine 3,5× güç verir' } ],
      { ic:'shield2', name:'Çekirdek zırhı II', eff:'+50 bütünlük' },
      [ { ic:'shield',  name:'Yedek çekirdek', eff:'+75 bütünlük' },
        { ic:'battery', name:'Ek şarj',        eff:'+1 Tam Tarama şarjı' } ],
      { ic:'shield2', name:'Tam koruma', eff:'+60 bütünlük · hız aşırtma bekleme süresi %20 kısalır' } ] },
  };

  // MB-01 genişlemesiyle gelen üç yeni savunmanın dalları
  Object.assign(TREE, {
    cool: { mul:1.3, nodes:[
      { ic:'freeze', name:'Sürüm 2', eff:'+%25 soğutma hasarı · +%5 yavaşlatma' },
      [ { ic:'wide',   name:'Geniş radyatör', eff:'+%40 soğutma alanı' },
        { ic:'freeze', name:'Derin soğuk',    eff:'+%15 yavaşlatma' } ],
      { ic:'freeze', name:'Sürüm 3', eff:'+%25 hasar · +%5 yavaşlatma · daha çok Bayt ve RAM' },
      [ { ic:'mark', name:'Kırılgan buz',   eff:'Soğuyan tehditler her kaynaktan %20 fazla hasar alır' },
        { ic:'stun', name:'Buz patlaması',  eff:'3 sn\'de bir alandaki tehditleri 0,5 sn dondurur' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 alan · +%5 yavaşlatma' },
      [ { ic:'wideband', name:'Çift pompa',  eff:'+%30 soğutma alanı' },
        { ic:'fire',     name:'Kriyojenik',  eff:'2× soğutma hasarı' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    rail: { mul:1.4, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'heavy', name:'Aşırı yük', eff:'+%60 hasar, %25 daha yavaş dolum' },
        { ic:'twin',  name:'Çift ray',  eff:'Her atışın ardından %50 güçte ikinci atış' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · daha çok Bayt ve RAM' },
      [ { ic:'sigbreak', name:'Kalkan kırıcı',    eff:'Kalkanlara 3× hasar' },
        { ic:'rapid',    name:'Hızlı kondansatör', eff:'%30 daha hızlı dolum' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'stun', name:'Sersemletici',  eff:'Vurulan tehditler 0,5 sn durur' },
        { ic:'prey', name:'Patron avcısı', eff:'Patronlara 2× hasar' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · daha çok Bayt ve RAM' } ] },
    rollback: { mul:1.4, nodes:[
      { ic:'buff', name:'Sürüm 2', eff:'+%25 geri itme mesafesi' },
      [ { ic:'multi', name:'Çoklu geri alma', eff:'+2 hedef' },
        { ic:'heavy', name:'Derin geri alma', eff:'2× itme mesafesi, 1 hedef eksik' } ],
      { ic:'buff3', name:'Sürüm 3', eff:'+%25 itme · daha çok Bayt ve RAM' },
      [ { ic:'freeze', name:'Donmuş an',      eff:'Geri itilenler 1 sn durur' },
        { ic:'rapid',  name:'Hızlı geri alma', eff:'%35 daha sık geri sarar' } ],
      { ic:'buff4', name:'Sürüm 4', eff:'+%30 itme · +%10 menzil' },
      [ { ic:'prey', name:'Patron geri alma', eff:'Patronları da tam mesafe iter' },
        { ic:'fire', name:'Bozuk geri alma',  eff:'Geri itilenler canlarının %8\'i kadar hasar alır' } ],
      { ic:'buff5', name:'Sürüm 5', eff:'+%40 itme · daha çok Bayt ve RAM' } ] },
  });

  // MB-02 ile tüm dallara iki kademe daha: Seçim IV ve Sürüm 6
  const LATE = {
    scan:    [[{ ic:'pierce',   name:'Zırh delici',     eff:'Atışlar zırhı yok sayar' },
               { ic:'rapid',    name:'Hızlı hedefleme', eff:'%35 daha hızlı atış' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    hunt:    [[{ ic:'swarm',    name:'Ajan filosu',     eff:'+2 ajan' },
               { ic:'stun',     name:'Şok ajanı',       eff:'Ajan vuruşları tehdidi 0,3 sn durdurur' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    wall:    [[{ ic:'thick',    name:'Yansıtıcı kaplama', eff:'Duvar 2× daha yavaş aşınır' },
               { ic:'fire',     name:'Plazma',          eff:'+%80 yakma hasarı' }], { ic:'wall_s5', name:'Sürüm 6', eff:'+%60 yakma ve dayanıklılık' }],
    bomb:    [[{ ic:'cluster',  name:'İkiz paket',      eff:'Her atışta ikinci bir paket (%60 güç) fırlatır' },
               { ic:'stun',     name:'EMP paketi',      eff:'Patlama tehditleri 0,6 sn sersemletir' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    heur:    [[{ ic:'sigbreak', name:'Zırh analizi',    eff:'Işın zırhı yok sayar, +%30 hasar' },
               { ic:'rapid',    name:'Hızlı tarama',    eff:'%50 daha hızlı atış' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    zap:     [[{ ic:'longchain',name:'Topraklama',      eff:'Zincir zırhı yok sayar' },
               { ic:'high_volt',name:'Kondansatör',     eff:'+%70 hasar' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    sandbox: [[{ ic:'mega_pool',name:'Dev havuz',       eff:'+6 kapasite' },
               { ic:'instant_proc', name:'Turbo işlem', eff:'İşleme süresi yarıya iner' }], { ic:'cap5', name:'Sürüm 6', eff:'+5 kapasite' }],
    boost:   [[{ ic:'strong_sig', name:'Çift kanal',    eff:'+%25 destek' },
               { ic:'dmgpatch', name:'Zırh yaması',     eff:'Desteklenen savunmalar zırhı yok sayar' }], { ic:'buff5', name:'Sürüm 6', eff:'+%20 destek · +%15 alan' }],
    sys:     [[{ ic:'battery',  name:'Yedek şarj III',  eff:'+1 Tam Tarama şarjı' },
               { ic:'turbo',    name:'Uzun aşırtma',    eff:'Hız aşırtma 4 yerine 6 sn sürer' }], { ic:'full_guard', name:'Çekirdek zırhı III', eff:'+80 bütünlük' }],
    cool:    [[{ ic:'shield',   name:'Mutlak sıfır',    eff:'Kalkanlı tehditleri de yavaşlatır' },
               { ic:'meltdown', name:'Termal şok',      eff:'Soğuyan tehditlerin zırhı yarıya iner' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar · +%5 yavaşlatma' }],
    rail:    [[{ ic:'ray',      name:'Geniş ray',       eff:'Atış hattı 2× kalın' },
               { ic:'rapid',    name:'Süper iletken',   eff:'%35 daha hızlı dolum' }], { ic:'dmgbig', name:'Sürüm 6', eff:'+%60 hasar' }],
    rollback:[[{ ic:'wide_cov', name:'Geniş zaman alanı', eff:'+%35 menzil' },
               { ic:'repair',   name:'Kopya silici',    eff:'Geri itilen yankı ve kopyalar anında silinir' }], { ic:'buff5', name:'Sürüm 6', eff:'+%50 itme' }],
  };
  for (const k in LATE) TREE[k].nodes.push(...LATE[k]);

  const TREE_KEYS = ['scan', 'hunt', 'wall', 'bomb', 'heur', 'zap', 'sandbox', 'boost', 'cool', 'rail', 'rollback', 'sys'];
  const TIER_COST = [10, 25, 40, 60, 90, 140, 200, 280, 380];
  const SYS_COST  = [30, 40, 55, 75, 100, 150, 210, 290, 400];
  // Ağaç bölümlerle büyür: bu kademeler ilgili bölüm temizlenince açılır
  const TIER_GATE = [null, null, null, 'usb3', 'ssd3', 'net3', 'gpu3', 'sound3', 'psu3'];
  // Hız aşırtma: süre, aşırı ısınma, bekleme (sn)
  const OC = { dur:4, heat:3, cool:10 };

  // Bölüm içi ekonomi (Bayt): savunmalar fiyatla kurulur; aynı türün her yeni kopyası %10 pahalı.
  // Bütçe, oyuncunun ağaçta açtığı haklarla kurabileceği ordunun değerinden türetilir (HP_MUL dengesi korunur):
  // başlangıç (%24,5: ilk bölümde 1 Tarayıcı + 1 Duvar ve biraz artık) + dalga ödülleri (%58) + öldürme gelirleri (%40)
  // ≈ o ordunun %122'si; öldürme payı her virüste hissedilir (≈1 Bayt), dalga payı zorlanan oyuncuyu ayakta tutar; ordu dalgalarla büyür.
  const PRICE = { scan:90, hunt:120, wall:60, bomb:160, heur:180, zap:200, sandbox:140, boost:220, cool:180, rail:270, rollback:230 };
  const ECON = { esc:.10, start:.245, wave:.58, kill:.40, partStep:.10, stageStep:.08, sell:.60, bench:{ start:.35, wave:.12, kill:.004 } };
  // Dalgalar: bölüm süresi dalgalara bölünür, aralarda nefes payı. Düşman sayısı azalır, canı aynı oranda artar.
  const WAVE = { per:15, min:5, max:10, gap:5, spawnK:.6, soft:300, thin:.35, heft:.18 };
  // Kalabalık sınırı: bir bölümdeki düşman sayısı soft'u aşınca fazlasının yalnız thin kadarı gelir.
  // Her düşman o oranda (ck) ağırlaşır: canı, çekirdeğe hasarı, RAM iştahı ve alan hasarından aldığı pay ck ile
  // çarpılır; toplam tehdit korunur, ekran okunur kalır.
  // heft: az ve ağır düşman, geri itme/sersemletme karşısında kolaylaştığı için küçük can payı (botla eşitlendi).

  // RAM: her savunma bellek tutar (GB). Kapasite, ağaçta açılan ordunun belleğinin ref oranına göre seçilir:
  // o ordunun tamamı kurulunca %40 boş kalır (rahat). Fazlası ve belleği yiyen tehditler sistemi zorlar:
  // boş ≥ %40 normal · %40→%20 arası atış hızı 1→.7'ye iner · ≤ %20 ayrıca uyarılı takılmalar (kısa donma).
  // Hız aşırtılan savunma, süre boyunca belleğinin %50'si kadar fazla kullanır. Bellek değerleri GB.
  const MEM = { scan:1, hunt:1.5, wall:.5, bomb:2, heur:1.5, zap:2, sandbox:1, boost:2, cool:1.5, rail:3, rollback:2.5 };
  const RAM = {
    ref:.6, min:6, ok:.4, low:.2, slowK:.3, ocK:.5,
    // Tehditlerin yediği bellek: kapasitenin oranı (erken oyunda küçük kapasite haksız ezilmesin)
    eat:{ miner:.04, replica:.02, ddos:.006, c2:.12, zeroday:.18, ransom:.06 }, eatMax:.3,
    warn:.7, freeze:1.6, every:[6, 1.6],
  };

  // Bellek ağacı (yetenek ağacının 2. sayfası): ortadaki denetleyiciden 4 dal çıkar.
  // Her düğüm Yama + Mikrokod ister; önce ortadaki, sonra dalda bir öncekiler kurulur.
  // Mikrokod: bir parçanın 3 bölümü kusursuz bitince +1 (+300 Yama), stres testinde MK.benchWave. dalgaya ulaşınca günde +1.
  // Ağaç güç katar ama zorunlu değil: kampanya onsuz da geçilebilir.
  const MEM_CENTER = { id:'ctl', ic:'chip', name:'Bellek denetleyicisi', eff:'+%10 RAM kapasitesi · bellek ağacını açar', y:200, mk:1 };
  const MEM_BRANCH = [
    { id:'cap', ic:'dimm',  name:'Kapasite',   color:'#7dff7a', nodes:[
      { id:'cap1', name:'Çift kanal',       eff:'+%15 RAM kapasitesi',                              y:200, mk:1 },
      { id:'cap2', name:'Ek modül',         eff:'+%20 RAM kapasitesi',                              y:300, mk:1 },
      { id:'cap3', name:'Dört kanal',       eff:'+%30 RAM kapasitesi',                              y:500, mk:2 } ] },
    { id:'eff', ic:'zip',   name:'Verim',      color:'#6ee2ff', nodes:[
      { id:'eff1', name:'Sıkıştırma',       eff:'Savunmalar %10 az bellek kullanır',                y:200, mk:1 },
      { id:'eff2', name:'Ortak kütüphane',  eff:'Savunmalar %10 daha az bellek kullanır',           y:300, mk:1 },
      { id:'eff3', name:'XMP profili',      eff:'Hız aşırtma fazladan bellek kullanmaz',            y:500, mk:2 } ] },
    { id:'ecc', ic:'shield',name:'Kararlılık', color:'#ffb347', nodes:[
      { id:'ecc1', name:'ECC bellek',       eff:'Takılma donmaları %40 kısa sürer',                 y:200, mk:1 },
      { id:'ecc2', name:'Önbellek',         eff:'Yavaşlama %30 boş belleğin altında başlar (%40 yerine)', y:300, mk:1 },
      { id:'ecc3', name:'Hata düzeltme',    eff:'En fazla yavaşlama %15 · takılmalar %50 seyrek',   y:500, mk:2 } ] },
    { id:'gc',  ic:'gc',    name:'Temizlik',   color:'#d86bff', nodes:[
      { id:'gc1',  name:'Çöp toplayıcı',    eff:'Tehditlerin yediği bellek %30 azalır',             y:200, mk:1 },
      { id:'gc2',  name:'Sızıntı avcısı',   eff:'Belleği yiyen tehditler 2 kat Bayt bırakır',       y:300, mk:1 },
      { id:'gc3',  name:'Önden yükleme',    eff:'Bölümlere %15 fazla Baytla başla',                 y:500, mk:2 } ] },
  ];
  const MK = { partYama:300, benchWave:6 };

  Object.assign(H404.data, { DEF, TREE, TREE_KEYS, TIER_COST, SYS_COST, TIER_GATE, OC, PRICE, ECON, WAVE, MEM, RAM, MEM_CENTER, MEM_BRANCH, MK });
})(window.H404);
