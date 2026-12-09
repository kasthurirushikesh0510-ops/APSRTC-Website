#!/usr/bin/env python3
"""Render the hero artwork: every service in the dataset drawn as faint lines (real network geometry)."""
import json, math, sys
from PIL import Image, ImageDraw, ImageFilter
NET = sys.argv[1] if len(sys.argv) > 1 else 'server/data/network'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'frontend/public/network-art.png'
stops = json.load(open(f'{NET}/stops.json'))
svc = json.load(open(f'{NET}/services.json'))
types = svc['types']
city = {'CITY ORDINARY', 'METRO EXPRESS', 'METRO LUXURY A/C'}
# AP bounding box (trim outliers)
lat0, lat1, lon0, lon1 = 12.4, 19.3, 76.6, 84.9
W = 1400; k = math.cos(math.radians(16))
H = int(W * (lat1 - lat0) / ((lon1 - lon0) * k))
S = 2
def P(i):
    _, _, la, lo = stops[i]
    return ((lo - lon0) / (lon1 - lon0) * W * S, (lat1 - la) / (lat1 - lat0) * H * S)
img = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
seen = set()
layers = {'inter': Image.new('RGBA', img.size), 'city': Image.new('RGBA', img.size)}
d_inter = ImageDraw.Draw(layers['inter']); d_city = ImageDraw.Draw(layers['city'])
for s in svc['services']:
    seq = s[6]; t = types[s[2]]
    for a, b in zip(seq, seq[1:]):
        key = (min(a, b), max(a, b))
        if key in seen: continue
        seen.add(key)
        pa, pb = P(a), P(b)
        if abs(pa[0]-pb[0]) + abs(pa[1]-pb[1]) > 260 * S: continue
        if t in city: d_city.line([pa, pb], fill=(242, 183, 5, 150), width=2)
        else: d_inter.line([pa, pb], fill=(255, 255, 255, 70), width=2)
img = Image.alpha_composite(img, layers['inter'])
glow = layers['city'].filter(ImageFilter.GaussianBlur(6))
img = Image.alpha_composite(img, glow); img = Image.alpha_composite(img, layers['city'])
d = ImageDraw.Draw(img)
for st in stops:
    x, y = P(stops.index(st)) if False else ((st[3]-lon0)/(lon1-lon0)*W*S, (lat1-st[2])/(lat1-lat0)*H*S)
    d.ellipse([x-1.2, y-1.2, x+1.2, y+1.2], fill=(255, 255, 255, 110))
img = img.resize((W, H), Image.LANCZOS)
img.save(OUT, optimize=True)
meta = {'width': W, 'height': H, 'bbox': [lat0, lat1, lon0, lon1]}
json.dump(meta, open(OUT.replace('.png', '.json'), 'w'))
print(OUT, img.size)
