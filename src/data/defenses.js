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
               desc:'Kanala kurulur. Üstünden geçen hafif tehditleri hapseder; dolunca işler ve boşalır.', base:{ count:1, cap:5, reload:4 } },
    boost:   { key:'8', name:'Güncelleme Sunucusu', job:'Destek',      color:'#ff9a76', place:'free', unlock:'gpu3',
               desc:'Çevresindeki savunmaların atış hızını artırır.',                 base:{ count:1, range:125, buff:.3 } },
  };

  // Yetenek ağacı: her dal 7 kademe; 2., 4. ve 6. kademeler iki seçenekli çataldır.
  // Sürüm kademeleri sayısal artış sağlar, çatallar davranış değiştirir.
  const TREE = {
    scan: { mul:1, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'pierce', name:'Delici atış',   eff:'Her atış arkadaki 2 tehdide de %60 hasarla geçer' },
        { ic:'twin',   name:'Çift namlu',    eff:'Aynı anda iki farklı hedefe ateş eder' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · +1 yerleştirme hakkı' },
      [ { ic:'mark',  name:'İşaretleme',    eff:'Vurulan tehdit 2 sn boyunca her kaynaktan %25 fazla hasar alır' },
        { ic:'snipe', name:'Keskin nişan',  eff:'+%60 menzil, menzildeki en dayanıklı hedefi seçer' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'rapid', name:'Aşırı hız',  eff:'%50 daha hızlı atış' },
        { ic:'heavy', name:'Ağır mermi', eff:'+%70 hasar, %15 daha yavaş atış' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · +1 yerleştirme hakkı' } ] },
    hunt: { mul:1.1, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'swarm', name:'Sürü',      eff:'+2 ajan, ajan başına %20 daha az hasar' },
        { ic:'heavy', name:'Ağır ajan', eff:'1 ajan eksik, ajanlar 2,2× hasar verir' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · +1 yerleştirme hakkı' },
      [ { ic:'prey',   name:'Büyük av',      eff:'Truva atı, bot ağı ve fidye yazılımına 2× hasar' },
        { ic:'patrol', name:'Geniş devriye', eff:'Ajanlar %50 hızlı, devriye alanı %30 geniş' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 devriye alanı' },
      [ { ic:'swarm',  name:'Yedek ajan', eff:'+1 ajan' },
        { ic:'patrol', name:'Çevik ajan', eff:'Ajanlar %40 daha sık vurur' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · +1 yerleştirme hakkı' } ] },
    wall: { mul:1, nodes:[
      { ic:'wallup', name:'Sürüm 2', eff:'+%25 yakma ve dayanıklılık' },
      [ { ic:'thick', name:'Kalın duvar', eff:'2× dayanıklılık' },
        { ic:'fire',  name:'Ateş duvarı', eff:'3× yakma hasarı' } ],
      { ic:'wallup', name:'Sürüm 3', eff:'+%25 yakma ve dayanıklılık · +1 hak' },
      [ { ic:'repair', name:'Kendini onarır', eff:'Çökünce 8 sn sonra %60 dayanıklılıkla yeniden kurulur' },
        { ic:'freeze', name:'Dondurucu',      eff:'Yavaşlatma %65 yerine %88' } ],
      { ic:'wallup', name:'Sürüm 4', eff:'+%40 yakma ve dayanıklılık' },
      [ { ic:'thick', name:'Çelik çekirdek', eff:'+%70 dayanıklılık' },
        { ic:'fire',  name:'Erime',          eff:'2× yakma hasarı' } ],
      { ic:'wallup', name:'Sürüm 5', eff:'+%50 yakma ve dayanıklılık · +1 hak' } ] },
    bomb: { mul:1.3, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'wide',    name:'Geniş paket',   eff:'+%50 patlama yarıçapı' },
        { ic:'cluster', name:'Parçalı paket', eff:'Patlama çevresine 3 küçük paket daha saçar' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · +1 yerleştirme hakkı' },
      [ { ic:'linger', name:'Kalıcı alan',   eff:'Patlama yeri 3 sn boyunca yakar ve yavaşlatır' },
        { ic:'rapid',  name:'Hızlı yükleme', eff:'2× atış hızı, %25 daha az hasar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'wide',  name:'Şok dalgası',  eff:'+%35 patlama yarıçapı' },
        { ic:'rapid', name:'Seri yükleme', eff:'%40 daha hızlı atış' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · +1 yerleştirme hakkı' } ] },
    heur: { mul:1.3, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'wideeye',  name:'Geniş tarama', eff:'+%50 açığa çıkarma alanı' },
        { ic:'sigbreak', name:'İmza kırıcı',  eff:'Gizli tehditlere 2,2× hasar' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · +1 yerleştirme hakkı' },
      [ { ic:'ray',   name:'Delici ışın', eff:'Işın hattındaki tüm tehditleri vurur' },
        { ic:'multi', name:'Çoklu hedef', eff:'Aynı anda 3 hedefe ışın atar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'wideeye', name:'Geniş görüş', eff:'+%30 menzil ve açığa çıkarma alanı' },
        { ic:'ray',     name:'Yoğun ışın',  eff:'+%70 hasar' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · +1 yerleştirme hakkı' } ] },
    zap: { mul:1.5, nodes:[
      { ic:'dmg', name:'Sürüm 2', eff:'+%25 hasar' },
      [ { ic:'longchain', name:'Uzun zincir',   eff:'+4 sıçrama' },
        { ic:'surge',     name:'Aşırı gerilim', eff:'1,8× hasar, 2 sıçrama eksik' } ],
      { ic:'dmg', name:'Sürüm 3', eff:'+%25 hasar · +1 yerleştirme hakkı' },
      [ { ic:'stun',  name:'Sersemletme', eff:'Çarpılan tehdit 0,4 sn durur' },
        { ic:'stack', name:'Birikim',     eff:'Her sıçramada hasar %15 artar' } ],
      { ic:'dmgrng', name:'Sürüm 4', eff:'+%40 hasar · +%10 menzil' },
      [ { ic:'longchain', name:'Ağ zinciri',    eff:'+3 sıçrama' },
        { ic:'surge',     name:'Yüksek voltaj', eff:'+%60 hasar' } ],
      { ic:'dmgbig', name:'Sürüm 5', eff:'+%50 hasar · +1 yerleştirme hakkı' } ] },
    sandbox: { mul:1.3, nodes:[
      { ic:'cap', name:'Sürüm 2', eff:'+2 kapasite' },
      [ { ic:'deep',   name:'Derin analiz', eff:'Ağır tehditleri de (boss hariç) hapseder' },
        { ic:'sticky', name:'Yapışkan',     eff:'Doluyken bile geçenleri %50 yavaşlatır' } ],
      { ic:'cap', name:'Sürüm 3', eff:'+2 kapasite · +1 yerleştirme hakkı' },
      [ { ic:'burst', name:'Geri besleme', eff:'Boşalırken çevresine güçlü bir patlama yayar' },
        { ic:'rapid', name:'Hızlı işlem',  eff:'İşleme süresi yarıya iner' } ],
      { ic:'capfast', name:'Sürüm 4', eff:'+3 kapasite · işleme %20 hızlı' },
      [ { ic:'deep',  name:'Büyük havuz',  eff:'+5 kapasite' },
        { ic:'rapid', name:'Anında işlem', eff:'İşleme süresi %40 kısalır' } ],
      { ic:'cap', name:'Sürüm 5', eff:'+4 kapasite · +1 yerleştirme hakkı' } ] },
    boost: { mul:1.4, nodes:[
      { ic:'buff', name:'Sürüm 2', eff:'+%10 hız desteği' },
      [ { ic:'wideband', name:'Geniş yayın', eff:'+%50 destek alanı' },
        { ic:'focus',    name:'Odak',        eff:'+%25 destek, %30 daha dar alan' } ],
      { ic:'buff', name:'Sürüm 3', eff:'+%10 destek · +1 yerleştirme hakkı' },
      [ { ic:'fan',      name:'Soğutma ağı',  eff:'Desteklediği savunmalar hız aşırtmadan 2× hızlı soğur' },
        { ic:'dmgpatch', name:'Hasar yaması', eff:'Desteklediği savunmalar +%25 hasar verir' } ],
      { ic:'buff', name:'Sürüm 4', eff:'+%15 destek · +%10 alan' },
      [ { ic:'focus',    name:'Güçlü sinyal', eff:'+%20 destek' },
        { ic:'wideband', name:'Geniş kapsam', eff:'+%40 destek alanı' } ],
      { ic:'buff', name:'Sürüm 5', eff:'+%20 destek · +1 yerleştirme hakkı' } ] },
    sys: { mul:1, sys:true, nodes:[
      { ic:'shield', name:'Çekirdek zırhı', eff:'+25 bütünlük' },
      [ { ic:'battery', name:'Yedek şarj',       eff:'+1 Tam Tarama şarjı' },
        { ic:'coins',   name:'Veri madenciliği', eff:'+%30 kazanılan yama puanı' } ],
      { ic:'fan', name:'Soğutma', eff:'Hız aşırtma bekleme süresi %25 kısalır' },
      [ { ic:'sink',  name:'Soğutucu blok', eff:'Hız aşırtma sonrası aşırı ısınma olmaz' },
        { ic:'turbo', name:'Turbo',         eff:'Hız aşırtma 2,5× yerine 3,5× güç verir' } ],
      { ic:'shield2', name:'Çekirdek zırhı II', eff:'+50 bütünlük' },
      [ { ic:'shield',  name:'Yedek çekirdek', eff:'+75 bütünlük' },
        { ic:'battery', name:'Ek şarj',        eff:'+1 Tam Tarama şarjı' } ],
      { ic:'shield2', name:'Tam koruma', eff:'+60 bütünlük · hız aşırtma bekleme süresi %20 kısalır' } ] },
  };

  const TREE_KEYS = ['scan', 'hunt', 'wall', 'bomb', 'heur', 'zap', 'sandbox', 'boost', 'sys'];
  const TIER_COST = [10, 25, 40, 60, 90, 140, 200];
  const SYS_COST  = [30, 40, 55, 75, 100, 150, 210];
  // Ağaç bölümlerle büyür: bu kademeler ilgili bölüm temizlenince açılır
  const TIER_GATE = [null, null, null, 'usb3', 'ssd3', 'net3', 'gpu3'];
  // Hız aşırtma: süre, aşırı ısınma, bekleme (sn)
  const OC = { dur:4, heat:3, cool:10 };

  Object.assign(H404.data, { DEF, TREE, TREE_KEYS, TIER_COST, SYS_COST, TIER_GATE, OC });
})(window.H404);
