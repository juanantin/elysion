"""Builds the NFT art package from the generated paintings (assets/gen, gitignored).

Output, ready to upload to IPFS as ONE folder (then call ElysionNFT.setArt once):
  nft/dist/art/<key>.png   1024x1024 paintings, one per colony-style-size + akro (31)
  nft/dist/index.html      the animated viewer (copied from nft/viewer.html)
Then setArt("ipfs://<CID>/art/", "ipfs://<CID>/index.html").

Also writes small WebP copies for the website's cards: web/public/nft/art/<key>.webp.

Run from the repo root:  python3 web/scripts/build-nft-art.py
"""
import os
import shutil

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GEN = os.path.join(ROOT, "assets", "gen")
DIST = os.path.join(ROOT, "nft", "dist")
SITE = os.path.join(ROOT, "web", "public", "nft", "art")
for d in (os.path.join(DIST, "art"), SITE):
    os.makedirs(d, exist_ok=True)

S = 1024
COLONIES = ["helio", "astro", "nea", "kalli", "thal"]
STYLES = ["villa", "tower", "temple"]


def backdrop():
    """The ring at daylight as a square stage: the generated panorama, cropped, with a soft lawn
    floor and a vignette so the home reads clearly."""
    bd = Image.open(os.path.join(GEN, "backdrop.png")).convert("RGB")
    h = S
    w = round(bd.width * h / bd.height)
    bd = bd.resize((w, h), Image.LANCZOS)
    x = (w - S) // 2
    img = bd.crop((x, 0, x + S, S)).convert("RGBA")
    floor = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(floor)
    for i in range(S // 2):
        a = int(255 * min(1, i / (S * 0.28)))
        g.line([(0, S // 2 + i), (S, S // 2 + i)], fill=(122, 152, 98, a))
    img.alpha_composite(floor.filter(ImageFilter.GaussianBlur(18)))
    vig = Image.new("L", (S, S), 0)
    ImageDraw.Draw(vig).ellipse((-S * 0.25, -S * 0.2, S * 1.25, S * 1.25), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(120))
    dark = Image.new("RGBA", (S, S), (8, 14, 22, 150))
    dark.putalpha(Image.eval(vig, lambda v: 150 - v * 150 // 255))
    img.alpha_composite(dark)
    return img


def compose(stage, art, tall):
    img = stage.copy()
    a = art.convert("RGBA")
    box = a.getchannel("A").point(lambda v: 255 if v > 30 else 0).getbbox()
    a = a.crop(box)
    target_h = S * (0.8 if tall else 0.66)
    target_w = S * 0.84
    k = min(target_w / a.width, target_h / a.height)
    a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    # soft contact shadow under the terrace
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    cx, by = S // 2, int(S * 0.93)
    ImageDraw.Draw(sh).ellipse((cx - a.width * 0.42, by - 40, cx + a.width * 0.42, by + 30), fill=(10, 20, 10, 120))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(26)))
    img.alpha_composite(a, (cx - a.width // 2, by - a.height))
    return img


def main():
    stage = backdrop()
    keys = [(f"{c}-{s}-{t}", f"home-{c}-{s}-{t}", s == "tower") for c in COLONIES for s in STYLES for t in ("s", "l")]
    keys.append(("akro", "lm-akro", False))
    for key, src, tall in keys:
        p = os.path.join(GEN, src + ".png")
        if not os.path.exists(p):
            print("missing", src)
            continue
        out = compose(stage, Image.open(p), tall)
        out.convert("RGB").save(os.path.join(DIST, "art", key + ".png"), optimize=True)
        out.convert("RGB").resize((512, 512), Image.LANCZOS).save(os.path.join(SITE, key + ".webp"), "WEBP", quality=84, method=6)
    shutil.copy(os.path.join(ROOT, "nft", "viewer.html"), os.path.join(DIST, "index.html"))
    shutil.copy(os.path.join(ROOT, "nft", "viewer.html"), os.path.join(ROOT, "web", "public", "nft", "index.html"))
    n = len(os.listdir(os.path.join(DIST, "art")))
    size = sum(os.path.getsize(os.path.join(DIST, "art", f)) for f in os.listdir(os.path.join(DIST, "art")))
    print(f"{n} paintings, {size / 1e6:.1f} MB in nft/dist")


if __name__ == "__main__":
    main()
