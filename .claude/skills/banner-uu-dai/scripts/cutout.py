"""Tách nền người từ ảnh. Dùng: python3 cutout.py src.jpg x1 y1 x2 y2 out.png
Cần: pip install "rembg[cpu]" (model birefnet-portrait ~1GB, tải lần đầu)."""
import sys
from PIL import Image
from rembg import remove, new_session
src, x1, y1, x2, y2, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
crop = Image.open(src).convert("RGB").crop((x1, y1, x2, y2))
p = remove(crop, session=new_session("birefnet-portrait"))
# làm mờ dần mép dưới và mép phải để hòa vào nền
a = p.getchannel("A"); w, h = p.size; px = a.load()
for y in range(h):
    for x in range(w):
        f = 1.0
        if y > h - 160: f = min(f, ((h - y) / 160) ** 1.3)
        if x > w - 110: f = min(f, (w - x) / 110)
        px[x, y] = int(px[x, y] * f)
p.putalpha(a); p.save(out)
