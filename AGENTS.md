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
  the same keys, equal to `UI_KEYS` (21 keys) in `scripts/lib/data.mjs`. A new
  string goes into both maps, `UI_KEYS` and the template together. Theme button
  labels are read by `src/js/vendor/theme.js` from the button's `data-label-*`
  attributes — never hard-code them in JavaScript.
- `src/templates/` holds pure ESM functions over validated data: no I/O, no
  time or randomness, no reading files. `scripts/build.mjs` reads files.
- Escape all data text with `escapeHtml` from `src/templates/html.mjs`;
  template comments and markup are the only literal HTML.

## Commands and failure semantics

Requires Node.js 20 or newer and npm.

```bash
npm ci                       # install dependencies from package-lock.json (only js-yaml)
npm run check                # validate data/*.yml and paper-page discovery
npm run build                # validate again, render everything in memory, then replace dist/
npm test                     # offline contracts and regression tests; temp builds do not touch dist/
npm run sync-folio           # refresh managed Folio CSS/JS from the tag in folio.json
npm run sync-folio -- <tag>  # sync <tag> and update folio.json
```

- `npm run sync-folio` needs network access to `raw.githubusercontent.com` and
  uses Node 20+ built-in `fetch`, with no added dependencies. Omitted, empty or
  whitespace-only tag arguments use `folio.json`; non-empty tags are trimmed and
  validated. Every download is validated in memory before any asset or the
  configuration is written. Network, empty-body or schema failures exit
  non-zero without local changes.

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

- `ASSETS` in `scripts/build.mjs` registers ten outputs, matching the counts in
  `README.md`: five stylesheets (`vendor/tokens.css`, `vendor/base.css`,
  `vendor/card-row.css`, `vendor/paper.css` and `site-compat.css`) and five
  scripts (`vendor/theme.js`, `vendor/to-top.js`, `foliocompat.js`,
  `vendor/lightbox.js` and `vendor/language.js`). The vendor sources live
  under `src/css/vendor/` and `src/js/vendor/`; the compatibility sources
  live directly under `src/`.
  Each output is emitted with a content version: the first 8 hex digits of the
  SHA-256 of the file's UTF-8 content. Never hand-write a version. The
  compatibility assets are public under `/assets/`; no old `/assets/` name is
  removed or renamed. Homepages load styles in the order tokens → base →
  card-row → site-compat; 404 uses tokens → base → site-compat. Homepages
  load the synchronous `foliocompat.js` preference-mirror segment, then the
  deferred scripts in order `theme.js` → `to-top.js` → `language.js`.
  Both homepages render `.to-top` after the footer with localized
  `ui.back_to_top` labels and retain their language link. 404 excludes the
  button, `to-top.js`, `language.js` and page prefetch; PRISM does not include
  `language.js` or a language toggle. PRISM loads tokens → base → paper →
  site-compat and, in order, synchronous `foliocompat.js`, deferred `theme.js`
  → `to-top.js` → `lightbox.js`. `to-top.js` serves the existing `#to-top`
  button on PRISM and `[data-to-top]` on the homepages; PRISM's inline script
  only handles BibTeX copying. On scroll, resize and pageshow, `to-top.js`
  measures the visible height of `.site-footer` and writes it to each
  button's `--to-top-lift`. Managed CSS adds that lift to the bottom-safe-area
  offset so the button docks above the footer without reserving footer padding.
- Templates and paper pages obtain asset URLs only through `assetUrl()` in
  `src/templates/chrome.mjs`; a missing or malformed version throws. Never emit
  a bare `/assets/...` URL in a real `href`/`src`.
- `src/js/vendor/theme-boot.js` is inlined into every generated page head and
  into every paper page at build time. It is never written to `dist/` as a
  separate asset. It must stay non-empty and must never contain `</script`
  (any case). Do not edit the vendor copy; keep it in sync with `theme.js`
  through `npm run sync-folio`. The build keeps the vendor boot verbatim and
  prepends a guarded legacy-key compatibility block before it in the inline
  theme boot (including 404 and free paper pages). Keep that wrapper in the
  build, outside the vendor tree; it removes only invalid legacy values before
  boot reads, so a valid `folio.theme` still applies to the first paint.

## Free paper pages

- A paper project page is `papers/<slug>/index.html`; `<slug>` is kebab-case
  and matches the `id` in `data/papers.yml`. Its images live in its own
  `papers/<slug>/static/images/` and are referenced relatively (`static/images/...`).
- The source is free-form HTML: keep its content, inline BibTeX-copy script,
  BibTeX, figures and footer. Back-to-top behaviour belongs to `to-top.js`,
  not a second inline listener. The build only rewrites assets, injects the
  boot script and validates the theme button.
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
  `data-label-system`, `data-label-light`, `data-label-dark` (also supply
  `data-label-*` on any new Folio toggle: the vendor controller selects both
  `[data-theme-toggle]` and `.theme-toggle`). Missing or empty `data-label-*`
  values on the paper page's button fail the build.
- The inline boot fallback and managed `theme.js` use `folio.theme`. The local
  `foliocompat.js` script is a synchronous, parser-ordered head segment that
  runs **before** the deferred controller on its first visit. It selects a
  valid stored `ztqing4sci.theme`, otherwise a valid `folio.theme`, then mirrors
  that selection to both keys to keep one shared preference. Missing or invalid
  values fall back to the controller's default. Do not turn it into a second
  controller or load it before the head bootstrap.
- After the controller initialises, it exclusively owns the click cycle,
  system changes, persisted state and Folio's public read-only API. The adapter
  mirrors the actual controller preference into the legacy key on
  `folio:themechange`; it never calls an unavailable setter or manufactures a
  second legacy change event. `FolioTheme.getPreference()` and
  `getResolvedTheme()` are the source for the read-only `Ztqing4SciTheme`
  methods defined in `src/templates/chrome.mjs`, and `window` exposes
  `ztqing4sci:themechange` as a listener that forwards `folio:themechange`.
  For a same-page legacy-key storage event, the earlier adapter listener first
  mirrors that update to `folio.theme`; the one vendor listener then performs
  the normal render and notification. Never add redundant controller state,
  competing click handlers or vendor patches. Site-specific logic and brand
  names stay outside the vendor theme files.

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

- Follow `folio-design` v1.2.4. Never hand-edit `src/css/vendor/*` or
  `src/js/vendor/*`: the source repository, tag, base path and nine
  source → target mappings live in `folio.json`, and `npm run sync-folio`
  writes the managed files with a `Managed by folio-design` header. For a
  canonical or upstream asset upgrade, use `npm run sync-folio -- <tag>` or
  dispatch the `folio-sync` workflow, never patch vendor in place.
  `src/css/vendor/tokens.css` remains the single source of truth for colours,
  radii, typography and layout widths; `vendor/base.css` holds the shared
  reset, chrome, controls, figure frame and back-to-top; `vendor/card-row.css`
  holds the horizontal paper card; `vendor/paper.css` holds the 840px paper
  template. All four pages use the managed solid Z. seal SVG
  (`brandMarkSvg()` / `.brand-mark__svg`) and the contrast-adaptive inline
  favicon (`FAVICON_DATA_URI`). Paper pages keep the solid seal in `.brand`
  inside `.header-left`, followed by `/` and the short page title, rather than
  a back-arrow icon. `vendor/base.css` hides those breadcrumb labels below
  600px and retains home brand names at very narrow widths. The favicon is
  emitted at build time from `FAVICON_DATA_URI` into every page; on a free
  paper page, write exactly one literal `<!-- FAVICON_DATA_URI -->` inside the
  icon link's `href`, never a private copy of the URI.
  `src/css/site-compat.css` follows managed styles and owns only
  the established organisation presentation adjustments (404 layout and narrow
  width, Chinese card-title tracking, and retained homepage brand names at very
  narrow widths). The shared paper template owns the responsive footer-links
  inset; the vendor controls the back-to-top offsets and footer spacing.
  The organisation header keeps its two external links, and the shared footer
  remains present. Do not move those overrides into vendor or change token values,
  button/card/footer geometry, theme/language controls, or the 960px / 840px
  measures.
- Head order is a hard contract: charset → viewport → `theme-color` → inline
  boot script → title/meta/canonical/hreflang → Open Graph/Twitter → favicon →
  stylesheets (homepage: tokens → base → card-row → site-compat; 404: tokens →
  base → site-compat) → noscript → synchronous site compatibility script →
  deferred theme controller → deferred `to-top.js` → deferred `language.js` →
  `speculationrules`. PRISM follows the paper order documented under Assets:
  its `speculationrules` is also the last element in `<head>`, after all
  deferred scripts, but it does not load `language.js` and keeps its single
  existing `to-top.js` dependency.
  Neither homepages nor 404 load `paper.css` or `lightbox.js`; 404 also
  excludes `to-top.js`, `language.js` and `speculationrules`.
- Language is URL state: `/` and `/zh/` remain normal links with no JavaScript
  prerequisite. Both homepages use `[data-lang-toggle]` and
  `data-target-base` on `.lang-toggle` (matching the destination route), with
  `language.js` defer-appended after the theme and to-top scripts. The vendor
  script keeps the hash, handles `hashchange` and `pageshow`, and remembers
  one no-hash scroll position in `sessionStorage['folio.langScroll']`,
  restoring it without writing a language preference or redirecting. 404
  keeps its minimal header and does not load the language script.
- Both homepages and the PRISM source end `<head>` with the exact
  `type="speculationrules"` JSON policy: one `prefetch` with eagerness
  `moderate`, one `where` whose `and` lists five URL and anchor conditions
  (page URLs only; exclude `/assets/*`, `/images/*`, `/*.pdf` and
  `[download]`). Use the shared
  `renderSpeculationRules()` markup for generated pages and keep PRISM's
  literal copy aligned. This only prefetches conservative same-origin pages;
  it never overrides the synchronous boot or theme/language controls. 404
  carries no prefetch policy. `site-compat.css` must not override the managed
  page-transition or language-link rules.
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
  The PRISM route remains `/icassp2026-prism/`, emitted from
  `dist/icassp2026-prism/index.html`. `.github/workflows/folio-sync.yml`
  runs on `repository_dispatch` (type `folio-sync`) and `workflow_dispatch`,
  validates with `npm run check && npm run build`, and opens a pull request
  from `chore/sync-folio-design` to `master`. It never merges or deploys. The
  dispatch tag is passed through an environment variable and explicitly quoted;
  `peter-evans/create-pull-request@v7` opens the PR only after checks pass.
- Check `git status --short --branch` before editing and never revert or
  overwrite unrelated user changes. Leave changes unstaged unless the user asks
  otherwise. Agents do not commit, push, tag or rewrite history on their own.
