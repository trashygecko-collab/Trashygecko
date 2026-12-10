# Erzeugt tiles/mario_f1..f3.png aus mario.png.
# Gleiche Zuordnung wie das frühere Umfärben: die drei Quellfarben nach
# Helligkeit sortiert, dann je Form auf die drei Zielpunkte abgebildet.
# Aufruf: python mario-formen-bauen.py
from PIL import Image
import os

SRC = [(15, 56, 15), (139, 172, 15), (155, 188, 15)]
FORM = {
    1: [(0x0f, 0x38, 0x0f), (0x8b, 0xac, 0x0f), (0xff, 0xff, 0xff)],
    2: [(0x2a, 0x0f, 0x26), (0xe0, 0x8a, 0xa0), (0xff, 0xf0, 0xf4)],
    3: [(0x2b, 0x0a, 0x00), (0xc0, 0x40, 0x00), (0xff, 0xd2, 0x7a)],
}

def helligkeit(c):
    return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

quelle = sorted(SRC, key=helligkeit)
basis = Image.open('mario.png').convert('RGBA')
for nummer, ziel in FORM.items():
    bild = []
    for r, g, b, a in basis.getdata():
        if a >= 128 and (r, g, b) in quelle:
            r, g, b = ziel[quelle.index((r, g, b))]
        bild.append((r, g, b, a))
    neu = Image.new('RGBA', basis.size)
    neu.putdata(bild)
    name = 'tiles/mario_f%d.png' % nummer
    neu.save(name, optimize=True)
    print(name, os.path.getsize(name), 'Bytes')
