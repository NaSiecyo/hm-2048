"""把 preview/watch-*.png 缩放为 AGC 上架用的 840x840 PNG。"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "preview")
OUT_DIR = os.path.join(ROOT, "dist", "agc-screenshots")
TARGET = 840

ORDER = [
    ("main", "01-main"),
    ("win", "02-win"),
    ("gameover", "03-gameover"),
    ("restart", "04-restart"),
]


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for src_name, out_name in ORDER:
        src = os.path.join(SRC_DIR, f"watch-{src_name}.png")
        if not os.path.exists(src):
            continue
        with Image.open(src) as im:
            im = im.convert("RGB")
            scaled = im.resize((TARGET, TARGET), Image.LANCZOS)
            dst = os.path.join(OUT_DIR, f"{out_name}.png")
            scaled.save(dst, "PNG", optimize=True)
            print(f"{os.path.basename(dst)}: {scaled.size[0]}x{scaled.size[1]}, {os.path.getsize(dst)} bytes")


if __name__ == "__main__":
    main()
