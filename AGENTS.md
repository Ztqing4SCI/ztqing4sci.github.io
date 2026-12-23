# AGENTS.md

Hard constraints for coding agents in this repository. Read the relevant files first; user
requests override these rules, so note any difference in the handoff.

## Design System

- Follow `folio-design` v1.1.1 and the shared implementation in `shared/`. User instructions override
  defaults; never use a refactor to change unrelated visual layers or container styles.
- Use native HTML, CSS, JavaScript, inline SVG and local assets only. No external frameworks, icon
  libraries, font services, CDNs or remote scripts (Bulma, FontAwesome, jQuery, Google Fonts).
- Reuse variables from `shared/tokens.css` and components from `shared/base.css`. Paper styles live
  in `shared/paper.css`; paper figures live in the paper directory's `static/images/`.
- Preserve existing theme and lightbox behavior, and keep pages and figures readable without
  JavaScript. Do not rewrite unrelated files, reformat untouched code or clean up unrequested content.

## Static Routes

- `/` (`index.html`) is the default English page; `/zh/` (`zh/index.html`) is an independent Chinese
  static page. There is no front-end I18N, copy dictionary, browser-language detection, redirect or
  language preference storage; the `/` ↔ `/zh/` switch is a static link that works without JavaScript.
- Each homepage is a complete document with its own `<title>`, description, canonical, `og:url`,
  `og:locale` and `hreflang` alternates (`en` → `/`, `zh-CN` → `/zh/`, `x-default` → `/`), plus its
  own static paper cards and copy. Keep both homepages in sync; nothing is swapped by script.
- A paper-card change edits both `index.html` and `zh/index.html` in the same change. English paths
  use `./`, Chinese paths `../`; Chinese cards keep venue, title and author names in English and
  translate only summaries, button labels and image alt text.
- `404.html` is a bilingual custom not-found page with `English Home` (`/`) and `中文主页` (`/zh/`)
  links and `noindex`. It loads `/shared/` styles and `theme.js` through root-absolute URLs so
  missing paths at any depth resolve them, and it never enters the sitemap.

## Deployment and Paper Directories

- Do not create, edit or commit `_site/`. `.github/workflows/static.yml` rebuilds it from scratch on
  each deployment, triggered by pushes to `master` or manual dispatch.
- The artifact contains only root-level `index.html`, `404.html`, `.nojekyll`, `robots.txt` and
  `sitemap.xml`; everything under `shared/`; and every root-level non-hidden directory with an
  `index.html`, except `shared` and `_site`. This includes `zh/` and each paper directory.
- `README.md`, `AGENTS.md`, `LICENSE`, `.github/`, `.gitignore`, `.agents/`, `_site/` and
  `shared/shared` must never appear in the artifact. Hidden directories and directories without
  `index.html` are never copied. The workflow fails before publishing when a required source or
  output is missing, no public page directory exists, or a forbidden path appears.
- Each paper is a root-level `<venue><year>-<name>/` directory with an `index.html`; images go in
  `static/images/`. The workflow has no paper list and verifies every discovered `index.html`
  reaches `_site/`.
- `sitemap.xml` lists only real, reachable pages: `/`, `/zh/` and each existing paper page, with
  `en`, `zh-CN` and `x-default` alternates on the homepages. `404.html` is never listed; adding a
  paper updates it in the same change.

## Shared Asset Versions

- Every real `href` or `src` reference to `shared/*.css` or `shared/*.js` must carry `?v=X.Y.Z`, and
  every page must use the exact same version. Read the current value from `index.html`; docs state
  the rule, not a literal version.
- When any file under `shared/` changes, increment the version in the same change in every HTML
  page: `index.html`, `zh/index.html`, `404.html` and all `*/index.html` pages (including
  `icassp2026-prism/index.html`). New paper pages copied from the template use that version.
- Homepages and paper pages use relative shared paths (`./shared/...` or `../shared/...`); `404.html`
  uses root-absolute `/shared/...`. Template comments and example paths omit the query string.

## Local Preview and Checks

Preview from the repository root with `python3 -m http.server 8000`, then open `/`, `/zh/`,
`/icassp2026-prism/` and `/404.html`. Run the checks that cover the change before handoff:

```bash
# XML validity
xmllint --noout sitemap.xml

# Real shared CSS/JS references in index.html, 404.html and all */index.html
# must use one valid ?v=X.Y.Z; HTML comments are ignored.
python3 - <<'PY'
import glob, re
from html.parser import HTMLParser
from urllib.parse import parse_qs, urlsplit

SHARED = re.compile(r"^(?:(?:\.{1,2})?/)*shared/[^/]+\.(?:css|js)$")
VERSION = re.compile(r"^[0-9]+\.[0-9]+\.[0-9]+$")

class Refs(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True); self.refs = []
    def handle_starttag(self, tag, attrs):
        self.refs += [v for k, v in attrs if k in ("href", "src") and v]
    handle_startendtag = handle_starttag

pages = ["index.html", "404.html", *sorted(glob.glob("*/index.html"))]
seen, problems = {}, []
for page in pages:
    try:
        parser = Refs(); parser.feed(open(page, encoding="utf-8").read())
    except OSError as error:
        problems.append(f"{page}: {error}"); continue
    matched = 0
    for raw in parser.refs:
        url = urlsplit(raw)
        if not SHARED.match(url.path): continue
        matched += 1
        values = parse_qs(url.query).get("v", [])
        if len(values) == 1 and VERSION.match(values[0]):
            seen.setdefault(values[0], []).append(f"{page}: {raw}"); continue
        problems.append(f"{page}: bad or missing ?v=X.Y.Z on {raw}")
    if not matched: problems.append(f"{page}: no shared CSS/JS reference")
if len(seen) > 1:
    problems.append("Shared versions differ: " + ", ".join(f"?v={v}" for v in sorted(seen)))
if problems: raise SystemExit("\n".join(problems))
version = next(iter(seen))
print(f"OK: {len(seen[version])} shared CSS/JS references in {len(pages)} pages use ?v={version}.")
PY

# Working tree cleanliness
git diff --check
git status --short
```

- After workflow changes, run its Build shell in a temporary copy or the repo root; verify required
  outputs exist and forbidden paths are absent, then remove `_site/` and fixtures.
- After page changes, check `/`, `/zh/`, the paper page and `/404.html` in a browser across both
  themes and narrow widths for console errors and asset versions.

## Version Control and Handoff

- Without explicit approval, do not commit, push, tag or rewrite history. Leave changes in the tree.
- Do not delete or overwrite existing user changes. Report changed files, the exact commands run and
  their actual results; evidence, not "verified".

## Documentation Map

| File | Contents |
| --- | --- |
| `README.md` | Site overview, routes, layout, design, adding a paper, preview |
| `.github/workflows/static.yml` | Allowlisted `_site/` build and Pages deployment |
| `shared/` | Tokens, base and paper styles, theme and lightbox scripts |
| `sitemap.xml` | Public page URLs and homepage `hreflang` alternates |
