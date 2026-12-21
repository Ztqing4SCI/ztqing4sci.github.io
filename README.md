# Ztqing4Sci

Ztqing4Sci 的学术论文与开源项目主页，由 GitHub Pages 发布：<https://ztqing4sci.github.io/>。

## 目录结构

```text
.
├── index.html                     # 组织主页：中 / EN 双语、Light / Dark / System 主题、快捷链接与论文卡片
├── shared/                        # 全站共享设计系统（首页与所有论文子页共用）
│   ├── tokens.css                 # 唯一语义化令牌：Light / Dark 色板、圆角、字体栈、阅读宽度
│   ├── base.css                   # Reset、焦点、Skip link、Header / Footer、主题与语言切换、按钮、标签、卡片、插图框
│   ├── paper.css                  # 论文子页排版：标题区、作者机构、正文、图注、BibTeX、返回顶部
│   └── theme.js                   # 三态主题控制器（localStorage 键 ztqing4sci.theme）
├── icassp2026-prism/              # 论文子目录：<venue><year>-<name>/，同时是标准论文模板
│   ├── index.html                 # PRISM 项目主页
│   └── static/images/             # 页面引用的 frame.png、question.png、visual.png，以及保留的兼容静态资产 favicon.ico
├── README.md
├── .nojekyll
└── .github/
    └── workflows/static.yml       # 推送 master 后部署到 GitHub Pages
```

- 根目录保留组织主页 `index.html`、`README.md`、`.nojekyll`、共享层 `shared/` 与 `.github/workflows/static.yml`。
- 每篇论文独占一个 `<venue><year>-<name>/` 子目录（小写连字符，如 `icassp2026-prism/`），页面地址为 `https://ztqing4sci.github.io/<venue><year>-<name>/`。论文子页只保留 `index.html` 与 `static/images/` 中页面实际使用的图片资产，样式与主题逻辑统一来自 `shared/`。
- 论文子页不设各自的 `static/css/`、`static/js/` 或 `static/pdfs/`，不引入 Bulma、Font Awesome、jQuery 等样式/脚本库或示例 PDF；图片统一放在该论文的 `static/images/`。其中 `favicon.ico` 仅作为保留的兼容静态资产，当前页面图标使用内联 data-URI SVG，不产生额外网络请求。

## 全站设计系统

- **视觉语言**：中性灰阶（Zinc / Neutral）为主体，只有一个低饱和学术蓝强调色；Light 为默认解析结果，Dark 通过 `<html data-theme="dark">` 生效。页面不散落颜色、圆角、字体命名，统一使用 `shared/tokens.css` 的变量：`--bg`、`--bg-subtle`、`--surface`、`--border`、`--border-strong`、`--text`、`--text-secondary`、`--text-muted`、`--accent`、`--accent-hover`、`--accent-soft`、`--on-accent`、`--radius-sm`（8px）、`--radius-md`（12px）、`--radius-lg`（14px）、`--radius-pill`、`--font-sans`、`--font-mono`、`--layout-width`（1080px）、`--reading-width`（800px）、`--motion-fast`。
- **组件**（`shared/base.css`）：统一的 `.site-header` / `.site-footer`、`.lang-switch`、三态 `.theme-switch` 与 `.theme-btn[data-theme-value]`、`.btn`（`.btn-primary` 主按钮、`.btn-secondary` 次级描边按钮）、等宽字体的 `.venue-tag`、`.paper-card`，以及科研插图框 `.figure-frame`。浅色下插图框为淡底细边；暗色下容器保留 `#F4F4F5` 纸底、`12px` 内边距与 1px 边框，内部图片应用 `brightness(0.93) contrast(1.02)`，白底架构图与实验图不反色、不刺眼。所有过渡仅作用于颜色、边框与透明度，时长 150ms，并完整响应 `prefers-reduced-motion`。
- **三态主题**（`shared/theme.js`）：取值 `light | dark | system`，默认 `system`，通过 `matchMedia('(prefers-color-scheme: dark)')` 实时解析；`system` 模式随系统切换，`light` / `dark` 忽略系统变化。选择保存在 `localStorage['ztqing4sci.theme']`，首页与所有论文子页共享。脚本同步 `dataset.theme`（实际解析的 light/dark）、`dataset.themePreference`（用户选择）、`style.colorScheme`、`<meta name="theme-color">`（Light `#FFFFFF` / Dark `#0B0C0F`）与按钮 `aria-pressed`，并通过 `storage` 事件同步其他标签页；非法存储值回退 `system`，存储读写抛错时当前会话内仍可切换。
- **零闪烁主题引导**：根页与论文页的 `<head>` 顶部、任何 CSS 之前各有一段同步内联脚本，读取 `ztqing4sci.theme` 并按与 `theme.js` 相同的规则立即设置 `data-theme`、`data-theme-preference` 与 `colorScheme`，刷新与跨页跳转首绘即目标主题；`shared/theme.js` 使用 `defer` 加载。两处解析规则必须保持一致。
- **双语**：根目录 `index.html` 的 `中 / EN` 切换保存在 `localStorage['ztqing4sci.lang']`，默认中文，150ms 文案淡入淡出；同步 `html lang`、`document.title`、meta、图片 `alt`、无障碍标签与主题按钮的 `title` / `aria-label`。语言切换与主题状态相互独立。

## 新增论文页面

1. **复制标准模板。** 以 `icassp2026-prism/` 为模板，在仓库根目录新建 `<venue><year>-<name>/`，复制其 `index.html` 与 `static/images/`，替换论文内容与图片。保留 `<head>` 顶部的零闪烁内联主题脚本，并在任何 CSS 之前引入 `../shared/tokens.css`、`../shared/base.css`、`../shared/paper.css` 与 `defer` 的 `../shared/theme.js`。
2. **只写相对路径。** 子页面的样式与脚本写 `../shared/...`，图片写 `static/images/...`（相对于该子页面的 `index.html`），不要以 `/` 开头；返回组织主页的链接写 `../`。页面不加载任何外部 CSS、JS、字体或图标库，图标全部为内联 SVG。
3. **复用共享结构。** 沿用模板的 `.site-header`（左侧返回链接 + 右侧三态 `.theme-switch`）、`.site-footer` 致谢与许可、`.paper-container` 单栏阅读区、`.figure-frame` 图片框、`.venue-tag`、`.btn btn-primary` / `.btn btn-secondary`、`.paper-section` 章节与 `.bibtex-code` + 复制按钮。论文页只保留元数据、正文、图片与 BibTeX 内容，样式和主题逻辑全部来自 `shared/`。同时更新 SEO / Google Scholar 的 `meta`（`citation_title`、`citation_author`、`citation_publication_date`、`citation_conference_title` 等）；没有公开 PDF 直链时不写 `citation_pdf_url`。
4. **添加论文卡片。** 打开根目录 `index.html`，在 `<!-- PAPERS:START -->` 与 `<!-- PAPERS:END -->` 之间的 `<div class="paper-list">` 中复制 `<article class="paper-card">`，替换会议标签 `.venue-tag`、标题 `.paper-card__title`、作者 `.paper-card__authors`、`.figure-frame` 内缩略图 `src` / `alt` 与三个按钮的链接和文案。缩略图保持原始宽高属性即可自适应、不拉伸、不裁掉架构图标注。卡片是静态 HTML，不依赖脚本渲染；站内链接用相对路径（如 `./icassp2026-prism/`），站外链接保留 `target="_blank" rel="noopener noreferrer"`。需要中英切换的按钮文字写在带 `data-i18n` 的 `<span>` 上，并在页面底部脚本的 `I18N.zh` 与 `I18N.en` 中同步添加键；新增属性类文案可使用 `data-i18n-title`、`data-i18n-aria-label`。
5. **本地验证。** 在仓库根目录运行 `python3 -m http.server 8000`，访问 `http://localhost:8000/` 与 `http://localhost:8000/<venue><year>-<name>/`，检查中英文、三态主题（Light / Dark / System）、全部图片与按钮、BibTeX 复制以及窄屏无横向溢出。
6. **发布。** 推送到 `master` 分支后，`.github/workflows/static.yml` 通过 GitHub Actions 将仓库内容直接部署到 GitHub Pages，无需构建步骤。

## 致谢与许可

- PRISM 论文页基于 [Academic Project Page Template](https://github.com/eliahuhorwitz/Academic-project-page-template) 构建，该模板改编自 [Nerfies](https://nerfies.github.io/) 项目页。
- 沿用该模板的论文子页保留原页脚的署名与许可声明，按 [Creative Commons Attribution-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-sa/4.0/) 授权；复用其页面代码时请遵循同一许可并保留对原项目页的署名。
