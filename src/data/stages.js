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

  // Tasarlanmamış (taslak) donanım bölümleri — Claude tasarımına hazır yuvalar.
  // Bir parçayı oyuna açmak için PART_META'ya taşıyıp STAGES dizisine alt bölümlerini eklemeniz yeterlidir.
  const PLANNED_PARTS = [
    { id:'sound',  name:'Ses Kartı',        label:'SND-DSP',  board:'main', slot:'PCIe ×1',    pos:[244, 104], planned:true, plannedStages:3,
      desc:'Ses işleme yongası, yalıtılmış analog kanallar ve yankı hatları.' },
    { id:'bios',   name:'BIOS / CMOS',      label:'UEFI-ROM', board:'main', slot:'SPI ROM',    pos:[396, 278], planned:true, plannedStages:3,
      desc:'Önyükleme belleği, CMOS pili ve düşük seviye sistem denetimi.' },
    { id:'psu',    name:'Güç Kaynağı',      label:'PSU-850W', board:'srv',  slot:'ATX 24-PİN', pos:[92, 104],  planned:true, plannedStages:3,
      desc:'Ana güç dağıtımı, voltaj regülatörleri ve yüksek akım kanalları.' },
    { id:'router', name:'Ağ Geçidi',        label:'GW-10G',   board:'srv',  slot:'SFP+ 10G',   pos:[244, 278], planned:true, plannedStages:3,
      desc:'Fiber optik yönlendirici, çoklu port dağıtımı ve dış ağ kalkanı.' },
    { id:'raid',   name:'Yedekleme Dizisi', label:'NAS-RAID', board:'srv',  slot:'SAS RAID',   pos:[396, 104], planned:true, plannedStages:3,
      desc:'Sıcak değişimli 4 yuvalı disk dizisi ve yedekleme deposu.' },
  ];

  const PART_BY_ID = Object.fromEntries(PART_META.map(p => [p.id, p]));
  const PARTS = PART_META.map(({ id, name, label, board, slot, pos }) => ({ id, name, label, board, slot, pos }));

  // Bölüm başına düşman can çarpanı
  const HP_MUL = {
    usb:3.2,  usb2:6.5,  usb3:11.0,
    ssd:10.4, ssd2:7.8,  ssd3:11.0,
    net:11.6, net2:9.8,  net3:13.8,
    gpu:6.2,  gpu2:8.2,  gpu3:6.9,
    ram:13.8, ram2:19.5, ram3:23.2,
    cpu:21.9, cpu2:15.5, cpu3:13.0,
  };

  const PORTS = {
    usb:['USB','USB-C'],
    ssd:['SATA','M.2','NVMe'],
    net:['ETH','WLAN','BT'],
    gpu:['PCIe','HDMI','DP'],
    ram:['DDR','DMA','BUS'],
    cpu:['PCIe','SATA','USB-C','DMA'],
  };

  // Düşmanlar sırayla tanıtılır: her satır o bölüme kadar açılan tehditleri içerir
  const M = {
    v:['virus',6,0], w:['worm',4,0], t:['trojan',2,.05], s:['spy',2,.12],
    b:['bot',3,.05], l:['lbomb',2,.15], m:['miner',2,.12], r:['rootkit',2,.15],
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

  const partOf = st => st.part || st.id;
  const partStages = pid => STAGES.map((s, i) => i).filter(i => partOf(STAGES[i]) === pid);
  function stageCode(i) {
    const pid = partOf(STAGES[i]);
    const pi = PARTS.findIndex(p => p.id === pid);
    const li = partStages(pid).indexOf(i);
    return `${pi + 1}-${li + 1}`;
  }
  const gateCode = sid => stageCode(STAGES.findIndex(x => x.id === sid));

  Object.assign(H404.data, {
    latticeMap, genMap, BOARDS, PART_META, PARTS, PLANNED_PARTS, HP_MUL, STAGES, FIRST_SEEN,
    partOf, partStages, stageCode, gateCode,
  });
})(window.H404);
