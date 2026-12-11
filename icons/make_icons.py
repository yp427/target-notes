"""Generate Target Notes brand assets: a guitar pick filled with parallel
slanted bars (white on black), plus the "targetnote" wordmark.
Run: python3 icons/make_icons.py  (needs shapely, Pillow, fonttools).
Writes SVG + PNG files into icons/. Font: Figtree (SIL OFL), icons/Figtree.ttf."""
import math, os
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely import affinity
from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))

def bez(p0, p1, p2, p3, n=48):
    return [((1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t*t*p2[0] + t**3*p3[0],
             (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t*t*p2[1] + t**3*p3[1])
            for t in (i / n for i in range(n))]

def pick():
    """Standard-shape pick, y down, tip at the bottom. Broad rounded shoulders,
    gently bulging sides and a round (not pointed) tip, like a real 351."""
    segs = [((0, -0.50), (0.30, -0.52), (0.48, -0.43), (0.47, -0.20)),
            ((0.47, -0.20), (0.46, 0.04), (0.26, 0.30), (0.12, 0.44)),
            ((0.12, 0.44), (0.05, 0.51), (-0.05, 0.51), (-0.12, 0.44)),
            ((-0.12, 0.44), (-0.26, 0.30), (-0.46, 0.04), (-0.47, -0.20)),
            ((-0.47, -0.20), (-0.48, -0.43), (-0.30, -0.52), (0, -0.50))]
    pts = [p for s in segs for p in bez(*s)]
    # Positive angle in y-down coords swings the tip down and to the left.
    return affinity.rotate(Polygon(pts), 18, origin=(0, 0))

def mark(bars, ratio=1.5, slope=-9, round_=0.25):
    """Cut the pick into `bars` parallel bands, bar:gap = ratio, slanted `slope`
    degrees (negative rises to the right, as in the reference logo)."""
    p = pick()
    x0, y0, x1, y1 = p.bounds
    period = (y1 - y0) / (bars - 1 + ratio / (ratio + 1))
    bar = period * ratio / (ratio + 1)
    cx = (x0 + x1) / 2
    out = []
    for k in range(bars + 2):
        y = y0 + k * period
        band = affinity.rotate(box(x0 - 1, y, x1 + 1, y + bar), slope, origin=(cx, y + bar / 2))
        # The top bar gets a straight top edge (as in the reference logo):
        # clip it against the pick stretched upward, so only the sides cut it.
        s = band.intersection(unary_union([p, affinity.translate(p, 0, -bar * 2)]) if k == 0 else p)
        if s.is_empty or s.area < bar * bar * 0.6:
            continue
        r = bar * round_
        s = s.buffer(-r, 64).buffer(r, 64)  # soften the corners
        if not s.is_empty:
            out.append(s)
    return unary_union(out)

def place(g, size, fill):
    x0, y0, x1, y1 = g.bounds
    k = fill * size / max(x1 - x0, y1 - y0)
    g = affinity.scale(g, k, k, origin=(0, 0))
    x0, y0, x1, y1 = g.bounds
    return affinity.translate(g, size / 2 - (x0 + x1) / 2, size / 2 - (y0 + y1) / 2)

def polys(g):
    return list(g.geoms) if hasattr(g, 'geoms') else [g]

def path_d(g, nd=2):
    d = []
    for p in polys(g):
        for ring in [p.exterior, *p.interiors]:
            c = list(ring.coords)[:-1]
            d.append('M' + 'L'.join(f'{x:.{nd}f} {y:.{nd}f}' for x, y in c) + 'Z')
    return ''.join(d)

def raster(g, size, ss=8):
    """Antialiased white-on-transparent L mask of geometry g laid out at size*ss."""
    S = size * ss
    im = Image.new('L', (S, S), 0)
    dr = ImageDraw.Draw(im)
    for p in sorted(polys(g), key=lambda q: -q.area):
        dr.polygon([(x, y) for x, y in p.exterior.coords], fill=255)
        for h in p.interiors:
            dr.polygon(list(h.coords), fill=0)
    return im.resize((size, size), Image.LANCZOS)

def png(size, bars, fill, rx, name):
    ss = 8
    m = raster(place(mark(bars), size * ss, fill), size, ss)
    tile = Image.new('L', (size * ss,) * 2, 0)
    ImageDraw.Draw(tile).rounded_rectangle([0, 0, size * ss - 1, size * ss - 1], rx * ss, fill=255)
    tile = tile.resize((size, size), Image.LANCZOS)
    img = Image.merge('RGBA', (m, m, m, tile))
    img.save(os.path.join(OUT, name), optimize=True)

def svg_icon(size, bars, fill, rx):
    g = place(mark(bars), size, fill).simplify(size / 3000)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
            f'<rect width="{size}" height="{size}" rx="{rx}" fill="#000"/>'
            f'<path fill="#fff" d="{path_d(g)}"/></svg>')

def wordmark(text='targetnote', weight=680, track=-0.02):
    """Outline `text` in Figtree at `weight`. Returns (svg path d, width, ascent)
    in font units scaled to cap-height-ish 100 units."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    f = instantiateVariableFont(TTFont(os.path.join(OUT, 'Figtree.ttf')), {'wght': weight})
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
    xh = f['OS/2'].sxHeight
    k = 100 / xh  # x-height = 100 units
    pen = SVGPathPen(None)
    x = 0
    for ch in text:
        gn = cmap[ord(ch)]
        gs[gn].draw(TransformPen(pen, (k, 0, 0, -k, x * k, 0)))
        x += gs[gn].width + track * upm
    asc = f['OS/2'].sTypoAscender * k
    desc = -f['OS/2'].sTypoDescender * k
    return pen.getCommands(), (x - track * upm) * k, asc, desc, k

def lockup():
    """Header lockup: pick mark + wordmark, white (currentColor), x-height = 100."""
    d, w, asc, desc, k = wordmark()
    # Mark height matches the logo reference: a bit taller than the ascenders.
    mh = 190
    g = mark(5)
    x0, y0, x1, y1 = g.bounds
    s = mh / (y1 - y0)
    g = affinity.scale(g, s, s, origin=(0, 0))
    x0, y0, x1, y1 = g.bounds
    # Span from about cap height to just below the baseline, like the reference.
    top = -150
    g = affinity.translate(g, -x0, top - y0)
    gap = 42
    mw = x1 - x0
    tx = mw + gap
    vb_y = min(top, -asc) - 4
    vb_h = max(top + mh, desc) + 4 - vb_y
    vb_w = tx + w + 4
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {vb_y:.0f} {vb_w:.0f} {vb_h:.0f}" '
            f'fill="currentColor" role="img" aria-label="targetnote">'
            f'<path d="{path_d(g.simplify(0.4), 1)}"/>'
            f'<path transform="translate({tx:.1f} 0)" d="{d}"/></svg>')

if __name__ == '__main__':
    open(os.path.join(OUT, 'favicon.svg'), 'w').write(svg_icon(64, 4, 0.82, 12))
    png(32, 4, 0.86, 6, 'favicon-32.png')
    png(16, 3, 0.90, 3, 'favicon-16.png')
    png(180, 5, 0.64, 0, 'apple-touch-icon.png')   # iOS rounds corners itself
    png(192, 5, 0.58, 0, 'icon-192.png')           # maskable safe zone
    png(512, 5, 0.58, 0, 'icon-512.png')
    open(os.path.join(OUT, 'icon.svg'), 'w').write(svg_icon(512, 5, 0.58, 0))
    open(os.path.join(OUT, 'header.svg'), 'w').write(lockup())
    print('icons written to', OUT)
