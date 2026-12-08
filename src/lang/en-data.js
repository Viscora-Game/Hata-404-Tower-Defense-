/* =====================================================================
 *  İNGİLİZCE VERİ ÇEVİRİSİ
 *  Düşman, savunma, yetenek ağacı, parça ve bölüm metinlerini seçili dile
 *  göre İngilizce / Türkçe arasında değiştirir. Sayısal veriye dokunmaz.
 * ===================================================================== */
((H404) => {
  'use strict';
  const D = H404.data;

  // Her çeviri bir "yama" olarak kaydedilir: Türkçe asıl değer saklanır,
  // dil değişince alan EN ya da TR değerine çevrilir (sayfa yeniden yüklenmez).
  const patches = [];
  const set = (o, k, en) => { if (o && en != null) patches.push({ o, k, tr:o[k], en }); };
  const setAll = (o, map) => { for (const k in map) set(o, k, map[k]); };
  const DEF = () => D.DEF;

  /* ---------- Düşmanlar ---------- */
  const ENEMY_EN = {
    virus:'Virus', worm:'Worm', trojan:'Trojan Horse', spy:'Spyware', bot:'Botnet', mini:'Bot',
    rootkit:'Rootkit', miner:'Crypto Miner', lbomb:'Logic Bomb', c2:'Command Server', ransom:'Ransomware',
    echo:'Echo', bootkit:'Bootkit', surge:'Power Surge', ddos:'DDoS Packet', replica:'Replicator', zeroday:'Zero-Day',
  };
  for (const k in ENEMY_EN) set(D.ENEMY[k], 'name', ENEMY_EN[k]);

  setAll(D.ENEMY_INFO, {
    virus:   'Standard threat. Advances in large waves.',
    worm:    'Very fast but fragile. Slows and area damage work well.',
    trojan:  'Slow, heavy threat with high durability.',
    spy:     'Moves invisibly. Revealed by Heuristic Analysis or Full Scan.',
    bot:     'Splits into 3 fast little bots when destroyed.',
    mini:    'Fast fragment released by Botnets and the Command Server.',
    rootkit: 'Its shield must break first; it cannot be slowed while shielded.',
    miner:   'Regularly repairs nearby threats.',
    lbomb:   'Jams nearby defenses for 2 s where it is destroyed.',
    c2:      'Boss: keeps spawning small bots as it moves. Deals 30 damage to the core.',
    ransom:  'Boss: very durable. Takes 25 integrity if it reaches the core.',
    echo:    'Returns once as an echo with half health after being destroyed.',
    bootkit: 'Armored: every hit loses a flat amount of damage. A few strong hits beat many weak ones.',
    surge:   'Bursts forward with sudden speed now and then. Slows and push-back work well.',
    ddos:    'Weak alone, but arrives in tight swarms of five. Area damage is a must.',
    replica: 'Leaves a copy of itself behind unless it is killed quickly.',
    zeroday: 'Final boss: armored; gains a shield at each third of its health lost and jams nearby defenses.',
  });

  const n = k => DEF()[k].name;
  setAll(D.LEAK_TIP, {
    virus:   () => `Place a ${n('scan')} near the entrances so the first wave melts before it spreads.`,
    worm:    () => `Worms are fast and numerous: slow them with a ${n('wall')}, hit the crowd with ${n('bomb')}.`,
    trojan:  () => `Trojans are tough: raise damage on the ${n('scan')} branch and focus several shooters on one spot.`,
    spy:     () => `Spyware is invisible: put a ${n('heur')} on its path, or nothing can fire at it.`,
    bot:     () => `Botnets split on death: area damage (${n('bomb')}, ${n('zap')}) clears the fragments.`,
    mini:    () => `Bot fragments are fast: a ${n('zap')} chain or a ${n('bomb')} at the choke point.`,
    rootkit: () => `Rootkits are shielded and cannot be slowed: break the shield first with focused ${n('scan')} fire.`,
    miner:   () => `Miners heal their neighbours: take them down first, at the very start of your range.`,
    lbomb:   () => `Logic bombs jam nearby defenses when they die: meet them away from your defenses.`,
    ransom:  () => `Save a Full Scan for the boss and overclock your strongest defenses as it approaches.`,
    c2:      () => `The Command Server spawns bots: swallow the small ones with a ${n('sandbox')}, focus the boss.`,
    echo:    () => `Echoes die twice: catch the second wave too with a ${n('zap')} chain and ${n('cool')}.`,
    bootkit: () => `Bootkits are armored: ${n('rail')} ignores armor; try the "armor piercing" picks in the tree.`,
    surge:   () => `Power surges dash forward: cool them with ${n('cool')}, push them back with ${n('rollback')}.`,
    ddos:    () => `DDoS swarms: ${n('bomb')}, ${n('zap')} and ${n('sandbox')} wipe a swarm in one go.`,
    replica: () => `Kill Replicators at the entrance; the ${n('rollback')} "copy eraser" pick destroys the copies.`,
    zeroday: () => `Zero-Day jams defenses when it changes phase: build your strong units a little off the path, save Full Scan for the end.`,
  });

  /* ---------- Savunmalar ---------- */
  const DEF_EN = {
    scan:     ['Scanner', 'Shooter', 'Rapidly shoots the threat in range that is closest to the core.'],
    hunt:     ['Hunter Agent', 'Hunter', 'Agents chase and strike threats around their base.'],
    wall:     ['Firewall', 'Slower', 'Built inside the channel. Slows and burns whatever passes, and wears down over time.'],
    bomb:     ['Quarantine', 'Area', 'Lobs a quarantine packet at the most crowded spot.'],
    heur:     ['Heuristic Analysis', 'Detection', 'Reveals hidden threats around it and hits hard from afar.'],
    zap:      ['Short Circuit', 'Chain', 'An electric arc jumps from threat to threat.'],
    sandbox:  ['Sandbox', 'Trap', 'Built in the channel. Traps light threats passing over it; only takes those whose health is below its hold limit. Processes and empties when full.'],
    boost:    ['Update Server', 'Support', 'Increases the fire rate of nearby defenses.'],
    cool:     ['Liquid Cooling', 'Cooling', 'Chills every threat around it: slows them and deals steady light damage.'],
    rail:     ['Railgun', 'Piercer', 'Charges slowly; fires at the toughest threat, piercing everything in line and ignoring armor.'],
    rollback: ['System Restore', 'Push-back', 'Rewinds the threats closest to the core back along their path.'],
  };
  for (const k in DEF_EN) ['name', 'job', 'desc'].forEach((f, i) => set(D.DEF[k], f, DEF_EN[k][i]));

  /* ---------- Yetenek ağacı ---------- */
  const NODE_EN = {
    'Sürüm 2':'Version 2','Sürüm 3':'Version 3','Sürüm 4':'Version 4','Sürüm 5':'Version 5','Sürüm 6':'Version 6',
    'Delici atış':'Piercing shot','Çift namlu':'Twin barrel','İşaretleme':'Marking','Keskin nişan':'Sharpshooter',
    'Aşırı hız':'Overdrive','Ağır mermi':'Heavy round','Zırh delici':'Armor piercing','Hızlı hedefleme':'Quick targeting',
    'Sürü':'Swarm','Ağır ajan':'Heavy agent','Büyük av':'Big game','Geniş devriye':'Wide patrol','Yedek ajan':'Spare agent',
    'Çevik ajan':'Agile agent','Ajan filosu':'Agent fleet','Şok ajanı':'Shock agent',
    'Kalın duvar':'Thick wall','Ateş duvarı':'Wall of fire','Kendini onarır':'Self-repair','Dondurucu':'Freezer',
    'Çelik çekirdek':'Steel core','Erime':'Meltdown','Yansıtıcı kaplama':'Reflective coating','Plazma':'Plasma',
    'Geniş paket':'Wide packet','Parçalı paket':'Cluster packet','Kalıcı alan':'Lingering field','Hızlı yükleme':'Quick load',
    'Şok dalgası':'Shockwave','Seri yükleme':'Rapid load','İkiz paket':'Twin packet','EMP paketi':'EMP packet',
    'Geniş tarama':'Wide scan','İmza kırıcı':'Signature breaker','Delici ışın':'Piercing beam','Çoklu hedef':'Multi-target',
    'Geniş görüş':'Wide sight','Yoğun ışın':'Focused beam','Zırh analizi':'Armor analysis','Hızlı tarama':'Fast scan',
    'Uzun zincir':'Long chain','Aşırı gerilim':'Overvoltage','Sersemletme':'Stun','Birikim':'Build-up','Ağ zinciri':'Mesh chain',
    'Yüksek voltaj':'High voltage','Topraklama':'Grounding','Kondansatör':'Capacitor',
    'Derin analiz':'Deep analysis','Yapışkan':'Sticky','Geri besleme':'Feedback','Hızlı işlem':'Fast processing',
    'Büyük havuz':'Big pool','Anında işlem':'Instant processing','Dev havuz':'Giant pool','Turbo işlem':'Turbo processing',
    'Geniş yayın':'Broadcast','Odak':'Focus','Soğutma ağı':'Cooling grid','Hasar yaması':'Damage patch',
    'Güçlü sinyal':'Strong signal','Geniş kapsam':'Wide coverage','Çift kanal':'Dual channel','Zırh yaması':'Armor patch',
    'Çekirdek zırhı':'Core armor','Yedek şarj':'Spare charge','Veri madenciliği':'Data mining','Soğutma':'Cooling',
    'Soğutucu blok':'Heatsink','Turbo':'Turbo','Çekirdek zırhı II':'Core armor II','Yedek çekirdek':'Backup core',
    'Ek şarj':'Extra charge','Tam koruma':'Full protection','Yedek şarj III':'Spare charge III','Uzun aşırtma':'Long overclock',
    'Çekirdek zırhı III':'Core armor III',
    'Geniş radyatör':'Wide radiator','Derin soğuk':'Deep chill','Kırılgan buz':'Brittle ice','Buz patlaması':'Ice burst',
    'Çift pompa':'Dual pump','Kriyojenik':'Cryogenic','Mutlak sıfır':'Absolute zero','Termal şok':'Thermal shock',
    'Aşırı yük':'Overload','Çift ray':'Twin rail','Kalkan kırıcı':'Shield breaker','Hızlı kondansatör':'Fast capacitor',
    'Sersemletici':'Stunner','Patron avcısı':'Boss hunter','Geniş ray':'Wide rail','Süper iletken':'Superconductor',
    'Çoklu geri alma':'Multi rollback','Derin geri alma':'Deep rollback','Donmuş an':'Frozen moment',
    'Hızlı geri alma':'Fast rollback','Patron geri alma':'Boss rollback','Bozuk geri alma':'Corrupt rollback',
    'Geniş zaman alanı':'Wide time field','Kopya silici':'Copy eraser',
  };

  // "+%25 hasar" / "+2 ajan" gibi kalıplı etkiler için terimler
  const TERM = {
    'hasar':'damage','menzil':'range','yakma ve dayanıklılık':'burn and durability','dayanıklılık':'durability',
    'patlama yarıçapı':'blast radius','açığa çıkarma alanı':'reveal area','devriye alanı':'patrol area',
    'hız desteği':'speed boost','destek':'boost','destek alanı':'boost area','alan':'area','soğutma hasarı':'cooling damage',
    'soğutma alanı':'cooling area','kazanılan yama puanı':'patch points earned','geri itme mesafesi':'push distance',
    'itme':'push','yakma hasarı':'burn damage','menzil ve açığa çıkarma alanı':'range and reveal area',
    'yerleştirme hakkı':'placement slot','hak':'slot','ajan':'agent','sıçrama':'bounces','kapasite':'capacity',
    'bütünlük':'integrity','Tam Tarama şarjı':'Full Scan charge','puan yavaşlatma':'pt slow','hedef':'targets',
  };
  const EFF_EN = {
    'Her atış hedefin yakınındaki 2 tehdide de %60 hasarla sıçrar':'Each shot also splashes 2 threats near the target at 60% damage',
    'Aynı anda iki farklı hedefe ateş eder':'Fires at two different targets at once',
    'Vurulan tehdit 2 sn boyunca her kaynaktan %25 fazla hasar alır':'Hit threats take 25% more damage from all sources for 2 s',
    '+%60 menzil, menzildeki en dayanıklı hedefi seçer':'+60% range, targets the toughest threat in range',
    '%50 daha hızlı atış':'50% faster fire rate','%35 daha hızlı atış':'35% faster fire rate','%40 daha hızlı atış':'40% faster fire rate',
    '+%70 hasar, %15 daha yavaş atış':'+70% damage, 15% slower fire rate',
    'Atışlar zırhı yok sayar':'Shots ignore armor',
    '+2 ajan, ajan başına %20 daha az hasar':'+2 agents, 20% less damage per agent',
    '1 ajan eksik, ajanlar 2,2× hasar verir':'1 fewer agent, agents deal 2.2× damage',
    'Ağır tehditlere (Truva atı, bot ağı, rootkit, bootkit, patronlar) 2× hasar':'2× damage to heavy threats (Trojans, Botnets, Rootkits, Bootkits, bosses)',
    'Ajanlar %50 hızlı, devriye alanı %30 geniş':'Agents 50% faster, patrol area 30% wider',
    'Ajanlar %40 daha sık vurur':'Agents strike 40% more often',
    'Ajan vuruşları tehdidi 0,3 sn durdurur':'Agent hits stop the threat for 0.3 s',
    '2× dayanıklılık':'2× durability','3× yakma hasarı':'3× burn damage','2× yakma hasarı':'2× burn damage',
    'Çökünce 8 sn sonra %60 dayanıklılıkla yeniden kurulur':'Rebuilds with 60% durability 8 s after collapsing',
    'Yavaşlatma %65 yerine %88':'Slow 88% instead of 65%',
    'Duvar 2× daha yavaş aşınır':'Wall wears down 2× slower',
    'Patlama çevresine 3 küçük paket daha saçar':'Blast scatters 3 more small packets around it',
    'Patlama yeri 3 sn boyunca yakar ve yavaşlatır':'Blast site burns and slows for 3 s',
    '2× atış hızı, %25 daha az hasar':'2× fire rate, 25% less damage',
    'Her atışta ikinci bir paket (%60 güç) fırlatır':'Throws a second packet (60% power) with every shot',
    'Patlama tehditleri 0,6 sn sersemletir':'Blast stuns threats for 0.6 s',
    'Gizli tehditlere 2,2× hasar':'2.2× damage to hidden threats',
    'Işın hattındaki tüm tehditleri vurur':'Hits every threat along the beam',
    'Aynı anda 3 hedefe ışın atar':'Beams 3 targets at once',
    'Işın zırhı yok sayar, +%30 hasar':'Beam ignores armor, +30% damage',
    '1,8× hasar, 2 sıçrama eksik':'1.8× damage, 2 fewer bounces',
    'Çarpılan tehdit 0,4 sn durur':'Shocked threats stop for 0.4 s',
    'Her sıçramada hasar %15 artar':'Damage grows 15% with each bounce',
    'Zincir zırhı yok sayar':'Chain ignores armor',
    'Ağır tehditleri de (boss hariç) hapseder':'Also traps heavy threats (except bosses)',
    'Doluyken bile geçenleri %50 yavaşlatır':'Slows passers-by 50% even when full',
    'Boşalırken çevresine güçlü bir patlama yayar':'Releases a strong blast around it when emptying',
    'İşleme süresi yarıya iner':'Processing time halved',
    'işleme %20 hızlı':'processing 20% faster',
    'İşleme süresi %40 kısalır':'Processing time 40% shorter',
    '+%25 destek, %30 daha dar alan':'+25% boost, 30% smaller area',
    'Desteklediği savunmalar hız aşırtmadan 2× hızlı soğur':'Boosted defenses cool down from overclock 2× faster',
    'Desteklediği savunmalar +%25 hasar verir':'Boosted defenses deal +25% damage',
    'Desteklenen savunmalar zırhı yok sayar':'Boosted defenses ignore armor',
    'Hız aşırtma bekleme süresi %25 kısalır':'Overclock cooldown 25% shorter',
    'hız aşırtma bekleme süresi %20 kısalır':'overclock cooldown 20% shorter',
    'Hız aşırtma sonrası aşırı ısınma olmaz':'No overheating after overclock',
    'Hız aşırtma 2,5× yerine 3,5× güç verir':'Overclock gives 3.5× power instead of 2.5×',
    'Hız aşırtma 4 yerine 6 sn sürer':'Overclock lasts 6 s instead of 4',
    'Soğuyan tehditler her kaynaktan %20 fazla hasar alır':'Chilled threats take 20% more damage from all sources',
    "3 sn'de bir alandaki tehditleri 0,5 sn dondurur":'Every 3 s freezes threats in the area for 0.5 s',
    '2× soğutma hasarı':'2× cooling damage',
    'Kalkanlı tehditleri de yavaşlatır':'Also slows shielded threats',
    'Soğuyan tehditlerin zırhı yarıya iner':'Chilled threats lose half their armor',
    '+%60 hasar, %25 daha yavaş dolum':'+60% damage, 25% slower charge',
    'Her atışın ardından %50 güçte ikinci atış':'A second 50%-power shot after each shot',
    'Kalkanlara 3× hasar':'3× damage to shields',
    '%30 daha hızlı dolum':'30% faster charge','%35 daha hızlı dolum':'35% faster charge',
    'Vurulan tehditler 0,5 sn durur':'Hit threats stop for 0.5 s',
    'Patronlara 2× hasar':'2× damage to bosses',
    'Atış hattı 2× kalın':'Shot line 2× wider',
    '2× itme mesafesi, 1 hedef eksik':'2× push distance, 1 fewer target',
    'Geri itilenler 1 sn durur':'Pushed threats stop for 1 s',
    '%35 daha sık geri sarar':'Rewinds 35% more often',
    'Patronları da tam mesafe iter':'Pushes bosses the full distance too',
    "Geri itilenler canlarının %8'i kadar hasar alır":'Pushed threats take damage equal to 8% of their health',
    'Geri itilen yankı ve kopyalar anında silinir':'Pushed echoes and copies are erased instantly',
  };
  const effPart = p => {
    if (EFF_EN[p]) return EFF_EN[p];
    let m = p.match(/^\+%(\d+) (.+)$/);
    if (m && TERM[m[2]]) return `+${m[1]}% ${TERM[m[2]]}`;
    m = p.match(/^\+(\d+) (.+)$/);
    if (m && TERM[m[2]]) {
      let t = TERM[m[2]];
      if (m[1] !== '1' && (t === 'agent' || t === 'placement slot' || t === 'slot' || t === 'Full Scan charge')) t += 's';
      return `+${m[1]} ${t}`;
    }
    return p;
  };
  const effEN = e => e.split(' · ').map(effPart).join(' · ');

  for (const k in D.TREE) {
    for (const x of D.TREE[k].nodes) {
      for (const y of (Array.isArray(x) ? x : [x])) {
        set(y, 'name', NODE_EN[y.name] || y.name);
        set(y, 'eff', effEN(y.eff));
      }
    }
  }

  /* ---------- Kartlar, parçalar, bölümler ---------- */
  const PART_EN = {
    usb:'USB Drive', ssd:'SSD Drive', net:'Network Card', gpu:'Graphics Card', ram:'RAM', cpu:'Processor',
    sound:'Sound Card', bios:'BIOS / CMOS', psu:'Power Supply', router:'Gateway', raid:'Backup Array',
  };
  const SLOT_EN = { 'LGA SOKET':'LGA SOCKET', 'ATX 24-PİN':'ATX 24-PIN', 'OPTİK HAT':'OPTICAL LINK' };
  for (const list of [D.PART_META, D.PARTS, D.PLANNED_PARTS]) {
    for (const p of list || []) {
      set(p, 'name', PART_EN[p.id]);
      set(p, 'slot', SLOT_EN[p.slot]);
    }
  }
  const BOARD_EN = { main:'Motherboard', srv:'Server Board' };
  const ZONE_EN = {
    'I/O · DEPOLAMA':'I/O · STORAGE', 'VERİ YOLU':'DATA BUS', 'GENİŞLEME':'EXPANSION', 'BELLEK · ÇEKİRDEK':'MEMORY · CORE',
    'GÜÇ · VRM':'POWER · VRM', 'AĞ OMURGASI':'NETWORK SPINE', 'DEPOLAMA':'STORAGE', 'ÇEKİRDEK II':'CORE II',
  };
  for (const b of D.BOARDS) {
    set(b, 'name', BOARD_EN[b.id]);
    for (const z of b.zones || []) set(z, 1, ZONE_EN[z[1]]);
    for (const e of b.emptySlots || []) set(e, 'slot', SLOT_EN[e.slot]);
  }

  const SUB_EN = {
    usb:'One port, a splitting line', usb2:'Three lanes, one entrance', usb3:'Twin ports',
    ssd:'Two data buses, flash blocks', ssd2:'Cache layer', ssd3:'Three-channel RAID',
    net:'Two ports, merging paths', net2:'Routing table', net3:'Gateway',
    gpu:'Shader core grid', gpu2:'Texture units', gpu3:'Display pipeline',
    ram:'Three ports, memory grid', ram2:'Dual channel', ram3:'Cache hierarchy',
    cpu:'Four paths, a three-entrance core', cpu2:'Pipeline', cpu3:'Core: the last line',
    sound:'Left and right channels', sound2:'Echo chamber', sound3:'Channel mixer',
    bios:'Boot chain', bios2:'CMOS memory', bios3:'Secure boot',
    psu:'Main power rail', psu2:'Voltage regulator', psu3:'High current',
    router:'Five ports, one gate', router2:'Load balancer', router3:'Outer network shield',
    raid:'Four disk stripes', raid2:'Parity disk', raid3:'Zero-Day',
  };
  for (const s of D.STAGES) {
    set(s, 'sub', SUB_EN[s.id]);
    set(s, 'name', PART_EN[s.part || s.id]);
  }

  H404.onLang(l => { for (const p of patches) p.o[p.k] = l === 'en' ? p.en : p.tr; });
})(window.H404);
