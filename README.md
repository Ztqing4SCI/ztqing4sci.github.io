# Ztqing4Sci

Ztqing4Sci 的学术论文与开源项目主页，由 GitHub Pages 托管。站点以英文为默认语言，同时提供独立的中文静态页；每篇论文拥有根级独立目录与项目主页。全站使用原生 HTML、CSS 与 JavaScript，无构建步骤。

## 简介与在线地址

| 页面 | 地址 | 路由 |
| --- | --- | --- |
| 英文主页（默认） | <https://ztqing4sci.github.io/> | `/` |
| 中文主页 | <https://ztqing4sci.github.io/zh/> | `/zh/` |
| PRISM 论文项目页 | <https://ztqing4sci.github.io/icassp2026-prism/> | `/icassp2026-prism/` |

`/` 与 `/zh/` 是两份各自完整的静态页面：标题、正文、链接与 SEO 元数据分别写在各自主页中，语言切换通过普通链接完成，不依赖前端脚本、浏览器语言检测或自动跳转。论文项目页引用根下 `shared/` 的共享样式与脚本，并以相对路径返回主页。

站点入口由三部分构成：根级英文主页呈现组织介绍与论文列表，中文主页与之同构，各论文目录承载完整项目页、图片与元数据。根目录的 `404.html` 作为 GitHub Pages 的自定义缺失页，使用根绝对路径加载共享资源，可返回首页并切换主题。

`robots.txt` 允许抓取并指向 `https://ztqing4sci.github.io/sitemap.xml`；`sitemap.xml` 收录 `/`、`/zh/` 与 `/icassp2026-prism/`，两份主页在站点地图中互链 `en`、`zh-CN` 与 `x-default`。

## 目录结构

```text
.
├── index.html                     # 英文主页（/）
├── zh/index.html                  # 中文主页（/zh/）
├── 404.html                       # 任意缺失路径的 404 页
├── shared/                        # 全站共享设计系统（样式与脚本）
│   ├── tokens.css                 # 颜色、圆角、字体与版心令牌
│   ├── base.css                   # 顶栏、页脚、按钮、会议徽标与论文卡片
│   ├── paper.css                  # 论文页模板、正文、图注、打印与 Lightbox
│   ├── theme.js                   # 三态主题切换与系统主题同步
│   └── lightbox.js                # 论文图片放大与图注展示
├── icassp2026-prism/              # PRISM 论文项目页，同时是新增论文的模板
│   ├── index.html
│   └── static/images/             # 正文 WebP 图与 og-preview.jpg
├── robots.txt                     # 抓取规则与站点地图地址
├── sitemap.xml                    # 中英主页与论文页的站点地图
├── .nojekyll                      # 跳过 Jekyll 处理
├── .gitignore                     # 忽略 .DS_Store、_site/ 与 .workbuddy/
├── .agents/MEMORY.md              # 项目约定、设计细节与踩坑记录
├── LICENSE                        # MIT 许可证
├── README.md                      # 面向访客与维护者的说明
├── AGENTS.md                      # 本地编码 Agent 约束与自检入口
└── .github/workflows/static.yml   # 构建干净产物并部署到 GitHub Pages
```

`_site/` 是工作流生成的部署目录，不纳入版本管理。根级公开文件、`shared/` 与含 `index.html` 的公开子目录会自动进入部署产物；`README.md`、`AGENTS.md`、`LICENSE`、`.github/`、`.gitignore` 与 `.agents/` 不会上线。

- 推送 `master` 或手动触发工作流时，先清空并重建 `_site/`，再上传产物并由 GitHub Pages 发布。
- 缺失公开文件或 `shared/`、产物出现禁止路径时构建失败，不会上传不完整的站点。
- 新增论文只需满足目录规则即可自动进入产物，无需逐篇登记工作流。

## 设计系统

全站遵循 **folio-design v1.1**，并以站点自身的明确约定作为补充。

- **统一视觉语言**：以中性灰阶与细边层次组织界面，强调色只用于链接、焦点与会议徽标；全站使用本机字体与本地资源，不请求外部框架、字体服务或图标库。
- **三态主题**：顶栏的主题按钮在跟随系统、Light 与 Dark 之间循环；页面在首帧即进入目标主题，并在多个标签页之间保持同步。
- **版式分工**：组织主页内容宽 `960px`，论文页为 `840px` 单列；窄屏自动收拢，导航、按钮与正文保持可读、可聚焦、可打印。
- **共享与专属边界**：`shared/` 承载全站令牌、基础组件、主题脚本与论文版式；页面文案、论文内容与论文图片留在各自目录，由对应 HTML 直接引用。
- **可访问性与降级**：主题按钮依赖 JavaScript，禁用脚本时自动隐藏，正文、图片与静态语言链接仍完整可用；论文页提供白底打印样式，打印时保留正文、图表与可换行的 BibTeX。
- **资源版本**：所有样式、脚本与图片均为本地文件；共享 CSS 与 JS 的实际引用携带统一的 `?v=` 查询参数，用于避免旧缓存与新页面错配。

## 新增论文

论文页面、首页卡片与站点地图需要在同一轮更新。

1. **复制模板**：在仓库根执行 `cp -R icassp2026-prism <venue><year>-<name>`，创建根级论文目录（如 `icassp2027-example/`）。按新页面改写 `index.html` 中的论文正文、图片与元数据：替换或补齐 `<title>`、描述、canonical、`og:url`、`og:image`、`twitter:image` 与 BibTeX；页面以 `../` 返回主页，并从 `../shared/` 加载共享样式与脚本。目录位于根级且包含 `index.html` 时会被部署自动收录，无需修改工作流。
2. **准备图片**：将正文图导出为压缩的 WebP（当前模板正文图为 `2000px` 宽），存入新目录的 `static/images/`，并在每个 `<img>` 上写入实际的 `width`、`height`、`src` 与 `alt`。另生成一张轻量的 `og-preview.jpg` 作为社交预览图（当前为 `1200px` 宽），更新该页 `og:image` 与 `twitter:image` 的绝对地址；首页卡片缩略图使用同一目录下的代表图。只保留页面实际引用的图片，不提交原始超大 PNG 或未使用的图标文件。
3. **同步入口与版本**：在 `index.html`（英文）与 `zh/index.html`（中文）各自的 `PAPERS:START` 与 `PAPERS:END` 之间加入新的 `<article class="paper-card">`。两份主页分别维护静态卡片，按本页语言写会议徽标、标题、作者、摘要与按钮；英文页站内路径以 `./` 开头，中文页以 `../` 开头。在 `sitemap.xml` 中为新论文添加 `https://ztqing4sci.github.io/<venue><year>-<name>/` 条目。共享资源的实际引用统一携带版本查询参数，当前为 `?v=1.1.2`；修改 `shared/` 下任一 CSS 或 JS 后，同步递增全站所有实际引用，模板与示例路径不写查询参数。

## 本地预览

站点为纯静态文件，无需安装依赖或构建。在仓库根启动 Python 自带的静态服务器：

```bash
python3 -m http.server 8000
```

随后在浏览器访问：

- 英文主页：<http://localhost:8000/>
- 中文主页：<http://localhost:8000/zh/>
- PRISM 论文页：<http://localhost:8000/icassp2026-prism/>
- 404 页：<http://localhost:8000/404.html>（`http.server` 不会把缺失路径映射到该页，需直接访问以验证样式）

本地服务以仓库根为站点根目录，页面中的相对路径与根绝对路径均按线上方式解析。修改静态文件后刷新浏览器即可看到结果。

本项目采用 [MIT 许可证](LICENSE)。
