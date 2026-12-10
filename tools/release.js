#!/usr/bin/env node
/* =====================================================================
 *  SÜRÜM ARACI
 *  Sürüm numarası iki yerde yaşar: src/ui/settings.js (VERSION) ve sw.js (VERSION).
 *  Biri unutulursa eski önbellek yeni kodla karışır. Bu betik ikisini birlikte günceller
 *  ve sw.js ASSETS listesinde eksik/fazla dosya olup olmadığını denetler.
 *
 *    node tools/release.js            → yama numarasını artır (1.2.51 → 1.2.52) + denetle
 *    node tools/release.js 1.3.0      → belirli sürüme geç + denetle
 *    node tools/release.js --check    → yalnızca denetle, dosyalara dokunma
 * ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

const SETTINGS = 'src/ui/settings.js';
const SW = 'sw.js';
const RE_SET = /const VERSION = '(\d+\.\d+\.\d+)';/;
const RE_SW = /const VERSION = 'h404-v(\d+\.\d+\.\d+)';/;

const arg = process.argv[2];
const checkOnly = arg === '--check';
let failed = false;
const fail = msg => { failed = true; console.error('HATA: ' + msg); };

// ---------- sürüm ----------
const setSrc = rd(SETTINGS), swSrc = rd(SW);
const vSet = (setSrc.match(RE_SET) || [])[1];
const vSw = (swSrc.match(RE_SW) || [])[1];
if (!vSet) fail(`${SETTINGS} içinde VERSION bulunamadı`);
if (!vSw) fail(`${SW} içinde VERSION bulunamadı`);
if (vSet && vSw && vSet !== vSw) fail(`sürümler farklı: settings ${vSet}, sw ${vSw}`);

if (!checkOnly && vSet) {
  let next;
  if (arg) {
    if (!/^\d+\.\d+\.\d+$/.test(arg)) { console.error('Sürüm x.y.z biçiminde olmalı'); process.exit(1); }
    next = arg;
  } else {
    const p = vSet.split('.').map(Number);
    p[2] += 1;
    next = p.join('.');
  }
  wr(SETTINGS, setSrc.replace(RE_SET, `const VERSION = '${next}';`));
  wr(SW, swSrc.replace(RE_SW, `const VERSION = 'h404-v${next}';`));
  console.log(`Sürüm: ${vSet} → ${next}`);
}

// ---------- ASSETS denetimi ----------
const assetsBlock = (rd(SW).match(/const ASSETS = \[([\s\S]*?)\];/) || [])[1] || '';
const assets = new Set([...assetsBlock.matchAll(/'([^']+)'/g)].map(m => m[1]));
const html = rd('index.html');
const fromHtml = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes:true })
  .flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const onDisk = [...walk('src'), ...walk('styles')].filter(f => /\.(js|css)$/.test(f));

for (const f of new Set([...fromHtml, ...onDisk])) {
  if (!assets.has(f)) fail(`sw.js ASSETS listesinde yok: ${f}`);
}
for (const f of assets) {
  if (f === './') continue;
  if (!fs.existsSync(path.join(ROOT, f))) fail(`ASSETS listesindeki dosya diskte yok: ${f}`);
}

if (failed) process.exit(1);
console.log(`Denetim tamam: ${assets.size} dosya önbellek listesinde.`);
