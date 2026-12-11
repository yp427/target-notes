"""Generate the Target Notes pick icon: a tilted guitar pick traced by parallel
white lines on black. Run: python3 icons/make_icons.py (needs shapely, Pillow).
Writes SVG + PNG assets into icons/."""
import math, os
from shapely.geometry import Point
from shapely.ops import unary_union
from shapely import affinity
from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))

def pick():
    # Classic pick: convex hull of two shoulder circles and a small tip circle.
    # y grows downward (SVG coords), tip at the bottom.
    R, a, r, h = 0.34, 0.30, 0.09, 0.90
    s = unary_union([Point(-a, 0).buffer(R, 256), Point(a, 0).buffer(R, 256),
                     Point(0, h).buffer(r, 256)]).convex_hull
    s = affinity.translate(s, 0, -(s.bounds[1] + s.bounds[3]) / 2)
    # Positive angle in y-down coords swings the tip to the left.
    return affinity.rotate(s, 16, origin=(0, 0))

def rings(shape, n, line, gap):
    """n concentric rings, each `line` thick, `gap` apart, outermost on the edge."""
    out = []
    for k in range(n):
        o = shape.buffer(-k * (line + gap), 256)
        i = shape.buffer(-(k * (line + gap) + line), 256)
        if not o.is_empty:
            out.append(o.difference(i) if not i.is_empty else o)
    return unary_union(out)

def place(shape, size, fill):
    """Scale shape so its larger side is `fill` of the canvas and center it."""
    x0, y0, x1, y1 = shape.bounds
    k = fill * size / max(x1 - x0, y1 - y0)
    s = affinity.scale(shape, k, k, origin=(0, 0))
    x0, y0, x1, y1 = s.bounds
    return affinity.translate(s, size / 2 - (x0 + x1) / 2, size / 2 - (y0 + y1) / 2)

# Variants: (lines, line thickness, gap) as fractions of the pick's height.
FULL = (3, 0.052, 0.062)   # 180 px and up
SMALL = (2, 0.095, 0.085)  # 32 px favicon, fewer and heavier lines to stay crisp
TINY = (1, 0.15, 0)        # 16 px, a single outline

def art(size, variant, fill):
    base = pick()
    h = base.bounds[3] - base.bounds[1]
    n, line, gap = variant
    return place(rings(base, n, line * h, gap * h), size, fill)

def polys(g):
    return list(g.geoms) if hasattr(g, 'geoms') else [g]

def to_svg_path(g):
    d = []
    for p in polys(g):
        for ring in [p.exterior, *p.interiors]:
            c = list(ring.coords)
            d.append('M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in c[:-1]) + 'Z')
    return ''.join(d)

def svg(size, variant, fill, rx):
    g = art(size, variant, fill).simplify(size / 2000)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
            f'<rect width="{size}" height="{size}" rx="{rx}" fill="#000"/>'
            f'<path fill="#fff" fill-rule="evenodd" d="{to_svg_path(g)}"/></svg>')

def png(size, variant, fill, rx, name):
    ss = 8
    S = size * ss
    g = art(S, variant, fill)
    im = Image.new('L', (S, S), 0)
    dr = ImageDraw.Draw(im)
    # Outer rings first, so a ring's hole never erases the rings inside it.
    for p in sorted(polys(g), key=lambda q: -q.area):
        dr.polygon(list(p.exterior.coords), fill=255)
        for hole in p.interiors:
            dr.polygon(list(hole.coords), fill=0)
    im = im.resize((size, size), Image.LANCZOS)
    rgba = Image.merge('RGBA', (im, im, im, Image.new('L', (size, size), 255)))
    bg = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], rx * ss, fill=255)
    bg.paste(rgba, (0, 0), mask.resize((size, size), Image.LANCZOS))
    bg.save(os.path.join(OUT, name), optimize=True)

if __name__ == '__main__':
    # Favicon: small variant, rounded black tile.
    open(os.path.join(OUT, 'favicon.svg'), 'w').write(svg(64, SMALL, 0.80, 12))
    png(32, SMALL, 0.84, 6, 'favicon-32.png')
    png(16, TINY, 0.88, 3, 'favicon-16.png')
    # iOS masks the corners itself, so keep the tile square and fully opaque.
    png(180, FULL, 0.66, 0, 'apple-touch-icon.png')
    # Manifest icons: art inside the maskable safe zone (inner 80% circle).
    png(192, FULL, 0.60, 0, 'icon-192.png')
    png(512, FULL, 0.60, 0, 'icon-512.png')
    open(os.path.join(OUT, 'icon.svg'), 'w').write(svg(512, FULL, 0.60, 0))
    print('icons written to', OUT)
