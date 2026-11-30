# BEYOND X icon installer: launcher + splash PNGs from the chosen artwork.
# Artwork ships as base64 text chunks (push route is UTF-8-only):
#   beyond-x/icon-source/chunk-00.txt ... chunk-12.txt
# CI reassembles (cat | base64 -d) and runs:
#   python3 icon-source/gen_icons.py /tmp/beyondx-icon.webp <res_dir> <www_dir>
# 27 outputs: 15 launcher (5 densities x icon/round/foreground), 11 splash
# (port+land, all densities, + base drawable), www/icon-192.png.
# Background #080828. Foreground artwork at 79% (66dp safe zone); round at
# 72% + circular mask; splash fitted on solid #080828. Exits non-zero on failure.
import hashlib, os, sys
from PIL import Image, ImageDraw
SHA = "0e97aa3bbe63511ba6ce37705059f2fa21830875972164a51ee7ee92651a9fa0"
SIZE = (1280, 1280)
BG = (8, 8, 40)
LAUNCH = [("mdpi", 48, 108), ("hdpi", 72, 162), ("xhdpi", 96, 216),
          ("xxhdpi", 144, 324), ("xxxhdpi", 192, 432)]
PORT = [("mdpi", 320, 480), ("hdpi", 480, 800), ("xhdpi", 720, 1280),
        ("xxhdpi", 960, 1600), ("xxxhdpi", 1280, 1920)]
LAND = [("mdpi", 480, 320), ("hdpi", 800, 480), ("xhdpi", 1280, 720),
        ("xxhdpi", 1600, 960), ("xxxhdpi", 1920, 1280)]


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(65536), b""):
            h.update(b)
    return h.hexdigest()


def cmask(s):
    b = Image.new("L", (s * 4, s * 4), 0)
    ImageDraw.Draw(b).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    return b.resize((s, s), Image.LANCZOS)


def main(a):
    if len(a) != 4:
        print("usage: gen_icons.py <icon.webp> <res_dir> <www_dir>", file=sys.stderr)
        return 2
    wp, rd, wd = a[1], a[2], a[3]
    if not os.path.isfile(wp):
        print("missing icon source: " + wp, file=sys.stderr)
        return 2
    g = sha(wp)
    if g != SHA:
        print("icon sha256 mismatch: " + g, file=sys.stderr)
        return 2
    src = Image.open(wp).convert("RGB")
    if src.size != SIZE:
        print("icon size mismatch: %s" % str(src.size), file=sys.stderr)
        return 2
    made = []
    for n, s, f in LAUNCH:
        d = os.path.join(rd, "mipmap-" + n)
        os.makedirs(d, exist_ok=True)
        im = src.resize((s, s), Image.LANCZOS).convert("RGBA")
        p = os.path.join(d, "ic_launcher.png")
        im.save(p, "PNG")
        made.append((p, im.size))
        sm = src.resize((int(s * 0.72), int(s * 0.72)), Image.LANCZOS).convert("RGBA")
        cv = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        o = (s - sm.size[0]) // 2
        cv.paste(sm, (o, o))
        cv.putalpha(cmask(s))
        p = os.path.join(d, "ic_launcher_round.png")
        cv.save(p, "PNG")
        made.append((p, cv.size))
        sm = src.resize((int(f * 0.79), int(f * 0.79)), Image.LANCZOS).convert("RGBA")
        cv = Image.new("RGBA", (f, f), (0, 0, 0, 0))
        o = (f - sm.size[0]) // 2
        cv.paste(sm, (o, o))
        p = os.path.join(d, "ic_launcher_foreground.png")
        cv.save(p, "PNG")
        made.append((p, cv.size))
    for pre, tab in (("drawable-port-", PORT), ("drawable-land-", LAND)):
        for n, w, h in tab:
            d = os.path.join(rd, pre + n)
            os.makedirs(d, exist_ok=True)
            cv = Image.new("RGB", (w, h), BG)
            s = min(w, h)
            sm = src.resize((s, s), Image.LANCZOS)
            cv.paste(sm, ((w - s) // 2, (h - s) // 2))
            p = os.path.join(d, "splash.png")
            cv.save(p, "PNG")
            made.append((p, cv.size))
    d = os.path.join(rd, "drawable")
    os.makedirs(d, exist_ok=True)
    cv = Image.new("RGB", (480, 320), BG)
    sm = src.resize((320, 320), Image.LANCZOS)
    cv.paste(sm, (80, 0))
    p = os.path.join(d, "splash.png")
    cv.save(p, "PNG")
    made.append((p, cv.size))
    os.makedirs(wd, exist_ok=True)
    im = src.resize((192, 192), Image.LANCZOS).convert("RGBA")
    p = os.path.join(wd, "icon-192.png")
    im.save(p, "PNG")
    made.append((p, im.size))
    if len(made) != 27:
        print("expected 27 outputs, made %d" % len(made), file=sys.stderr)
        return 2
    for p, size in made:
        print("%s %sx%s %d bytes %s" % (p, size[0], size[1],
              os.path.getsize(p), sha(p)[:12]))
    print("OK 27 files")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
