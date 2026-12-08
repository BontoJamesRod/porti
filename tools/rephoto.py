#!/usr/bin/env python3
"""
rephoto — turn any image into "a plate printed in an old picture book,
photographed lying open on a table".

  python3 tools/rephoto.py            # builds every plate in plates.json
  python3 tools/rephoto.py dawn-wave  # builds one

Layers, in the order a real copy would pick them up:
  print   muted gamut, lifted blacks, CMY halftone screen, plate misregistration
  page    cream stock with fibre, margins, caption + plate number, facing text page
  book    spine gutter shadow, page curl highlight, slight skew
  photo   time-of-day light on the table, glare, vignette, soft lens, grain
Needs Pillow + numpy.
"""
import json, sys, textwrap, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / 'tools' / 'fonts'
OUT = ROOT / 'assets' / 'plates'
W, H = 2400, 1500
K = W / 1920  # scale for fixed pixel sizes

# How the table is lit at each time of day.
LIGHT = {
    #        desk rgb          light tint            light centre  reach  floor  glare  vignette
    'dawn':  ((74, 84, 96),    (0.93, 0.98, 1.06),  (0.15, 0.10), 0.95,  0.62,  0.05,  0.30),
    'noon':  ((104, 86, 62),   (1.06, 1.00, 0.88),  (0.80, 0.15), 1.05,  0.70,  0.11,  0.22),
    'dusk':  ((58, 34, 24),    (1.14, 0.90, 0.68),  (0.85, 0.80), 0.80,  0.42,  0.07,  0.50),
    'night': ((14, 16, 24),    (0.80, 0.88, 1.06),  (0.55, 0.45), 0.55,  0.22,  0.03,  0.70),
}
PAPER = np.array([0.94, 0.91, 0.84], np.float32)
LOREM = ('The light changes before anything else does. Long before the water is bright the sky has '
         'already begun to separate into bands, cool above and warm along the line where it meets '
         'the sea. Painters of the period worked quickly in these minutes, returning on many mornings '
         'to the same spot and carrying several canvases at once so each could be taken up again '
         'when the hour came round. ') * 3


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def autocrop(im):
    g = np.asarray(im.convert('L'), np.float32)
    mask = g < np.percentile(g, 98) - 18
    ys, xs = np.where(mask)
    if len(xs) < 100:
        return im
    pad = 6
    return im.crop((max(xs.min() - pad, 0), max(ys.min() - pad, 0),
                    min(xs.max() + pad, im.width), min(ys.max() + pad, im.height)))


def printed(im, rng):
    """Push an image through a four-colour press."""
    a = np.asarray(im.convert('RGB'), np.float32) / 255
    h, w, _ = a.shape
    g = a.mean(2, keepdims=True)
    a = g + (a - g) * 0.84                 # coated-stock saturation
    a = 0.08 + a * 0.82                    # ink never reaches true black, paper never pure white
    a *= np.array([1.02, 0.99, 0.92])      # yellowed varnish
    cmy = 1 - a
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dots = np.empty_like(cmy)
    cell = 3.4 * K
    for i, ang in enumerate((15, 75, 0)):
        t = np.deg2rad(ang)
        u = xx * np.cos(t) + yy * np.sin(t)
        v = -xx * np.sin(t) + yy * np.cos(t)
        screen = (np.cos(2 * np.pi * u / cell) + np.cos(2 * np.pi * v / cell)) * 0.25 + 0.5
        dots[..., i] = np.clip((cmy[..., i] - screen) * 5 + 0.5, 0, 1)
    a = a * 0.74 + (1 - dots) * 0.26
    dx, dy = rng.integers(-2, 3, 2)
    a[..., 1] = np.roll(a[..., 1], (int(dy), int(dx)), (0, 1))   # magenta plate slightly off
    return a


def fibre(h, w, rng, scale=3, amount=0.06):
    n = rng.random((max(h // scale, 2), max(w // scale, 2)))
    n = Image.fromarray((n * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1))
    return 1 - amount / 2 + np.asarray(n, np.float32)[..., None] / 255 * amount


def build(p, index, rng):
    phase = p['phase']
    desk_rgb, tint, (lx, ly), reach, floor, glare_amt, vig = LIGHT[phase]

    src = Image.open(ROOT / 'source' / p['file']).convert('RGB')
    if p.get('crop') == 'auto':
        src = autocrop(src)
    elif p.get('crop'):
        l, t, r, b = p['crop']
        src = src.crop((int(l * src.width), int(t * src.height), int(r * src.width), int(b * src.height)))

    # ── the plate, fitted to the right-hand page
    maxw, maxh = int(W * 0.40), int(H * 0.60)
    s = min(maxw / src.width, maxh / src.height)
    pw, ph = int(src.width * s), int(src.height * s)
    plate = printed(src.resize((pw, ph), Image.LANCZOS), rng)

    mx, mt, mb = int(H * 0.075), int(H * 0.085), int(H * 0.16)
    page_w = max(pw + 2 * mx, int(H * 0.58))
    page_h = ph + mt + mb
    spread = np.ones((page_h, page_w * 2, 3), np.float32) * PAPER
    spread *= fibre(page_h, page_w * 2, rng)

    # right page: plate + caption
    ox = page_w + (page_w - pw) // 2
    spread[mt:mt + ph, ox:ox + pw] = plate * (PAPER / PAPER.max())   # ink sits in the stock
    img = Image.fromarray((np.clip(spread, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    ink = (52, 46, 40)
    serif, mono = font('Newsreader_400Regular.ttf', int(22 * K)), font('IBMPlexMono_400Regular.ttf', int(15 * K))
    d.text((ox, mt + ph + int(26 * K)), f"Plate {index}", font=mono, fill=(120, 110, 98))
    cap = f"{p['title']}. {p['by']}, {p['year']}"
    for i, line in enumerate(textwrap.wrap(cap, 54)[:2]):
        d.text((ox, mt + ph + int((52 + i * 28) * K)), line, font=serif, fill=ink)
    d.text((page_w * 2 - mx, page_h - int(mb * 0.35)), str(80 + index * 2), font=mono, fill=(120, 110, 98), anchor='ra')

    # left page: a column of text, out of focus — the camera focused on the plate
    left = Image.new('RGB', (page_w, page_h), (0, 0, 0))
    left.paste(img.crop((0, 0, page_w, page_h)))
    ld = ImageDraw.Draw(left)
    body = font('Newsreader_400Regular.ttf', int(21 * K))
    y = mt
    for line in textwrap.wrap(LOREM, 46):
        if y > page_h - mb:
            break
        ld.text((mx + int(10 * K), y), line, font=body, fill=(70, 64, 56))
        y += int(31 * K)
    left = left.filter(ImageFilter.GaussianBlur(2.2 * K))
    img.paste(left, (0, 0))
    a = np.asarray(img, np.float32) / 255

    # gutter: the spine dips away from the light, the page curls up into it
    x = np.linspace(-1, 1, page_w * 2)[None, :, None]
    gutter = 1 - 0.55 * np.exp(-(x / 0.035) ** 2) - 0.16 * np.exp(-(x / 0.14) ** 2)
    curl = 1 + 0.06 * np.exp(-((np.abs(x) - 0.22) / 0.10) ** 2)
    edge = 1 - 0.10 * np.clip((np.abs(x) - 0.92) / 0.08, 0, 1)
    a = a * gutter * curl * edge

    # ── lay the open book on the table
    desk = np.ones((H, W, 3), np.float32) * (np.array(desk_rgb, np.float32) / 255)
    desk *= fibre(H, W, rng, scale=2, amount=0.18)            # cloth weave
    book = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert('RGBA')
    angle = float(rng.uniform(-1.6, 1.6))
    book = book.rotate(angle, resample=Image.BICUBIC, expand=True)
    bx = int(W * 0.5 - page_w * 1.5 + rng.uniform(-20, 20) * K)   # plate page sits near the centre
    by = int((H - book.height) / 2 + rng.uniform(-14, 14) * K)
    shadow = Image.new('L', (W, H), 0)
    shadow.paste(book.split()[3], (bx + int(18 * K), by + int(26 * K)))
    shadow = np.asarray(shadow.filter(ImageFilter.GaussianBlur(28 * K)), np.float32)[..., None] / 255
    desk *= 1 - shadow * 0.6
    canvas = Image.fromarray((np.clip(desk, 0, 1) * 255).astype(np.uint8))
    canvas.paste(book, (bx, by), book)
    c = np.asarray(canvas, np.float32) / 255

    # ── the photograph
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    xn, yn = X / W, Y / H
    light = floor + (1 - floor) * np.exp(-(((xn - lx) / reach) ** 2 + ((yn - ly) / (reach * 0.9)) ** 2))
    glare = glare_amt * np.exp(-(((xn - (0.5 + (lx - 0.5) * 0.4)) / 0.14) ** 2 + ((yn - 0.35) / 0.22) ** 2))
    vign = 1 - vig * np.clip(((xn - 0.5) ** 2 + (yn - 0.5) ** 2 * 1.3) / 0.45, 0, 1)
    c = c * light[..., None] * vign[..., None] * np.array(tint) + glare[..., None] * np.array([1, 0.97, 0.9])
    img = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7 * K))
    c = np.asarray(img, np.float32) / 255
    c += rng.normal(0, 0.028, (H, W))[..., None]                # film grain, luminance only
    c = np.clip(c, 0, 1)
    out = Image.fromarray((c * 255).astype(np.uint8))

    OUT.mkdir(parents=True, exist_ok=True)
    out.save(OUT / f"{p['id']}.webp", quality=70, method=6)
    out.resize((W // 2, H // 2), Image.LANCZOS).save(OUT / f"{p['id']}-sm.webp", quality=72, method=6)

    # where the plate landed, so the site can push in on it
    fx = (bx + book.width / 2 + page_w / 2) / W
    fy = (by + book.height / 2 - (page_h / 2 - mt - ph / 2)) / H
    return {'id': p['id'], 'phase': phase, 'title': p['title'], 'by': p['by'], 'year': p['year'],
            'source': p['source'], 'plate': index, 'focus': [round(fx * 100, 1), round(fy * 100, 1)],
            'size': [pw, ph], 'canvas': [W, H]}


def crop_src(p):
    src = Image.open(ROOT / 'source' / p['file']).convert('RGB')
    if p.get('crop') == 'auto':
        return autocrop(src)
    if p.get('crop'):
        l, t, r, b = p['crop']
        return src.crop((int(l * src.width), int(t * src.height), int(r * src.width), int(b * src.height)))
    return src


def build_print(p, rng, long_side=1000):
    """A loose photographic print: the image with a cream border, a little faded."""
    src = crop_src(p)
    s = long_side / max(src.size)
    w, h = int(src.width * s), int(src.height * s)
    a = printed(src.resize((w, h), Image.LANCZOS), rng)
    a = 0.06 + a * 0.9                                   # a print that has seen some sun
    b = int(long_side * 0.035)
    out = np.ones((h + 2 * b, w + 2 * b, 3), np.float32) * np.array([0.95, 0.93, 0.88])
    out[b:b + h, b:b + w] = a
    out *= fibre(*out.shape[:2], rng, amount=0.05)
    Y, X = np.mgrid[0:out.shape[0], 0:out.shape[1]].astype(np.float32)
    xn, yn = X / out.shape[1] - 0.5, Y / out.shape[0] - 0.5
    out *= (1 - 0.18 * (xn ** 2 + yn ** 2))[..., None]   # light falls off toward the corners
    out += rng.normal(0, 0.022, out.shape[:2])[..., None]
    img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5))
    img.save(OUT / f"{p['id']}-print.webp", quality=74, method=6)
    sm = img.copy(); sm.thumbnail((560, 560), Image.LANCZOS)   # what most screens actually need
    sm.save(OUT / f"{p['id']}-print-sm.webp", quality=78, method=6)
    return [img.width, img.height]


def build_cutout(c, rng, long_side=900):
    """Cut a shape out of a photograph, like scissors through a cyanotype."""
    src = crop_src(c)
    s = long_side / max(src.size)
    src = src.resize((int(src.width * s), int(src.height * s)), Image.LANCZOS)
    a = np.asarray(src, np.float32) / 255
    L = a.mean(2)
    if c['mode'] == 'circle':
        m = L > (np.percentile(L, 50) + np.percentile(L, 99.5)) / 2
        ys, xs = np.where(m)
        lo_x, hi_x = np.percentile(xs, [0.5, 99.5]); lo_y, hi_y = np.percentile(ys, [0.5, 99.5])
        cx, cy = (lo_x + hi_x) / 2, (lo_y + hi_y) / 2
        r = max(hi_x - lo_x, hi_y - lo_y) / 2 * 0.99
        Y, X = np.mgrid[0:L.shape[0], 0:L.shape[1]]
        d = np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
        alpha = np.clip((r - d) / 2.5, 0, 1)
        box = (int(cx - r - 4), int(cy - r - 4), int(cx + r + 4), int(cy + r + 4))
    else:
        bg, hi = np.percentile(L, 45), np.percentile(L, 97)
        alpha = np.clip((L - bg - (hi - bg) * 0.25) / ((hi - bg) * 0.45), 0, 1)
        alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255
        # shapes that run off the crop fade out instead of ending on a ruler-straight line
        h, w = L.shape
        Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
        e = np.minimum.reduce([X, w - 1 - X, Y, h - 1 - Y]) / (0.09 * min(h, w))
        alpha *= np.clip(e, 0, 1) ** 1.5
        box = None
    rgb = 0.06 + a * 0.9
    rgb += rng.normal(0, 0.02, L.shape)[..., None]
    rgba = np.dstack([np.clip(rgb, 0, 1), alpha])
    img = Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA')
    if box:
        img = img.crop(box)
    else:
        img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    img.save(OUT / f"{c['id']}.webp", quality=80, method=6)
    sm = img.copy(); sm.thumbnail((450, 450), Image.LANCZOS)
    sm.save(OUT / f"{c['id']}-sm.webp", quality=78, method=6)
    return {'id': c['id'], 'size': [img.width, img.height]}


def main():
    data = json.loads((ROOT / 'plates.json').read_text())
    cfg, cuts = data['plates'], data.get('cutouts', [])
    only = set(sys.argv[1:])
    manifest_path = OUT / 'manifest.json'
    manifest = {m['id']: m for m in json.loads(manifest_path.read_text())} if manifest_path.exists() else {}
    for i, p in enumerate(cfg, start=1):
        if only and p['id'] not in only:
            continue
        rng = np.random.default_rng(1000 + i)
        if p.get('printOnly'):
            # only ever shown as a loose print (proof of work on the first page): no book page to render
            manifest[p['id']] = {k: p[k] for k in ('id', 'phase', 'title', 'by', 'year', 'source')} | {'plate': i}
        else:
            manifest[p['id']] = build(p, i, rng)
        manifest[p['id']]['print'] = build_print(p, rng)
        print('built', p['id'])
    # cut-outs are rebuilt only on a full run or when one is named, so files don't churn for nothing
    cut_ids = {c['id'] for c in cuts}
    if not only or only & cut_ids:
        cutouts = [build_cutout(c, np.random.default_rng(7)) for c in cuts if not only or c['id'] in only or not (OUT / f"{c['id']}.webp").exists()]
        built = {c['id'] for c in cutouts}
    else:
        cutouts, built = [], set()
    cutouts += [{'id': c['id'], 'size': list(Image.open(OUT / f"{c['id']}.webp").size)} for c in cuts if c['id'] not in built]
    cutouts.sort(key=lambda c: [x['id'] for x in cuts].index(c['id']))
    order = [p['id'] for p in cfg if p['id'] in manifest]
    manifest_path.write_text(json.dumps([manifest[k] for k in order], indent=1, ensure_ascii=False))
    js = ROOT / 'js' / 'plates.js'
    js.write_text('/* generated by tools/rephoto.py — do not edit */\nwindow.PLATES = '
                  + json.dumps([manifest[k] for k in order], ensure_ascii=False) + ';\n'
                  + 'window.CUTOUTS = ' + json.dumps({c['id']: c for c in cutouts}) + ';\n')


if __name__ == '__main__':
    main()
