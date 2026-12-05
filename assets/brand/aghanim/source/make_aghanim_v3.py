"""A 杖 Aghanim — 第三版：在叠层 A 的基础上加立体感（渐变、投影、高光），顶端三角里嵌一颗星芒。
生成 aghanim-v3-dark.svg / aghanim-v3-light.svg / aghanim-v3-icon.svg 和预览图 aghanim-v3-preview.png。
运行: python3 make_aghanim_v3.py
"""
import io
import math
import subprocess
from pathlib import Path

from PIL import Image

OUT = Path(__file__).parent

# —— 几何（1024 画布，左右对称，中轴 x=512），与第二版一致 ——
R = 28
LEFT = [(441, 215), (583, 215), (322, 800), (180, 800)]  # 左色条：左上、右上、右下、左下
RIGHT = [(1024 - x, y) for x, y in reversed(LEFT)]
BAR = (552, 640)                                         # 横条：上沿 y、下沿 y
STAR = (512, 262, 30, 44)                                # 顶端星芒：中心 x、y，横向半径、纵向半径

# —— 配色：每块都是从上到下的两色渐变，上亮下深；重叠处比单层更深 ——
C = dict(left=("#9b70ff", "#5b36ea"), right=("#4d8dff", "#1f4fe0"), bar=("#22d3ee", "#0ea5c9"),
         apex=("#4a3ac4", "#2a1d8c"), bar_left=("#6457e6", "#4136bd"), bar_right=("#2a6cf0", "#1845bd"))


def round_poly(pts, r):
    """把多边形的每个角换成半径 r 的圆弧。"""
    d = []
    n = len(pts)
    for i, v in enumerate(pts):
        p, q = pts[i - 1], pts[(i + 1) % n]
        u1 = ((p[0] - v[0]) / math.dist(p, v), (p[1] - v[1]) / math.dist(p, v))
        u2 = ((q[0] - v[0]) / math.dist(q, v), (q[1] - v[1]) / math.dist(q, v))
        cut = r / math.tan(math.acos(u1[0] * u2[0] + u1[1] * u2[1]) / 2)
        a = (v[0] + u1[0] * cut, v[1] + u1[1] * cut)
        b = (v[0] + u2[0] * cut, v[1] + u2[1] * cut)
        sweep = 1 if (v[0] - p[0]) * (q[1] - v[1]) - (v[1] - p[1]) * (q[0] - v[0]) > 0 else 0
        d.append(f"{'M' if i == 0 else 'L'}{a[0]:.1f} {a[1]:.1f} A{r} {r} 0 0 {sweep} {b[0]:.1f} {b[1]:.1f}")
    return " ".join(d) + " Z"


def sparkle(cx, cy, rh, rv, k=4):
    return (f"M{cx} {cy - rv} Q{cx + k} {cy - k} {cx + rh} {cy} Q{cx + k} {cy + k} {cx} {cy + rv} "
            f"Q{cx - k} {cy + k} {cx - rh} {cy} Q{cx - k} {cy - k} {cx} {cy - rv} Z")


L_PATH, R_PATH = round_poly(LEFT, R), round_poly(RIGHT, R)
SLOPE = (LEFT[0][0] - LEFT[3][0]) / (LEFT[3][1] - LEFT[0][1])
APEX_Y = LEFT[2][1] - (512 - LEFT[2][0]) / SLOPE          # 两条腿内侧边的交点
APEX = f"{LEFT[0][0]},{LEFT[0][1]} {LEFT[1][0]},{LEFT[1][1]} 512,{APEX_Y:.1f}"


def _edge(y):
    return LEFT[3][0] + SLOPE * (LEFT[3][1] - y)


BAR_PATH = round_poly([(_edge(BAR[0]), BAR[0]), (1024 - _edge(BAR[0]), BAR[0]),
                       (1024 - _edge(BAR[1]), BAR[1]), (_edge(BAR[1]), BAR[1])], 4)


def grad(gid, colors, y0, y1):
    return (f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="0" y1="{y0}" x2="0" y2="{y1}">'
            f'<stop offset="0" stop-color="{colors[0]}"/><stop offset="1" stop-color="{colors[1]}"/></linearGradient>')


def mark(c=C):
    """标志本体：深色底、浅色底、图标用的是同一个。"""
    top, bottom = LEFT[0][1], LEFT[3][1]
    defs = f'''<defs>
{grad("gl", c["left"], top, bottom)}{grad("gr", c["right"], top, bottom)}{grad("ga", c["apex"], top, APEX_Y)}
{grad("gb", c["bar"], *BAR)}{grad("gbl", c["bar_left"], *BAR)}{grad("gbr", c["bar_right"], *BAR)}
<linearGradient id="hl" gradientUnits="userSpaceOnUse" x1="0" y1="{top}" x2="0" y2="{bottom}"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="cl"><path d="{L_PATH}"/></clipPath><clipPath id="cr"><path d="{R_PATH}"/></clipPath>
<clipPath id="cu"><path d="{L_PATH}"/><path d="{R_PATH}"/></clipPath><clipPath id="cb"><path d="{BAR_PATH}"/></clipPath>
<filter id="s10" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="10"/></filter>
</defs>'''
    body = f'''<path d="{L_PATH}" fill="url(#gl)"/>
<path d="{R_PATH}" fill="url(#gr)"/>
<path d="{L_PATH}" fill="none" stroke="url(#hl)" stroke-width="7" clip-path="url(#cl)"/>
<path d="{R_PATH}" fill="none" stroke="url(#hl)" stroke-width="7" clip-path="url(#cr)"/>
<g clip-path="url(#cu)"><polygon points="{APEX}" transform="translate(0 14)" fill="#060818" opacity=".3" filter="url(#s10)"/>
<path d="{BAR_PATH}" transform="translate(0 14)" fill="#060818" opacity=".3" filter="url(#s10)"/></g>
<polygon points="{APEX}" fill="url(#ga)" clip-path="url(#cu)"/>
<path d="{BAR_PATH}" fill="url(#gb)"/>
<path d="{BAR_PATH}" fill="url(#gbl)" clip-path="url(#cl)"/>
<path d="{BAR_PATH}" fill="url(#gbr)" clip-path="url(#cr)"/>
<rect x="0" y="{BAR[0]}" width="1024" height="4" fill="#fff" opacity=".75" clip-path="url(#cb)"/>'''
    return f'{defs}\n{body}\n<path d="{sparkle(*STAR)}" fill="#fff"/>'


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">\n{body}\n</svg>\n'


FILES = {
    "aghanim-v3-dark.svg": svg(f'<rect width="1024" height="1024" fill="#0a0d14"/>\n{mark()}'),
    "aghanim-v3-light.svg": svg(f'<rect width="1024" height="1024" fill="#ffffff"/>\n{mark()}'),
    "aghanim-v3-icon.svg": svg(f'''<defs>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#171c33"/><stop offset="1" stop-color="#070910"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".25" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".10"/></linearGradient>
</defs>
<rect width="1024" height="1024" rx="230" fill="url(#tile)"/>
<g transform="translate(512 512) scale(.86) translate(-512 -507)">{mark()}</g>
<rect x="2" y="2" width="1020" height="1020" rx="228" fill="none" stroke="url(#rim)" stroke-width="4"/>'''),
}

def render(name, size):
    png = subprocess.run(["rsvg-convert", "-w", str(size), str(OUT / name)], check=True, capture_output=True).stdout
    return Image.open(io.BytesIO(png)).convert("RGBA")


if __name__ == "__main__":
    for name, text in FILES.items():
        (OUT / name).write_text(text, encoding="utf-8")
        print("wrote", name)
    (OUT / "aghanim-v3-mark.svg").write_text(svg(mark()), encoding="utf-8")   # 透明底，只有标志本体

    # 预览图：三个版本并排 + 图标的小尺寸
    sheet = Image.new("RGBA", (1320, 600), (238, 240, 244, 255))
    for i, name in enumerate(FILES):
        im = render(name, 400)
        sheet.paste(im, (30 + i * 430, 30), im)
    x = 30
    for size in (128, 64, 32, 16):
        im = render("aghanim-v3-icon.svg", size)
        sheet.paste(im, (x, 460 + (128 - size) // 2), im)
        x += size + 30
    sheet.convert("RGB").save(OUT / "aghanim-v3-preview.png")
    print("wrote aghanim-v3-preview.png")
