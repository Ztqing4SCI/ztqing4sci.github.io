# Ztqing4Sci

Open research in computer vision and artificial intelligence — papers, code, and
resources. The site is published with GitHub Pages at
<https://ztqing4sci.github.io>.

It is a pure Node static build: content lives in `data/*.yml`, pure ESM
templates render complete static HTML (both homepages and a bilingual 404
page), and every page stays readable without JavaScript. The only runtime
dependency is `js-yaml`, pinned by `package-lock.json`.

- Content editing guide (Chinese): [CONTENT.md](./CONTENT.md)
- Hard rules for coding agents: [AGENTS.md](./AGENTS.md)

## Routes

| URL | Source | Notes |
| --- | --- | --- |
| `/` | `data/site.yml` + `data/papers.yml` via `src/templates/home.mjs` | English homepage: compact intro, paper cards, GitHub / Homepage links. |
| `/zh/` | same data, rendered as an independent static page | Chinese homepage; venue, title and authors stay in English, summaries and buttons are Chinese. |
| `/icassp2026-prism/` | `papers/icassp2026-prism/index.html` | Free-form PRISM project page; the build injects the theme boot script and versions its `/assets/...` references. |
| `/404.html` | `src/templates/not-found.mjs` | Bilingual `noindex` page with root-absolute assets; never listed in the sitemap. |

## Quick Start

Requirements: Node.js 20 or newer and npm.

```bash
npm ci                 # install the pinned dependency from package-lock.json
npm run check          # validate data/site.yml and data/papers.yml
npm run build          # validate, render everything in memory, then replace dist/
npm test               # node:test regressions; temporary builds never replace dist/
npm run sync-folio     # refresh the vendored folio-design assets from folio.json
```

`npm run build` exits non-zero and leaves `dist/` untouched (byte-for-byte, not
created or cleared) when validation, a paper-page rewrite or rendering fails.
A successful build writes both homepages, `404.html`, every copied paper page
under `/<slug>/`, the ten CSS/JS assets under `/assets/...`, `sitemap.xml` and
`robots.txt`. Every built CSS/JS URL carries a content-derived
`?v=<hash>` — the first 8 hexadecimal digits of the SHA-256 of that file's
UTF-8 content — so a changed stylesheet or script gets a new URL and repeated
builds of unchanged sources are byte-identical. The build never emits
`theme-boot.js` as a separate asset; that script is inlined into each page
head.

Preview the built site locally with `dist/` as the site root:

```bash
python3 -m http.server 8000 --directory dist
# then open http://127.0.0.1:8000/, /zh/, /icassp2026-prism/ or /404.html
```

The preview server is only a convenience; the site itself has no Python
dependency.

The shared `folio-design` v1.2.4 stylesheets and scripts live under
`src/css/vendor/` and `src/js/vendor/` and must not be edited by hand.
`npm run sync-folio` downloads the nine files mapped in `folio.json` from
`Ztqing4Agents/Skills` at the pinned tag; it needs Node 20+ and network access,
with no extra dependency. `npm run sync-folio -- <tag>` syncs another tag and
writes it back to `folio.json`; omitting the tag or passing a blank argument
uses the recorded tag. Nothing is written unless every download succeeds. Run
`npm run check && npm run build` afterwards to refresh the content versions in
the site. The `folio-sync` workflow can do this from a dispatch and opens a
pull request from `chore/sync-folio-design` to `master` for review; it never
merges or deploys. The local request in the auto-created PR body is not applied
automatically, so an upgrade may still need local compatibility or review.

## Repository Layout

```text
.
├── data/
│   ├── site.yml                  # identity, links, SEO metadata, bilingual ui copy
│   └── papers.yml                # paper cards in display order
├── public/
│   └── images/papers/2026-ADMA-SPEAR.webp
├── papers/
│   └── icassp2026-prism/
│       ├── index.html            # free-form project page with one THEME_BOOT placeholder
│       └── static/images/{frame.webp,og-preview.jpg,question.webp,visual.webp}
├── src/
│   ├── css/
│   │   ├── vendor/{tokens,base,card-row,paper}.css  # synced, do not edit
│   │   └── site-compat.css       # established organisation presentation overrides
│   ├── js/
│   │   ├── vendor/{theme-boot,theme,to-top,lightbox,language}.js  # synced, do not edit
│   │   └── foliocompat.js        # theme storage and API bridge
│   └── templates/{html,icons,chrome,home,not-found}.mjs
├── test/                         # zero-dependency node:test regressions
├── scripts/
│   ├── lib/data.mjs              # loader, contracts, discovery, summary
│   ├── check-data.mjs            # npm run check
│   ├── build.mjs                 # npm run build
│   └── sync-folio.mjs            # npm run sync-folio
├── .github/workflows/
│   ├── pages.yml                 # only Pages deployment workflow
│   └── folio-sync.yml            # dispatched sync → checks → pull request
├── folio.json                    # pinned source, tag and nine file mappings
├── package.json / package-lock.json
├── CONTENT.md / AGENTS.md / README.md / LICENSE
└── dist/                         # generated by npm run build; ignored
```

Paper figures live once: the SPEAR card image is served from `/images/...`
(`public/images/...`), while the PRISM card points at its own page asset
`/icassp2026-prism/static/images/frame.webp`. PRISM images are never copied
into `public/`.

## Design

The visual system follows `folio-design` v1.2.4: Light / Dark / System themes,
neutral semantic tokens from `src/css/vendor/tokens.css`, restrained colour and
motion, and a single 960px chrome axis (`--layout-width`) shared by header,
homepage content and footer. Homepages load tokens → base → card-row, then the
local compatibility stylesheet. Paper pages keep their own 840px column
(`--paper-width`) and load tokens → base → paper → site-compat, with the synced
`to-top.js` and `lightbox.js` alongside the theme controller and its adapter.
All four pages share an inline solid Z. seal and a contrast-adaptive SVG
favicon. Paper headers use the solid seal with an organization / short-title
breadcrumb. Both homepages render the localized floating back-to-top button
after the footer; 404 stays a minimal page without it.
The managed base holds the chrome, left-aligned `.page-intro`, horizontal cards,
supporting figure styles, footer spacing and back-to-top offsets;
`site-compat.css` keeps the established 404 styling, Chinese title tracking and
narrow homepage brand names. The shared `to-top.js` measures the footer visible
in the viewport on scroll, resize and `pageshow`, then raises the floating
button by that height via `--to-top-lift`. Both the homepages and PRISM dock
the button above the footer without reserving extra footer padding, including
on mobile where managed `base.css` keeps the bottom-safe-area offset intact.
The paper template retains its narrow-screen link clearance.
The 404 loads only tokens, base,
the compatibility stylesheet and only the two theme scripts. The managed
native view transitions use opacity and respect reduced motion.

Both homepages are data-driven: card text, image dimensions and links come from
`data/papers.yml`, and every visible interface string (header links, buttons,
copyright, 404 copy, theme labels) lives in `data/site.yml` under `ui.en` /
`ui.zh`. Author names matching `owner_names` are wrapped in `<strong>` while
their trailing `*` stays visible; the Chinese page keeps venue, title and
author names in English (`lang="en"`).

The theme toggle cycles system → light → dark → system, follows OS changes live
in system mode and syncs across tabs. The synced controller uses
`localStorage['folio.theme']`. Before that deferred controller first runs,
the synchronous `foliocompat.js` head segment applies the stored preference
rule: a valid `ztqing4sci.theme` takes priority, otherwise a valid
`folio.theme`, then the default `system`. It mirrors the chosen value to both
keys before the controller reads it, so the controller remains the only state
owner. The guarded inline boot applies the same precedence to the first paint.
After initialisation, the controller owns theme changes from clicks, system
switches and tabs, and the adapter mirrors each resulting preference to the
legacy key. A same-page legacy-key storage event is mirrored first so the
controller's normal render and event handle it once. The original
`window.Ztqing4SciTheme`, `ztqing4sci:themechange`, `window.FolioTheme` and
`folio:themechange` contracts remain available. A synchronous inline boot script sets the theme before
any stylesheet. On paper pages without JavaScript the figures stay readable;
closing the lightbox still uses the native dialog's Escape behaviour.

Both homepages defer `language.js` after the theme controller and back-to-top
script. The normal `.lang-toggle` link carries `data-lang-toggle` and
`data-target-base`; supported browsers retain its `#hash` and restore a
one-time no-hash scroll position through `sessionStorage['folio.langScroll']`.
Language remains URL state with no preference in storage or redirects; the
404 and PRISM have no language toggle and do not load this script. Both
homepages and PRISM also end their head with one strict same-origin
`speculationrules` policy using moderate page prefetch, excluding assets,
images, PDFs and explicit downloads. The 404 carries neither the language
script nor the prefetch policy.

## Adding and Editing Content

Edit content only in `data/site.yml`, `data/papers.yml` and the referenced
images under `public/images/` or `papers/<slug>/static/images/`, then run
`npm run check && npm run build`. Recipes for both kinds of paper entries are
in [CONTENT.md](./CONTENT.md). Coding agents must also follow
[AGENTS.md](./AGENTS.md).

## Deploy

Pushing to `master` or manually running `.github/workflows/pages.yml` installs
dependencies with `npm ci` on Node 22, runs `npm run check` and `npm run build`,
uploads `dist/` and deploys it to GitHub Pages. In the repository settings,
**Settings → Pages → Build and deployment → Source** must be **GitHub Actions**.

## License

MIT — see [LICENSE](./LICENSE).
