"""Turns the generated art (assets/gen/*.png, kept out of git) into web sprites.

For every image: trim the transparent margin, find the ground anchor (the bottom centre of the
podium), scale to the size the map draws it at (2x for sharp screens) and save as WebP with
alpha into web/public/world/. Sheets (trees, props, walker, egrets, clouds) are cut into their
separate pieces by connected regions. Writes web/public/world/manifest.json:
  { name: { file, w, h, ax, ay } }   ax, ay = anchor in pixels within the saved image.

Run from the repo root:  python3 web/scripts/build-sprites.py
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = [os.path.join(ROOT, "assets", "gen"), os.path.join(ROOT, "assets", "raw")]
OUT = os.path.join(ROOT, "web", "public", "world")
os.makedirs(OUT, exist_ok=True)

# Target widths (pixels at 2x). One plot is 128 css px wide on the map at zoom 1.
HOME_W = 256
LANDMARK_W = 900
manifest = {}


def find(name):
    for d in SRC:
        p = os.path.join(d, name + ".png")
        if os.path.exists(p):
            return p
    return None


def trim(im):
    a = im.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    box = a.getbbox()
    return im.crop(box) if box else im


def anchor(im):
    """Bottom centre of the visible footprint: the lowest opaque row's centre, nudged up a little
    so the podium's front corner sits on the plot point."""
    a = im.getchannel("A")
    w, h = im.size
    px = a.load()
    for y in range(h - 1, -1, -1):
        xs = [x for x in range(0, w, 2) if px[x, y] > 128]
        if len(xs) > 4:
            return (min(xs) + max(xs)) / 2, y - h * 0.02
    return w / 2, h


def clean(im):
    """Remove the faint white haze the generator leaves around objects: fade out low alpha and
    pull semi-transparent near-white fringe pixels to transparent."""
    r, g, b, a = im.split()
    lum = Image.merge("RGB", (r, g, b)).convert("L")
    a = Image.eval(a, lambda v: 0 if v < 70 else min(255, int((v - 70) * 255 / 150)))
    fringe = Image.eval(lum, lambda v: 255 if v > 225 else 0)
    weak = Image.eval(a, lambda v: 255 if v < 235 else 0)
    from PIL import ImageChops
    kill = ImageChops.multiply(fringe, weak)
    a = ImageChops.subtract(a, kill)
    return Image.merge("RGBA", (r, g, b, a))


def save(name, im, width, square_anchor=True):
    im = trim(clean(im.convert("RGBA")))
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    ax, ay = anchor(im) if square_anchor else (im.width / 2, im.height / 2)
    f = name + ".webp"
    im.save(os.path.join(OUT, f), "WEBP", quality=86, method=6)
    manifest[name] = {"file": f, "w": im.width, "h": im.height, "ax": round(ax, 1), "ay": round(ay, 1)}


def pieces(im, min_area=400):
    """Split a sheet into its separate objects (connected opaque regions), left-to-right, top-to-bottom."""
    im = im.convert("RGBA")
    small = im.resize((im.width // 4, im.height // 4))
    a = small.getchannel("A").load()
    w, h = small.size
    seen = [[False] * w for _ in range(h)]
    boxes = []
    for y in range(h):
        for x in range(w):
            if a[x, y] > 40 and not seen[y][x]:
                stack = [(x, y)]
                seen[y][x] = True
                x0 = x1 = x
                y0 = y1 = y
                n = 0
                while stack:
                    cx, cy = stack.pop()
                    n += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1), (cx + 1, cy + 1), (cx - 1, cy - 1), (cx + 1, cy - 1), (cx - 1, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and a[nx, ny] > 40:
                            seen[ny][nx] = True
                            stack.append((nx, ny))
                if n * 16 >= min_area:
                    boxes.append((x0 * 4, y0 * 4, (x1 + 1) * 4, (y1 + 1) * 4))
    # merge boxes that overlap (one object split by a thin gap)
    merged = True
    while merged:
        merged = False
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a1, b1 = boxes[i], boxes[j]
                if a1[0] < b1[2] + 6 and b1[0] < a1[2] + 6 and a1[1] < b1[3] + 6 and b1[1] < a1[3] + 6:
                    boxes[i] = (min(a1[0], b1[0]), min(a1[1], b1[1]), max(a1[2], b1[2]), max(a1[3], b1[3]))
                    boxes.pop(j)
                    merged = True
                    break
            if merged:
                break
    rows = sorted(boxes, key=lambda b: (round(b[1] / (im.height / 3)), b[0]))
    return [im.crop(b) for b in rows]


def main():
    # homes: colony x style x size (s compact, l grand)
    for c in ["helio", "astro", "nea", "kalli", "thal"]:
        for st in ["villa", "tower", "temple"]:
            for t in ["s", "l"]:
                n = f"home-{c}-{st}-{t}"
                p = find(n)
                if p:
                    save(n, Image.open(p), HOME_W if st != "tower" else int(HOME_W * 0.72))
    # landmarks
    for n in ["lm-akro", "lm-helio", "lm-astro", "lm-nea", "lm-kalli", "lm-thal"]:
        p = find(n)
        if p:
            save(n, Image.open(p), LANDMARK_W if n == "lm-akro" else int(LANDMARK_W * 0.7))
    # sheets cut into pieces
    for raw, base, width in [("trees", "tree", 200), ("props", "prop", 180), ("7-walker", "walker", 64), ("clouds", "cloud", 900)]:
        p = find(raw)
        if not p:
            continue
        for i, piece in enumerate(pieces(Image.open(p))):
            save(f"{base}-{i}", piece, width, square_anchor=base != "cloud")
    p = find("airship")
    if p:
        save("airship", Image.open(p), 520, square_anchor=False)
    # opaque textures and the backdrop
    p = find("backdrop")
    if p:
        im = Image.open(p).convert("RGBA")
        im = im.resize((2600, round(im.height * 2600 / im.width)), Image.LANCZOS)
        h = im.height
        fade = Image.linear_gradient("L").resize((im.width, h))  # 0 at top -> 255 at bottom
        fade = Image.eval(fade, lambda v: 255 if v < 110 else max(0, 255 - (v - 110) * 255 // 110))
        im.putalpha(fade)
        im.save(os.path.join(OUT, "backdrop.webp"), "WEBP", quality=84, method=6)
        manifest["backdrop"] = {"file": "backdrop.webp", "w": im.width, "h": h, "ax": 0, "ay": 0}
    for n, size in [("tex-lawn", 512), ("tex-path", 512)]:
        p = find(n)
        if p:
            im = Image.open(p).convert("RGB")
            if im.width > size:
                im = im.resize((size, round(im.height * size / im.width)), Image.LANCZOS)
            im.save(os.path.join(OUT, n + ".webp"), "WEBP", quality=84, method=6)
            manifest[n] = {"file": n + ".webp", "w": im.width, "h": im.height, "ax": 0, "ay": 0}
    json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
    total = sum(os.path.getsize(os.path.join(OUT, v["file"])) for v in manifest.values())
    print(f"{len(manifest)} sprites, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
