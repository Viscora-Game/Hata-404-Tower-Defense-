/* =====================================================================
 *  VERİ — DONANIM PARÇALARI, HARİTA ÜRETECİ VE 18 BÖLÜM TANIMI
 * ===================================================================== */
((H404) => {
  'use strict';

  function latticeMap() {
    const cols = [300, 560, 820, 1080];
    const rows = [220, 450, 680];
    const nodes = [];
    const edges = [];
    cols.forEach((x, c) => rows.forEach((y, r) => nodes.push({ id:`n${c}${r}`, x, y })));
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 3; r++) {
        if (c < 3) edges.push([`n${c}${r}`, `n${c+1}${r}`, 44]);
        if (r < 2) edges.push([`n${c}${r}`, `n${c}${r+1}`, 34]);
      }
    }
    nodes.push(
      { id:'L', x:70,   y:450, entry:'DMA' },
      { id:'T', x:560,  y:95,  entry:'PCIe' },
      { id:'S', x:70,   y:720, entry:'SATA' },
      { id:'k', x:1380, y:450, core:true },
    );
    edges.push(['L','n01',54], ['T','n10',50], ['S','n02',50], ['n30','k',48], ['n31','k',54], ['n32','k',48]);
    return { nodes, edges };
  }

  // Alt bölüm haritaları: tohumlu katmanlı harita üreteci.
  // Katmanlar soldan sağa dizilir; ardışık katmanlar merdiven eşleşmesiyle bağlanır (yollar kesişmez).
  function genMap(seed, nEntry, layers, ports) {
    let s = (seed * 7919 + 17) % 2147483647;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const nodes = [];
    const edges = [];
    const ys = cnt => {
      if (cnt === 1) return [450];
      const span = Math.min(620, 210 * (cnt - 1));
      return Array.from({ length:cnt }, (_, j) => 450 - span / 2 + span * j / (cnt - 1));
    };
    const stair = (A, B, w) => {
      const pa = i => A.length === 1 ? .5 : i / (A.length - 1);
      const pb = j => B.length === 1 ? .5 : j / (B.length - 1);
      let i = 0, j = 0;
      edges.push([A[0], B[0], w()]);
      while (i < A.length - 1 || j < B.length - 1) {
        if (i === A.length - 1) j++;
        else if (j === B.length - 1) i++;
        else {
          const d = pa(i + 1) - pb(j + 1);
          if (d < -.05) i++;
          else if (d > .05) j++;
          else { i++; j++; }
        }
        edges.push([A[i], B[j], w()]);
      }
    };
    const L = layers.length, x0 = 300, x1 = 1240;
    const cols = layers.map((cnt, li) => ys(cnt).map((y, j) => {
      const id = `n${li}_${j}`;
      nodes.push({
        id,
        x: Math.round(x0 + (x1 - x0) * li / Math.max(1, L - 1) + (rnd() - .5) * 60),
        y: Math.round(Math.max(140, Math.min(760, y + (cnt > 1 ? (rnd() - .5) * 50 : 0)))),
      });
      return id;
    }));
    const ents = ys(nEntry).map((y, j) => {
      const id = `E${j}`;
      nodes.push({ id, x:70, y:Math.round(Math.max(150, Math.min(750, y))), entry:ports[j % ports.length] });
      return id;
    });
    nodes.push({ id:'k', x:1470, y:450, core:true });
    stair(ents, cols[0], () => 54);
    for (let li = 0; li < L - 1; li++) stair(cols[li], cols[li + 1], () => 40 + Math.round(rnd() * 6));
    for (const id of cols[L - 1]) edges.push([id, 'k', 54]);
    // Aynı katmanda komşu düğümler arası dikey kısa yollar
    for (let li = 1; li < L - 1; li++) {
      for (let j = 0; j < cols[li].length - 1; j++) {
        if (rnd() < .35) edges.push([cols[li][j], cols[li][j + 1], 34]);
      }
    }
    return { nodes, edges };
  }

  // Anakart / donanım kartları: 2+ kartta parça (oynanabilir veya taslak) olduğunda
  // üstteki kart sekmeleri otomatik görünür.
  const BOARDS = [
    {
      id:'main', code:'MB-01', name:'Anakart', rev:'ATX REV 2.1', chip:'AV-PCH',
      colors:['#143c28', '#0c281a', '#081b11'], border:'#3c7654',
      zones:[[92, 'I/O · DEPOLAMA'], [244, 'VERİ YOLU'], [396, 'GENİŞLEME'], [548, 'BELLEK · ÇEKİRDEK']],
      pins:[[56, 6, 'HD_AUDIO'], [128, 5, 'SYS_FAN'], [484, 8, 'F_PANEL']],
      emptySlots:[
        { pos:[244, 104], slot:'PCIe ×1' },
        { pos:[396, 278], slot:'SPI ROM' },
      ],
    },
    {
      id:'srv', code:'MB-02', name:'Sunucu Kartı', rev:'RACK REV 1.0', chip:'SRV-BMC',
      colors:['#132f3d', '#0b202b', '#06131a'], border:'#3a6e84',
      zones:[[92, 'GÜÇ · VRM'], [244, 'AĞ OMURGASI'], [396, 'DEPOLAMA'], [548, 'ÇEKİRDEK II']],
      pins:[[56, 6, 'IPMI_AUX'], [128, 5, 'RACK_FAN'], [484, 8, 'PWR_CTRL']],
      emptySlots:[
        { pos:[92,  278], slot:'VRM / FAN' },
        { pos:[244, 104], slot:'PCIe ×8' },
        { pos:[396, 278], slot:'OPTİK HAT' },
        { pos:[548, 104], slot:'ECC DIMM' },
        { pos:[548, 278], slot:'BLADE CPU' },
      ],
    },
  ];

  // Her oynanabilir donanım parçasının ortak görsel teması, anakart yerleşimi ve ana haritası
  // Kart koordinat sistemi: 640×380 (4 sütun × 2 satır = kart başına 8 ferah yuva)
  const PART_META = [
    { id:'usb', name:'USB Bellek',  tint:'#0f2117', label:'USB-CTRL', board:'main', slot:'USB 3.0',    pos:[92, 104],
      map:{ nodes:[{id:'in',x:70,y:450,entry:'USB'},{id:'b',x:360,y:450},{id:'c',x:620,y:260},{id:'d',x:620,y:640},
                   {id:'e',x:960,y:260},{id:'f',x:960,y:640},{id:'g',x:1220,y:450},{id:'k',x:1480,y:450,core:true}],
            edges:[['in','b',62],['b','c',48],['b','d',48],['c','e',48],['d','f',48],['c','f',34],['e','g',48],['f','g',48],['g','k',62]] } },
    { id:'ssd', name:'SSD Disk',    tint:'#121a24', label:'NVME-SSD', board:'main', slot:'M.2 NVMe',   pos:[92, 278],
      map:{ nodes:[{id:'S',x:70,y:250,entry:'SATA'},{id:'M',x:70,y:650,entry:'M.2'},{id:'a',x:300,y:250},{id:'b',x:300,y:650},
                   {id:'c',x:560,y:140},{id:'d',x:560,y:450},{id:'e',x:560,y:760},{id:'f',x:820,y:300},{id:'g',x:820,y:600},
                   {id:'h',x:1080,y:150},{id:'i',x:1080,y:450},{id:'j',x:1080,y:750},{id:'m',x:1290,y:450},{id:'k',x:1490,y:450,core:true}],
            edges:[['S','a',54],['M','b',54],['a','c',42],['a','d',42],['b','d',42],['b','e',42],['c','f',42],['d','f',42],['d','g',42],['e','g',42],
                   ['f','h',40],['f','i',42],['g','i',42],['g','j',40],['h','m',40],['i','m',46],['j','m',40],['m','k',58]] } },
    { id:'net', name:'Ağ Kartı',    tint:'#0e1a24', label:'NIC-1000', board:'main', slot:'ETH / WLAN', pos:[244, 278],
      map:{ nodes:[{id:'i1',x:70,y:180,entry:'ETH'},{id:'i2',x:70,y:730,entry:'WLAN'},{id:'a',x:330,y:180},{id:'b',x:330,y:730},
                   {id:'c',x:600,y:330},{id:'d',x:600,y:590},{id:'e',x:880,y:170},{id:'f',x:880,y:450},{id:'g',x:880,y:730},
                   {id:'h',x:1160,y:320},{id:'i',x:1160,y:600},{id:'k',x:1460,y:460,core:true}],
            edges:[['i1','a',54],['i2','b',54],['a','e',44],['a','c',44],['b','d',44],['b','g',44],['c','f',44],['d','f',44],
                   ['e','h',44],['f','h',44],['f','i',44],['g','i',44],['h','k',54],['i','k',54]] } },
    { id:'gpu', name:'Ekran Kartı', tint:'#1a1424', label:'GPU-X16',  board:'main', slot:'PCIe ×16',   pos:[396, 104],
      map:{ nodes:[{id:'P',x:70,y:450,entry:'PCIe'},{id:'D',x:720,y:790,entry:'HDMI'},{id:'a',x:280,y:450},{id:'b',x:480,y:230},{id:'c',x:480,y:670},
                   {id:'d',x:720,y:450},{id:'x',x:720,y:670},{id:'e',x:960,y:230},{id:'f',x:960,y:670},{id:'g',x:1200,y:450},{id:'k',x:1470,y:450,core:true}],
            edges:[['P','a',58],['a','b',44],['a','c',44],['b','d',42],['c','d',42],['b','e',44],['d','e',40],['d','f',40],['c','x',38],
                   ['D','x',50],['x','f',40],['e','g',44],['f','g',44],['g','k',58]] } },
    { id:'ram', name:'RAM',         tint:'#141515', label:'DDR-DIMM', board:'main', slot:'DDR5 DIMM',  pos:[548, 104], map:latticeMap() },
    { id:'cpu', name:'İşlemci',     tint:'#1d1214', label:'CPU-SKT',  board:'main', slot:'LGA SOKET',  pos:[548, 278],
      map:{ nodes:[{id:'A',x:70,y:170,entry:'PCIe'},{id:'B',x:70,y:730,entry:'SATA'},{id:'C',x:800,y:800,entry:'USB-C'},
                   {id:'a',x:300,y:170},{id:'b',x:300,y:730},{id:'t',x:680,y:120},{id:'c',x:540,y:330},{id:'d',x:540,y:600},
                   {id:'x',x:800,y:700},{id:'e',x:820,y:450},{id:'f',x:1060,y:250},{id:'g',x:1060,y:650},{id:'h',x:1280,y:450},{id:'k',x:1490,y:450,core:true}],
            edges:[['A','a',54],['B','b',54],['C','x',50],['a','t',40],['t','f',40],['a','c',44],['b','d',44],['c','e',44],['d','e',44],['c','d',34],
                   ['x','d',40],['x','g',40],['e','f',40],['e','g',40],['f','h',44],['g','h',44],['f','k',40],['g','k',40],['h','k',54]] } },
  ];

  // MB-01 genişlemesi (Ses Kartı, BIOS) ve MB-02 Sunucu Kartı parçaları
  PART_META.push(
    { id:'sound',  name:'Ses Kartı',        tint:'#121b24', label:'SND-DSP',  board:'main', slot:'PCIe ×1',    pos:[244, 104],
      // Sol ve sağ kanal: iç içe dalgalanan iki şerit, iki köprüyle birbirine bağlı
      map:{ nodes:[{id:'L',x:70,y:250,entry:'L-KANAL'},{id:'R',x:70,y:650,entry:'R-KANAL'},
                   {id:'a1',x:260,y:250},{id:'a2',x:450,y:140},{id:'a3',x:650,y:330},{id:'a4',x:850,y:140},{id:'a5',x:1050,y:330},
                   {id:'b1',x:260,y:650},{id:'b2',x:450,y:760},{id:'b3',x:650,y:570},{id:'b4',x:850,y:760},{id:'b5',x:1050,y:570},
                   {id:'m',x:1250,y:450},{id:'k',x:1470,y:450,core:true}],
            edges:[['L','a1',54],['a1','a2',44],['a2','a3',44],['a3','a4',44],['a4','a5',44],['a5','m',46],
                   ['R','b1',54],['b1','b2',44],['b2','b3',44],['b3','b4',44],['b4','b5',44],['b5','m',46],
                   ['a3','b3',34],['a5','b5',34],['m','k',58]] } },
    { id:'bios',   name:'BIOS / CMOS',      tint:'#1a1a12', label:'UEFI-ROM', board:'main', slot:'SPI ROM',    pos:[396, 278],
      // Tek sıra önyükleme zinciri: dolambaçlı, dar ve tek yol
      map:{ nodes:[{id:'in',x:70,y:160,entry:'SPI'},{id:'a',x:1180,y:160},{id:'b',x:1180,y:450},{id:'c',x:330,y:450},
                   {id:'d',x:330,y:740},{id:'k',x:1450,y:740,core:true}],
            edges:[['in','a',42],['a','b',40],['b','c',40],['c','d',40],['d','k',46]] } },
    { id:'psu',    name:'Güç Kaynağı',      tint:'#1f1510', label:'PSU-850W', board:'srv',  slot:'ATX 24-PİN', pos:[92, 104],
      // Kalın ana güç hattı ve ondan ayrılıp yeniden bağlanan ince kollar
      map:{ nodes:[{id:'P',x:70,y:450,entry:'ATX'},{id:'E',x:70,y:170,entry:'EPS'},{id:'u0',x:330,y:170},
                   {id:'a',x:330,y:450},{id:'b',x:620,y:450},{id:'c',x:910,y:450},{id:'d',x:1200,y:450},
                   {id:'u1',x:470,y:220},{id:'l1',x:765,y:690},{id:'u2',x:1055,y:220},{id:'k',x:1470,y:450,core:true}],
            edges:[['P','a',70],['a','b',66],['b','c',66],['c','d',66],['d','k',70],
                   ['E','u0',46],['u0','u1',38],['a','u1',34],['u1','b',34],['b','l1',34],['l1','c',34],['c','u2',34],['u2','d',34]] } },
    { id:'router', name:'Ağ Geçidi',        tint:'#0f1a20', label:'GW-10G',   board:'srv',  slot:'SFP+ 10G',   pos:[244, 278],
      // Beş giriş portu tek bir kapıda toplanır, sonra üç hatta dağılır
      map:{ nodes:[{id:'E0',x:70,y:140,entry:'WAN'},{id:'E1',x:70,y:295,entry:'SFP1'},{id:'E2',x:70,y:450,entry:'SFP2'},
                   {id:'E3',x:70,y:605,entry:'SFP3'},{id:'E4',x:70,y:760,entry:'LAN'},
                   {id:'p0',x:250,y:140},{id:'p1',x:250,y:295},{id:'p2',x:250,y:450},{id:'p3',x:250,y:605},{id:'p4',x:250,y:760},
                   {id:'G',x:560,y:450},{id:'h1',x:850,y:220},{id:'h2',x:850,y:450},{id:'h3',x:850,y:680},
                   {id:'i1',x:1160,y:220},{id:'i3',x:1160,y:680},{id:'k',x:1460,y:450,core:true}],
            edges:[['E0','p0',44],['E1','p1',44],['E2','p2',44],['E3','p3',44],['E4','p4',44],
                   ['p0','G',38],['p1','G',38],['p2','G',40],['p3','G',38],['p4','G',38],
                   ['G','h1',46],['G','h2',46],['G','h3',46],['h1','h2',34],['h2','h3',34],
                   ['h1','i1',44],['h3','i3',44],['i1','k',46],['h2','k',50],['i3','k',46]] } },
    { id:'raid',   name:'Yedekleme Dizisi', tint:'#131a1a', label:'NAS-RAID', board:'srv',  slot:'SAS RAID',   pos:[396, 104],
      // Dört paralel disk şeridi, iki denetleyici ve sıcak değişim köprüsü
      map:{ nodes:[{id:'A',x:70,y:285,entry:'SAS-A'},{id:'B',x:70,y:615,entry:'SAS-B'},{id:'s1',x:260,y:285},{id:'s2',x:260,y:615},
                   {id:'p1',x:430,y:190},{id:'p2',x:430,y:375},{id:'p3',x:430,y:525},{id:'p4',x:430,y:710},
                   {id:'q1',x:1000,y:190},{id:'q2',x:1000,y:375},{id:'q3',x:1000,y:525},{id:'q4',x:1000,y:710},
                   {id:'r1',x:1200,y:285},{id:'r2',x:1200,y:615},{id:'k',x:1460,y:450,core:true}],
            edges:[['A','s1',54],['B','s2',54],['s1','p1',40],['s1','p2',40],['s2','p3',40],['s2','p4',40],
                   ['p1','q1',40],['p2','q2',40],['p3','q3',40],['p4','q4',40],['q2','q3',34],
                   ['q1','r1',42],['q2','r1',42],['q3','r2',42],['q4','r2',42],['r1','k',50],['r2','k',50]] } },
  );
  const PLANNED_PARTS = [];

  const PART_BY_ID = Object.fromEntries(PART_META.map(p => [p.id, p]));
  const PARTS = PART_META.map(({ id, name, label, board, slot, pos }) => ({ id, name, label, board, slot, pos }));

  // Bölüm başına düşman can çarpanı
  const HP_MUL = {
    // Bayt ekonomisi başlangıç temposuna göre dengelendi:
    // 1-1 sıfır yükseltmeyle en iyi yerleşim + hız aşırtmada ~%20-25 bütünlükle geçilir (kusursuz için yükseltme gerekir).
    // İlk parçalar kademeli: 1-2 ve 1-3 eskiden her bölümde ikiye katlanıyordu (4,5 → 7,6), yeni oyuncu takılıyordu.
    usb:2.2,  usb2:2.1,  usb3:3.0,
    ssd:3.6,  ssd2:4.5,  ssd3:5.6,
    net:6.8,  net2:7.4,  net3:10.0,
    // GPU ~1,4× yükseltildi, RAM ~0,65× indirildi: NET 3-3 → GPU → RAM arası çukur ve 3,8× duvar kalktı
    gpu:6.7,  gpu2:9.7,  gpu3:8.1,
    ram:12.5, ram2:11.1, ram3:12.2,
    cpu:22.3, cpu2:21.7, cpu3:21.0,
    sound:31.0, sound2:28.0, sound3:22.6,
    bios:31.0,  bios2:37.2,  bios3:38.2,
    psu:43.5,   psu2:45.9,   psu3:44.7,
    router:58.1, router2:56.6, router3:59.7,
    raid:69.8,  raid2:67.9,  raid3:59.7,
  };

  const PORTS = {
    usb:['USB','USB-C'],
    ssd:['SATA','M.2','NVMe'],
    net:['ETH','WLAN','BT'],
    gpu:['PCIe','HDMI','DP'],
    ram:['DDR','DMA','BUS'],
    cpu:['PCIe','SATA','USB-C','DMA'],
    sound:['L-KANAL','R-KANAL','S/PDIF'],
    bios:['SPI','LPC','JTAG'],
    psu:['ATX','EPS','PCIe-8','SATA-G'],
    router:['WAN','SFP+','LAN','ETH'],
    raid:['SAS-A','SAS-B','SATA','NVMe'],
  };

  // Düşmanlar sırayla tanıtılır: her satır o bölüme kadar açılan tehditleri içerir
  const M = {
    v:['virus',6,0], w:['worm',4,0], t:['trojan',2,.05], s:['spy',2,.12],
    b:['bot',3,.05], l:['lbomb',2,.15], m:['miner',2,.12], r:['rootkit',2,.15],
    e:['echo',3,0], k:['bootkit',2,0], g:['surge',3,0], d:['ddos',.7,0], p:['replica',2,0],
  };
  const mixOf = (keys, intro) => keys.split('').map(k => {
    const m = [...M[k]];
    if (intro && k === intro[0]) m[2] = intro[1];
    return m;
  });

  const STAGES = [
    // parça, id, alt başlık, toplam, süre, bonus, karışım, olaylar, harita
    ['usb','usb',  'Tek port, ikiye ayrılan hat',   380,  70,  45, mixOf('v'),                    [], PART_BY_ID.usb.map],
    ['usb','usb2', 'Üç şerit, tek giriş',           500,  75,  55, mixOf('vw', ['w', .15]),       [], genMap(12, 1, [3,3,2], PORTS.usb)],
    ['usb','usb3', 'Çift port',                     620,  80,  65, mixOf('vw'),                   [], genMap(13, 2, [2,3,3,2], PORTS.usb)],
    ['ssd','ssd',  'İki veri yolu, flaş blokları',  720,  90,  75, mixOf('vwt', ['t', .1]),       [], PART_BY_ID.ssd.map],
    ['ssd','ssd2', 'Önbellek katmanı',              820,  95,  85, mixOf('vwts', ['s', .2]),      [], genMap(21, 2, [3,3,2,3], PORTS.ssd)],
    ['ssd','ssd3', 'Üç kanallı RAID',               920, 100,  95, mixOf('vwts'),                 [], genMap(22, 3, [3,2,3,2], PORTS.ssd)],
    ['net','net',  'İki port, birleşen yollar',    1020, 100, 100, mixOf('vwtsb', ['b', .1]),     [], PART_BY_ID.net.map],
    ['net','net2', 'Yönlendirici tablosu',         1120, 105, 108, mixOf('vwtsbl', ['l', .2]),    [], genMap(31, 2, [2,3,3,2], PORTS.net)],
    ['net','net3', 'Ağ geçidi',                    1220, 110, 116, mixOf('vwtsbl'),               [[.85,'ransom']], genMap(35, 3, [3,3,3], PORTS.net)],
    ['gpu','gpu',  'Gölgelendirici çekirdek ağı',  1320, 115, 124, mixOf('vwtsblm', ['m', .15]),  [[.6,'ransom']], PART_BY_ID.gpu.map],
    ['gpu','gpu2', 'Doku birimleri',               1420, 118, 132, mixOf('vwtsblm'),              [[.5,'ransom'],[.9,'ransom']], genMap(41, 3, [3,3,4,3], PORTS.gpu)],
    ['gpu','gpu3', 'Görüntü hattı',                1520, 122, 140, mixOf('vwtsblm'),              [[.4,'ransom'],[.75,'ransom'],[.95,'ransom']], genMap(42, 2, [3,3,4,2], PORTS.gpu)],
    ['ram','ram',  'Üç port, bellek ızgarası',     1640, 125, 150, mixOf('vwtsblmr', ['r', .15]), [[.4,'ransom'],[.85,'ransom']], PART_BY_ID.ram.map],
    ['ram','ram2', 'Çift kanal',                   1780, 128, 160, mixOf('vwtsblmr'),             [[.5,'ransom'],[.92,'c2']], genMap(51, 3, [3,3,3,3], PORTS.ram)],
    ['ram','ram3', 'Önbellek hiyerarşisi',         1920, 132, 170, mixOf('vwtsblmr'),             [[.3,'ransom'],[.6,'c2'],[.9,'ransom']], genMap(52, 3, [2,4,3,2], PORTS.ram)],
    ['cpu','cpu',  'Dört yol, üç girişli çekirdek',2080, 136, 190, mixOf('vwtsblmr'),             [[.3,'c2'],[.6,'ransom'],[.9,'c2']], PART_BY_ID.cpu.map],
    ['cpu','cpu2', 'Boru hattı',                   2240, 142, 215, mixOf('vwtsblmr'),             [[.25,'ransom'],[.5,'c2'],[.75,'ransom'],[.92,'c2']], genMap(61, 3, [3,4,4,3], PORTS.cpu)],
    ['cpu','cpu3', 'Çekirdek: son savunma',        2400, 150, 280, mixOf('vwtsblmr'),             [[.25,'c2'],[.5,'ransom'],[.7,'c2'],[.85,'ransom'],[.95,'c2']], genMap(62, 4, [3,4,3,3], PORTS.cpu)],
    // MB-01 genişlemesi: her parça yeni bir tehdit tanıtır
    ['sound','sound', 'Sol ve sağ kanal',          2000, 150, 240, mixOf('vwtsblmre', ['e', .1]),      [[.4,'ransom'],[.8,'c2']], PART_BY_ID.sound.map],
    ['sound','sound2','Yankı odası',               2080, 152, 250, mixOf('vwtsblmre'),                 [[.35,'c2'],[.7,'ransom'],[.92,'ransom']], genMap(71, 2, [3,3,3,2], PORTS.sound)],
    ['sound','sound3','Kanal karıştırıcı',         2160, 155, 260, mixOf('vwtsblmre'),                 [[.3,'ransom'],[.6,'c2'],[.9,'c2']], genMap(72, 2, [2,3,4,3], PORTS.sound)],
    ['bios','bios',   'Önyükleme zinciri',         2240, 158, 270, mixOf('vwtsblmrek', ['k', .1]),     [[.5,'ransom'],[.9,'c2']], PART_BY_ID.bios.map],
    ['bios','bios2',  'CMOS belleği',              2320, 160, 280, mixOf('vwtsblmrek'),                [[.3,'c2'],[.6,'ransom'],[.9,'ransom']], genMap(81, 1, [2,3,3,2], PORTS.bios)],
    ['bios','bios3',  'Güvenli önyükleme',         2400, 162, 290, mixOf('vwtsblmrek'),                [[.25,'ransom'],[.5,'c2'],[.75,'ransom'],[.93,'c2']], genMap(82, 2, [3,3,3,3], PORTS.bios)],
    // MB-02 Sunucu Kartı
    ['psu','psu',     'Ana güç hattı',             2480, 165, 300, mixOf('vwtsblmrekg', ['g', .1]),    [[.4,'c2'],[.8,'ransom']], PART_BY_ID.psu.map],
    ['psu','psu2',    'Voltaj regülatörü',         2560, 168, 310, mixOf('vwtsblmrekg'),               [[.3,'ransom'],[.6,'c2'],[.9,'ransom']], genMap(91, 2, [3,4,3,3], PORTS.psu)],
    ['psu','psu3',    'Yüksek akım',               2640, 170, 320, mixOf('vwtsblmrekg'),               [[.25,'c2'],[.5,'ransom'],[.75,'c2'],[.95,'ransom']], genMap(92, 3, [3,3,4,3], PORTS.psu)],
    ['router','router', 'Beş port, tek kapı',      2600, 172, 330, mixOf('vwtsblmrekgd', ['d', .1]),   [[.4,'ransom'],[.8,'c2']], PART_BY_ID.router.map],
    ['router','router2','Yük dengeleyici',         2680, 175, 340, mixOf('vwtsblmrekgd'),              [[.3,'c2'],[.6,'ransom'],[.85,'c2']], genMap(101, 4, [3,4,3,3], PORTS.router)],
    ['router','router3','Dış ağ kalkanı',          2760, 178, 350, mixOf('vwtsblmrekgd'),              [[.25,'ransom'],[.5,'c2'],[.7,'ransom'],[.9,'c2']], genMap(102, 4, [4,4,3,3], PORTS.router)],
    ['raid','raid',   'Dört disk şeridi',          2800, 180, 360, mixOf('vwtsblmrekgdp', ['p', .1]),  [[.4,'c2'],[.75,'ransom'],[.95,'c2']], PART_BY_ID.raid.map],
    ['raid','raid2',  'Eşlik diski',               2900, 182, 380, mixOf('vwtsblmrekgdp'),             [[.3,'ransom'],[.55,'c2'],[.8,'ransom'],[.95,'c2']], genMap(111, 3, [4,4,4,3], PORTS.raid)],
    ['raid','raid3',  'Sıfırıncı Gün',             3000, 190, 450, mixOf('vwtsblmrekgdp'),             [[.2,'c2'],[.4,'ransom'],[.6,'c2'],[.8,'ransom'],[.97,'zeroday']], genMap(112, 4, [3,4,4,4], PORTS.raid)],
  ].map(([part, id, sub, total, duration, bonus, mix, events, map]) => {
    const meta = PART_BY_ID[part];
    return {
      id, part, name:meta.name, sub, total, duration, bonus, mix, events, map,
      hpMul: HP_MUL[id] ?? 3, tint: meta.tint, label: meta.label,
    };
  });

  // Her düşman türünün ilk kez göründüğü bölüm indeksi
  const FIRST_SEEN = (() => {
    const o = {};
    STAGES.forEach((st, i) => {
      for (const m of st.mix) o[m[0]] ??= i;
      for (const e of st.events) o[e[1]] ??= i;
    });
    return o;
  })();

  // Sonsuz mod: Sistem Stres Testi (6-3 İşlemci temizlenince açılır; 33 bölüm listesine dokunmaz)
  const BENCH_STAGE = {
    id:'bench', part:'bench', name:'Stres Testi', sub:'Sonsuz dalga · sistem dayanıklılık testi',
    label:'BENCH-01', tint:'#101d1c', endless:true, hpMul:12, total:0, duration:0, bonus:0,
    mix:mixOf('vwtsblmrekgdp'), events:[],
    map:genMap(404, 4, [3, 4, 4, 3], ['PCIe', 'ETH', 'NVMe', 'DMA']),
  };

  const partOf = st => st.part || st.id;
  const partStages = pid => STAGES.map((s, i) => i).filter(i => partOf(STAGES[i]) === pid);
  function stageCode(i) {
    if (i === 'bench') return '∞';
    const pid = partOf(STAGES[i]);
    const pi = PARTS.findIndex(p => p.id === pid);
    const li = partStages(pid).indexOf(i);
    return `${pi + 1}-${li + 1}`;
  }
  const gateCode = sid => stageCode(STAGES.findIndex(x => x.id === sid));

  Object.assign(H404.data, {
    latticeMap, genMap, BOARDS, PART_META, PARTS, PLANNED_PARTS, HP_MUL, STAGES, BENCH_STAGE, FIRST_SEEN,
    partOf, partStages, stageCode, gateCode,
  });
})(window.H404);
