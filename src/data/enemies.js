/* =====================================================================
 *  VERİ — DÜŞMAN TANIMLARI, DÖNÜŞ HIZLARI VE İPUÇLARI
 * ===================================================================== */
((H404) => {
  'use strict';

  const ENEMY = {
    virus:   { name:'Virüs',           hp:10,   speed:55, r:5,  dmg:1,  color:'#e0574a' },
    worm:    { name:'Solucan',         hp:6,    speed:96, r:4,  dmg:1,  color:'#9bc53d', dirFx:true },
    trojan:  { name:'Truva Atı',       hp:48,   speed:34, r:8,  dmg:3,  color:'#e0a33a', dirFx:true, heavy:true },
    spy:     { name:'Casus Yazılım',   hp:14,   speed:62, r:5,  dmg:2,  color:'#b8c2bd', dirFx:true, stealth:true },
    bot:     { name:'Bot Ağı',         hp:18,   speed:48, r:6,  dmg:1,  color:'#b07cc6', split:3, heavy:true },
    mini:    { name:'Bot',             hp:4,    speed:82, r:3,  dmg:1,  color:'#b07cc6' },
    rootkit: { name:'Rootkit',         hp:24,   speed:40, r:7,  dmg:3,  color:'#6fa597', dirFx:true, heavy:true, shield:26 },
    miner:   { name:'Kripto Madenci',  hp:20,   speed:46, r:6,  dmg:2,  color:'#d9b44a', heal:true },
    lbomb:   { name:'Mantık Bombası',  hp:14,   speed:60, r:6,  dmg:4,  color:'#ff7a3d', emp:true },
    c2:      { name:'Komuta Sunucusu', hp:1300, speed:17, r:17, dmg:30, color:'#8d6bd1', boss:true, heavy:true, spawner:true },
    ransom:  { name:'Fidye Yazılımı',  hp:900,  speed:22, r:15, dmg:25, color:'#d1345b', boss:true, heavy:true },
  };

  // Sprite kendi ekseni etrafında dönen düşmanlar (rad/sn)
  const SPIN = { virus:.9, bot:1.8, mini:2.4, ransom:.35, miner:1.4 };

  // Brifing ekranında düşman ikonuna dokununca gösterilen kısa özetler
  const ENEMY_INFO = {
    virus:   'Standart tehdit. Kalabalık dalgalarla ilerler.',
    worm:    'Çok hızlı ama kırılgan. Yavaşlatma ve alan hasarı etkilidir.',
    trojan:  'Yavaş ama yüksek dayanıklılığa sahip ağır tehdit.',
    spy:     'Görünmez ilerler. Sezgisel Analiz veya Tam Tarama ile açığa çıkar.',
    bot:     'Yok edildiğinde 3 hızlı küçük bota bölünür.',
    mini:    'Bot Ağı ve Komuta Sunucusundan çıkan hızlı parça.',
    rootkit: 'Önce kalkanı kırılmalı; kalkanı varken yavaşlamaz.',
    miner:   'Çevresindeki tehditleri düzenli olarak onarır.',
    lbomb:   'Yok edildiği yerde yakındaki savunmaları 2 sn bozar.',
    c2:      'Patron: ilerlerken sürekli küçük bot üretir. Çekirdeğe 30 hasar verir.',
    ransom:  'Patron: yüksek dayanıklılık. Çekirdeğe ulaşırsa 25 bütünlük götürür.',
  };

  const LEAK_TIP = {
    virus:   () => `Girişlere yakın ${H404.data.DEF.scan.name} koy; ilk dalga hatta yayılmadan erisin.`,
    worm:    () => `Solucanlar hızlı ve kalabalık: ${H404.data.DEF.wall.name} ile yavaşlat, ${H404.data.DEF.bomb.name} ile toplu vur.`,
    trojan:  () => `Truva atı dayanıklı: ${H404.data.DEF.scan.name} dalında hasar yükselt, birkaç atıcıyı aynı noktaya odakla.`,
    spy:     () => `Casus yazılım görünmez: yoluna ${H404.data.DEF.heur.name} koy, yoksa kimse ona ateş edemez.`,
    bot:     () => `Bot ağı ölünce bölünür: alan hasarı (${H404.data.DEF.bomb.name}, ${H404.data.DEF.zap.name}) parçaları temizler.`,
    mini:    () => `Bot parçaları hızlı: ${H404.data.DEF.zap.name} zinciri veya ${H404.data.DEF.bomb.name} bekleyiş noktasına.`,
    rootkit: () => `Rootkit kalkanlı ve yavaşlamaz: önce kalkanı kır, odaklı ${H404.data.DEF.scan.name} ateşi kullan.`,
    miner:   () => `Madenci yanındakileri iyileştirir: menzilin en başında onu öncelikle düşür.`,
    lbomb:   () => `Mantık bombası ölünce yakındaki savunmaları ısıtır: onu savunmalardan uzakta karşıla.`,
    ransom:  () => `Patron yaklaşırken Tam Tarama sakla ve en güçlü savunmalarını hız aşırt.`,
    c2:      () => `Komuta sunucusu bot basar: ${H404.data.DEF.sandbox.name} ile küçükleri yut, patrona odaklan.`,
  };

  Object.assign(H404.data, { ENEMY, SPIN, ENEMY_INFO, LEAK_TIP });
})(window.H404);
