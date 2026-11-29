"""给 AGC 上架截图叠加标题与介绍文字，生成带说明的展示图。"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "dist", "agc-screenshots")
OUT_DIR = os.path.join(ROOT, "dist", "agc-screenshots-captioned")

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C:/Windows/Fonts/msyh.ttc"
BG = (11, 15, 20)
ACCENT = (242, 178, 55)
WHITE = (255, 255, 255)
MUTED = (154, 168, 184)
SHOT_TOP = 224
SHOT_SIZE = 560

ITEMS = [
    ("01-main.png", "经典 2048 玩法", "四向滑动 · 合并相同数字 · 单次合并计分"),
    ("02-win.png", "达成 2048", "合成 2048 弹出胜利面板，可继续冲击更高分"),
    ("03-gameover.png", "无路可走？", "结束面板一键撤销或重新开始，随时再来一局"),
    ("04-restart.png", "重新开始", "二次确认防止误触，退出切后台自动存档"),
]


def font(path, size):
    return ImageFont.truetype(path, size)


def centered(draw, y, text, fnt, fill, width=840):
    box = draw.textbbox((0, 0), text, font=fnt)
    x = (width - (box[2] - box[0])) // 2
    draw.text((x, y), text, font=fnt, fill=fill)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    f_tag = font(FONT_REG, 22)
    f_title = font(FONT_BOLD, 50)
    f_sub = font(FONT_REG, 23)
    f_foot = font(FONT_REG, 18)

    for name, title, desc in ITEMS:
        src = os.path.join(SRC_DIR, name)
        if not os.path.exists(src):
            continue
        canvas = Image.new("RGB", (840, 840), BG)
        draw = ImageDraw.Draw(canvas)

        centered(draw, 42, "2048 手表版", f_tag, ACCENT)
        centered(draw, 84, title, f_title, WHITE)
        centered(draw, 164, desc, f_sub, MUTED)
        draw.line((300, 215, 540, 215), fill=ACCENT, width=2)

        with Image.open(src) as im:
            shot = im.convert("RGB").resize((SHOT_SIZE, SHOT_SIZE), Image.LANCZOS)
        left = (840 - SHOT_SIZE) // 2
        canvas.paste(shot, (left, SHOT_TOP))
        draw.rectangle((left, SHOT_TOP, left + SHOT_SIZE - 1, SHOT_TOP + SHOT_SIZE - 1), outline=(48, 58, 72), width=2)

        centered(draw, 800, "HarmonyOS Wearable · com.linglab.watch2048", f_foot, MUTED)

        dst = os.path.join(OUT_DIR, name)
        canvas.save(dst, "PNG", optimize=True)
        print(f"{name}: 840x840, {os.path.getsize(dst)} bytes | {title}")


if __name__ == "__main__":
    main()
