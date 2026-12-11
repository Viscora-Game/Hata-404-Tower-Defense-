/* =====================================================================
 *  SERVİS ÇALIŞANI — ÇEVRİMDIŞI OYNAMA (Play Store / ana ekran uygulaması)
 *  Dosya eklediğinde ASSETS'e yaz ve VERSION'ı artır; eski önbellek silinir.
 * ===================================================================== */
const VERSION = 'h404-v1.2.59';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'privacy.html',
  'favicon.ico',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/icon-180.png',
  'styles/tokens.css',
  'styles/hud.css',
  'styles/screens.css',
  'styles/settings.css',
  'src/namespace.js',
  'src/i18n.js',
  'src/lang/en-ui.js',
  'src/data/enemies.js',
  'src/data/defenses.js',
  'src/data/stages.js',
  'src/lang/en-data.js',
  'src/core/save.js',
  'src/core/map.js',
  'src/core/audio.js',
  'src/core/view.js',
  'src/core/simulation.js',
  'src/render/primitives.js',
  'src/render/units.js',
  'src/render/skillIcons.js',
  'src/render/board.js',
  'src/render/scene.js',
  'src/render/partModels.js',
  'src/ui/icons.js',
  'src/ui/hud.js',
  'src/ui/tutor.js',
  'src/ui/mobo.js',
  'src/ui/screens.js',
  'src/ui/upgrades.js',
  'src/ui/result.js',
  'src/ui/settings.js',
  'src/input.js',
  'src/main.js',
];

self.addEventListener('install', e => {
  // cache:'reload' → tarayıcının HTTP önbelleği atlanır; sunucu dosyaları 10 dk önbelleğe aldığı için
  // aksi hâlde yeni sürümün önbelleğine eski index.html ile yeni kod karışık girebilir
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache:'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Sayfanın kendisi (gezinme): önce ağ, çevrimdışıysa önbellek → güncel HTML her zaman güncel koda denk gelir
// Diğer dosyalar: önce önbellek; yoksa ağ (ve başarılı yanıtı önbelleğe ekle)
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request, { cache:'no-store' })
      .catch(() => caches.match(e.request, { ignoreSearch:true }).then(hit => hit || caches.match('index.html'))));
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch:true }).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
