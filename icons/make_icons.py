from PIL import Image, ImageDraw
import os

OUT = os.path.dirname(os.path.abspath(__file__))
DARK = (27, 31, 58, 255)
ORANGE = (255, 165, 61, 255)
LIGHT = (255, 201, 112, 255)
GREEN = (99, 192, 90, 255)
WHITE = (255, 255, 255, 255)


def paw(d, cx, cy, s, color):
    d.ellipse((cx - 0.44 * s, cy - 0.16 * s, cx + 0.44 * s, cy + 0.44 * s), fill=color)
    for dx, dy, r in [(-0.46, -0.34, 0.16), (-0.16, -0.52, 0.17), (0.16, -0.52, 0.17), (0.46, -0.34, 0.16)]:
        d.ellipse((cx + dx * s - r * s, cy + dy * s - r * s, cx + dx * s + r * s, cy + dy * s + r * s), fill=color)


def make(size, maskable, path):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        d.rectangle((0, 0, size, size), fill=ORANGE)
        k = 0.60
    else:
        d.rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=ORANGE)
        k = 0.78
    d.ellipse((size * 0.10, size * 0.08, size * 0.90, size * 0.92), fill=LIGHT)
    d.ellipse((size * 0.06, size * 0.70, size * 0.94, size * 1.06), fill=GREEN)
    paw(d, size * 0.5, size * 0.47, size * k * 0.60, WHITE)
    paw(d, size * 0.5, size * 0.50, size * k * 0.52, DARK)
    img.save(path)


make(192, False, os.path.join(OUT, 'icon-192.png'))
make(512, False, os.path.join(OUT, 'icon-512.png'))
make(512, True, os.path.join(OUT, 'icon-maskable-512.png'))
print('icons written')
