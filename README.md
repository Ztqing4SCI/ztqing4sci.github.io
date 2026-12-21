# Ztqing4Sci

Ztqing4Sci 的学术论文与开源项目主页，由 GitHub Pages 发布：<https://ztqing4sci.github.io/>。

本仓库 UI 遵循 **folio-design（统一设计系统）规范**：组织主页与全站顶栏、页脚采用 `1080px` 内容宽，论文页采用 `840px` 严格单列；底层复用共享语义 tokens、居中五层 Hero、双层标题、两端对齐正文、图注、三线表、白底科研图、Lightbox 与打印样式，保持克制中性、同源不同形。

## 目录结构

```text
.
├── index.html                     # 组织主页：中文 / English 单按钮切换、三态主题、定位说明与论文卡片
├── shared/                        # 全站共享设计系统（首页与所有论文子页共用）
│   ├── tokens.css                 # 语义令牌：Light / Dark 色板、强调色派生、中性主按钮、圆角、字体栈、版心宽度
│   ├── base.css                   # Reset、锚点偏移、焦点、Skip link、sticky Header / Footer、语言与主题按钮、按钮、标签、卡片、白底插图框
│   ├── paper.css                  # 论文模板：840px 单列、五层 Hero、双层标题、两端对齐正文、三线表、打印样式、BibTeX、Lightbox
│   ├── theme.js                   # 三态主题循环、跨标签同步、主题按钮图标与双语 title / aria-label
│   └── lightbox.js                # 论文图片点击放大：零依赖，懒创建原生 <dialog>
├── icassp2026-prism/              # PRISM 论文子页，同时是标准论文模板
│   ├── index.html
│   └── static/images/             # frame.webp、question.webp、visual.webp、og-preview.jpg
├── README.md
├── .nojekyll
└── .github/
    └── workflows/static.yml       # 推送 master 后部署到 GitHub Pages
```

- 根目录保留组织主页、README、`.nojekyll`、共享层 `shared/` 与部署工作流；每篇论文独占 `<venue><year>-<name>/` 子目录。
- 论文子页只保留 `index.html` 与页面实际使用的图片，不设各自的 CSS/JS/PDF 目录，不引入 Bulma、FontAwesome、jQuery 等库。页面图标与 favicon 都用内联 SVG / data URI，仓库中不再保留 `favicon.ico` 或原始超大 PNG。

## 全站设计系统

- **视觉与令牌**（`shared/tokens.css`）：中性 Zinc / Neutral 灰阶；Light 默认，Dark 由 `<html data-theme="dark">` 覆盖。`--accent`（`#2563EB` / `#60A5FA`）用于文字链接、焦点环与论文 venue 文字，`--accent-hover` 用于链接与作者链接 hover；`--accent-soft`（Light `rgba(37,99,235,.08)` / Dark `rgba(96,165,250,.14)`）与 `--accent-border`（Light `rgba(37,99,235,.22)` / Dark `rgba(96,165,250,.28)`）只用于论文 venue 胶囊的淡底和细边，其余按钮、卡片、导航 hover 保持中性。主按钮用 `--action-bg` / `--action-fg` / `--action-hover`（Light 炭黑底白字，Dark 浅纸底深字）；次级按钮为表面底 + 1px `--border-strong`。其他常用令牌：`--bg`、`--bg-subtle`、`--surface`、`--border`、`--border-strong`、`--header-bg`、`--hover-bg`、`--text`、`--text-body`（Light `#3F3F46`，Dark `#D4D4D8`）、`--text-secondary`、`--text-muted`、`--radius-sm|md|lg|pill`、`--layout-width`（1080px）、`--paper-width`（**840px，全站唯一论文版心变量**）、`--motion-fast`。
- **字体与字重**：全站只用标准字重 `400 / 500 / 600 / 700`。`--font-sans` 首选本机 `Inter`，未安装时自然回退到系统无衬线栈（中文为苹方 / 微软雅黑 / Noto Sans SC 等）；不请求 Google Fonts 等外部字体，页面只加载本地 CSS、JS 与图片。
- **顶栏与锚点**（`shared/base.css`）：`.site-header` 为 `position: sticky; top: 0; z-index: 30`，使用带透明度的 `--header-bg` 与 `backdrop-filter: blur(10px)`（含 `-webkit-` 前缀），长论文页滚动时仍可切换主题或返回主页。`section[id], h2[id], main[id]` 使用 `scroll-margin-top: 5rem`（80px），`html` 不设 `scroll-padding-top`，锚点偏移只由前者控制；带 id 的目标（如根页 `#publications`、`#main` 与论文页章节标题）跳转时完整露在约 56px 高的吸顶顶栏下方。`#BibTeX` 位于文末，直接跳转受文档最大滚动距离限制会停在页尾，节顶不会抬到 80px，但标题仍完整位于吸顶顶栏下方、不被遮挡；页脚 `#top` 与返回顶部控件正常回到页首。
- **语言单按钮**（仅首页）：`.lang-toggle` 是无外框的轻量幽灵按钮，hover 使用中性 `--hover-bg`。当前中文显示 `EN`、当前英文显示 `中文`，点击在 `zh ↔ en` 直接切换，不使用 `aria-pressed`；`title` / `aria-label` 同步为「切换为英文 / Switch to Chinese」等。偏好保存在 `localStorage['ztqing4sci.lang']`（默认中文），150ms 淡入淡出，并响应 `storage` 跨标签同步（其他标签 `localStorage.clear()` 且 `key === null` 时复位默认中文，不写回）。
- **三态主题单按钮**（全站）：`.theme-toggle` 为 32×32px 图标按钮，按 `system → light → dark → system` 循环；按当前偏好只显示对应的线性 SVG（电脑 / 太阳 / 月亮），`title` 与 `aria-label` 同步为中文「主题：跟随系统（点击切换）」等或英文「Theme: System (click to switch)」等。默认 `system`，`localStorage['ztqing4sci.theme']` 存储 `system | light | dark`；`system` 通过 `matchMedia('(prefers-color-scheme: dark)')` 实时跟随系统，显式 `light` / `dark` 忽略系统变化，其他标签页通过 `storage` 同步；非法存储值回退 `system`，存储抛错时当前会话仍可切换。
- **主题与双语协同**（`shared/theme.js`）：主题按钮的图标、状态与文案均由 `theme.js` 单一负责；首页 `renderLang()` 提交新的 `<html lang>` / `data-lang` 后调用 `window.Ztqing4SciTheme.refreshLabels()`，后者按当前偏好与页面语言重绘标签，避免 defer 脚本与首页内联脚本互相覆盖。`theme.js` 每次渲染还在 `<html>` 上派发 `ztqing4sci:themechange`（`detail: { preference, resolved }`）。
- **零闪烁引导**：两页 `<head>` 都在任何样式表之前先声明 `<meta name="theme-color" content="#FFFFFF">`，紧随其后的同步内联脚本读取 `ztqing4sci.theme`，立即写入 `data-theme`、`data-theme-preference`、`colorScheme`，并把 `theme-color` 同步为 Light `#FFFFFF` / Dark `#0B0C0F`，首帧即为目标主题与地址栏底色。`shared/theme.js` 使用 `defer` 加载并用同一规则继续同步。两处解析规则必须保持一致。
- **顶栏降级**：两页 `<noscript>` 隐藏需要 JS 的 `.theme-toggle`、`.lang-toggle`（仅首页）与 `.copy-bibtex-btn`（论文页）；图片不依赖 JS，不会被隐藏。

## 论文页模板与图片规范

- **单列 840px 版式**（`shared/paper.css`）：`--paper-width: 840px` 是唯一论文版心。`.paper-container` 宽 `min(100% - 3rem, var(--paper-width))` 并居中；`.paper-hero`、`.paper-prose`、`.paper-figure` 均为 `width: 100%; max-width: var(--paper-width); margin-inline: auto`。因此 Hero、标题与正文、章节分割线、图框与图注、BibTeX 的左右边界全部落在同一条 840px 轴上；小屏一起收缩为容器宽度（≤600px 为 `100% - 2rem`），不使用负外边距。
- **居中五层 Hero**（HTML 顺序）：单个 `<h1 class="paper-title">` → `.paper-meta` 内的 `.paper-venue` → `.paper-authors` → `.paper-affiliations` → `.paper-links`。venue 在标题正下方、作者上方：等宽 `ICASSP 2026`、`0.875rem/600`、胶囊圆角，`color: var(--accent)`、`background: var(--accent-soft)`、`border: 1px solid var(--accent-border)`；`.paper-meta` 居中并与 h1 间隔约 1rem，venue 的 `margin-bottom: 1.25rem` 留出作者间距。作者行 `1rem/500`、居中流式，作者链接默认无下划线，hover 才显示 1px 细下划线并保留 accent 色与焦点环。Paper 为中性主按钮、Code 为 1px 描边，均为居中胶囊。
- **双层标题与纯标题**：有缩写时用一个 h1 包住 `.paper-title__acronym`（醒目主名，`700`，`clamp(2rem, 4vw, 2.65rem)`）与 `.paper-title__sub`（克制副标题，`500`，`clamp(1.0625rem, 1.8vw, 1.25rem)`，`max-width: 46rem` 居中）；没有缩写前缀时直接在 h1 上用修饰类 `.paper-title--plain`（`clamp(1.65rem, 3.2vw, 2.25rem)`、`600`、`1.28`、`-0.02em`）。两种写法都保持页面完整题目与 `Re-Identification` 大小写。
  ```html
  <!-- 双层标题：单个 h1 -->
  <h1 class="paper-title">
    <span class="paper-title__acronym">PRISM</span>
    <span class="paper-title__sub">完整论文副标题</span>
  </h1>
  <!-- 纯标题：无缩写前缀时 -->
  <h1 class="paper-title paper-title--plain">完整论文标题</h1>
  ```
- **机构分组**：`.paper-affiliations` 为 `display: flex; flex-wrap: wrap; justify-content: center; gap: .2rem 1.25rem`，每个 `.affiliation` 是 `display: inline-block` 的完整语义单元，长机构自然独占一行、短机构自动同行；极窄屏只有单个超长机构会在自身宽度内自然换行。字号 `.8125rem`、颜色 `--text-muted`、行高 `1.55`；末尾 `.paper-corresponding` 用 `display: block; flex-basis: 100%` 独占末行居中，保留 `*` 上标及间距。
- **正文两端对齐**：`.paper-section h2` 左对齐并与段落共享 840px 内边距为 0 的轴线，`font-size: 1.375rem`、`font-weight: 600`、`line-height: 1.25`、`letter-spacing: -0.02em`；`.paper-section p` 使用 `text-align: justify; hyphens: auto; -webkit-hyphens: auto; text-justify: inter-word`，正文 `color: var(--text-body)`、`line-height: 1.78`，英文段落右缘齐平。`.paper-figure figcaption` 与图框同宽（100% 的 840px 列，居中、`0.8125rem/1.65`）；图注用 `<strong>Figure N.</strong>` 前缀，对应样式为 `color: var(--text); font-weight: 600`。
- **预留极简三线表**：需要表格时使用 `.paper-table-wrap`（`overflow-x: auto` 横向滚动容器）包住 `.paper-table`（`width: 100%`、`border-collapse: collapse`、`tabular-nums`、顶/底 `1.5px solid var(--text)`、表头底 `1px solid var(--border-strong)`）。表头 `600`，数据用 `--text-body`，无竖线、无斑马纹、无彩色底；小屏只在 wrap 内滚动，不撑破页面。
  ```html
  <div class="paper-table-wrap">
    <table class="paper-table">
      <thead><tr><th scope="col">Method</th><th scope="col">Rank-1</th></tr></thead>
      <tbody><tr><td>PRISM</td><td>80.4%</td></tr></tbody>
    </table>
  </div>
  ```
- **白底科研图**：`.figure-frame` 在两种主题下都是纯白 `#FFFFFF` 底、`14px` 内边距、无边框；Light 下与白底图无缝合为一体。Dark 下对**容器整体**施加 `filter: brightness(0.92) contrast(1.02)`，白边与图一起柔和压暗，`img` 本身不再有滤镜。首页 `.paper-card__media` 是以 `--surface` 为底的展示区，仅用底部 1px `--border` 分割；其 `.figure-frame` 无圆角、无灰底、无内层套娃边框，与卡片边缘贴合。论文页的 `.paper-figure .figure-frame` 在屏幕上只保留 12px 圆角；图注前缀编号写作 `Figure 1.`、`Figure 2.`、`Figure 3.`。
- **Lightbox**（`shared/lightbox.js`，论文页 `defer` 引入）：为所有 `.paper-figure img` 添加 `role="button"`、`tabindex="0"`、`aria-label`、`title` 与 `cursor: zoom-in`，点击、Enter 或 Space 打开原生 `<dialog>`（首次打开时才创建），以 `showModal()` 显示当前 `currentSrc` 与 `alt`。Esc、右上关闭按钮、点击放大画框与关闭按钮以外的任意背景（包括 `.lightbox__panel` 两侧空白带与 dialog 四周 padding）均可关闭；点击画框或图片内容不会误关。打开时锁定页面滚动并补偿滚动条、焦点移到关闭按钮；关闭动作同步解除滚动锁，关闭后焦点回到原图。对话框内 `.figure-frame` 复用同一白底、14px 内边距、Dark 整体滤镜与 12px 圆角。无 JS 时图片保持原样可见。
- **打印**：`shared/paper.css` 的 `@page { margin: 18mm; }` 与 `@media print` 不影响屏幕。打印时隐藏 `.site-header`、`.to-top`、`.copy-bibtex-btn`、`.skip-link` 及已存在的 `dialog.lightbox`；即使当前是 Dark，也将令牌与页面强制为白底黑字，去掉 `.figure-frame` 的 Dark 滤镜、圆角、边框与白边内距，主内容取消内边距、容器改为自适应宽度；按钮改为白底黑框，三线表保持细线，BibTeX 改为白底细边框并允许换行（`pre-wrap` + 任意处断词），图表避免跨页拆分。纸张页边距 18mm 由 `@page` 控制。
- **极简页脚**：论文页 `body` 以 `id="top"` 作为回顶锚点；`<footer class="site-footer">` 复用首页 `.container.footer-inner`，左侧 `<p class="footer-copy">© 2026 Ztqing4Sci</p>`，右侧 `.footer-links` 依次是 `All Publications`（`../`）、`GitHub ↗`（外链新窗口 + `noopener noreferrer`）、`Back to top`（`#top`）。页脚仅保留版权与这三项导航；返回顶部悬浮按钮与脚本保留。
- **图片资产**（`icassp2026-prism/static/images/`）：正文图统一为 2000px 宽 sRGB WebP（Pillow LANCZOS 自 Adobe RGB 源图转换，quality 92、method 6），HTML 的 `width` / `height` 写实际导出尺寸；社交预览为 1200×575、JPEG quality 79、4:4:4 progressive 的 `og-preview.jpg`，两页的 `og:image` / `twitter:image` 都指向 `https://ztqing4sci.github.io/icassp2026-prism/static/images/og-preview.jpg`。

| 资产 | 尺寸 | 体积 | 用途 |
| --- | --- | --- | --- |
| `frame.webp` | 2000×959 | 209,428 bytes（约 204.5 KiB） | 首页缩略图、Framework 架构图 |
| `question.webp` | 2000×1497 | 234,538 bytes（约 229.0 KiB） | Abstract 挑战示意图 |
| `visual.webp` | 2000×899 | 118,358 bytes（约 115.6 KiB） | Experimental Results 可视化图 |
| `og-preview.jpg` | 1200×575 | 146,149 bytes（约 142.7 KiB） | 两页 Open Graph / Twitter 预览 |

全部图片资产合计 **708,473 bytes（约 691.9 KiB）**，低于 1MB。原始 `frame.png`、`question.png`、`visual.png`（合计 13,341,006 bytes）与未引用的 `favicon.ico` 已删除，页面不再引用 PNG 或 ICO。

## 新增论文页面

1. **复制模板。** 以 `icassp2026-prism/` 为模板新建 `<venue><year>-<name>/`，保留 `<head>` 内 `theme-color` 在同步引导脚本之前，按序加载 `../shared/tokens.css`、`base.css`、`paper.css` 以及 `defer` 的 `theme.js`、`lightbox.js`。
2. **只用相对路径。** 子页样式与脚本写 `../shared/...`，图片写 `static/images/...`，返回组织主页写 `../`；不加载外部 CSS、JS、字体或图标库。
3. **复用论文结构。** 沿用 `.site-header`（返回链接 + 单个 `.theme-toggle`）、`.paper-container` / `.paper-hero` / `.paper-prose` / `.paper-figure`、双层或纯标题、`.paper-venue`、独立的 `.affiliation`、可选 `.paper-table-wrap` + `.paper-table`、`.bibtex-code` 与极简 `.site-footer`。同步更新完整题目、摘要与 SEO / Scholar `meta`（`citation_title` 等），并补齐 `og:*` 与 `twitter:*`；没有公开 PDF 直链时不写 `citation_pdf_url`。
4. **导出图片。** 将白底科研图导出为 2000px 宽的高质量 WebP，更新每个 `<img>` 的实际 `width` / `height`、`src` 与 `alt`；图注可加 `<strong>Figure N.</strong>` 前缀；另从代表图生成 1200px 宽的轻量 `og-preview.jpg` 并写入该页的绝对 `og:image` URL。仓库不提交原始超大 PNG、`favicon.ico` 或未引用的位图。
5. **添加论文卡片。** 在根目录 `index.html` 的 `PAPERS:START` / `PAPERS:END` 之间复制 `<article class="paper-card">`：缩略图链接只包 `figure > img`，标题链接放在 `h3.paper-card__title` 内，底部 `.btn` 各自独立，禁止嵌套 `<a>`；媒体与标题链接保持正文色、hover 只做中性变化。需要双语切换的文案写在带 `data-i18n` 的元素上，并在 `I18N.zh` / `I18N.en` 同时补键。
6. **本地验证与发布。** 在仓库根运行 `python3 -m http.server 8000`，用真实浏览器检查中英文、三态主题循环与跨标签同步、375px 无横向溢出、840px 单列对齐、标题双层/纯标题、机构完整分组、正文两端对齐、三张图、Lightbox（点击 / 键盘 / Esc / 背景 / 关闭按钮 / 焦点恢复）、BibTeX 复制、锚点偏移与打印预览；推送到 `master` 后由 GitHub Actions 直接部署，无需构建。
