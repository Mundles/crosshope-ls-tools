"""Draws numbered red callouts with arrows on the guide pictures from tests/mock/guide_shots.py.
    SHOTS=/tmp/guide-shots OUT=/tmp/guide-pics python3 tools/guide/annotate.py   (needs Pillow)"""
import json, math, os
from PIL import Image, ImageDraw, ImageFont

D = os.environ.get('SHOTS', '/tmp/guide-shots').rstrip('/') + '/'
OUT = os.environ.get('OUT', '/tmp/guide-pics').rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)
meta = json.load(open(D + 'meta.json'))
FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
RED = (220, 38, 38)

def arrow(d, a, b, w=6):
    d.line([a, b], fill=RED, width=w)
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); L = 22
    for s in (-0.45, 0.45):
        d.line([b, (b[0] - L * math.cos(ang + s), b[1] - L * math.sin(ang + s))], fill=RED, width=w)

for name, m in meta.items():
    im = Image.open(D + name + '.png').convert('RGB')
    sx = im.width / m['clip'][2]
    cx, cy = m['clip'][0], m['clip'][1]
    # extra margin on the left so callouts never cover the picture
    pad = 110
    canvas = Image.new('RGB', (im.width + pad, im.height), 'white'); canvas.paste(im, (pad, 0))
    d = ImageDraw.Draw(canvas)
    rects = []; hint = {}
    for mk in m['marks']:
        n, (x, y, w, h) = mk[0], mk[1]
        if len(mk) > 2: hint[n] = mk[2]  # optional side for the number: left, right, above, below, top, bottom, up-left, up-right, down-left, down-right
        X0 = pad + (x - cx) * sx; Y0 = (y - cy) * sx
        rects.append((n, X0, Y0, X0 + w * sx, Y0 + h * sx))
    placed = []
    r = 30
    obs = [(pad + (x - cx) * sx, (y - cy) * sx, pad + (x + w - cx) * sx, (y + h - cy) * sx) for x, y, w, h in m.get('obs', [])]
    def inside(pt, a, b, e, f, m=0):
        return a - m < pt[0] < e + m and b - m < pt[1] < f + m

    def hits(c, tip, own):
        k = 0
        for n2, a, b, e, f in rects:
            if a - r - 8 < c[0] < e + r + 8 and b - r - 8 < c[1] < f + r + 8: k += 3
        for a, b, e, f in obs:
            if a - r < c[0] < e + r and b - r < c[1] < f + r: k += 3
        for p in placed:
            if (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 < (2 * r + 10) ** 2: k += 5
        if not (r < c[0] < canvas.width - r and r < c[1] < canvas.height - r): k += 9
        # the arrow must not run across words or other marked controls
        pts = [(c[0] + (tip[0] - c[0]) * t / 12, c[1] + (tip[1] - c[1]) * t / 12) for t in range(2, 11)]
        for a, b, e, f in obs:
            if any(inside(pt, a, b, e, f) for pt in pts) and not inside(((a + e) / 2, (b + f) / 2), own[1] - 4, own[2] - 4, own[3] + 4, own[4] + 4):
                k += 3
        for rr in rects:
            if rr is own: continue
            if any(inside(pt, *rr[1:], m=6) for pt in pts): k += 6
        return k
    for n, X0, Y0, X1, Y1 in rects:
        d.rounded_rectangle([X0 - 6, Y0 - 6, X1 + 6, Y1 + 6], radius=10, outline=RED, width=5)
    for n, X0, Y0, X1, Y1 in rects:
        mx, my = (X0 + X1) / 2, (Y0 + Y1) / 2
        cands = []
        for dd in (95, 140, 190):
            cands += [('left', (X0 - dd, my), (X0 - 12, my)), ('above', (mx, Y0 - dd + 10), (mx, Y0 - 12)), ('above', (X0 + 30, Y0 - dd + 10), (X0 + 30, Y0 - 12)),
                      ('right', (X1 + dd, my), (X1 + 12, my)), ('below', (mx, Y1 + dd - 10), (mx, Y1 + 12)), ('up-left', (X0 - dd, Y0 - 70), (X0 - 8, Y0 - 8)), ('up-right', (X1 + dd, Y0 - 70), (X1 + 8, Y0 - 8)),
                      ('down-left', (X0 - dd, Y1 + 70), (X0 - 8, Y1 + 8)), ('down-right', (X1 + dd, Y1 + 70), (X1 + 8, Y1 + 8))]
        # a number sitting right on top of or under its box, with a short arrow
        cands += [('top', (mx, Y0 - 48), (mx, Y0 - 10)), ('bottom', (mx, Y1 + 48), (mx, Y1 + 10))]
        if n in hint: cands = [ct for ct in cands if ct[0] == hint[n]] or cands
        cands = [ct[1:] for ct in cands]
        own = next(rr for rr in rects if rr[0] == n and rr[1] == X0)
        c, tip = min(cands, key=lambda ct: hits(ct[0], ct[1], own))
        placed.append(c)
        ang = math.atan2(tip[1] - c[1], tip[0] - c[0])
        arrow(d, (c[0] + r * math.cos(ang), c[1] + r * math.sin(ang)), tip)
        d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=RED)
        t = str(n); tw = d.textlength(t, font=FONT)
        d.text((c[0] - tw / 2, c[1] - 21), t, fill='white', font=FONT)
    canvas.save(OUT + name + '.png')
    print(name, canvas.size)
