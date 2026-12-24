/**
 * Document chrome: <head>, sticky site header, minimal footer, the shared
 * theme toggle, the root-absolute content-versioned asset URL builder and the
 * localized personal-homepage URL. Pure functions of (lang, data, ...); no I/O.
 */
import { escapeHtml } from './html.mjs';
import { icon, brandMarkSvg, FAVICON_DATA_URI } from './icons.mjs';

/** Per-language route and metadata facts. The two pages are static routes. */
export const LANG_CONFIG = Object.freeze({
  en: Object.freeze({ htmlLang: 'en', path: '/', ogLocale: 'en_US', switchTo: 'zh' }),
  zh: Object.freeze({ htmlLang: 'zh-CN', path: '/zh/', ogLocale: 'zh_CN', switchTo: 'en' }),
});

/** Attributes for an external link: opens a new tab without a window.opener leak. */
const EXTERNAL_ATTRS = ' target="_blank" rel="noopener noreferrer"';

/**
 * Localized URL of the personal homepage. `site.links.homepage` always ends
 * with "/" (enforced by the validator); the Chinese thread appends "zh/".
 *
 * @param {string} homepage Validated links.homepage value.
 * @param {'en'|'zh'} lang Page language.
 * @returns {string}
 */
export function localizedHomepage(homepage, lang) {
  if (lang === 'zh') {
    if (!homepage.endsWith('/')) throw new Error(`localizedHomepage requires a trailing slash: ${homepage}`);
    return `${homepage}zh/`;
  }
  return homepage;
}

/** A built CSS/JS URL must carry an 8-hex-digit content version. */
const ASSET_VERSION_PATTERN = /^[0-9a-f]{8}$/;

/**
 * Build the root-absolute URL of a built CSS/JS asset with its content
 * version: `/assets/css/tokens.css?v=1a2b3c4d`. Throws when the caller forgot
 * to pass the version for this asset, so an unversioned reference can never
 * be rendered silently.
 *
 * @param {Record<string, string>} assetVersions Output-relative path -> hash.
 * @param {string} assetPath Output-relative path, e.g. `assets/css/tokens.css`.
 * @returns {string}
 */
export function assetUrl(assetVersions, assetPath) {
  const version = assetVersions && Object.prototype.hasOwnProperty.call(assetVersions, assetPath)
    ? assetVersions[assetPath]
    : undefined;
  if (typeof version !== 'string' || !ASSET_VERSION_PATTERN.test(version)) {
    throw new Error(`missing or invalid asset version for /${assetPath}`);
  }
  return `/${assetPath}?v=${version}`;
}

/**
 * Render the single three-state theme toggle button. Labels come from the
 * ui map and are read by src/js/vendor/theme.js (and the site compatibility
 * adapter) through data-label-*.
 *
 * @param {Record<string, string>} ui The ui.en or ui.zh map.
 * @returns {string}
 */
export function renderThemeToggle(ui) {
  return `<button type="button" class="theme-toggle" data-theme-toggle data-theme-preference="system" data-label-system="${escapeHtml(ui.theme_system)}" data-label-light="${escapeHtml(ui.theme_light)}" data-label-dark="${escapeHtml(ui.theme_dark)}" title="${escapeHtml(ui.theme_system)}" aria-label="${escapeHtml(ui.theme_system)}">
          ${icon('monitor', ' data-theme-icon="system"')}
          ${icon('sun', ' data-theme-icon="light" hidden')}
          ${icon('moon', ' data-theme-icon="dark" hidden')}
        </button>`;
}

/**
 * Conservative same-origin page prefetch markup, used at the end of the head
 * on both homepages and on free paper pages. Never include it in 404.
 * Asset, image and PDF URLs and explicit download links are excluded. Keep
 * this literal, single policy aligned with the PRISM source; it is inert data
 * until the browser parses the document, after the boot script.
 *
 * @returns {string}
 */
export function renderSpeculationRules() {
  return [
    '  <script type="speculationrules">',
    '{',
    '  "prefetch": [',
    '    {',
    '      "where": {',
    '        "and": [',
    '          { "href_matches": "/*" },',
    '          { "not": { "href_matches": "/assets/*" } },',
    '          { "not": { "href_matches": "/images/*" } },',
    '          { "not": { "href_matches": "/*.pdf" } },',
    '          { "not": { "selector_matches": "[download]" } }',
    '        ]',
    '      },',
    '      "eagerness": "moderate"',
    '    }',
    '  ]',
    '}',
    '</script>',
  ].join('\n');
}

/**
 * Render the homepage back-to-top button. Its visibility and click behaviour
 * belong to the shared to-top.js; its localized labels come from the UI map.
 *
 * @param {Record<string, string>} ui The ui.en or ui.zh map.
 * @returns {string}
 */
export function renderToTop(ui) {
  return `<button type="button" class="to-top" data-to-top aria-label="${escapeHtml(ui.back_to_top)}" title="${escapeHtml(ui.back_to_top)}">${icon('arrow-up')}</button>`;
}

/**
 * Render everything that lives inside <head> for a homepage document.
 * Order is a hard contract: charset -> viewport -> theme-color -> synchronous
 * theme boot script -> metadata -> icons -> stylesheets -> noscript ->
 * preference-mirror script, then the deferred theme controller, to-top and
 * language switcher, then conservative same-origin page prefetch rules.
 * PRISM keeps the identical policy at the end of its head. The mirror aligns
 * the stored keys before the single controller first reads them.
 * The site read-only Ztqing4SciTheme exposes the vendor's real preference
 * methods. Its legacy change event is a window listener forwarding the vendor
 * detail, not another state.
 * Zero-FOUC needs the boot script before any CSS.
 *
 * @param {{lang: 'en'|'zh', data: object, bootScript: string, assetVersions: Record<string, string>}} context
 * @returns {string}
 */
export function renderHead({ lang, data, bootScript, assetVersions }) {
  const config = LANG_CONFIG[lang];
  if (!config) throw new Error(`Unknown language: ${lang}`);
  if (typeof bootScript !== 'string' || bootScript.trim() === '') {
    throw new Error('renderHead requires the inline theme boot script');
  }

  const site = data.site;
  const meta = site.meta[lang];
  const alternateLocale = LANG_CONFIG[config.switchTo].ogLocale;
  const siteUrl = site.site_url;
  const canonical = siteUrl + config.path;
  const enUrl = `${siteUrl}/`;
  const zhUrl = `${siteUrl}/zh/`;
  const imageUrl = siteUrl + site.og.image;
  const boot = bootScript.replace(/\s+$/, '');

  return [
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <!-- Declared before the boot script and every stylesheet so the browser can colour the address bar on the first frame. -->',
    '  <meta name="theme-color" content="#FFFFFF">',
    '',
    '  <!-- Zero-FOUC theme boot: synchronous, before any CSS. Keep parsing rules in sync with /assets/js/theme.js. -->',
    '  <script>',
    boot,
    '  </script>',
    '',
    `  <title>${escapeHtml(meta.title)}</title>`,
    `  <meta name="description" content="${escapeHtml(meta.description)}">`,
    `  <link rel="canonical" href="${escapeHtml(canonical)}">`,
    `  <link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}">`,
    `  <link rel="alternate" hreflang="zh-CN" href="${escapeHtml(zhUrl)}">`,
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(enUrl)}">`,
    '',
    '  <meta property="og:type" content="website">',
    `  <meta property="og:site_name" content="${escapeHtml(site.org_name)}">`,
    `  <meta property="og:locale" content="${escapeHtml(config.ogLocale)}">`,
    `  <meta property="og:locale:alternate" content="${escapeHtml(alternateLocale)}">`,
    `  <meta property="og:title" content="${escapeHtml(meta.title)}">`,
    `  <meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `  <meta property="og:url" content="${escapeHtml(canonical)}">`,
    `  <meta property="og:image" content="${escapeHtml(imageUrl)}">`,
    `  <meta property="og:image:width" content="${escapeHtml(site.og.image_width)}">`,
    `  <meta property="og:image:height" content="${escapeHtml(site.og.image_height)}">`,
    '  <meta name="twitter:card" content="summary_large_image">',
    `  <meta name="twitter:title" content="${escapeHtml(meta.title)}">`,
    `  <meta name="twitter:description" content="${escapeHtml(meta.description)}">`,
    `  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">`,
    '',
    '  <!-- Inline brand favicon (adaptive solid Z. seal); data URI only, no network request. -->',
    `  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">`,
    '',
    `  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/tokens.css'))}">`,
    `  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/base.css'))}">`,
    `  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/card-row.css'))}">`,
    `  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/site-compat.css'))}">`,
    '',
    '  <noscript><style>.theme-toggle{display:none !important}</style></noscript>',
    '',
    `  <script src="${escapeHtml(assetUrl(assetVersions, 'assets/js/foliocompat.js'))}"></script>`,
    `  <script defer src="${escapeHtml(assetUrl(assetVersions, 'assets/js/theme.js'))}"></script>`,
    `  <script defer src="${escapeHtml(assetUrl(assetVersions, 'assets/js/to-top.js'))}"></script>`,
    `  <script defer src="${escapeHtml(assetUrl(assetVersions, 'assets/js/language.js'))}"></script>`,
    renderSpeculationRules(),
  ].join('\n');
}

/**
 * Render the sticky site header: brand + two lightweight external links on
 * the left, one language link and one theme button on the right. The brand
 * links back to the current language's home anchor; the external links use
 * ui labels only and keep icons inline.
 *
 * @param {{lang: 'en'|'zh', data: object}} context
 * @returns {string}
 */
export function renderHeader({ lang, data }) {
  const config = LANG_CONFIG[lang];
  if (!config) throw new Error(`Unknown language: ${lang}`);
  const site = data.site;
  const ui = site.ui[lang];
  const target = LANG_CONFIG[config.switchTo];
  const homepage = localizedHomepage(site.links.homepage, lang);

  return `  <header class="site-header">
    <div class="container header-inner">
      <div class="header-left">
        <a class="brand brand--home" href="${escapeHtml(config.path)}#top">
          <span class="brand-mark" aria-hidden="true">${brandMarkSvg()}</span>
          <span class="brand-name">${escapeHtml(site.org_name)}</span>
        </a>
        <nav class="header-links" aria-label="${escapeHtml(ui.header_links_label)}">
          <a href="${escapeHtml(site.links.github)}"${EXTERNAL_ATTRS}>${escapeHtml(ui.link_github)}${icon('external')}</a>
          <a href="${escapeHtml(homepage)}"${EXTERNAL_ATTRS}>${escapeHtml(ui.link_homepage)}${icon('external')}</a>
        </nav>
      </div>
      <div class="header-tools">
        <a class="lang-toggle" href="${escapeHtml(target.path)}" hreflang="${escapeHtml(target.htmlLang)}" lang="${escapeHtml(target.htmlLang)}" data-lang-toggle data-target-base="${escapeHtml(target.path)}" title="${escapeHtml(ui.lang_switch_label)}" aria-label="${escapeHtml(ui.lang_switch_label)}">${escapeHtml(ui.lang_switch_text)}</a>
        ${renderThemeToggle(ui)}
      </div>
    </div>
  </header>`;
}

/**
 * Render the minimal shared footer: copyright on the left, two external links
 * (GitHub and Homepage / 个人主页) on the right. The links keep their icons;
 * the personal homepage follows the page language via localizedHomepage().
 *
 * @param {{lang: 'en'|'zh', data: object}} context
 * @returns {string}
 */
export function renderFooter({ lang, data }) {
  const config = LANG_CONFIG[lang];
  if (!config) throw new Error(`Unknown language: ${lang}`);
  const site = data.site;
  const ui = site.ui[lang];
  const homepage = localizedHomepage(site.links.homepage, lang);
  return `  <footer class="site-footer">
    <div class="container footer-inner">
      <p class="footer-copy">${escapeHtml(ui.copyright)}</p>
      <nav class="footer-links" aria-label="${escapeHtml(ui.footer_nav_label)}">
        <a href="${escapeHtml(site.links.github)}"${EXTERNAL_ATTRS}>${escapeHtml(ui.link_github)}${icon('external')}</a>
        <a href="${escapeHtml(homepage)}"${EXTERNAL_ATTRS}>${escapeHtml(ui.link_homepage)}${icon('external')}</a>
      </nav>
    </div>
  </footer>`;
}
