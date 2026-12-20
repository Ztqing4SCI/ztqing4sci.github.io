# Ztqing4Sci

Ztqing4Sci 的学术论文与开源项目主页，由 GitHub Pages 发布：<https://ztqing4sci.github.io/>。

## 目录结构

```text
.
├── index.html                     # 组织主页：中 / EN 双语、快捷链接与论文卡片
├── README.md
├── .nojekyll
├── .github/
│   └── workflows/static.yml       # 推送 master 后部署到 GitHub Pages
└── icassp2026-prism/              # 论文子目录：<venue><year>-<name>/
    ├── index.html                 # PRISM 项目主页
    └── static/                    # 页面自用的 CSS、JS、图片与 PDF
```

- 根目录保留组织主页 `index.html`、`README.md`、`.nojekyll` 与 `.github/workflows/static.yml`。
- 每篇论文独占一个 `<venue><year>-<name>/` 子目录（小写连字符，如 `icassp2026-prism/`），页面地址为 `https://ztqing4sci.github.io/<venue><year>-<name>/`。

## 新增论文页面

1. **建子目录。** 在仓库根目录新建 `<venue><year>-<name>/`，放入该论文页的 `index.html` 与 `static/` 目录（CSS、JS、图片等）。
2. **资源用相对路径。** 子页面内的 CSS、JS、图片一律写 `static/...`（相对于该子页面的 `index.html`），不要以 `/` 开头，这样部署到 `/icassp2026-prism/` 这类子路径后仍能正常加载。页面内返回组织主页的链接写 `../`。
3. **添加论文卡片。** 打开根目录 `index.html`，在 `PAPERS:START` 与 `PAPERS:END` 注释之间的 `<div class="paper-list">` 中复制现有 `<article class="paper-card">`，替换会议标签、标题、作者、缩略图 `src`/`alt` 以及三个按钮的链接与文案。卡片是静态 HTML，不依赖脚本渲染；站内链接用相对路径（如 `./icassp2026-prism/`），站外链接保留 `target="_blank" rel="noopener noreferrer"`。若按钮文字需要中英切换，为文字所在的 `<span>` 添加 `data-i18n` 键，并在页面底部脚本的 `I18N.zh` 与 `I18N.en` 中补上同名文案。
4. **本地验证。** 在仓库根目录运行 `python3 -m http.server 8000`，访问 `http://localhost:8000/` 与 `http://localhost:8000/<venue><year>-<name>/`，检查新卡片、缩略图、按钮与页面内全部资源。
5. **发布。** 推送到 `master` 分支后，`.github/workflows/static.yml` 会通过 GitHub Actions 将仓库内容直接部署到 GitHub Pages，无需构建步骤。

## 页面说明

- 组织主页是单文件页面，样式与脚本均内联，不加载外部字体、框架或 CDN 资源。
- 右上角 `中 / EN` 切换会更新页面标题、简介、分类标题、按钮文案、页脚文案与 `html lang`；用户的选择保存在 `localStorage` 的 `ztqing4sci.lang` 键中，存储不可用时仅在当前页面会话内切换。
- 论文标题、作者与会议名称在两种语言下保持一致；根目录论文卡片会随屏幕宽度自动调整布局。

## 致谢与许可

- PRISM 论文页基于 [Academic Project Page Template](https://github.com/eliahuhorwitz/Academic-project-page-template) 构建，该模板改编自 [Nerfies](https://nerfies.github.io/) 项目页。
- 沿用该模板的论文子页保留原页脚的署名与许可声明，按 [Creative Commons Attribution-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-sa/4.0/) 授权；复用其页面代码时请遵循同一许可并保留对原项目页的署名。
