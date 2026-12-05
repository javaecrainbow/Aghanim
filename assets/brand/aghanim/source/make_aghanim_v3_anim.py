"""A 杖 Aghanim — 第三版的动效。
两种动效，各出一份透明底的动画 SVG 和深色底、浅色底两张 GIF：
  intro  三条色条依次出现、叠成 A，星芒亮起，停留一会儿后淡出重来（6 秒）
  idle   标志不动，只有星芒闪烁和一道扫过的高光（4 秒无缝循环）
运行: python3 make_aghanim_v3_anim.py
"""
import subprocess
import tempfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

from make_aghanim_v3 import (APEX, APEX_Y, BAR, BAR_PATH, C, L_PATH, LEFT, R_PATH, STAR, grad, sparkle, svg)

OUT = Path(__file__).parent
FPS, SIZE = 20, 480
BACKGROUNDS = {"dark": (10, 13, 20), "light": (255, 255, 255)}
SX, SY = STAR[0], STAR[1]


def anim(dur, attr, values, key_times, ease=False):
    """SMIL 动画。ease=True 时每一段都用缓出曲线。"""
    spline = ""
    if ease:
        n = len(key_times.split(";")) - 1
        spline = f' calcMode="spline" keySplines="{";".join([".2 .8 .2 1"] * n)}"'
    return (f'<animate attributeName="{attr}" values="{values}" keyTimes="{key_times}"{spline} '
            f'dur="{dur}s" repeatCount="indefinite"/>')


def scale(dur, values, key_times):
    return (f'<animateTransform attributeName="transform" type="scale" values="{values}" keyTimes="{key_times}" '
            f'dur="{dur}s" repeatCount="indefinite"/>')


def build(intro):
    dur = 6 if intro else 4
    top, bottom = LEFT[0][1], LEFT[3][1]
    # 出场：两条腿从脚往上长出来，横条从左往右划过，顶端三角和星芒弹出，最后整体淡出
    grow_l = anim(dur, "y", "830;150;150", "0;.10;1", True) if intro else ""
    grow_r = anim(dur, "y", "830;830;150;150", "0;.04;.14;1", True) if intro else ""
    wipe = anim(dur, "width", "0;0;1024;1024", "0;.13;.22;1", True) if intro else ""
    pop = scale(dur, "0;0;1.18;1;1", "0;.21;.26;.29;1") if intro else ""
    fade = anim(dur, "opacity", "1;1;0;0", "0;.93;.985;1") if intro else ""
    # 停留期间：星芒闪两次，中间一道高光扫过
    tw = "0;.34;.39;.45;.72;.77;.83;1"
    return svg(f'''<defs>
{grad("gl", C["left"], top, bottom)}{grad("gr", C["right"], top, bottom)}{grad("ga", C["apex"], top, APEX_Y)}
{grad("gb", C["bar"], *BAR)}{grad("gbl", C["bar_left"], *BAR)}{grad("gbr", C["bar_right"], *BAR)}
<linearGradient id="hl" gradientUnits="userSpaceOnUse" x1="0" y1="{top}" x2="0" y2="{bottom}"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="cl"><path d="{L_PATH}"/></clipPath><clipPath id="cr"><path d="{R_PATH}"/></clipPath>
<clipPath id="cu"><path d="{L_PATH}"/><path d="{R_PATH}"/></clipPath><clipPath id="cb"><path d="{BAR_PATH}"/></clipPath>
<clipPath id="call"><path d="{L_PATH}"/><path d="{R_PATH}"/><path d="{BAR_PATH}"/></clipPath>
<clipPath id="wl"><rect x="0" y="150" width="1024" height="1024">{grow_l}</rect></clipPath>
<clipPath id="wr"><rect x="0" y="150" width="1024" height="1024">{grow_r}</rect></clipPath>
<clipPath id="wb"><rect x="0" y="0" width="1024" height="1024">{wipe}</rect></clipPath>
<filter id="s10" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="10"/></filter>
<filter id="b9" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>
<g>{fade}
<g clip-path="url(#wl)"><path d="{L_PATH}" fill="url(#gl)"/><path d="{L_PATH}" fill="none" stroke="url(#hl)" stroke-width="7" clip-path="url(#cl)"/></g>
<g clip-path="url(#wr)"><path d="{R_PATH}" fill="url(#gr)"/><path d="{R_PATH}" fill="none" stroke="url(#hl)" stroke-width="7" clip-path="url(#cr)"/></g>
<g clip-path="url(#wb)">
<g clip-path="url(#cu)"><path d="{BAR_PATH}" transform="translate(0 14)" fill="#060818" opacity=".3" filter="url(#s10)"/></g>
<path d="{BAR_PATH}" fill="url(#gb)"/><path d="{BAR_PATH}" fill="url(#gbl)" clip-path="url(#cl)"/><path d="{BAR_PATH}" fill="url(#gbr)" clip-path="url(#cr)"/>
<rect x="0" y="{BAR[0]}" width="1024" height="4" fill="#fff" opacity=".75" clip-path="url(#cb)"/>
</g>
<g transform="translate({SX} {SY})"><g>{pop}<g transform="translate({-SX} {-SY})">
<g clip-path="url(#cu)"><polygon points="{APEX}" transform="translate(0 14)" fill="#060818" opacity=".3" filter="url(#s10)"/></g>
<polygon points="{APEX}" fill="url(#ga)" clip-path="url(#cu)"/>
<path d="{sparkle(*STAR)}" fill="#fff" opacity="0" filter="url(#b9)">{anim(dur, "opacity", "0;0;1;0;0;1;0;0", tw)}</path>
<g transform="translate({SX} {SY})"><path d="{sparkle(0, 0, STAR[2], STAR[3])}" fill="#fff">{scale(dur, "1;1;1.45;1;1;1.45;1;1", tw)}</path></g>
</g></g></g>
<g clip-path="url(#call)"><g transform="skewX(-24)"><rect x="300" y="150" width="130" height="720" fill="url(#sheen)" opacity="0">{anim(dur, "x", "300;300;1250;1250", "0;.50;.64;1")}{anim(dur, "opacity", "0;0;1;1;0;0", "0;.495;.50;.64;.645;1")}</rect></g></g>
</g>'''), dur


def render(name, svg_path, dur, page, tmp):
    """逐帧截透明底的图，再分别垫上深色和浅色底合成 GIF。"""
    page.goto(svg_path.as_uri())
    frames = []
    for i in range(dur * FPS):
        page.evaluate("t => { const s = document.documentElement; s.pauseAnimations(); s.setCurrentTime(t); }", i / FPS)
        page.screenshot(path=f"{tmp}/raw.png", omit_background=True)
        frames.append(Image.open(f"{tmp}/raw.png").convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS))
    for bg_name, color in BACKGROUNDS.items():
        for i, f in enumerate(frames):
            Image.alpha_composite(Image.new("RGBA", f.size, color + (255,)), f).convert("RGB").save(f"{tmp}/f{i:03d}.png")
        gif = OUT / f"aghanim-v3-{name}-{bg_name}.gif"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", str(FPS), "-i", f"{tmp}/f%03d.png",
                        "-frames:v", str(len(frames)),
                        "-vf", "split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a",
                        "-loop", "0", str(gif)], check=True)
        print("wrote", gif.name)
    return frames


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1024, "height": 1024})
        sheet = Image.new("RGB", (SIZE * 6, SIZE * 2), BACKGROUNDS["light"])
        for row, (name, intro) in enumerate((("intro", True), ("idle", False))):
            text, dur = build(intro)
            svg_path = OUT / f"aghanim-v3-{name}.svg"
            svg_path.write_text(text, encoding="utf-8")
            print("wrote", svg_path.name)
            frames = render(name, svg_path, dur, page, tmp)
            # 关键帧拼图，检查用
            picks = (1, 8, 20, 30, 60, 114) if intro else (0, 30, 42, 46, 60, 64)
            for col, i in enumerate(picks):
                sheet.paste(frames[i], (SIZE * col, SIZE * row), frames[i])
        sheet.save(OUT / "aghanim-v3-frames.png")
        browser.close()
