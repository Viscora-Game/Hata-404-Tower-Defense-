# Fragman kurgusu: python edit.py [en]
# work/<sahne>.mp4 (2560×1440, 60 fps) → kırpma/yakınlaştırma + ekran yazısı → 1920×1080 klipler,
# birleştirme, ardından anlatım + müzik + efekt miksajı → out/hata404-trailer-<dil>.mp4
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
FF = os.path.join(ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
W = lambda *p: os.path.join(ROOT, 'work', *p)
A = lambda *p: os.path.join(ROOT, 'audio', *p)
LANG = sys.argv[1] if len(sys.argv) > 1 else 'en'
SUF = '' if LANG == 'en' else '-' + LANG
FONT = 'C\\:/Windows/Fonts/seguibl.ttf'
FPS = 60

def run(args):
    r = subprocess.run([FF, '-y', '-loglevel', 'error'] + args)
    if r.returncode: sys.exit('ffmpeg hata: ' + ' '.join(args[-3:]))

# Sahne: süre (kayıt), kadraj, yazı. Kadraj: 'full' tüm ekran, 'canvas' yan raylar kırpılır,
# ('zoom', z0, z1, cx, cy) kaynak koordinatında (2560×1440) merkez cx,cy etrafında z0→z1 yakınlaşma.
SCENES = [
    ('hook',  3.6, ('zoom', 1.20, 1.30, 1235, 720), {'en':'YOUR PC IS UNDER ATTACK', 'tr':'BİLGİSAYARIN SALDIRI ALTINDA'}),
    ('waves', 4.0, 'canvas',                         {'en':'VIRUSES COME IN WAVES', 'tr':'VİRÜSLER DALGA DALGA'}),
    ('build', 4.0, 'full',                           {'en':'SPEND BYTES · BUILD DEFENSES', 'tr':'BAYT HARCA · SAVUNMA KUR'}),
    ('ram',   4.4, ('zoom', 1.00, 1.45, 1780, 560),  {'en':'WATCH YOUR RAM', 'tr':'RAM’İNE DİKKAT ET'}),
    ('power', 4.0, 'canvas',                         {'en':'OVERCLOCK · FULL SCAN', 'tr':'HIZ AŞIRT · TAM TARAMA'}),
    ('boss',  3.8, ('zoom', 1.20, 1.32, 1235, 720),  {'en':'STOP THE BOSSES', 'tr':'PATRONLARI DURDUR'}),
    ('tree',  5.0, ('zoom', 1.06, 1.10, 1280, 650),  {'en':'UPGRADE EVERYTHING', 'tr':'HER ŞEYİ GELİŞTİR', 'y':'h*0.885'}),
    ('win',   2.8, ('zoom', 1.55, 1.80, 1280, 610),  {'en':'AIM FOR PERFECT', 'tr':'KUSURSUZ BİTİR', 'y':'h*0.06'}),
    ('end',   4.2, 'full',                           {'en':''}),
]

def esc(s):
    return s.replace('\\', '\\\\').replace(':', '\\:').replace("'", "’").replace('%', '\\%')

def caption(text, dur, y='h*0.80', size=66, t0=0.25):
    if not text:
        return ''
    t1 = dur - 0.15
    a = f"if(lt(t,{t0}),0,if(lt(t,{t0}+0.18),(t-{t0})/0.18,if(lt(t,{t1}-0.15),1,if(lt(t,{t1}),({t1}-t)/0.15,0))))"
    return (f",drawtext=fontfile='{FONT}':text='{esc(text)}':fontsize={size}:fontcolor=white:"
            f"x=(w-tw)/2:y={y}:box=1:boxcolor=0x06140c@0.62:boxborderw=26:"
            f"borderw=0:shadowcolor=black@0.5:shadowx=0:shadowy=4:alpha='{a}'")

def frame_filter(fr, dur):
    n = int(round(dur * FPS))
    if fr == 'full':
        return 'scale=1920:1080:flags=lanczos'
    if fr == 'canvas':
        return 'crop=2130:1198:170:121,scale=1920:1080:flags=lanczos'
    _, z0, z1, cx, cy = fr
    z = f"({z0}+({z1}-{z0})*on/{max(1, n - 1)})"
    # zoompan: kaynak boyutunda çalışır; x,y sol üst köşe
    return (f"zoompan=z='{z}':x='max(0,min(iw-iw/zoom,{cx}-iw/zoom/2))':y='max(0,min(ih-ih/zoom,{cy}-ih/zoom/2))'"
            f":d=1:s=1920x1080:fps={FPS}")

def build_clips():
    files = []
    for name, dur, fr, cap in SCENES:
        src, out = W(name + SUF + '.mp4'), W(f'c_{name}{SUF}.mp4')
        vf = frame_filter(fr, dur) + ',tpad=stop_mode=clone:stop_duration=2' + caption(cap.get(LANG, ''), dur, y=cap.get('y', 'h*0.80'))
        run(['-i', src, '-vf', vf, '-t', str(dur), '-r', str(FPS), '-c:v', 'libx264', '-preset', 'medium',
             '-crf', '16', '-pix_fmt', 'yuv420p', '-an', out])
        files.append(out)
        print('klip', name)
    lst = W(f'concat{SUF}.txt')
    with open(lst, 'w', encoding='utf-8') as f:
        for p in files:
            f.write(f"file '{p.replace(chr(92), '/')}'\n")
    run(['-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', W(f'video{SUF}.mp4')])

# Kapanış kartı yazısı (son sahneye üst katman): oyun adı çipin altında, mağaza satırı
END_LINE = {'en':'NOW ON GOOGLE PLAY', 'tr':'ŞİMDİ GOOGLE PLAY’DE'}
def end_overlay(t_end):
    t = t_end
    a1 = f"if(lt(t,{t}+0.35),0,min(1,(t-{t}-0.35)/0.3))"
    a2 = f"if(lt(t,{t}+1.9),0,min(1,(t-{t}-1.9)/0.3))"
    return (f"drawtext=fontfile='{FONT}':text='HATA 404 · TOWER DEFENSE':fontsize=58:fontcolor=white:"
            f"x=(w-tw)/2:y=h*0.72:shadowcolor=black@0.6:shadowy=4:alpha='{a1}',"
            f"drawtext=fontfile='{FONT}':text='{esc(END_LINE[LANG])}':fontsize=44:fontcolor=0xffb347:"
            f"x=(w-tw)/2:y=h*0.82:shadowcolor=black@0.6:shadowy=4:alpha='{a2}'")

# Anlatım bölümleri (kaynak saniye aralığı) → videodaki başlangıç
VO = {
    'en': ('vo_a.mp3', [
        (0.00, 2.40, 0.25),    # Your PC is under attack!
        (2.55, 5.33, 3.80),    # Viruses pour in — wave after wave.
        (5.42, 7.85, 7.85),    # Spend your Bytes… build your defense.
        (7.92, 11.70, 11.75),  # But watch your RAM…
        (11.80, 14.48, 16.15), # Overclock. Full Scan. Wipe them out!
        (14.56, 17.15, 20.10), # Stop the bosses before they reach the core.
        (17.22, 20.05, 23.95), # Upgrade everything. Unlock the memory tree.
        (20.15, 22.95, 31.95), # Error 404: Tower Defense.
        (22.98, 24.53, 33.75), # Now on Google Play!
    ]),
    'tr': ('vo_tr_a.mp3', [
        (0.00, 1.90, 0.30),    # Bilgisayarın saldırı altında!
        (1.90, 3.84, 3.85),    # Virüsler dalga dalga geliyor.
        (3.84, 5.97, 7.90),    # Baytını harca… savunmanı kur.
        (5.97, 9.35, 11.80),   # Ama RAM'ine dikkat et — dolarsa sistemin kilitlenir!
        (9.35, 12.00, 16.20),  # Hız aşırt. Tam Tarama. Hepsini sil!
        (12.00, 14.39, 20.15), # Patronları çekirdeğe ulaşmadan durdur.
        (14.39, 17.00, 24.00), # Her şeyi geliştir. Bellek ağacını aç.
        (17.00, 19.63, 32.00), # Hata 404: Tower Defense.
        (19.63, 21.39, 33.90), # Şimdi Google Play'de!
    ]),
}

def mix(total):
    vo_file, segs = VO[LANG]
    ins = ['-i', W(f'video{SUF}.mp4'), '-i', A('music.mp3'), '-i', A(vo_file)]
    sfx = [('sfx_boom.mp3', 0.0, 0.9), ('sfx_whoosh.mp3', 3.5, 0.45), ('sfx_whoosh.mp3', 7.5, 0.4),
           ('sfx_glitch.mp3', 12.9, 0.55), ('sfx_glitch.mp3', 14.3, 0.45), ('sfx_whoosh.mp3', 15.9, 0.45),
           ('sfx_boom.mp3', 17.95, 0.8), ('sfx_boom.mp3', 22.2, 1.0), ('sfx_whoosh.mp3', 23.7, 0.45),
           ('sfx_boom.mp3', 30.3, 0.7), ('sfx_boom.mp3', 31.9, 0.85)]
    sfx = [s for s in sfx if os.path.exists(A(s[0]))]
    for f, _, _ in sfx:
        ins += ['-i', A(f)]
    fc = []
    vo_parts = []
    for i, (a, b, at) in enumerate(segs):
        fc.append(f"[2:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={b - a - 0.04}:d=0.04,"
                  f"adelay={int(at * 1000)}|{int(at * 1000)}[v{i}]")
        vo_parts.append(f"[v{i}]")
    fc.append(''.join(vo_parts) + f"amix=inputs={len(vo_parts)}:normalize=0,volume=1.35,asplit=2[vo][vosc]")
    # Müzik 1 sn gecikmeli: drop (15. sn) güç sahnesinin başına (16. sn) oturur
    fc.append(f"[1:a]adelay=1000|1000,atrim=0:{total},asetpts=PTS-STARTPTS,afade=t=in:d=0.4,afade=t=out:st={total - 1.4}:d=1.4,volume=0.55[mus0]")
    fc.append("[mus0][vosc]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=320:makeup=1[mus]")
    sx = []
    for k, (f, at, vol) in enumerate(sfx):
        fc.append(f"[{3 + k}:a]volume={vol},adelay={int(at * 1000)}|{int(at * 1000)}[s{k}]")
        sx.append(f"[s{k}]")
    fc.append(f"[mus][vo]{''.join(sx)}amix=inputs={2 + len(sx)}:normalize=0,alimiter=limit=0.95,"
              f"apad,atrim=0:{total}[aout]")
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    out = os.path.join(ROOT, 'out', f'hata404-trailer-{LANG}.mp4')
    run(ins + ['-filter_complex', ';'.join(fc), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy',
               '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', str(total), out])
    print('çıktı', out)

if __name__ == '__main__':
    total = sum(s[1] for s in SCENES)
    if '--mix' not in sys.argv:
        build_clips()
        # Kapanış yazısı: birleşik videonun son sahnesine
        t_end = total - SCENES[-1][1]
        run(['-i', W(f'video{SUF}.mp4'), '-vf', end_overlay(t_end), '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
             '-pix_fmt', 'yuv420p', W(f'video_t{SUF}.mp4')])
        os.replace(W(f'video_t{SUF}.mp4'), W(f'video{SUF}.mp4'))
    mix(total)
