"""Create replaceable FFXL logo and field artwork with Pillow."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'frontend/public/images'

logo = Image.new('RGB', (128, 128), '#d7fa52')
pen = ImageDraw.Draw(logo)
pen.polygon([(36, 24), (105, 24), (100, 41), (55, 41), (51, 54), (87, 54),
             (82, 70), (47, 70), (36, 105), (14, 105)], fill='#12170d')
pen.polygon([(85, 74), (105, 74), (93, 87), (109, 105), (89, 105), (82, 96),
             (72, 105), (53, 105), (72, 86), (61, 74), (78, 74), (81, 79)], fill='#12170d')
logo.save(OUT / 'league-logo.png', optimize=True)

w, h = 1440, 580
rng = random.Random(42)
field = Image.new('RGB', (w, h))
pixels = []
for y in range(h):
    for x in range(w):
        focus = math.exp(-(((x - 1030) / 610) ** 2 + ((y - 160) / 420) ** 2))
        stripe = 3 if (x + 0.56*y) % 180 > 95 else 0
        grain = rng.randrange(4)
        pixels.append((13 + int(focus * 24) + grain, 22 + int(focus * 76) + stripe + grain,
                       25 + int(focus * 42) + grain))
field.putdata(pixels)
pen = ImageDraw.Draw(field)
for x in range(230, 1840, 148):
    pen.line([(x, 0), (x-360, h)], fill='#557659', width=2)
    for y in range(8, h, 28):
        a = x - int(360 * y / h)
        pen.line([(a-28, y), (a-15, y)], fill='#78926b', width=2)
for x, y in [(100, 484), (450, 333), (836, 165)]:
    pen.line([(x, y), (x+310, y)], fill='#344c3f', width=3)
    pen.line([(x+317, y), (x+342, y)], fill='#789568', width=3)

football = Image.new('RGBA', (535, 270))
pen = ImageDraw.Draw(football)
points = [(int(267+249*t/150), int(135-109*(1-(t/150)**2)**.84)) for t in range(-150, 151)]
pen.polygon(points + [(x, 270-y) for x, y in reversed(points)], fill='#35573b', outline='#71916a', width=5)
pen.line([(29, 135), (506, 135)], fill='#254532', width=4)
pen.line([(176, 113), (359, 113)], fill='#97b58c', width=6)
for x in range(187, 355, 22):
    pen.line([(x, 100), (x, 126)], fill='#a8bf95', width=6)
football = football.rotate(26, expand=True, resample=Image.Resampling.BICUBIC)
field.paste(football, (480, -30), football)
field.save(OUT / 'hero-banner.png', optimize=True)
