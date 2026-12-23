# Ztqing4Sci

A research homepage for open work in computer vision and artificial intelligence, published
with GitHub Pages at <https://ztqing4sci.github.io>. English is served at `/`, Chinese at
`/zh/`, and each paper has its own root-level page. The site is plain static HTML, CSS and
JavaScript with no bundler, framework or build step. Coding-agent rules live in
[AGENTS.md](./AGENTS.md).

## Pages and Routes

| Page | Live URL | Route |
| --- | --- | --- |
| English homepage (default) | <https://ztqing4sci.github.io/> | `/` |
| Chinese homepage | <https://ztqing4sci.github.io/zh/> | `/zh/` |
| PRISM paper page | <https://ztqing4sci.github.io/icassp2026-prism/> | `/icassp2026-prism/` |

The homepages are independent static documents. Language switching is a plain link between
`/zh/` and `/`, with no translation layer, browser-language detection, redirect or stored
language preference. `404.html` is a bilingual custom not-found page with `English Home`
(`/`) and `中文主页` (`/zh/`) links, root-absolute `/shared/` URLs and `noindex`. `robots.txt`
points crawlers to `sitemap.xml`, which lists both homepages with `en`, `zh-CN` and
`x-default` alternates and every paper page.

## Repository Layout

```text
.
├── index.html                     # English homepage (/)
├── zh/index.html                  # Chinese homepage (/zh/)
├── 404.html                       # Bilingual custom not-found page
├── shared/                        # tokens.css, base.css, paper.css, theme.js, lightbox.js
├── icassp2026-prism/              # PRISM paper page; template for new papers
│   ├── index.html
│   └── static/images/             # Body figures (WebP) and og-preview.jpg
├── robots.txt                     # Crawl rules and sitemap URL
├── sitemap.xml                    # Page URLs and homepage hreflang alternates
├── .nojekyll                      # Skip Jekyll processing on GitHub Pages
├── .gitignore                     # Ignores local build and editor artifacts
├── LICENSE                        # MIT license
└── .github/workflows/static.yml   # GitHub Actions build and Pages deployment
```

## Design

All pages follow `folio-design` v1.1.1: a restrained, neutral visual language built from
local assets and native HTML, CSS and JavaScript, with no external frameworks, icon
libraries, font services or CDNs.

- **Themes.** Pages default to the system color scheme; one icon button cycles system → light
  → dark → system, and the choice syncs across tabs.
- **Layout and styles.** `shared/tokens.css` and `shared/base.css` hold the shared tokens and
  components; `shared/paper.css` styles paper pages, tables, print and the lightbox. Homepages
  use a 960px content axis and paper pages a centered 840px column.
- **Figures and print.** Paper figures sit on white sheets and open in a native dialog with
  their captions when JavaScript is available; otherwise they stay ordinary images. Paper
  pages print black on white with wrapped BibTeX.
- **Asset versions.** Every real `shared/*.css` and `shared/*.js` reference carries `?v=X.Y.Z`.
  Read the current version from `index.html`; when any file under `shared/` changes, increment
  it in every HTML page (`index.html`, `zh/index.html`, `404.html` and each paper's
  `index.html`) so all pages share one exact version. Template comments and example paths omit
  the query string. [AGENTS.md](./AGENTS.md) has the executable check.

## Adding a Paper

1. **Copy and rewrite the page.** From the repository root, run `cp -R icassp2026-prism
   <venue><year>-<name>` (for example `icassp2027-example/`). New root-level directories with
   an `index.html` are deployed automatically. Replace the paper text, authors, affiliations,
   buttons and BibTeX, and update every metadata tag the template declares (`<title>`,
   description, keywords, author, Open Graph, Twitter, `citation_*`), including absolute
   `og:url`, `og:image` and `twitter:image` URLs. Keep the full title identical across
   `<title>`, `h1.paper-title`, social and citation tags and BibTeX. The template has no
   `canonical` link; add one if needed. Keep `../` paths to the homepage and `../shared/` assets.
2. **Add the images.** Put compressed WebP figures in `static/images/` (PRISM's are 2000px wide) and
   give every figure `<img>` on the paper page its real `src`, `width`, `height`, `alt` and lazy
   loading. Add `static/images/og-preview.jpg` (PRISM's is 1200×575) for the absolute `og:image` and
   `twitter:image` URLs. Cards reuse a figure from the paper directory; keep only images used.
3. **Update both homepages and the sitemap.** Add the matching static paper card between
   `PAPERS:START` and `PAPERS:END` in both `index.html` and `zh/index.html`. English paths use `./`,
   Chinese `../`; translate the Chinese summary, button labels and image alt text, while venue,
   title and author names stay English. Follow the card rules in [AGENTS.md](./AGENTS.md). Add the
   paper page's absolute URL to `sitemap.xml`; list only real pages, never `404.html`.
4. **Check and preview.** Run the shared-asset check in [AGENTS.md](./AGENTS.md) and open the
   new page locally.

## Local Preview

No dependencies or build are needed. From the repository root run `python3 -m http.server 8000`,
then open <http://localhost:8000/>, <http://localhost:8000/zh/>,
<http://localhost:8000/icassp2026-prism/> or <http://localhost:8000/404.html>. `http.server`
does not map missing paths to `404.html`, so open it directly. Relative and root-absolute paths
resolve as on GitHub Pages.

## Deploy

GitHub Actions runs `.github/workflows/static.yml` on pushes to `master` or manual dispatch,
builds a clean `_site/` artifact, and publishes it to GitHub Pages.

## License

Released under the [MIT License](./LICENSE).
