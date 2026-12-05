# A 杖 · Aghanim — Logo 设计稿（第三版）

AI 工作台的名字和标志。中文名 **A 杖**，英文名 **Aghanim**。

标志是由三条色条叠成的字母 A：紫色和蓝色两条腿、青色一横，重叠的地方颜色更深，顶端的深色三角里嵌着一颗白色四角星。三条色条代表多件工具，叠在一起成为一个整体。

深色底、浅色底、应用图标用的是同一个标志，只是底不同。

## 文件

| 目录 | 文件 | 用途 |
|---|---|---|
| `logo/` | `aghanim-v3-mark.svg` | 只有标志本体，透明底，放在任意底色上 |
| | `aghanim-v3-dark.svg` | 深色底 |
| | `aghanim-v3-light.svg` | 白底 |
| | `aghanim-v3-icon.svg` | 应用图标，圆角方形深色底 |
| | `png/*-1024.png` | 以上四个的 1024 像素 PNG |
| `animated/` | `aghanim-v3-intro.svg` | 出场动效：色条依次出现叠成 A，星芒亮起，6 秒一轮 |
| | `aghanim-v3-idle.svg` | 待机动效：星芒闪烁加一道扫光，4 秒无缝循环 |
| | `aghanim-v3-intro-dark.gif` / `-light.gif` | 出场动效的 GIF，深色底和白底 |
| | `aghanim-v3-idle-dark.gif` / `-light.gif` | 待机动效的 GIF，深色底和白底 |
| `favicon/` | `favicon.svg` / `favicon.ico` | 网站图标，`.ico` 内含 16、32、48 三个尺寸 |
| `preview/` | `aghanim-v3-preview.png` | 三个静态版本和小尺寸效果 |
| | `aghanim-v3-frames.png` | 两种动效的关键帧 |
| `source/` | `make_aghanim_v3.py` | 生成静态 SVG 和预览图 |
| | `make_aghanim_v3_anim.py` | 生成动效 SVG 和 GIF |
| | `codex-reference.png` | 最初由 Codex 生图得到的方向参考图 |

- 两个动画 SVG 都是透明底，SVG 自带动画，不需要 JavaScript。
- GIF 都是 480×480、20 帧/秒。GIF 不支持半透明，所以分深色底和白底两张。
- 常驻在界面里用 idle，启动页或加载页用 intro。

## 配色

每块都是从上到下的渐变。

| 部位 | 上 → 下 |
|---|---|
| 左腿（紫） | `#9b70ff` → `#5b36ea` |
| 右腿（蓝） | `#4d8dff` → `#1f4fe0` |
| 横条（青） | `#22d3ee` → `#0ea5c9` |
| 顶端三角 | `#4a3ac4` → `#2a1d8c` |
| 横条压在左腿上 | `#6457e6` → `#4136bd` |
| 横条压在右腿上 | `#2a6cf0` → `#1845bd` |
| 星芒、高光 | `#ffffff` |
| 深色底 | `#0a0d14` |
| 图标底 | `#171c33` → `#070910` |

## 网页里引用 favicon

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="any">
```

## 重新生成

两个脚本要放在同一个目录，结果写到脚本所在的目录。

```bash
python3 make_aghanim_v3.py        # 静态 SVG 和预览图
python3 make_aghanim_v3_anim.py   # 动效 SVG 和 GIF
```

- 依赖：Python 的 Pillow 和 playwright，命令行的 `rsvg-convert` 和 `ffmpeg`，以及本机安装的 Chrome（渲染 GIF 用）。
- 几何和配色在 `make_aghanim_v3.py` 开头的常量里，动效脚本直接引用它们。

## 注意

"Aghanim"和"A 杖"出自 Dota 的物品名。标志造型是原创的，名字自用没问题，对外发布前建议先确认商标风险。
