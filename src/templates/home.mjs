/**
 * Homepage document renderer: one complete static HTML document per language,
 * driven entirely by validated data/site.yml and data/papers.yml. Every
 * visible string comes from the data files; every data value is escaped.
 * Stylesheets arrive in Folio order via renderHead: tokens, base, card-row,
 * then the organisation-specific overrides. The shared theme storage segment
 * runs synchronously before the deferred vendor controller. Pure functions;
 * no I/O, no time or randomness.
 */
import { escapeHtml } from './html.mjs';
import { icon } from './icons.mjs';
import { LANG_CONFIG, renderHead, renderHeader, renderFooter, renderToTop } from './chrome.mjs';

/**
 * Normalize an author entry for the owner-highlight comparison: trim outer
 * whitespace, then remove every trailing "*" marker and trim again. The
 * displayed author string is never changed.
 *
 * @param {unknown} value Author entry as written in data/papers.yml.
 * @returns {string}
 */
export function normalizeAuthorName(value) {
  return String(value).trim().replace(/\*+$/, '').trim();
}

/**
 * Whether an author entry denotes one of the configured owners. Exact,
 * case-sensitive comparison against owner_names, independent of page language.
 *
 * @param {unknown} author Author entry.
 * @param {string[]} ownerNames Validated site.owner_names list.
 * @returns {boolean}
 */
export function isOwnerAuthor(author, ownerNames) {
  if (!Array.isArray(ownerNames)) return false;
  return ownerNames.includes(normalizeAuthorName(author));
}

/** An https link opens in a new tab; a site route stays in the same tab. */
function isExternal(href) {
  return href.startsWith('https://');
}

function externalAttrs(href) {
  return isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
}

function actionIcon(href) {
  return icon(isExternal(href) ? 'external' : 'arrow-right');
}

/**
 * Render one author span. Owner entries wrap the name in <strong> while any
 * trailing "*" markers stay visible after </strong>, still inside the span.
 */
function renderAuthor(author, ownerNames) {
  const trimmed = String(author).trim();
  const starMatch = /(\*+)$/.exec(trimmed);
  const trailing = starMatch ? starMatch[1] : '';
  const name = trailing ? trimmed.slice(0, -trailing.length).trimEnd() : trimmed;
  if (!ownerNames.includes(name)) {
    return `<span class="author">${escapeHtml(trimmed)}</span>`;
  }
  return `<span class="author"><strong>${escapeHtml(name)}</strong>${escapeHtml(trailing)}</span>`;
}

/**
 * Render one horizontal paper card. The first card's image gets
 * fetchpriority="high"; every later card loads lazily.
 */
function renderPaperCard({ lang, ui, site, paper, index }) {
  const zh = lang === 'zh';
  const langAttr = zh ? ' lang="en"' : '';
  const first = index === 0;
  const imageAlt = zh ? paper.image.alt_zh : paper.image.alt_en;
  const summary = zh ? paper.summary_zh : paper.summary_en;
  const authors = paper.authors.map((author) => renderAuthor(author, site.owner_names)).join(', ');
  const loading = first ? 'fetchpriority="high"' : 'loading="lazy"';
  const actions = paper.actions.map((action) => `                <a class="btn btn-${escapeHtml(action.variant)}" href="${escapeHtml(action.href)}"${externalAttrs(action.href)}>
                  <span>${escapeHtml(ui[`action_${action.kind}`])}</span>
                  ${actionIcon(action.href)}
                </a>`).join('\n');

  return `          <article class="paper-card">
            <div class="paper-card__media">
              <a class="paper-card__media-link" href="${escapeHtml(paper.links.image)}"${externalAttrs(paper.links.image)}>
                <figure class="figure-frame">
                  <img
                    src="${escapeHtml(paper.image.src)}"
                    width="${escapeHtml(paper.image.width)}"
                    height="${escapeHtml(paper.image.height)}"
                    decoding="async"
                    ${loading}
                    alt="${escapeHtml(imageAlt)}">
                </figure>
              </a>
            </div>

            <div class="paper-card__body">
              <span class="paper-venue"${langAttr}>${escapeHtml(paper.venue)}</span>
              <h2 class="paper-card__title"${langAttr}><a href="${escapeHtml(paper.links.title)}"${externalAttrs(paper.links.title)}>${escapeHtml(paper.title)}</a></h2>
              <p class="paper-card__authors"${langAttr}>${authors}</p>
              <p class="paper-card__summary">${escapeHtml(summary)}</p>

              <div class="paper-card__actions">
${actions}
              </div>
            </div>
          </article>`;
}

/**
 * Render a complete homepage document for one language.
 *
 * @param {{lang: 'en'|'zh', data: object, bootScript: string, assetVersions: Record<string, string>}} context
 * @returns {string} Full HTML document starting with <!DOCTYPE html>.
 */
export function renderHome({ lang, data, bootScript, assetVersions }) {
  const config = LANG_CONFIG[lang];
  if (!config) throw new Error(`Unknown language: ${lang}`);
  if (!data || typeof data !== 'object' || !data.site) throw new Error('renderHome requires validated data');
  const site = data.site;
  const ui = site.ui[lang];
  const papers = Array.isArray(data.papers) ? data.papers : [];
  const cards = papers.map((paper, index) => renderPaperCard({ lang, ui, site, paper, index })).join('\n');

  return `<!DOCTYPE html>
<html lang="${config.htmlLang}">
<head>
${renderHead({ lang, data, bootScript, assetVersions })}
</head>

<body id="top">
  <a class="skip-link" href="#main">${escapeHtml(ui.skip_link)}</a>

${renderHeader({ lang, data })}

  <main id="main">
    <div class="container">
      <header class="page-intro">
        <h1 class="page-intro__title">${escapeHtml(ui.page_title)}</h1>
        <p class="page-intro__subtitle">${escapeHtml(site.tagline[lang])}</p>
      </header>
      <section class="publications" aria-label="${escapeHtml(ui.page_title)}">
        <div class="paper-list">
${cards}
        </div>
      </section>
    </div>
  </main>

${renderFooter({ lang, data })}

${renderToTop(ui)}
</body>
</html>
`;
}
