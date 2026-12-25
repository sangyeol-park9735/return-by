"""dist/og.json 을 읽어 주소마다 1200x630 미리보기 그림을 그린다. pip install pillow"""
import json, os, pathlib, zlib
from PIL import Image, ImageDraw, ImageFont
root = pathlib.Path(__file__).resolve().parent.parent
out = root / os.environ.get('OUT_DIR', 'dist')
F = lambda w, s: ImageFont.truetype(str(root / 'fonts' / f'IBMPlexSansKR-{w}.ttf'), s)
C = ['#B4452F', '#E2AE36', '#2F7567', '#EFE9DA', '#6F8CA8', '#8A3A4C', '#BFC9AE', '#D88A5C']
STEEL, RAIL, RED, DESK, DIM = '#2C3942', '#8E9BA3', '#C62F24', '#ECEFEF', '#5C6972'
def wrap(d, t, f, w):
    ls, cur = [], ''
    for x in t.split(' '):
        n = (cur + ' ' + x).strip()
        if cur and d.textlength(n, font=f) > w: ls.append(cur); cur = x
        else: cur = n
    return ls + [cur]
items = json.loads((out / 'og.json').read_text('utf8'))
for it in items:
    im = Image.new('RGB', (1200, 630), STEEL); d = ImageDraw.Draw(im)
    books = sorted(it['books'], key=lambda b: b['p']); one = len(books) == 1
    room, size, base, x = (560 if one else 1060), (84 if one else 68), 540, 70
    while True:
        f = F('Bold', size); ls = wrap(d, it['title'], f, room)
        if (len(ls) <= (3 if one else 1) and max(d.textlength(l, font=f) for l in ls) <= room) or size < 40: break
        size -= 4
    y = 70 if one else 56
    for l in ls: d.text((70, y), l, font=f, fill=DESK); y += int(size * 1.25)
    if it.get('line'):
        for l in it['line'].split(', '): d.text((70, y + 14), l, font=F('Medium', 44), fill='#FFC94D'); y += 60
    def slip(x, h):
        d.rectangle((x, base - h, x + 92, base), fill='white'); d.rectangle((x + 12, base - h + 24, x + 80, base - h + 72), outline=RED, width=4)
        d.text((x + 46, base - h + 47), '반납', font=F('Bold', 26), fill=RED, anchor='mm')
    if one:
        b = books[0]; w = max(60, b['p'] / 2.1); h = b['c'] * 19; x = 1100 - w
        d.rectangle((x, base - h, x + w, base), fill=C[zlib.crc32(b['t'].encode()) % 8])
        for q in (22, h - 26): d.rectangle((x, base - h + q, x + w, base - h + q + 4), fill=STEEL)
        slip(x - 110 if b['late'] else x + w + 8 if w < 60 else x - 110, 250)
    elif books:
        k = min(0.62, 950 / sum(b['p'] for b in books)); done = False
        for b in books:
            w, h = b['p'] * k, b['c'] * 14.5
            if b['late'] and not done: slip(x + 6, 270); x += 106; done = True
            d.rectangle((x, base - h, x + w - 4, base), fill=DIM if b['late'] else C[zlib.crc32(b['t'].encode()) % 8]); x += w
        if not done: slip(x + 6, 270)
    d.rectangle((0, base, 1200, base + 8), fill=RAIL)
    d.text((70, 566), '반납일까지', font=F('Bold', 32), fill=DESK); d.text((262, 570), '출처: GenRank.com', font=F('Medium', 27), fill=RAIL)
    im.save(out / 'og' / f"{it['file']}.png", optimize=True)
(out / 'og.json').unlink()
print('미리보기 그림', len(items))
