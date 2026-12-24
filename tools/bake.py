#!/usr/bin/env python3
"""Turns the models in this folder into the game's picture sheets (art/*.webp and src/atlas.js).
Needs gcc, numpy, scipy and Pillow. Takes about five minutes:  python3 tools/bake.py"""
import os, subprocess, sys, tempfile, glob, json, math, random
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here); art = os.path.join(root, 'art'); os.makedirs(art, exist_ok=True)
PPT, AA = 96, 3
tmp = os.environ.get('OUT') or tempfile.mkdtemp()
if '--pack' not in sys.argv:
    for f in ('buildings', 'units'):
        subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-w', f'{here}/{f}.c', '-o', f'{tmp}/{f}', '-lm'], check=True)
        subprocess.run([f'{tmp}/{f}', '', str(PPT), str(AA)], check=True, env={**os.environ, 'OUT': tmp}, stderr=subprocess.DEVNULL)

def load(f):
    b = open(f, 'rb').read(); w, h = np.frombuffer(b, 'i4', 2); m = np.frombuffer(b, 'f4', 3, 8); return np.frombuffer(b, 'f4', -1, 20).reshape(h, w, 6).copy(), m
def crop(a, alpha, pad=2):
    ys, xs = np.where(alpha > .012)
    if not len(ys): return None
    y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + 1 + pad, max(0, xs.min() - pad), xs.max() + 1 + pad; return a[y0:y1, x0:x1], x0, y0
def img(rgb, al): return Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + .5).astype('u1'), 'RGBA')
def bleed(rgb, al): # spread colour under soft edges so scaling never shows a dark fringe
    i = nd.distance_transform_edt(al < .5, return_distances=False, return_indices=True); return np.where((al < .5)[..., None], rgb[i[0], i[1]], rgb)

sheets = {'buildings': [], 'nature': [], 'units': [], 'shadows': [], 'glow': []}
for f in sorted(glob.glob(tmp + '/*.raw')):
    n = os.path.basename(f)[:-4]; a, (x0, y0, ppt) = load(f); al = a[..., 3]; unit = n.startswith(('u_', 'load'))
    rgb = bleed(a[..., :3], al)
    if unit: # a thin dark rim keeps small figures readable on grass
        rim = np.clip(nd.gaussian_filter(nd.maximum_filter(al, 3), .7), 0, 1) * .62; out = al + rim * (1 - al); rgb = (rgb * al[..., None] + np.array([.1, .07, .09]) * (rim * (1 - al))[..., None]) / np.maximum(out, 1e-4)[..., None]; al = out
    c = crop(np.dstack([rgb, al]), al); 
    if c is None: continue
    p, cx, cy = c; g = 'units' if unit else 'nature' if n.startswith(('tree', 'rock', 'ore', 'berry', 'deco')) else 'buildings'
    sheets[g].append((n, img(p[..., :3], p[..., 3]), x0 + cx / ppt, y0 + cy / ppt, ppt))
    if not unit:
        s = a[..., 5]; s = nd.zoom(nd.gaussian_filter(s, 2.2), .25, order=1); c = crop(s[..., None], s, 1)
        if c: p, cx, cy = c; sheets['shadows'].append((n, img(np.zeros(p.shape[:2] + (3,)) + np.array([.06, .08, .14]), p[..., 0]), x0 + cx * 4 / ppt, y0 + cy * 4 / ppt, ppt / 4))
        e = a[..., 4]
        if e.max() > .1 and g == 'buildings':
            pad = 24; e = np.pad(e, pad); k = np.clip(e * .95 + nd.gaussian_filter(e, 5) * 1.1 + nd.gaussian_filter(e, 13) * 1.3, 0, 1); k = nd.zoom(k, .5, order=1); c = crop(k[..., None], k, 1); p, cx, cy = c
            sheets['glow'].append((n, img(np.zeros(p.shape[:2] + (3,)) + np.array([1, .72, .34]), p[..., 0]), x0 - pad / ppt + cx * 2 / ppt, y0 - pad / ppt + cy * 2 / ppt, ppt / 2))
index = {}
for name, items in sheets.items():
    items.sort(key=lambda i: -i[1].height); W = 2048 if name in ('buildings', 'units') else 1024; x = y = h = 0; at = []
    for i in items:
        w = i[1].width + 2
        if x + w > W: x = 0; y += h; h = 0
        at.append((x + 1, y + 1)); x += w; h = max(h, i[1].height + 2)
    sheet = Image.new('RGBA', (W, y + h)); index[name] = {}
    for (n, im, ox, oy, ppt), (x, y) in zip(items, at): sheet.paste(im, (x, y)); index[name][n] = [x, y, im.width, im.height, round(float(ox), 3), round(float(oy), 3), round(float(ppt), 2)]
    sheet.save(f'{art}/{name}.webp', quality=90 if name != 'shadows' else 80, alpha_quality=95, method=6); print(name, sheet.size, os.path.getsize(f'{art}/{name}.webp') // 1024, 'KB')
with open(f'{root}/src/atlas.js', 'w') as f:
    f.write('// Made by tools/bake.py. Each entry: x, y, width, height in the sheet, then offset from the tile corner in tiles, then pixels per tile.\nexport const ATLAS = {\n')
    for n, d in index.items(): f.write(f'  {n}: {{\n' + ''.join(f'    {k}: {json.dumps(v)},\n' for k, v in d.items()) + '  },\n')
    f.write('};\n')

# ---- seamless textures
rs = np.random.default_rng(4); random.seed(4)
def tile_noise(n, lo, hi, p=1.6):
    fx = np.fft.fftfreq(n)[:, None] * n; fy = np.fft.fftfreq(n)[None] * n; r = np.hypot(fx, fy); s = np.where((r >= lo) & (r <= hi), 1 / np.maximum(r, 1) ** p, 0); a = np.fft.ifft2(np.fft.fft2(rs.standard_normal((n, n))) * s).real; return (a - a.min()) / (a.max() - a.min())
N = 768; S = 2; g = Image.new('RGBA', (N * S, N * S)); d = ImageDraw.Draw(g); clump = tile_noise(96, 2, 14, 1)
blades = []
for _ in range(15000):
    x, y = rs.random(2) * N; c = clump[int(y / 8), int(x / 8)]
    if rs.random() > .25 + 1.1 * c: continue
    blades.append((y, x, 5 + 9 * c + 4 * rs.random(), rs.normal(0, .35), rs.random()))
for y, x, l, lean, k in sorted(blades):
    col = (214, 226, 130, int(34 + 46 * k)) if k > .52 else (30, 58, 18, int(38 + 60 * k)); tip = (x + lean * l, y - l)
    for ox in (-N, 0, N):
        for oy in (-N, 0, N):
            if -20 < x + ox < N + 20 and -20 < y + oy < N + 20: d.polygon([((x + ox - 1.1) * S, (y + oy) * S), ((x + ox + 1.1) * S, (y + oy) * S), ((tip[0] + ox) * S, (tip[1] + oy) * S)], fill=col)
g = g.resize((N, N), Image.LANCZOS); g.save(f'{art}/grass.webp', quality=82, alpha_quality=85, method=6)
c = tile_noise(256, 1, 24, 2.0); c = np.clip((c - .48) / .3, 0, 1); img(np.zeros((256, 256, 3)) + 1, c * c * (3 - 2 * c)).save(f'{art}/cloud.webp', quality=80, method=6)
u = tile_noise(384, 5, 22, 1.2); v = tile_noise(384, 5, 22, 1.2); r = 1 - np.abs(u - .5) * 11; q = 1 - np.abs(v - .5) * 11; w = np.clip(np.maximum(r, q), 0, 1) ** 2.2; img(np.zeros((384, 384, 3)) + 1, nd.gaussian_filter(w, .8, mode='wrap')).save(f'{art}/ripple.webp', quality=80, method=6)
y, x = np.mgrid[0:96, 0:96] / 47.5 - 1; r = np.hypot(x, y); puff = np.clip(1 - r - .28 * (nd.zoom(tile_noise(24, 1, 5, .8), 4, order=3)), 0, 1) ** .8; shade = .78 + .22 * np.clip(-y * .7 - x * .3 + .3, 0, 1); img(np.dstack([shade] * 3), np.clip(puff * 1.25, 0, 1)).save(f'{art}/puff.webp', quality=85, method=6)
print('textures', {f: os.path.getsize(f'{art}/{f}.webp') // 1024 for f in ('grass', 'cloud', 'ripple', 'puff')})
