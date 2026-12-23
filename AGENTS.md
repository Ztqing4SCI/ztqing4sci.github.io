# AGENTS.md

Hard constraints for coding agents working on this repository. Content recipes
live in [CONTENT.md](./CONTENT.md).

## Data-driven boundary

- `data/site.yml` and `data/papers.yml` are the only sources of content and
  visible copy for generated pages. `scripts/lib/data.mjs` rejects YAML parse
  errors, wrong top-level types, unknown keys, wrong types, missing fields and
  empty strings, collecting every error in one pass.
- Never hard-code visible copy in templates or scripts. Every interface string
  lives in `data/site.yml` under `ui.en` / `ui.zh`; both maps must have exactly
  the same keys, equal to `UI_KEYS` (20 keys) in `scripts/lib/data.mjs`. A new
  string goes into both maps, `UI_KEYS` and the template together. Theme button
  labels are read by `src/js/theme.js` from the button's `data-label-*`
  attributes — never hard-code them in JavaScript.
- `src/templates/` holds pure ESM functions over validated data: no I/O, no
  time or randomness, no reading files. `scripts/build.mjs` reads files.
- Escape all data text with `escapeHtml` from `src/templates/html.mjs`;
  template comments and markup are the only literal HTML.

## Commands and failure semantics

Requires Node.js 20 or newer and npm.

```bash
npm ci              # install dependencies from package-lock.json (only js-yaml)
npm run check       # validate data/*.yml and paper-page discovery
npm run build       # validate again, render everything in memory, then replace dist/
```

- `scripts/check-data.mjs` prints warnings and every error (`data/site.yml →
  ui.zh.page_title：reason`), exits 1 on errors, and prints one summary line on
  success. An empty `papers.yml` (`[]`) is a warning, not an error.
- `npm run build` performs all validation and paper-page rewrites in memory
  before touching `dist/`. Any failure exits non-zero and leaves the previous
  `dist/` byte-for-byte unchanged; it never clears, creates or half-writes
  `dist/`. The atomic swap writes a sibling `.dist-tmp-<pid>` directory, then
  `rename(dist, .dist-old-<pid>)` → `rename(tmp, dist)` → remove the old tree,
  and restores the old tree on failure. Temporary directories never remain.
- Output is deterministic (fixed `\n`, no timestamps, random values or
  environment values); repeated builds of unchanged sources are byte-identical.
  Never edit `dist/` by hand.

## Assets and `?v=<hash>`

- `ASSETS` in `scripts/build.mjs` registers five outputs:
  `src/css/{tokens,base,paper}.css` → `assets/css/...` and
  `src/js/{theme,lightbox}.js` → `assets/js/...`. Each is emitted with a
  content version: the first 8 hex digits of the SHA-256 of the file's UTF-8
  content. Never hand-write a version.
- Templates and paper pages obtain asset URLs only through `assetUrl()` in
  `src/templates/chrome.mjs`; a missing or malformed version throws. Never emit
  a bare `/assets/...` URL in a real `href`/`src`.
- `src/js/theme-boot.js` is inlined into every generated page head and into
  every paper page at build time. It is never written to `dist/` as a separate
  asset. It must stay non-empty and must never contain `</script` (any case).

## Free paper pages

- A paper project page is `papers/<slug>/index.html`; `<slug>` is kebab-case
  and matches the `id` in `data/papers.yml`. Its images live in its own
  `papers/<slug>/static/images/` and are referenced relatively (`static/images/...`).
- The source is free-form HTML: keep its content, inline scripts, BibTeX,
  figures and footer. The build only rewrites assets, injects the boot script
  and validates the theme button.
- The source must contain exactly one literal `<!-- THEME_BOOT -->` placeholder
  where the synchronous boot script belongs (0 → missing, >1 → duplicate,
  both fail the build).
- Shared CSS/JS references in the source are unversioned root-absolute paths:
  `/assets/css/tokens.css`, `/assets/css/base.css`, `/assets/css/paper.css`,
  `/assets/js/theme.js`, `/assets/js/lightbox.js`. The build rewrites each
  registered `/assets/...` `href`/`src` to `/<path>?v=<hash>` (dropping any old
  query, keeping a `#fragment`). Unregistered `/assets/...` paths, relative
  `.css`/`.js` references and legacy relative shared-asset paths fail the
  build; the final HTML is re-audited for unversioned `/assets/` or doubled
  `?v=` queries.
- The `.theme-toggle` button start tag must carry three non-empty attributes:
  `data-label-system`, `data-label-light`, `data-label-dark`. Missing or empty
  values fail the build.
- `theme.js` targets `.theme-toggle` (plus inline boot) and keeps the storage
  key `ztqing4sci.theme`; boot and controller parsing rules must stay in sync.

## Data rules

- `data/site.yml` top-level keys: `site_url` (https, no trailing slash),
  `org_name`, `brand_letter`, `owner_names` (non-empty unique strings),
  `links {github, homepage}` (https; homepage ends with `/`; Chinese pages
  append `zh/`), `tagline {en, zh}`, `meta {en, zh}{title, description}`,
  `og {image, image_width, image_height}` (positive integers), and
  `ui {en, zh}` with the exact `UI_KEYS` set.
- `data/papers.yml` is a list in display order. Every entry has `id`, `venue`,
  `title`, `authors` (non-empty strings, preserve trailing `*`),
  `summary_en`, `summary_zh`, `image {src, width, height, alt_en, alt_zh}`,
  `links {title, image}`, and non-empty `actions [{kind, href, variant}]`
  (`kind`: project / paper / code → `ui.action_<kind>`; `variant`: primary /
  secondary; order = button order).
- `href` values: `https://...` external links render with
  `target="_blank" rel="noopener noreferrer"` and an external icon; only `/`,
  `/zh/` and `/<slug>/` are allowed internal routes, where `<slug>` must have
  a real `papers/<slug>/index.html`. Anything else (`http://`, relative paths,
  unknown slugs, multi-level paths) fails validation.
- Image paths: `/images/...` resolves under `public/images/...`;
  `/<slug>/...` resolves under `papers/<slug>/...` (existing paper pages
  only). No `..`, backslashes or query strings; the resolved target must be a
  real regular file without leaving its root. Never store the same figure in
  both places. `site.og.image` follows the same rules.
- Author highlight: trim the author name, strip all trailing `*`, then compare
  exactly (case-sensitive, language-independent) with any `owner_names` entry.
  A match wraps the name in `<strong>` inside `<span class="author">`, keeping
  the `*` after `</strong>`. Commas and spaces stay outside the spans.
- Sitemap is generated, never hand-edited: `/`, `/zh/` (each with en / zh-CN /
  x-default alternates) and one `<loc>` per discovered paper page, sorted by
  slug; `404.html` is excluded. Robots points at the generated sitemap.

## Design

- Follow `folio-design` v1.1.1. `src/css/tokens.css` is the single source of
  truth for colours, radii, typography and layout widths; `base.css` holds the
  shared chrome, `.page-intro`, paper cards and footer; `paper.css` holds the
  840px paper template. Do not change existing token values, button/card/footer
  geometry, theme/language control values, or the 960px / 840px measures.
- Head order is a hard contract: charset → viewport → `theme-color` → inline
  boot script → title/meta/canonical/hreflang → Open Graph/Twitter → favicon →
  tokens.css → base.css → noscript → deferred theme script. Homepages and 404
  load only tokens.css, base.css and theme.js (no paper.css, no lightbox.js).
- The 404 page is minimal: brand + one theme toggle in the header (no language
  link or external links), bilingual title/messages and English Home /
  中文主页 buttons, English shared footer, `noindex`, no canonical/hreflang/OG.
- No external frameworks, icon libraries, font services, CDNs or analytics;
  icons and favicon are inline SVG. Keep `prefers-reduced-motion` respected.

## Protected files and Git workflow

- Do not modify `LICENSE`, `dist/` or `node_modules/`. Do not add runtime
  dependencies beyond the pinned `js-yaml`. `.github/workflows/pages.yml` is
  the only Pages workflow and `dist/` is the only build output directory;
  do not add alternative deployment workflows or generated output folders.
- Check `git status --short --branch` before editing and never revert or
  overwrite unrelated user changes. Leave changes unstaged unless the user asks
  otherwise. Agents do not commit, push, tag or rewrite history on their own.
