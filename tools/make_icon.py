from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)

bg = Image.new('RGBA', (S, S), (5, 7, 11, 255))
bd = ImageDraw.Draw(bg)
for i in range(280, 0, -4):
    a = int(58 * (1 - i / 280) ** 2)
    bd.ellipse([S//2 - i*1.55, S//2 - i*1.55, S//2 + i*1.55, S//2 + i*1.55], fill=(242, 177, 121, a))
bg = bg.filter(ImageFilter.GaussianBlur(70))
img = Image.alpha_composite(img, bg)
draw = ImageDraw.Draw(img)

tile = Image.new('RGBA', (760, 760), (0, 0, 0, 0))
td = ImageDraw.Draw(tile)
for y in range(760):
    t = y / 759
    r = int(246 - 20*t)
    g = int(236 - 26*t)
    b = int(221 - 42*t)
    td.line([(0, y), (760, y)], fill=(r, g, b, 255))
mask = Image.new('L', (760, 760), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, 759, 759], radius=168, fill=255)
tile.putalpha(mask)

hl = Image.new('RGBA', (760, 760), (0, 0, 0, 0))
hd = ImageDraw.Draw(hl)
hd.rounded_rectangle([36, 26, 724, 250], radius=140, fill=(255, 252, 245, 46))
hl.putalpha(Image.composite(hl.getchannel('A'), Image.new('L', (760,760), 0), mask))
tile = Image.alpha_composite(tile, hl)
tile = tile.rotate(-7, resample=Image.BICUBIC, expand=True)

shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle([170, 210, 854, 894], radius=180, fill=(0, 0, 0, 150))
shadow = shadow.filter(ImageFilter.GaussianBlur(38))
img = Image.alpha_composite(img, shadow)

pos = ((S - tile.width)//2, (S - tile.height)//2)
img.alpha_composite(tile, pos)
draw = ImageDraw.Draw(img)

font = ImageFont.truetype(r'C:\Windows\Fonts\arialbd.ttf', 206)
text = '2048'
bbox = draw.textbbox((0, 0), text, font=font)
tw, th = bbox[2]-bbox[0], bbox[3]-bbox[1]
tx = (S - tw)//2 - bbox[0]
ty = (S - th)//2 - bbox[1] - 8
draw.text((tx+4, ty+8), text, font=font, fill=(120, 92, 63, 60))
draw.text((tx, ty), text, font=font, fill=(58, 47, 37, 255))

colors = [(242,177,121), (245,149,99), (246,124,95), (237,194,46)]
chip = 34
gap = 18
total = 4*chip + 3*gap
x0 = (S - total)//2
y0 = 872
for i, c in enumerate(colors):
    x = x0 + i*(chip+gap)
    draw.rounded_rectangle([x, y0, x+chip, y0+chip], radius=10, fill=c+(255,))

img.save(r'D:\2048\AppScope\resources\base\media\app_icon.png')
img.resize((512,512), Image.LANCZOS).save(r'D:\2048\entry\src\main\resources\base\media\app_icon.png')
img.resize((256,256), Image.LANCZOS).save(r'D:\2048\preview\app_icon_256.png')
print('icon written', img.size)
