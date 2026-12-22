# AGENTS.md

本文件约束在本仓库工作的本地编码 Agent。动手前先读相关文件与 `.agents/MEMORY.md`；与用户当轮明确要求冲突时，以用户要求为准，并在交付中说明差异。

## 设计系统与资源

- 遵循仓库现有的 **folio-design v1.1** 与 `shared/` 的实现。用户当轮明确变更优先于规范默认值；不得借重构之机改动无关的视觉层或容器样式。
- 只使用原生 HTML、CSS、JavaScript、内联 SVG 与本地资产。禁止引入外部框架、图标库、字体服务、CDN 或远程脚本，例如 Bulma、FontAwesome、jQuery、Google Fonts。
- 全站颜色、圆角、间距与交互状态优先复用 `shared/tokens.css`、`shared/base.css`；论文页样式由 `shared/paper.css` 承载，论文图片放各自目录的 `static/images/`。
- 修改 `shared/` 下任一 CSS 或 JS 后，同步递增全站所有实际引用的 `?v=`。当前版本为 `1.1.2`，各页版本必须一致；模板、注释与文档中的示例路径不写查询参数。
- 不改写与当轮任务无关的文件，不顺带调整格式、重排代码或清理未要求处理的既有内容。

## 双静态路由

- `/`（`index.html`）为默认英文页，`/zh/`（`zh/index.html`）为独立的中文静态页。仓库不存在前端 I18N、文案字典、浏览器语言检测、自动跳转或语言偏好存储。
- 语言切换是纯静态链接：英文页指向 `/zh/`，中文页指向 `/`，禁用 JavaScript 时仍可用。两份主页的元数据、品牌、导航、页脚与共有内容同步维护，不得只改一侧。
- 两份主页各自声明完整的 `<title>`、描述、canonical、`og:url`、`og:locale` 与 `hreflang`（`en` 指向 `/`，`zh-CN` 指向 `/zh/`，`x-default` 指向 `/`），并各自维护静态论文卡片与文案。
- 新增或修改论文卡片时，同时更新 `index.html` 与 `zh/index.html` 的对应条目，并保持相对路径各自正确：英文页站内路径以 `./` 开头，中文页以 `../` 开头。
- `404.html` 使用根绝对路径引用 `/shared/` 资源；改动共享资源版本时一并更新。

## 部署与论文目录

- 不手动创建、修改或提交 `_site/`。它由 `.github/workflows/static.yml` 在每次部署时重建、上传并发布。
- 工作流只发布根级公开文件（`index.html`、`404.html`、`.nojekyll`、`robots.txt`、`sitemap.xml`）、`shared/`，以及根级非隐藏且含 `index.html` 的子目录。`README.md`、`AGENTS.md`、`LICENSE`、`.github/`、`.gitignore`、`.agents/` 与 `_site/` 不得进入产物。
- 每篇论文放在仓库根一级的 `<venue><year>-<name>/` 目录（如 `icassp2026-prism/`），目录内必须有 `index.html`，图片放 `static/images/`。无 `index.html` 的目录与隐藏目录不会被部署。
- 新增论文时同步更新 `sitemap.xml`，只列真实可访问的页面 URL；`404.html` 不列入站点地图。部署配置不含论文目录清单，论文目录按上述规则自动收录。

## 版本控制与交付

- 未经用户明确确认，不执行 `git commit`、`git push`、打标签或重写提交记录；改动留在工作树供审阅。
- 不删除、不覆盖用户已有改动。交付时列出改动文件、实际执行的命令与结果，不以“已验证”代替证据。

## 本地预览与自检

在仓库根启动纯静态预览，无需安装依赖或构建：

```bash
python3 -m http.server 8000
# 访问 http://localhost:8000/、/zh/、/icassp2026-prism/ 与 /404.html
```

交付前按改动范围执行以下可运行检查：

```bash
# XML 合法性
xmllint --noout sitemap.xml

# 共享资源引用必须全部携带当前版本（当前 1.1.2）
grep -RnoE 'shared/[A-Za-z0-9._-]+\?v=[0-9]+\.[0-9]+\.[0-9]+' index.html zh/index.html 404.html icassp2026-prism/index.html

# 工作树清洁度与空白错误
git diff --check
git status --short
```

- 改动部署工作流时，在临时副本或仓库根执行 Build 步骤的 shell：公开产出与当前必需项齐全，禁止项不出现，测试后删除 `_site/` 与临时夹具。
- 改动页面时，在浏览器检查 `/`、`/zh/`、论文页与 `/404.html` 的双主题、窄屏布局、控制台报错与共享资源版本参数。

## 文档地图

| 文件 | 内容 |
| --- | --- |
| `README.md` | 站点介绍、目录结构、设计系统、新增论文步骤与本地预览 |
| `.github/workflows/static.yml` | 干净部署产物规则与发布流程 |
| `shared/` | 全站令牌、基础与论文样式、主题与 Lightbox 脚本 |
| `.agents/MEMORY.md` | 项目约定、设计细节与踩坑记录 |
| `LICENSE` | MIT 许可证文本 |
