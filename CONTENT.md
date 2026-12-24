# 内容更新速查

改内容只动 `data/*.yml` 与配图；模板、样式、脚本和论文页以外的 HTML 都不用碰。改完运行：

```bash
npm run check && npm run build
# 本地预览
python3 -m http.server 8000 --directory dist
# 打开 http://127.0.0.1:8000/ 、/zh/ 、/icassp2026-prism/ 、/404.html
```

`npm run check` 校验数据契约并逐条列出错误；`npm run build` 先校验再生成 `dist/`，失败时不会触碰旧的 `dist/`。数据合法才会进入构建。

## 通用约定

- `data/` 只有 `site.yml`（站点资料、链接、SEO 与全部界面文案）和 `papers.yml`（论文卡片列表，顺序即展示顺序）。
- 所有可见文案都在 `site.yml` 的 `ui.en` / `ui.zh` 里，两语键集合必须严格相等且等于 `scripts/lib/data.mjs` 的 `UI_KEYS`（21 键）；新增或删除界面文案要两边同步，并同步 `UI_KEYS` 与模板。
- 图片路径不重复存图：`/images/...` 指向 `public/images/...`；`/<slug>/...` 指向 `papers/<slug>/...`。路径禁止 `..`、反斜杠和查询串，且必须是真实存在的普通文件。
- 链接只接受完整 `https://` 外链（新标签打开并带外链图标），或站内 `/`、`/zh/`、`/<slug>/`（`<slug>` 必须有真实的 `papers/<slug>/index.html`）。`http://`、相对路径、未知 slug、多级路径都会报错。
- 作者按原样显示，末尾 `*` 保留；去掉首尾空白与末尾所有 `*` 后与 `owner_names`（`Tongqing Zhu`、`朱同庆`）精确相等（区分大小写、与页面语言无关）的作者会自动加粗。`*` 留在 `<strong>` 之后、仍在作者 span 内。
- 不要手改 `dist/`；`sitemap.xml` 与 `robots.txt` 由构建自动生成，新论文自动收录，无需编辑 sitemap。

## 流程一：新增无子页论文（仅会议/出版社链接）

适用于没有独立项目页的论文，例如只有出版社或 arXiv 链接。步骤：

1. 把配图放进 `public/images/papers/`（建议 WebP，宽度不超过 2000px，约 100–300 KB），文件名自定；不要复制到 `papers/`。
2. 在 `data/papers.yml` 列表最上面插入完整条目（想放后面就放后面；列表顺序即展示顺序）：

```yaml
- id: "icassp2027-my-paper"
  venue: "ICASSP 2027"
  title: "My Paper Title"
  authors:
    - "Ping Hu*"
    - "Tongqing Zhu"
    - "Someone Else"
  summary_en: "One or two English sentences shown under the authors."
  summary_zh: "卡片上显示的中文摘要，与 summary_en 对应。"
  image:
    src: "/images/papers/2027-ICASSP-my-paper.webp"
    width: 1600
    height: 900
    alt_en: "Framework overview"
    alt_zh: "框架概览"
  links:
    title: "https://example.org/paper"
    image: "https://example.org/paper"
  actions:
    - kind: "paper"
      href: "https://example.org/paper"
      variant: "secondary"
```

3. 不需要建论文目录、不改任何 HTML、不碰 sitemap：运行 `npm run check && npm run build`，重新预览即可。

字段说明：

- `id`：kebab-case 且唯一；`venue`、`title` 原样显示（中文页也保留英文，不翻译）。
- `authors`：非空字符串数组；`summary_en` / `summary_zh`：两语摘要都必填。
- `image`：`src` 必须按上面的路径规则已存在；`width` / `height` 是图片真实像素的正整数；两个 `alt` 必填。
- `links.title` 控制标题链接，`links.image` 控制缩略图链接；两者都必须填合法链接（可分别指向论文页或项目页）。
- `actions` 至少一个按钮：`kind` 取 `project` / `paper` / `code`，按钮文案自动取 `ui.action_project` / `ui.action_paper` / `ui.action_code`；`variant` 取 `primary`（主按钮）或 `secondary`（次按钮）；数组顺序即按钮顺序。外链自动加 `target="_blank" rel="noopener noreferrer"` 与外链图标，站内 `/...` 站点路径自动用箭头图标。

## 流程二：新增独立论文项目页

适用于需要项目主页的论文（如 PRISM）。顺序：

1. 复制模板目录并改名（`<slug>` 用小写 kebab-case，且与 `papers.yml` 的 `id` 一致）：

```bash
cp -R papers/icassp2026-prism papers/<slug>
```

2. 编辑 `papers/<slug>/index.html` 与 `static/images/`，替换成新论文的标题、作者、机构、摘要、正文、图注、BibTeX、`<title>` / description / canonical / OG / Twitter / citation 等 meta。图片留在该目录的 `static/images/`，正文用相对路径 `static/images/...` 引用（PRISM 的 `og-preview.jpg` 等也只放这里）。
3. 保留自由 HTML 的写法与底部内联的 BibTeX 复制脚本（`Copy` / `Copied` 的状态反馈），不要写返回顶部监听；右下角 `.to-top` 按钮保留，事件由已登记的共享脚本处理。同时必须守住以下硬约束：
   - 文件里恰有一个 `<!-- THEME_BOOT -->` 占位注释（不要删、不要复制成两个、不要手写内联 boot）；构建会用 `src/js/vendor/theme-boot.js` 替换它。
   - 共享 CSS/JS 写不带版本号的根绝对路径：`/assets/css/tokens.css`、`/assets/css/base.css`、`/assets/css/paper.css`、`/assets/css/site-compat.css`、`/assets/js/foliocompat.js`、`/assets/js/theme.js`、`/assets/js/to-top.js`、`/assets/js/lightbox.js`。不要写 `?v=`、不要写旧共享目录或相对 `.css` / `.js` 路径；构建自动补 `?v=<hash>`，未注册的 `/assets/...` 会报错。
   - 主题按钮 `<button class="theme-toggle" ...>` 的开始标签必须带三个非空属性：`data-label-system`、`data-label-light`、`data-label-dark`（沿用英文标签即可）。
   - 顶栏沿用 `.header-left > .brand > .brand-mark > .brand-mark__svg` 与 `.brand-name`，后接 `.brand-sep`（`/`）与 `.brand-page`（PRISM）；印章是共用实心 Z.，不是返回箭头。favicon 的 `href` 恰写一个 `<!-- FAVICON_DATA_URI -->`，构建会从主页共用的真源注入明暗自适应内联 SVG data URI，不要手抄一份；不使用外部图标文件。
   - 页脚版权、`All Publications`（`href="../"`）、`GitHub` 等可以保留或按模板修改；页脚之后、正文脚本之前的 `.to-top` 悬浮按钮保留（共享 `to-top.js` 负责滚到顶部，勿重复写内联监听）；正文图片仍用相对 `static/images/...`。
   - 论文子页没有语言切换按钮，不加载 `language.js`；脚本顺序沿用模板。`</head>` 前的唯一 `speculationrules` 须与主页策略一致：仅保守地同源预取页面，排除 `/assets/*`、`/images/*`、`/*.pdf` 和 `[download]`，使用 `moderate`。不要加入额外预渲染、预取范围或内联监听；改共享策略时同步主页模板和论文子页。新增无 lang toggle 的论文页不要虚构导航属性。
4. 在 `data/papers.yml` 增加条目，站内链接写 `/<slug>/`，配图写 `/<slug>/static/images/...`：

```yaml
- id: "icassp2027-new-paper"
  venue: "ICASSP 2027"
  title: "New Paper Full Title"
  authors:
    - "First Author*"
    - "Tongqing Zhu"
  summary_en: "English summary."
  summary_zh: "中文摘要。"
  image:
    src: "/<slug>/static/images/frame.webp"
    width: 2000
    height: 959
    alt_en: "Framework overview"
    alt_zh: "框架概览"
  links:
    title: "/<slug>/"
    image: "/<slug>/"
  actions:
    - kind: "project"
      href: "/<slug>/"
      variant: "primary"
    - kind: "paper"
      href: "https://example.org/paper"
      variant: "secondary"
```

5. `sitemap.xml` 由构建扫描 `papers/*/index.html` 自动收录该页，无需手改；`robots.txt` 同样自动生成。
6. 运行 `npm run check && npm run build`，再用上面的本地预览命令检查主页卡片、新论文页、双主题与窄屏。

## 常见报错

- `缺少必备的界面文案键` / `未知的界面文案键`：`ui.en` 与 `ui.zh` 要同步增删，并保持与 `UI_KEYS` 一致。
- `文件不存在（期望磁盘路径：...）`：按提示把图片放到对应位置，或修正 `src` / `og.image`。
- `unregistered /assets/ reference`：论文页引用了未登记的 CSS/JS；只使用共享资源清单或把它登记到构建脚本的 `ASSETS`。
- `papers/<slug>/index.html: missing / duplicate THEME_BOOT`：占位必须恰好一个。
- `papers/<slug>/index.html: expected exactly one <!-- FAVICON_DATA_URI --> placeholder`：favicon 的 `href` 必须使用唯一的构建占位注释。
- `.theme-toggle is missing data-label-*`：补齐三个按钮标签属性。
- 主页的 `.lang-toggle` 必须保留正常的 `href`、`hreflang`，并携带 `data-lang-toggle` 和目的地根路径 `data-target-base`；语言脚本只增强链接与保持滚动，404 不加载它，中文主页也保留静态语言链接。保守型页面预取策略只出现在两主页与 PRISM 的 head 末尾，404 不添加。
- `folio-sync` 同步流程在交付前检查：使用 `npm run sync-folio` 刷新受管资源，不改 vendor；样式和脚本的兼容覆盖留在非受管文件。
