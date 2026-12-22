from PIL import Image, ImageDraw
import os

here = os.path.dirname(os.path.abspath(__file__))

def make(size, maskable=False, name="icon.png"):
    img = Image.new("RGB", (size, size), (211, 189, 88))
    d = ImageDraw.Draw(img)
    # wallpaper: vertical stripes
    stripe = max(8, size // 12)
    for x in range(0, size, stripe * 2):
        d.rectangle([x, 0, x + stripe, size], fill=(186, 162, 62))
    # baseboard
    bh = max(6, size // 14)
    d.rectangle([0, size - bh, size, size], fill=(105, 84, 28))
    # carpet
    d.rectangle([0, size - bh * 2, size, size - bh], fill=(125, 106, 53))
    # dark doorway
    pad = size * (0.26 if maskable else 0.2)
    w = size - pad * 2
    top = pad * 0.9
    door_w = w * 0.52
    cx = size / 2
    d.rectangle([cx - door_w / 2, top, cx + door_w / 2, size - bh * 2], fill=(10, 9, 6))
    # glowing eyes in the dark
    er = max(2, size // 42)
    ey = top + (size - bh * 2 - top) * 0.42
    ex = door_w * 0.17
    d.ellipse([cx - ex - er, ey - er, cx - ex + er, ey + er], fill=(255, 250, 220))
    d.ellipse([cx + ex - er, ey - er, cx + ex + er, ey + er], fill=(255, 250, 220))
    # green exit light over the door
    lh = max(4, size // 26)
    d.rectangle([cx - door_w / 2, top - lh * 1.6, cx + door_w / 2, top - lh * 0.6], fill=(168, 255, 176))
    img.save(os.path.join(here, name))

make(192, False, "icon-192.png")
make(512, False, "icon-512.png")
make(512, True, "icon-maskable-512.png")
print("icons ok")
