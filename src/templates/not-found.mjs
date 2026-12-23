/**
 * Single-file bilingual 404 document renderer.
 *
 * GitHub Pages serves dist/404.html for unknown paths. The page has no
 * canonical, hreflang alternates or social metadata (it is noindex), uses
 * only root-absolute assets so it works under any missing path, and loads
 * only theme.js so the theme button stays functional. Every visible string
 * comes from ui.en / ui.zh (plus the literal status code 404); the header is
 * the minimal variant: brand only and a single theme button, no language link
 * and no external links. The footer reuses the English shared footer.
 * A missing page is never listed in the sitemap.
 */
import { escapeHtml } from './html.mjs';
import { FAVICON_DATA_URI } from './icons.mjs';
import { renderThemeToggle, renderFooter, assetUrl } from './chrome.mjs';

/** Site-specific layout and Folio overrides follow the managed stylesheets. */
const NOT_FOUND_STYLE = `  <style>
    /* 404-only layout. Colour, radius, typography, buttons, header and footer
       come from base.css. */
    body {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    .site-header,
    .site-footer {
      flex: none;
    }

    .not-found {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      /* Same measure as .container, repeated here because this main only
         carries the .not-found hook (the shared container class is not used). */
      width: min(100% - 3rem, var(--layout-width));
      margin-inline: auto;
      padding-top: clamp(3rem, 10vw, 6rem);
      padding-bottom: clamp(3rem, 10vw, 6rem);
      text-align: center;
    }

    @media (max-width: 600px) {
      .not-found {
        width: calc(100% - 2rem);
      }
    }

    .not-found__code {
      color: var(--accent);
      font-family: var(--font-mono);
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.4;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .not-found__title {
      margin-top: 0.75rem;
      color: var(--text);
      font-size: clamp(1.75rem, 4vw, 2.25rem);
      font-weight: 600;
      line-height: 1.2;
      letter-spacing: -0.02em;
      text-wrap: balance;
    }

    .not-found__title-zh {
      margin-top: 0.375rem;
      color: var(--text);
      font-size: clamp(1.25rem, 3vw, 1.5rem);
      font-weight: 600;
      line-height: 1.35;
      letter-spacing: -0.01em;
    }

    .not-found__message {
      max-width: 28rem;
      margin-top: 0.875rem;
      color: var(--text-body);
      font-size: 1rem;
      line-height: 1.7;
      text-wrap: balance;
    }

    .not-found__message + .not-found__message {
      margin-top: 0.25rem;
    }

    .not-found__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.625rem;
      margin-top: 1.5rem;
    }
  </style>`;

/**
 * Render the complete 404 HTML document.
 *
 * @param {{data: object, bootScript: string, assetVersions: Record<string, string>}} context
 *   `data` is the validated data map (reads data.site); `bootScript` is the
 *   raw inline theme boot script from src/js/vendor/theme-boot.js; `assetVersions`
 *   maps each built CSS/JS path to its content hash.
 * @returns {string} Full HTML document starting with <!DOCTYPE html>.
 */
export function renderNotFound({ data, bootScript, assetVersions }) {
  if (!data || typeof data !== 'object' || !data.site) throw new Error('renderNotFound requires validated data');
  const site = data.site;
  const { ui } = site;
  if (!ui || !ui.en || !ui.zh) {
    throw new Error('renderNotFound requires bilingual ui maps');
  }
  if (typeof bootScript !== 'string' || bootScript.trim() === '') {
    throw new Error('renderNotFound requires the inline theme boot script');
  }

  const en = ui.en;
  const zh = ui.zh;
  const boot = bootScript.replace(/\s+$/, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <!-- Declared before the boot script and every stylesheet so the browser can colour the address bar on the first frame. -->
  <meta name="theme-color" content="#FFFFFF">

  <!-- Zero-FOUC theme boot: synchronous, before any CSS. Keep parsing rules in sync with /assets/js/theme.js. -->
  <script>
${boot}
  </script>

  <title>${escapeHtml(en.not_found_document_title)}</title>
  <meta name="description" content="${escapeHtml(en.not_found_text)}">
  <meta name="robots" content="noindex">

  <!-- Inline brand favicon (same data URI as the homepage); no network request. -->
  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">

  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/tokens.css'))}">
  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/base.css'))}">
  <link rel="stylesheet" href="${escapeHtml(assetUrl(assetVersions, 'assets/css/site-compat.css'))}">

  <noscript><style>.theme-toggle{display:none !important}</style></noscript>

  <script defer src="${escapeHtml(assetUrl(assetVersions, 'assets/js/theme.js'))}"></script>
  <script defer src="${escapeHtml(assetUrl(assetVersions, 'assets/js/foliocompat.js'))}"></script>

${NOT_FOUND_STYLE}
</head>

<body id="top">
  <a class="skip-link" href="#main">${escapeHtml(en.skip_link)}</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand brand--home" href="/">
        <span class="brand-mark" aria-hidden="true">${escapeHtml(site.brand_letter)}</span>
        <span class="brand-name">${escapeHtml(site.org_name)}</span>
      </a>

      <div class="header-tools">
        <!-- One icon button: system → light → dark → system. theme.js updates the icon, title and aria-label. -->
        ${renderThemeToggle(en)}
      </div>
    </div>
  </header>

  <main id="main" class="not-found">
    <p class="not-found__code">404</p>
    <h1 class="not-found__title" lang="en">${escapeHtml(en.not_found_title)}</h1>
    <p class="not-found__title-zh" lang="zh-CN">${escapeHtml(zh.not_found_title)}</p>
    <p class="not-found__message" lang="en">${escapeHtml(en.not_found_text)}</p>
    <p class="not-found__message" lang="zh-CN">${escapeHtml(zh.not_found_text)}</p>
    <div class="not-found__actions">
      <a class="btn btn-primary" href="/" lang="en" hreflang="en">${escapeHtml(en.not_found_home_en)}</a>
      <a class="btn btn-secondary" href="/zh/" lang="zh-CN" hreflang="zh-CN">${escapeHtml(zh.not_found_home_zh)}</a>
    </div>
  </main>

${renderFooter({ lang: 'en', data })}
</body>
</html>
`;
}
