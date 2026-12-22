# Ztqing4Sci

Ztqing4Sci 的学术论文与开源项目主页，由 GitHub Pages 发布：<https://ztqing4sci.github.io/>。站点默认英文（`/`），同时提供独立的静态中文页（`/zh/`）。

本仓库 UI 遵循 **folio-design（统一设计系统）规范**，并按本站点需求做了显式收敛：组织主页与全站顶栏、页脚统一采用 `960px` 内容宽，论文页保持 `840px` 严格单列；全站可点击按钮统一 `8px` 圆角，会议徽标统一为 `999px` 胶囊强调徽章；论文页以「会议眉标 + 完整单级标题」的居中五层 Hero 开篇，正文提供两端对齐、图注、三线表、白底科研图、带图注 Lightbox 与打印样式，保持克制中性、同源不同形。

## 目录结构

```text
.
├── index.html                     # 组织主页（默认英文，/）：静态英文内容、三态主题与横向论文卡片
├── zh/
│   └── index.html                 # 组织主页中文静态路由（/zh/）：与英文页同构的静态中文内容
├── 404.html                       # 极简 404 页：根绝对路径引用 /shared/，可切换主题并返回首页
├── shared/                        # 全站共享设计系统（组织主页、论文子页与 404 共用）
│   ├── tokens.css                 # 语义令牌：Light / Dark 色板、强调色派生、中性主按钮、暗遮罩文字、圆角、字体栈、版心宽度
│   ├── base.css                   # Reset、锚点偏移、焦点、Skip link、sticky Header / Footer、语言链接与主题按钮、按钮、会议徽标、章节标题、横向论文卡片、白底插图框
│   ├── paper.css                  # 论文模板：840px 单列、眉标 + 单级标题的五层 Hero、两端对齐正文、三线表、打印样式、BibTeX、Lightbox 与图注
│   ├── theme.js                   # 三态主题循环、跨标签同步、主题按钮图标与按页面语言生成 title / aria-label
│   └── lightbox.js                # 论文图片点击放大：零依赖，懒创建原生 <dialog>，同步展示对应 figure 的图注
├── icassp2026-prism/              # PRISM 论文子页，同时是标准论文模板
│   ├── index.html
│   └── static/images/             # frame.webp、question.webp、visual.webp、og-preview.jpg
├── README.md                      # 仓库文档，不进入发布目录
├── .nojekyll
└── .github/
    └── workflows/static.yml       # 推送 master 后构建干净的 _site 发布目录并部署到 GitHub Pages
```

- 根目录保留两份静态主页（英文 `index.html` 与中文 `zh/index.html`）、`404.html`、共享层 `shared/`、README、`.nojekyll` 与部署工作流；每篇论文独占 `<venue><year>-<name>/` 子目录。
- 论文子页只保留 `index.html` 与页面实际使用的图片，不设各自的 CSS/JS/PDF 目录，不引入 Bulma、FontAwesome、jQuery 等外部库。页面图标与 favicon 都用内联 SVG / data URI，仓库中不保留 `favicon.ico` 或原始超大 PNG。

## 全站设计系统

- **视觉与令牌**（`shared/tokens.css`）：中性 Zinc / Neutral 灰阶；Light 默认，Dark 由 `<html data-theme="dark">` 覆盖。`--accent`（`#2563EB` / `#60A5FA`）用于文字链接、焦点环与会议徽标文字，`--accent-hover` 用于链接与作者链接 hover；`--accent-soft`（Light `rgba(37,99,235,.08)` / Dark `rgba(96,165,250,.14)`）与 `--accent-border`（Light `rgba(37,99,235,.22)` / Dark `rgba(96,165,250,.28)`）同时用于主页 `.venue-tag` 与论文页 `.paper-venue` 徽标的淡底和细边，其余按钮、卡片、导航 hover 保持中性。主按钮用 `--action-bg` / `--action-fg` / `--action-hover`（Light 炭黑底白字，Dark 浅纸底深字）；次级按钮为表面底 + 1px `--border-strong`。Lightbox 的深色遮罩在两种主题下不变，因此单独提供固定浅色的 `--overlay-scrim`、`--overlay-text`、`--overlay-text-strong`。其他常用令牌：`--bg`、`--bg-subtle`、`--surface`、`--border`、`--border-strong`、`--header-bg`、`--hover-bg`、`--text`、`--text-body`（Light `#3F3F46`，Dark `#D4D4D8`）、`--text-secondary`、`--text-muted`、`--radius-sm|md|lg|pill`、`--layout-width`（**960px**，顶栏、页脚与组织主页同一宽度）、`--paper-width`（**840px，全站唯一论文版心变量**）、`--motion-fast`。
- **圆角语义**：`--radius-sm: 8px` 是全站可点击按钮与控件的唯一圆角——顶栏语言链接与主题按钮、`.btn`（主页快捷链接、卡片动作按钮、论文页 Paper / Code、BibTeX Copy）、`.to-top`、`.lightbox__close`、`.skip-link` 等均为 8px；`paper.css` 的 `.paper-links .btn` 与主页卡片按钮不再覆盖为胶囊圆角。`--radius-md: 12px` 用于论文图框、BibTeX 与 Lightbox 画框，`--radius-lg: 14px` 用于卡片；`--radius-pill: 999px` 只保留给会议徽标等非按钮徽章。
- **字体与字重**：全站只用标准字重 `400 / 500 / 600 / 700`。`--font-sans` 首选本机 `Inter`，未安装时自然回退到系统无衬线栈（中文为苹方 / 微软雅黑 / Noto Sans SC 等）；不请求 Google Fonts 等外部字体，页面只加载本地 CSS、JS 与图片。
- **顶栏、对齐与锚点**（`shared/base.css`）：`html` 设置 `scrollbar-gutter: stable`，即使短页内容不足一屏也预留纵向滚动条槽位，首页（`/`、`/zh/`）与长论文页来回切换时顶栏与正文不会因滚动条出现或消失而横向抖动。`.site-header` 为 `position: sticky; top: 0; z-index: 30`，使用带透明度的 `--header-bg` 与 `backdrop-filter: blur(10px)`（含 `-webkit-` 前缀），长论文页滚动时仍可切换主题或返回主页。左上品牌区 `.brand` 桌面 `gap: .5rem`（≤600px `.4rem`），首页的 `.brand-mark` 与论文页 `.brand-back` 的返回箭头共用同一 `1.75rem × 1.75rem`（≤600px `1.625rem × 1.625rem`）`display: inline-grid; place-items: center;`、`1px` 细边圆角方框（论文页用 `<span class="brand-mark" aria-hidden="true">` 包住 SVG 箭头），因此首页与论文子页的 `Ztqing4Sci` 文字横向位置完全重合。`.container` 为 `width: min(100% - 3rem, var(--layout-width))`，因此组织主页顶栏、Hero、论文列表与页脚严格落在同一条 960px 轴线上；论文页的 840px 单列在更宽的顶栏内居中，404 页复用同一 `.container`。`section[id], h2[id], main[id]` 使用 `scroll-margin-top: 5rem`（80px），`html` 不设 `scroll-padding-top`，锚点偏移只由前者控制；带 id 的目标（如根页 `#publications`、`#main` 与论文页章节标题）跳转时完整露在约 56px 高的吸顶顶栏下方。`#BibTeX` 位于文末，直接跳转受文档最大滚动距离限制会停在页尾，节顶不会抬到 80px，但标题仍完整位于吸顶顶栏下方、不被遮挡；页脚 `#top` 与返回顶部控件正常回到页首。
- **三态主题单按钮**（全站）：`.theme-toggle` 为 32×32px 图标按钮，按 `system → light → dark → system` 循环；按当前偏好只显示对应的线性 SVG（电脑 / 太阳 / 月亮），`title` 与 `aria-label` 同步为中文「主题：跟随系统（点击切换）」等或英文「Theme: System (click to switch)」等。默认 `system`，`localStorage['ztqing4sci.theme']` 存储 `system | light | dark`；`system` 通过 `matchMedia('(prefers-color-scheme: dark)')` 实时跟随系统，显式 `light` / `dark` 忽略系统变化，其他标签页通过 `storage` 同步；非法存储值回退 `system`，存储抛错时当前会话仍可切换。
- **主题按钮文案与页面语言**：每个静态页的 `<html lang>` 就是界面语言（英文页 `en`，中文页 `zh-CN`），各页 HTML 中的主题按钮初始 `title` / `aria-label` 已按该语言写死；`shared/theme.js` 执行后按同一规则（`lang` 以 `zh` 开头用中文，其余用英文）重绘标签，不再依赖任何首页语言脚本或额外的语言数据属性。`theme.js` 每次渲染还在 `<html>` 上派发 `ztqing4sci:themechange`（`detail: { preference, resolved }`），公共接口仅保留只读的 `getPreference()` 与 `getResolvedTheme()`。
- **零闪烁引导**：英文主页、中文主页、论文页与 404 页四页 `<head>` 都在任何样式表之前先声明 `<meta name="theme-color" content="#FFFFFF">`，紧随其后的同步内联脚本读取 `ztqing4sci.theme`，立即写入 `data-theme`、`data-theme-preference`、`colorScheme`，并把 `theme-color` 同步为 Light `#FFFFFF` / Dark `#0B0C0F`，首帧即为目标主题与地址栏底色。`shared/theme.js` 使用 `defer` 加载并用同一规则继续同步。四处解析规则必须保持一致。
- **静态资源缓存参数**：四个页面中所有实际引用的 `shared/*.css` 与 `shared/*.js` 都追加统一版本查询参数 `?v=1.1.2`——`index.html` 的 `./shared/tokens.css?v=1.1.2`、`base.css?v=1.1.2`、`theme.js?v=1.1.2`；`zh/index.html` 的 `../shared/...?...`；`icassp2026-prism/index.html` 的 `../shared/tokens.css?v=1.1.2`、`base.css?v=1.1.2`、`paper.css?v=1.1.2`、`theme.js?v=1.1.2`、`lightbox.js?v=1.1.2`；`404.html` 的 `/shared/tokens.css?v=1.1.2`、`base.css?v=1.1.2`、`theme.js?v=1.1.2`。发布共享资源变更时同步递增该参数，防止旧缓存与新 HTML 错配；代码注释与文档中的示例路径不写查询参数。
- **顶栏降级**：各页 `<noscript>` 只隐藏依赖 JavaScript 的控件——全站隐藏 `.theme-toggle`，论文页另隐藏 `.copy-bibtex-btn`。语言切换是纯静态链接，不会被隐藏；图片与正文完全不依赖 JS。
- **静态双语路由（首页）**：根路径 `index.html` 为默认英文页，`zh/index.html` 为完整静态中文页；两页各自写死本语言的 `<title>`、`meta description`、`og:description`、`twitter:description`、定位句、按钮、图片 `alt`、`aria-label`、页脚等全部文案，不存在前端文案字典、DOM 替换脚本、浏览器语言检测、自动跳转或 `localStorage` 语言偏好。英文页 `<html lang="en">`，中文页 `<html lang="zh-CN">`，中文页的样式、脚本、项目页与缩略图使用 `../shared/`、`../icassp2026-prism/` 相对路径。两页都在 `<head>` 中声明自身 `canonical`，并互相声明 `hreflang="en"`（`https://ztqing4sci.github.io/`）、`hreflang="zh-CN"`（`https://ztqing4sci.github.io/zh/`）与指向英文根页的 `hreflang="x-default"`；`og:url` 分别指向各自路由。定位句与三种 description 精确为：英文 `Open research in computer vision and artificial intelligence — papers, code, and resources.`；中文 `聚焦计算机视觉与人工智能研究，开放论文、代码与实验资源。`
- **语言切换**：右上角 `.lang-toggle` 是纯静态 `<a>` 链接，显示「将要切换到的语言」并从 `<html>` 继承页面语言无关的幽灵样式：英文页显示 `中`（`lang="zh-CN"`、`hreflang="zh-CN"`、`href="/zh/"`、`title="Switch to Chinese"`、`aria-label="Switch to Chinese"`），中文页显示 `EN`（`lang="en"`、`hreflang="en"`、`href="/"`、`title="切换为英文"`、`aria-label="切换为英文"`）。`.lang-toggle` 设 `min-width: 2.25rem` 并居中对齐，两页链接的 computed 宽度同为 `36px`，往返切换时右侧主题按钮与整组顶栏控件不移动；`≤600px` 仅收紧内边距与字号、不覆盖 `min-width`，宽度仍一致。URL 即状态，可分享、可前进后退、禁用 JS 仍可用，不使用 `aria-pressed`。中文页的「个人主页」指向 `https://ztqing.github.io/zh/`，英文页指向 `https://ztqing.github.io/`；「GitHub 组织主页 / GitHub Organization」两页均指向 GitHub 组织。

## 组织主页与论文卡片

- **Hero**：居中极简 Hero，组织名 `Ztqing4Sci` 使用 `.hero-name` 字号 `clamp(2rem, 4vw, 2.5rem)`（1280 桌面封顶 `2.5rem`/40px，375 为 `2rem`/32px，与个人主页对齐，不再使用 `3.5rem`/56px 的超大标题），保持 `font-weight: 600`、`line-height: 1.08` 与 `-0.035em` 字距（中文页由 `html[lang="zh-CN"]` 收敛为 `-0.01em`）；下方是一句定位文案 + 两个次级快捷链接按钮（`GitHub Organization / GitHub 组织主页`、`Personal Homepage / 个人主页`）；各语言文案静态写在各自页面中。
- **章节标题**（`shared/base.css`）：`.section-head` 是带尾部 1px 细线的弹性标题行，`.section-title` 全站固定 `font-size: 1.375rem`、`font-weight: 600`、`line-height: 1.3`，不再使用流式字号。中文页面 `html[lang="zh-CN"]` 下的大标题把负字距收敛为 `letter-spacing: -0.01em`，规则同时覆盖主页 `.hero-name`、`.section-title` 与共享论文标题 `.paper-title`（英文页面保留更紧的展示字距）。
- **会议徽标全站统一**（`shared/base.css`）：`.venue-tag` 与 `.paper-venue` 共用同一组选择器——等宽 `--font-mono`、`font-weight: 600`、`line-height: 1.4`、`padding: 0.2rem 0.6rem`、`border-radius: 999px` 胶囊、`color: var(--accent)`、`background: var(--accent-soft)`、`border: 1px solid var(--accent-border)`、`letter-spacing: 0.04em`、大写、不换行。主页 `.venue-tag` 字号 `0.75rem`；论文页 `.paper-venue` 只在 `paper.css` 中改为 `0.8125rem` 并作为眉标加 `margin-bottom: 0.875rem`，不再重复定义颜色、内边距或圆角。徽标是唯一使用胶囊圆角的组件，按钮与它语义分离。
- **横向论文卡片**（`shared/base.css`）：论文列表 `.paper-list` 纵向堆叠，每篇论文是一个 `<article class="paper-card">` 两栏卡片——左侧 `.paper-card__media` 为 `36%` 宽的纯白图区（右侧文字 `64%`，不再使用旧的 `39%` / `61%` 比例），右侧 `.paper-card__body` 内边距为 `1.375rem 1.5rem`（22px / 24px），依次是会议徽标、可点击标题、作者、精炼摘要 `.paper-card__summary`、动作按钮。卡片标题 `.paper-card__title` 字号为 `clamp(1.0625rem, 1.5vw, 1.125rem)`（17–18px，1280 桌面封顶 `1.125rem`/18px），`line-height: 1.38`、`letter-spacing: -0.015em`，严格小于 `.section-title` 的 `1.375rem`/22px，消除卡片标题压过章节标题的层级倒挂；`text-wrap: pretty` 取代旧的 `text-wrap: balance`，让左对齐标题自然占满整行宽度，并在桌面端排成 2 行。作者行 `.paper-card__authors` 中每个姓名用 `<span class="author">…</span>` 包裹，并设 `.paper-card__authors .author { white-space: nowrap; }`，避免单个人名跨行劈断（重点修复 `Jian Zhao` 被拆分的问题）；`Ping Hu*` 的星号留在 span 内，逗号与空格留在 span 外作为断行点，中文页作者行保留 `lang="en"`。摘要 `<p class="paper-card__summary">` 位于 `.paper-card__authors` 之后、`.paper-card__actions` 之前，样式为 `font-size: 0.9375rem`、`line-height: 1.7`、`color: var(--text-body)`、`margin-top: 0.625rem`，与个人主页正文一致；英文页与中文页分别静态写死 1–2 句本语言摘要（PRISM 的框架贡献与群体匹配目标）。英文页卡片主按钮文案为 `Project`（与个人主页一致；中文页为 `项目主页`），其余两枚为 `Paper / Code`（中文 `论文 / 代码`）。桌面端图区与文字之间用 `1px solid var(--border)` 竖直细线分隔；`≤640px` 自动折为上下堆叠（网格回落为单列 `minmax(0, 1fr)`，白底图区在上，底部分割线，文字在下，正文内边距收紧为 `1rem 1rem 1.125rem`）。左侧整列是一张 `.paper-card__media` 白色纸面，Dark 下对整列施加 `filter: brightness(0.92) contrast(1.02)`，内部 `.figure-frame` 透明且不再二次加滤镜，使白边与图片一起柔和压暗、无灰边；Light 下与白底图无缝。缩略图链接只包住 `figure > img`（hover 仅做 `opacity: .94` 的中性变化，焦点环内收于圆角卡片内），标题链接在 `h3.paper-card__title` 内，底部三个动作按钮各自独立，不嵌套 `<a>`。首篇论文缩略图为 `fetchpriority="high"`，其余保持默认。`≤480px` 时 `.paper-card__actions` 仍是横向 `display: flex; flex-wrap: wrap` 排布，按钮随宽度自动换行，不再变成 `flex-direction: column` 的 `width: 100%` 满宽竖排。卡片全部为静态 HTML，禁用 JavaScript 时标题、作者、摘要与链接仍可访问。

## 论文页模板与图片规范

- **单列 840px 版式**（`shared/paper.css`）：`--paper-width: 840px` 是唯一论文版心。`.paper-container` 宽 `min(100% - 3rem, var(--paper-width))` 并居中；`.paper-hero`、`.paper-prose`、`.paper-figure` 均为 `width: 100%; max-width: var(--paper-width); margin-inline: auto`。因此 Hero、标题与正文、章节分割线、图框与图注、BibTeX 的左右边界全部落在同一条 840px 轴上；小屏一起收缩为容器宽度（≤600px 为 `100% - 2rem`），不使用负外边距。
- **居中五层 Hero**（自上而下的 DOM 顺序）：① `.paper-meta > .paper-venue` 会议眉标 → ② 单个 `<h1 class="paper-title">` 完整标题 → ③ `.paper-authors` → ④ `.paper-affiliations` → ⑤ `.paper-links`。徽标移到 `h1` 正上方后，`.paper-meta` 只负责居中且不再有外边距，`.paper-venue` 在 `paper.css` 中使用 `0.8125rem` 字号与 `margin-bottom: 0.875rem`，让「会议 → 标题 → 作者 → 机构」紧凑连续。
- **单级完整标题**：取消「大缩写 + 灰副标题」写法，也取消了单独的 plain 修饰类。标题以单个完整 `<h1 class="paper-title">` 平权展示全称，**占满 `840px` 论文版心，不再设置 `max-width: 46rem` 的窄上限**；`color: var(--text)`、`font-size: clamp(1.375rem, 2.3vw, 1.6875rem)`（1280 桌面封顶 `1.6875rem`/27px，375 为 `1.375rem`/22px）、`font-weight: 600`、`line-height: 1.3`、`letter-spacing: -0.022em`（中文页共享 `-0.01em` 覆盖）、`text-wrap: balance`，居中并允许长词换行。该组数值让 PRISM 完整标题在 1280 桌面自然均衡地排成恰好 **2 行**，手机端正常多行且不溢出。PRISM 页面完整保留 `PRISM: Propagating-Based Refined Semantic Features with Bipartite Matching for Visible-Infrared Group Re-Identification`，并与 `<title>`、`meta[name=title]`、`citation_title`、`og:title`、`twitter:title`、BibTeX `title` 保持同一大小写。
  ```html
  <div class="paper-meta">
    <span class="paper-venue">ICASSP 2026</span>
  </div>
  <h1 class="paper-title" id="paper-title">PRISM: Propagating-Based Refined Semantic Features with Bipartite Matching for Visible-Infrared Group Re-Identification</h1>
  ```
- **作者与机构**：作者行居中流式排布，作者链接默认无下划线，hover 才显示 1px 细下划线并保留 accent 色与焦点环。`.paper-affiliations` 为 `display: flex; flex-wrap: wrap; justify-content: center; gap: .2rem 1.25rem`，每个 `.affiliation` 是 `display: inline-block` 的完整语义单元，长机构自然独占一行、短机构自动同行；极窄屏只有单个超长机构会在自身宽度内自然换行。字号 `.8125rem`、颜色 `--text-muted`、行高 `1.55`；末尾 `.paper-corresponding` 用 `display: block; flex-basis: 100%` 独占末行居中，保留 `*` 上标及间距。
- **按钮**：`.paper-links` 居中流式排列；`.paper-links .btn` 只调整 `min-height: 2.375rem` 与 `padding: .55rem 1.25rem`，圆角显式为 `var(--radius-sm)`（8px），与 `.btn` 一致，不再使用 999px 胶囊覆盖。Paper 为中性主按钮，Code 为 1px 描边次按钮；BibTeX 的 Copy 按钮同为 8px 圆角。
- **正文排版**：`.paper-section h2` 左对齐并与段落共享 840px 内边距为 0 的轴线，`font-size: 1.375rem`、`font-weight: 600`、`line-height: 1.25`、`letter-spacing: -0.02em`。桌面 `.paper-section p` 使用 `text-align: justify; hyphens: auto; -webkit-hyphens: auto; text-justify: inter-word`，正文 `color: var(--text-body)`、`line-height: 1.78`，英文段落右缘齐平；`@media (max-width: 600px)` 下切回 `text-align: left; hyphens: none; -webkit-hyphens: none`（字号 `0.96875rem`、行高 `1.78`），避免手机窄屏两端对齐造成词距空洞。`.paper-figure figcaption` 与图框同宽（100% 的 840px 列，居中、`0.8125rem/1.65`）；图注用 `<strong>Figure N.</strong>` 前缀，对应样式为 `color: var(--text); font-weight: 600`。
- **预留极简三线表**：需要表格时使用 `.paper-table-wrap`（`overflow-x: auto` 横向滚动容器）包住 `.paper-table`（`width: 100%`、`border-collapse: collapse`、`tabular-nums`、顶/底 `1.5px solid var(--text)`、表头底 `1px solid var(--border-strong)`）。表头 `600`，数据用 `--text-body`，无竖线、无斑马纹、无彩色底；小屏只在 wrap 内滚动，不撑破页面。
  ```html
  <div class="paper-table-wrap">
    <table class="paper-table">
      <thead><tr><th scope="col">Method</th><th scope="col">Rank-1</th></tr></thead>
      <tbody><tr><td>PRISM</td><td>80.4%</td></tr></tbody>
    </table>
  </div>
  ```
- **白底科研图**：`.figure-frame` 在两种主题下都是纯白 `#FFFFFF` 底、`14px` 内边距、无边框；Light 下与白底图无缝合为一体。Dark 下对**容器整体**施加 `filter: brightness(0.92) contrast(1.02)`，白边与图一起柔和压暗，`img` 本身不再有滤镜。论文页的 `.paper-figure .figure-frame` 在屏幕上只保留 12px 圆角；主页卡片的白色图区与 `.figure-frame` 的关系见上节。图注前缀编号写作 `Figure 1.`、`Figure 2.`、`Figure 3.`。
- **Lightbox 与图注**（`shared/lightbox.js` + `shared/paper.css`，论文页 `defer` 引入）：为所有 `.paper-figure img` 添加 `role="button"`、`tabindex="0"`、`aria-label`、`title` 与 `cursor: zoom-in`，点击、Enter 或 Space 打开原生 `<dialog>`（首次打开时才创建），以 `showModal()` 显示当前 `currentSrc` 与 `alt`。每次打开都会通过 `trigger.closest('figure').querySelector('figcaption')` 重新提取**被点击图片所在 `<figure>` 的图注**，写入图片下方的 `.lightbox__caption`（复制图注 HTML 以保留 `<strong>Figure N.</strong>` 的加粗语义），并同步 `aria-describedby`；切换到另一张图或再次打开都会更新，不会残留上一张的图注；`<figure>` 没有图注或图注为空时清空并隐藏图注元素、移除 `aria-describedby`。遮罩 `::backdrop` 在 Light 与 Dark 下都是深色（`--overlay-scrim`），因此弹窗图注使用固定浅色 `--overlay-text`（`rgba(244,244,245,.88)`）与 `strong` 的 `--overlay-text-strong`（`#FFFFFF`），不沿用 Light 下偏暗的正文色；图注限宽 `46rem`、居中、`0.875rem/1.65`、允许换行且不连字符断词。脚本在 `showModal()` 后测量可见图注高度加 14px 间距写入 `--lightbox-caption-height`，`.lightbox__image` 的 `max-height` 据此从 `100dvh` 中扣除，使图片与图注在桌面和手机上都完整落在视口内不被裁切；`ResizeObserver` 在图注重新折行时更新该值，视口极矮时 `<dialog>` 自身仍可滚动（`.lightbox__panel { margin: auto }`）。关闭路径：Esc、右上关闭按钮、点击放大画框/关闭按钮/图注以外的任意背景（包括 `.lightbox__panel` 两侧空白带与 dialog 四周 padding）均可关闭；画框、图片与作为内容的图注不会误关。打开时锁定页面滚动并补偿滚动条、焦点移到关闭按钮；关闭动作同步解除滚动锁，关闭后焦点回到原图。对话框内 `.figure-frame` 复用同一白底、14px 内边距、Dark 整体滤镜与 12px 圆角。无 JS 时图片保持原样可见。
- **打印**：`shared/paper.css` 的 `@page { margin: 18mm; }` 与 `@media print` 不影响屏幕。打印时隐藏 `.site-header`、`.to-top`、`.copy-bibtex-btn`、`.skip-link` 及已存在的 `dialog.lightbox`；即使当前是 Dark，也将令牌与页面强制为白底黑字，去掉 `.figure-frame` 的 Dark 滤镜、圆角、边框与白边内距，主内容取消内边距、容器改为自适应宽度；按钮改为白底黑框，三线表保持细线，BibTeX 改为白底细边框并允许换行（`pre-wrap` + 任意处断词），图表避免跨页拆分。纸张页边距 18mm 由 `@page` 控制。
- **极简页脚**：论文页 `body` 以 `id="top"` 作为回顶锚点；`<footer class="site-footer">` 复用共享 `.container.footer-inner`，左侧 `<p class="footer-copy">© 2026 Ztqing4Sci</p>`，右侧 `.footer-links` 依次是 `All Publications`（`../`）、`GitHub ↗`（外链新窗口 + `noopener noreferrer`）、`Back to top`（`#top`）。两份主页的页脚使用与各页标题一致的本语言定位尾缀，并保留 GitHub 与返回顶部链接。
- **图片资产**（`icassp2026-prism/static/images/`）：正文图统一为 2000px 宽 sRGB WebP（Pillow LANCZOS 自 Adobe RGB 源图转换，quality 92、method 6），HTML 的 `width` / `height` 写实际导出尺寸；社交预览为 1200×575、JPEG quality 79、4:4:4 progressive 的 `og-preview.jpg`，四页的 `og:image` / `twitter:image` 都指向 `https://ztqing4sci.github.io/icassp2026-prism/static/images/og-preview.jpg`。

| 资产 | 尺寸 | 体积 | 用途 |
| --- | --- | --- | --- |
| `frame.webp` | 2000×959 | 209,428 bytes（约 204.5 KiB） | 中英文首页缩略图（首图 `fetchpriority="high"`）、Framework 架构图 |
| `question.webp` | 2000×1497 | 234,538 bytes（约 229.0 KiB） | Abstract 挑战示意图 |
| `visual.webp` | 2000×899 | 118,358 bytes（约 115.6 KiB） | Experimental Results 可视化图 |
| `og-preview.jpg` | 1200×575 | 146,149 bytes（约 142.7 KiB） | 四页 Open Graph / Twitter 预览 |

全部图片资产合计 **708,473 bytes（约 691.9 KiB）**，低于 1MB。原始 `frame.png`、`question.png`、`visual.png`（合计 13,341,006 bytes）与未引用的 `favicon.ico` 已删除，页面不再引用 PNG 或 ICO。

## 404 页

根目录 `404.html` 与全站共享同一套设计语言：按序加载根绝对路径 `/shared/tokens.css?v=1.1.2`、`/shared/base.css?v=1.1.2` 与 `defer` 的 `/shared/theme.js?v=1.1.2`，内联相同的品牌 favicon、`<html lang="en">`、`<title>`、`noindex` 与零闪烁主题引导脚本，顶栏是品牌标识加单个主题按钮，页脚沿用主页极简样式。主体只有等宽 accent 小字 `404 · Page Not Found`、标题、一句说明与一个 8px 圆角的主按钮 `Back to Home`（`href="/"`）。所有站内链接与资源都写成根绝对路径（`/`、`/shared/...`）并携带当前版本查询参数，因此 GitHub Pages 在任意深层 URL 返回该页时样式、脚本、主题切换与返回首页仍然有效；页面不引用任何不存在的资源，也不声明 canonical。禁用 JS 时仅隐藏主题按钮，返回首页按钮与正文照常可用。

## 新增论文页面

1. **复制模板。** 以 `icassp2026-prism/` 为模板新建 `<venue><year>-<name>/`，保留 `<head>` 内 `theme-color` 在同步引导脚本之前，按序加载 `../shared/tokens.css?v=1.1.2`、`../shared/base.css?v=1.1.2`、`../shared/paper.css?v=1.1.2` 以及带同一 `?v=1.1.2` 的 `defer` `../shared/theme.js?v=1.1.2`、`../shared/lightbox.js?v=1.1.2`，并沿用相同的 `theme.js` 解析规则与 `noscript` 降级；此后修改 `shared/` 资源时，同步递增四页实际引用中的版本参数（当前 `?v=1.1.2`）。
2. **只用相对路径。** 子页样式与脚本写 `../shared/...?v=1.1.2`，图片写 `static/images/...`，返回组织主页写 `../`；不加载外部 CSS、JS、字体或图标库。
3. **复用论文结构。** 沿用 `.site-header`（返回链接 + 单个 `.theme-toggle`；返回箭头放入与首页同尺寸的 `<span class="brand-mark" aria-hidden="true">` 容器，保证品牌文字与首页对齐）、`.paper-container` / `.paper-hero` / `.paper-prose` / `.paper-figure`、`.paper-meta > .paper-venue` 眉标置于单个 `<h1 class="paper-title">完整题目</h1>` 正上方、独立的 `.affiliation`、可选 `.paper-table-wrap` + `.paper-table`、`.bibtex-code` 与极简 `.site-footer`；不再使用双层标题类。同步更新完整题目、摘要与 SEO / Scholar `meta`（`citation_title` 等），并补齐 `og:*` 与 `twitter:*`；没有公开 PDF 直链时不写 `citation_pdf_url`。
4. **导出图片。** 将白底科研图导出为 2000px 宽的高质量 WebP，更新每个 `<img>` 的实际 `width` / `height`、`src` 与 `alt`；图注可加 `<strong>Figure N.</strong>` 前缀，Lightbox 会自动同步展示；另从代表图生成 1200px 宽的轻量 `og-preview.jpg` 并写入该页的绝对 `og:image` URL。仓库不提交原始超大 PNG、`favicon.ico` 或未引用的位图。
5. **同时在两份主页添加论文卡片。** 在根目录 `index.html`（英文，站内路径以 `./` 开头）与 `zh/index.html`（中文，站内路径以 `../` 开头）的 `PAPERS:START` / `PAPERS:END` 之间各复制一整块 `<article class="paper-card">`：缩略图链接只包 `figure > img`，标题链接放在 `h3.paper-card__title` 内，作者 `.paper-card__authors` 之后、底部 `.btn` 之前补一条本语言摘要 `<p class="paper-card__summary">`，底部 `.btn` 各自独立，禁止嵌套 `<a>`；英文页主按钮写 `Project`，中文页写 `项目主页`。会议徽标、论文标题、作者在中文页保持英文原文，可给这三个元素加 `lang="en"`（作者行保留 `lang="en"`），摘要、按钮与 `alt` 用中文。`.paper-card__authors` 中每位作者用 `<span class="author">…</span>` 包裹：`Ping Hu*` 的星号留在 span 内，逗号与空格留在 span 外作为断行点，样式 `.paper-card__authors .author { white-space: nowrap; }` 防止单个人名跨行劈断（如 `Jian Zhao`）。两页分别是独立静态文案，没有前端文案字典或替换脚本需要维护。卡片标题、摘要、作者不劈断、横向 36% / 64% 与 640px 折行、480px 按钮横向换行由共享 CSS 自动生效；只给列表第一篇缩略图加 `fetchpriority="high"`。
6. **本地验证与发布。** 在仓库根运行 `python3 -m http.server 8000`，用真实浏览器检查 `/`（英文）、`/zh/`（中文）、`/icassp2026-prism/` 与 `/404.html`（`http.server` 不会自动把缺失路径映射到 404 页，直接访问该文件即可验证；其根绝对资源路径在本地根服务下同样有效）在 1280px 与 375px 下 Light / Dark 渲染、零控制台报错；核对所有 `shared/*.css|js` 请求均带 `?v=1.1.2`、首页与论文子页来回切换时顶栏 `Ztqing4Sci` 文字及右侧控件零横向抖动、语言链接计算宽度一致、PRISM 标题在 1280 下恰好 2 行且 375 无溢出、960px 顶栏/页脚/主页对齐、卡片标题 1280 桌面 18px 严格小于章节标题 22px、卡片标题桌面端恰好 2 行、卡片摘要与 Hero 新字号、横向卡片 36% / 64% 比例与折行、作者姓名不劈断（如 `Jian Zhao` 完整）、8px 按钮、会议徽标、标题单级与眉标位置、中文大标题字距、Lightbox 图注（含 Figure N. 前缀、无图注隐藏、切换图片后更新、可读且不被裁切）、三态主题循环与跨标签同步、语言静态链接、禁用 JS 时的降级、BibTeX 复制、锚点偏移与打印预览。静态站本身无需构建，推送到 `master` 后由 GitHub Actions 发布。

## 部署

`.github/workflows/static.yml` 在推送到 `master` 或手动触发时运行：先 `actions/checkout` 与 `actions/configure-pages`，随后由 shell 清空并新建 `_site`，**只**复制 `index.html`、`404.html`、`.nojekyll`、`zh/`、`shared/`、`icassp2026-prism/`，并用 `test` 断言 `.nojekyll`、两份主页、404 与资源目录齐全且 `README.md`、`.github`、`_site` 自身不在其中；`actions/upload-pages-artifact` 的 `path` 指向 `_site`，再由 `actions/deploy-pages` 发布。整库永远不会被上传，README、工作流、`.agents` 等仓库文件不会出现在线上根目录。`.nojekyll` 随 `cp` 一起进入发布目录，确保 GitHub Pages 按原样提供纯静态文件。
