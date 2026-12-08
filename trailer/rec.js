// Kare kare kayıt: node rec.js <sahne> [--test]
// Oyunu (yerel sunucu, localhost:8404) başsız Edge'de 1280×720 @2x açar, sanal saati 1/60 sn
// ilerletir, her kareyi ffmpeg'e JPEG olarak akıtır → work/<sahne>.mp4 (2560×1440, 60 fps)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('ffmpeg-static');
const SCENES = require('./scenes');

const URL = process.env.GAME_URL || 'http://localhost:8404/';
const FPS = 60;
const SAVE_KEY = 'antivirus-savunmasi-v3';
const LANG = process.env.TLANG || 'en';          // oyun dili: en | tr
const SUF = LANG === 'en' ? '' : '-' + LANG;

async function main() {
  const name = process.argv[2];
  const test = process.argv.includes('--test');
  const snap = process.argv.includes('--snap');   // yalnız 0,5 sn'de bir kare (hızlı önizleme)
  const sc = SCENES[name];
  if (!sc) { console.error('Sahne yok:', name, Object.keys(SCENES).join(', ')); process.exit(1); }
  fs.mkdirSync(path.join(__dirname, 'work'), { recursive:true });

  const browser = await chromium.launch({ channel:'msedge', headless:true, args:['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport:{ width:1280, height:720 }, deviceScaleFactor:2, locale:LANG === 'tr' ? 'tr-TR' : 'en-US' });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') console.log('[sayfa]', m.text()); });
  page.on('pageerror', e => console.log('[sayfa hata]', e.message));
  // Kayıt: sahnenin istediği oyuncu kaydı (dil, açılmış bölümler, ağaç) yüklenmeden önce yazılır
  await page.addInitScript(([k, s]) => { try { localStorage.setItem(k, s); } catch (e) {} }, [SAVE_KEY, JSON.stringify({ ...(sc.save || require('./save')), lang:LANG })]);
  await page.addInitScript({ path:path.join(__dirname, 'vclock.js') });
  await page.goto(URL, { waitUntil:'load' });
  await page.addScriptTag({ path:path.join(__dirname, 'director.js') });

  const step = (ms = 1000 / FPS) => page.evaluate(m => window.__step(m), ms);
  for (let i = 0; i < 20; i++) await step();       // yazı tipleri, ilk çizimler
  if (sc.setup) await sc.setup(page, step);

  const total = Math.round(sc.dur * FPS);
  const out = path.join(__dirname, 'work', name + SUF + (test ? '-test' : '') + '.mp4');
  const ff = snap ? null : spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', out], { stdio:['pipe', 'inherit', 'inherit'] });

  const vStart = await page.evaluate(() => window.__now());
  const acts = (sc.actions || []).slice().sort((a, b) => a.t - b.t);
  let ai = 0;
  const t0 = Date.now();
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    while (ai < acts.length && acts[ai].t <= t + 1e-6) { await acts[ai].fn(page, step); ai++; }
    await step();
    if (snap && f % 30 !== 0 && f !== total - 1) continue;
    const buf = await page.screenshot({ type:'jpeg', quality:92 });
    if (ff && !ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((test || snap) && (f % 30 === 0 || f === total - 1)) fs.writeFileSync(path.join(__dirname, 'work', `${name}-f${String(f).padStart(4, '0')}.jpg`), buf);
    if (f % 60 === 0) process.stdout.write(`\r${name}: ${f}/${total} kare · ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
  }
  if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
  const sfx = await page.evaluate(t => window.D.sfx.filter(s => s.t >= t).map(s => ({ t:(s.t - t) / 1000, name:s.name })), vStart);
  fs.writeFileSync(path.join(__dirname, 'work', name + SUF + '.sfx.json'), JSON.stringify(sfx));
  console.log(`\n${name}: tamam → ${out}`);
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
