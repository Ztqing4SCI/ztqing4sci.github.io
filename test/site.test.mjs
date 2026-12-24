import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';
import { UI_KEYS, loadAndValidate, discoverPaperSlugs, formatSummary } from '../scripts/lib/data.mjs';
import { FAVICON_DATA_URI, brandMarkSvg } from '../src/templates/icons.mjs';
import { renderHead, renderThemeToggle, renderToTop, renderSpeculationRules } from '../src/templates/chrome.mjs';
import { renderHome } from '../src/templates/home.mjs';
import { renderNotFound } from '../src/templates/not-found.mjs';
import { rewritePaperPage } from '../scripts/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Read real product assets. Assertions are source/structure contracts, not DOM rendering.
const read = (relative) => fs.readFile(path.join(root, relative), 'utf8');
const contains = (text, part, message = '') => assert.ok(text.includes(part), `${message}; missing ${part}`);
const excludes = (text, part, message = '') => assert.ok(!text.includes(part), `${message}; unexpected ${part}`);
const hasOnce = (text, part, message = '') => assert.equal(count(text, part), 1, `${message}: ${part}`);
const count = (text, part) => text.split(part).length - 1;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const prism = 'papers/icassp2026-prism/index.html';
const routes = ['index.html', 'zh/index.html', '404.html', 'icassp2026-prism/index.html'];
const registered = [
  ...['tokens', 'base', 'card-row', 'paper'].map((name) => `src/css/vendor/${name}.css`),
  'src/css/site-compat.css',
  ...['theme', 'to-top', 'lightbox', 'language'].map((name) => `src/js/vendor/${name}.js`),
  'src/js/foliocompat.js',
];
const expectedPath = 'M12 15h29v6.5L22.5 42H41v7H12v-6.5L29.5 22H12z';
const expectedSvg = `<svg class="brand-mark__svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="${expectedPath}" fill="currentColor"/><circle class="brand-mark__dot" cx="49" cy="45.5" r="5.5"/></svg>`;
const header = '  <header class="site-header">';
const paper = '  <main id="main" class="paper-main">';
const scriptAfterTitle = '      // ---------- BibTeX: copy exactly what the page displays ----------';
const article = '<h1 class="paper-title" id="paper-title">';
const paperBack = '<button type="button" class="to-top" id="to-top" aria-label="Back to top" title="Back to top">';

async function assets() {
  const entries = await Promise.all(registered.map(async (file) => {
    const content = await read(file);
    // Fingerprints match build.mjs. Keep the actual names separate from hashes.
    const digest = createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 8);
    const name = file.startsWith('src/css/')
      ? `assets/css/${path.posix.basename(file)}`
      : `assets/js/${path.posix.basename(file)}`;
    return [name, { content, fingerprint: digest }];
  }));
  return Object.fromEntries(entries);
}

// Template checks stay separate from explicit CLI builds. The build adds the
// legacy-key guard to each page's original, already-inlined vendor boot.
async function renderTemplates() {
  const { data, errors, warnings } = loadAndValidate(root);
  if (errors.length) throw new Error(`check-data: ${errors.join('\n')}`);
  const boot = await read('src/js/vendor/theme-boot.js');
  const fixed = await assets();
  const versions = Object.fromEntries(Object.entries(fixed).map(([key, { fingerprint }]) => [key, fingerprint]));
  const buildVersions = Object.fromEntries(Object.entries(fixed).map(([key, { fingerprint }]) => [key.replace('\\?', '?'), fingerprint]));
  const pages = {
    'index.html': renderHome({ lang: 'en', data, bootScript: boot, assetVersions: versions }),
    'zh/index.html': renderHome({ lang: 'zh', data, bootScript: boot, assetVersions: versions }),
    '404.html': renderNotFound({ data, bootScript: boot, assetVersions: versions }),
  };
  return { data, boot, fixed, versions: buildVersions, pages };
}

// Style rules in source order, tagged with their enclosing at-rule. Selectors
// with string escapes and descendant combinators stay intact.
function cssRules(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
  const parsed = [];
  let quote = null;
  let start = 0;
  let open = null;
  const nesting = [];
  for (let index = 0; index < clean.length; index += 1) {
    const token = clean[index];
    if (quote) { if (token === quote) quote = null; continue; }
    if (token === '\\') { index += 1; continue; }
    if (token === '"' || token === "'") { quote = token; continue; }
    if (token === ';' && nesting.length === 0) start = index + 1;
    if (token === '{') {
      const selector = clean.slice(start, index).trim();
      if (selector.startsWith('@media') || selector.startsWith('@supports')) nesting.push(selector);
      else open = { selector, context: [...nesting], start: index + 1 };
      start = index + 1;
    }
    if (token === '}') {
      if (open) parsed.push({ ...open, body: clean.slice(open.start, index).trim() });
      else nesting.pop();
      open = null;
      start = index + 1;
    }
  }
  return parsed;
}

// Read end tags and start tags back from a real document; comments and raw
// script/style text do not count as elements.
function documentTags(html) {
  const text = html.replace(/<(script|style)\b([^>]*)>/gi, '<!-- raw:$1:$2 -->').replace(/<\/(script|style)\s*>/gi, '<!-- /raw:$1 -->').replace(/<!--[\s\S]*?-->/g, (comment) => {
    const raw = /^<!-- raw:(script|style):(.*) -->$/.exec(comment);
    return raw ? `<${raw[1]}${raw[2]}></${raw[1]}>` : '';
  });
  return [...text.matchAll(/<\/?[a-z][a-z0-9:-]*\b[^>]*>/gi)].map(([tag]) => tag);
}

const startTags = (html, name) => documentTags(html).filter((tag) => tag.startsWith(`<${name} `));
const attribute = (tag, name) => new RegExp(`(?<![\\w:-])${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag)?.slice(1).find((value) => value !== undefined);
const cssAssetOrder = (links) => links.map((tag) => attribute(tag, 'href').split('/').at(-1).split('?')[0]);
const fixedVersion = (version) => `\\?v=${version}(?![a-f0-9])`;
const conservativePrefetch = `  <script type="speculationrules">
{
  "prefetch": [
    {
      "where": {
        "and": [
          { "href_matches": "/*" },
          { "not": { "href_matches": "/assets/*" } },
          { "not": { "href_matches": "/images/*" } },
          { "not": { "href_matches": "/*.pdf" } },
          { "not": { "selector_matches": "[download]" } }
        ]
      },
      "eagerness": "moderate"
    }
  ]
}
</script>`;
const parsedPolicy = JSON.parse(conservativePrefetch.slice(conservativePrefetch.indexOf('{'), conservativePrefetch.lastIndexOf('</script>')).trim());
const exactPolicy = {
  prefetch: [{ where: { and: [
    { href_matches: '/*' },
    { not: { href_matches: '/assets/*' } },
    { not: { href_matches: '/images/*' } },
    { not: { href_matches: '/*.pdf' } },
    { not: { selector_matches: '[download]' } },
  ] }, eagerness: 'moderate' }],
};
function expectPrefetchAtHeadEnd(html, route) {
  const marker = '<script type="speculationrules">';
  const tail = conservativePrefetch.slice(conservativePrefetch.indexOf(marker));
  const policy = JSON.parse(html.slice(html.indexOf(marker) + marker.length, html.indexOf('</script>', html.indexOf(marker))));
  assert.deepEqual(policy, exactPolicy, route);
  assert.equal(JSON.stringify(policy), JSON.stringify(parsedPolicy), `${route}: exact keys and prefetch condition order`);
  assert.equal(count(html, marker), 1, `${route}: one prefetch markup block`);
  assert.equal(html.slice(html.indexOf(marker), html.indexOf('</script>', html.indexOf(marker)) + '</script>'.length), tail, `${route}: literal block`);
  assert.equal(html.indexOf('</head>') > html.indexOf(marker) && html.indexOf(marker) > html.lastIndexOf('</script>', html.indexOf(marker)), true, `${route}: policy is the final parsed script before </head>`);
  assert.equal(html.indexOf('<script>\n') < html.indexOf(marker), true, `${route}: boot stays earlier`);
}
function expectStaticLanguageLink(html, route, lang) {
  const target = lang === 'en' ? '/zh/' : '/';
  const toggles = startTags(html, 'a').filter((tag) => attribute(tag, 'class') === 'lang-toggle');
  assert.equal(toggles.length, 1, `${route}: single literal language link`);
  const toggle = toggles[0];
  assert.equal(attribute(toggle, 'href'), target);
  assert.equal(attribute(toggle, 'hreflang'), lang === 'en' ? 'zh-CN' : 'en');
  assert.equal(attribute(toggle, 'lang'), lang === 'en' ? 'zh-CN' : 'en');
  assert.equal(toggle.match(/(?:^|\s)data-lang-toggle(?=\s|>)/g).length, 1, `${route}: boolean data-lang-toggle marker`);
  assert.equal(attribute(toggle, 'data-target-base'), target, `${route}: destination route base`);
  assert.equal(count(toggle, 'data-target-base'), 1);
  assert.ok(toggle.includes(`title="${attribute(toggle, 'title')}"`) && toggle.includes(`aria-label="${attribute(toggle, 'aria-label')}"`));
  const togglesActual = html.match(/<a\b[^>]*class="lang-toggle"[^>]*>[^<]*<\/a>/g);
  assert.equal(togglesActual.length, 1, `${route}: single actual language toggle`);
  assert.equal(startTags(togglesActual[0], 'a').length, 1, `${route}: one well-formed language toggle`);
  const label = lang === 'en' ? '中' : 'EN';
  assert.ok(togglesActual[0].includes(`>${label}</a>`), `${route}: natural-language switch label and closing anchor`);
}

function loadFromHtml(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  for (const tag of documentTags(head)) {
    if (tag === '<script>') {
      const start = html.indexOf(tag);
      const close = html.indexOf('</script>', start);
      assert.ok(close > start, 'inline boot has no closing tag');
      return html.slice(start, close + '</script>'.length);
    }
  }
  assert.fail('inline theme boot is missing');
}

// Execute the compatibility segment without exposing Node globals to the page.
// A fresh context keeps legacy-key reads independent between combinations.
function runBoot(script, { guardCode, legacy, shared, colorScheme = 'light' }) {
  const storage = new Map([['ztqing4sci.theme', legacy], ['folio.theme', shared]].filter(([key, value]) => value !== null && value !== undefined));
  const page = { localStorage: { getItem: (key) => storage.get(key) ?? null, removeItem: (key) => storage.delete(key), setItem: (key, value) => storage.set(key, value) }, matchMedia: () => ({ matches: colorScheme === 'dark' }) };
  Object.defineProperty(page, 'window', { value: page });
  page.addEventListener = () => {};
  const attributes = new Map();
  page.document = { documentElement: { style: {}, setAttribute: (name, value) => attributes.set(name, value) }, querySelector: () => ({ setAttribute: (name, value) => attributes.set(name, value) }) };
  // The code only accesses the page through window and DOM APIs, not Node globals.
  const context = vm.createContext({ window: page, document: page.document, localStorage: page.localStorage });
  vm.runInContext(guardCode, context);
  vm.runInContext(script, context);
  return { attributes, storage };
}

async function withTempRepo(t) {
  const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'ztqing4sci-test-')));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));
  // The build itself resolves its repository root relative to repository cwd.
  const tmp = path.join(tempRoot, 'repo');
  await fs.mkdir(tmp);
  for (const name of ['scripts', 'src', 'data', 'public', 'papers', 'package.json']) {
    await fs.cp(path.join(root, name), path.join(tmp, name), { recursive: true });
  }
  await fs.symlink(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith('NODE_TEST_')) delete env[key];
  return { tempRoot, tmp, env };
}

async function buildIn(tmp, env) {
  // Run the copied scripts with the disposable repository as cwd. Resolve the
  // temp directory before spawning, as a shell does, without touching sources.
  return await new Promise((resolve, reject) => {
    execFile(process.execPath, [path.join(tmp, 'scripts/build.mjs')], { cwd: tmp, env: { ...env, NODE_OPTIONS: '' }, encoding: 'utf8' }, (error, stdout, stderr) => {
      if (error && typeof error.code !== 'number') return reject(error);
      resolve({ exitCode: error?.code ?? 0, stdout, stderr });
    });
  });
}

async function snapshot(dir) {
  const files = {};
  const walk = async (relative = '') => {
    const names = await fs.readdir(path.join(dir, relative), { withFileTypes: true });
    for (const entry of names) {
      const next = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(next);
      else {
        const bytes = await fs.readFile(path.join(dir, next));
        files[next] = { size: bytes.length, sha256: sha256(bytes) };
      }
    }
  };
  await walk();
  return files;
}

describe('UI keys and bilingual copy', () => {
  test('exactly the 21 ordered UI_KEYS with back_to_top in both maps', async () => {
    const expected = [
      'skip_link', 'header_links_label', 'link_github', 'link_homepage',
      'lang_switch_text', 'lang_switch_label', 'theme_system', 'theme_light',
      'theme_dark', 'page_title', 'action_project', 'action_paper', 'action_code',
      'footer_nav_label', 'copyright', 'not_found_title', 'not_found_document_title',
      'not_found_text', 'not_found_home_en', 'not_found_home_zh', 'back_to_top',
    ];
    assert.equal(expected.length, 21);
    assert.deepEqual(Array.from(UI_KEYS), expected);
    const site = load(await read('data/site.yml'));
    assert.deepEqual(Array.from(Object.keys(site.ui.en)), expected);
    assert.deepEqual(Array.from(Object.keys(site.ui.zh)), expected);
    assert.equal(site.ui.en.back_to_top, 'Back to top');
    assert.equal(site.ui.zh.back_to_top, '回到顶部');
    const validated = loadAndValidate(root);
    assert.deepEqual(Array.from(validated.errors), []);
    assert.match(formatSummary(validated.data), /2 papers, 1 paper page.*2 highlighted authors/);
    for (const field of ['data/site.yml', 'AGENTS.md', 'CONTENT.md']) {
      assert.match(await read(field), /21 (?:keys|键)/, `${field} documents 21 UI keys`);
    }
  });
});

describe('Solid seal and adaptive favicon', () => {
  test('brandMarkSvg emits the exact user-provided SVG and unaffected path', () => {
    assert.equal(brandMarkSvg(), expectedSvg);
  });

  test('embedded favicon carries equal light/dark outline and dot geometry', () => {
    const prefix = 'data:image/svg+xml,';
    assert.ok(FAVICON_DATA_URI.startsWith(prefix));
    assert.doesNotMatch(FAVICON_DATA_URI, /[<>#\n]/, 'percent-encoded data URI is safe in an href');
    const svg = decodeURIComponent(FAVICON_DATA_URI.slice(prefix.length));
    assert.equal(svg.split(expectedPath).length - 1, 1, 'one path, shared by both schemes');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="64" height="64" viewBox="0 0 64 64"><style>rect\{fill:#18181B\}path\{fill:#FFFFFF\}circle\{fill:#A1A1AA\}@media \(prefers-color-scheme: dark\)\{rect\{fill:#F4F4F5\}path\{fill:#0B0C0F\}circle\{fill:#71717A\}\}<\/style>/);
    assert.ok(svg.endsWith(`<rect width="64" height="64" rx="14" fill="#18181B"/><path d="${expectedPath}" fill="#FFFFFF"/><circle cx="49" cy="45.5" r="5.5" fill="#A1A1AA"/></svg>`));
    assert.doesNotMatch(svg, /(?:href\s*=|url\s*\()/i, 'no external / embedded resource references');
    assert.equal(brandMarkSvg().match(/<path\b/)?.length, 1);
    assert.equal(brandMarkSvg().match(/<circle\b/)?.length, 1);
  });
});

describe('Generated and built HTML contracts', () => {
  test('all routes carry the same solid seal and identical self-contained favicon', async (t) => {
    const { tmp, env } = await withTempRepo(t);
    const built = await buildIn(tmp, env);
    assert.equal(built.exitCode, 0, built.stderr);
    const { fixed } = await renderTemplates();
    for (const route of routes) {
      const html = await fs.readFile(path.join(tmp, 'dist', route), 'utf8');
      hasOnce(html, expectedSvg, `${route}: brandMarkSvg only inside the seal`);
      contains(html, `<span class="brand-mark" aria-hidden="true">${expectedSvg}</span>`, `${route}: exact seal markup`);
      assert.equal(html.split('href="data:image/svg+xml,').length - 1, 1, `${route}: one inline favicon`);
      contains(html, `<link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">`, `${route}: favicon from shared data URI`);
      assert.doesNotMatch(html, /<!-- FAVICON_DATA_URI -->|rel="(?:shortcut icon|apple-touch-icon)"/, `${route}: favicon was replaced, no duplicate icon`);
      const refs = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((value) => value.startsWith('/assets/'));
      assert.ok(refs.length >= 5);
      for (const value of refs) {
        const [withoutHash] = value.split('#');
        const [output, version] = withoutHash.split('?v=');
      assert.equal(version, sha256(Buffer.from(fixed[output.slice(1)].content, 'utf8')).slice(0, 8), `${route}: ${output} fingerprint`);
        hasOnce(html, value, `${route}: each resource loaded once`);
      }
    }
  });

  test('homepage order, localized labels and exact back-to-top button', async (t) => {
    const { pages, versions, boot } = await renderTemplates();
    const { tmp, env } = await withTempRepo(t);
    const built = await buildIn(tmp, env);
    assert.equal(built.exitCode, 0, built.stderr);
    for (const [route, lang, label] of [['index.html', 'en', 'Back to top'], ['zh/index.html', 'zh', '回到顶部']]) {
      const html = await fs.readFile(path.join(tmp, 'dist', route), 'utf8');
      const control = `<button type="button" class="to-top" data-to-top aria-label="${label}" title="${label}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>`;
      const footerEnd = html.lastIndexOf('</footer>');
      const bodyEnd = html.lastIndexOf('</body>');
      assert.equal(html.slice(footerEnd + '</footer>'.length, bodyEnd).trim(), control, `${route}: floating control directly follows footer, inside body`);
      assert.ok(footerEnd > html.indexOf('<main'), 'footer follows the main content');
      assert.equal(startTags(html, 'button').filter((tag) => attribute(tag, 'class') === 'to-top').length, 1);
      assert.equal(startTags(html, 'html').length, 1);
      assert.match(html, new RegExp(`^<!DOCTYPE html>\\n<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">`));
      const links = startTags(html, 'link').filter((tag) => attribute(tag, 'rel') === 'stylesheet');
      assert.deepEqual(cssAssetOrder(links), ['tokens.css', 'base.css', 'card-row.css', 'site-compat.css'], route);
      const scripts = html.match(/<script [^>]+><\/script>/g);
      assert.equal(scripts.length, 4);
      const folio = `<script src="/assets/js/foliocompat.js?v=${versions['assets/js/foliocompat.js']}"></script>`;
      const theme = `<script defer src="/assets/js/theme.js?v=${versions['assets/js/theme.js']}"></script>`;
      const top = `<script defer src="/assets/js/to-top.js?v=${versions['assets/js/to-top.js']}"></script>`;
      const language = `<script defer src="/assets/js/language.js?v=${versions['assets/js/language.js']}"></script>`;
      assert.deepEqual(scripts, [folio, theme, top, language]);
      const expectedPrefetch = renderSpeculationRules();
      assert.equal(expectedPrefetch, conservativePrefetch);
      expectPrefetchAtHeadEnd(html, route);
      expectStaticLanguageLink(html, route, lang);
      assert.ok(html.indexOf(conservativePrefetch) > html.indexOf(language), `${route}: policy follows language.js`);
      const expectedBoot = `<script>\n${boot.trimEnd()}\n  </script>`;
      const bootBlock = loadFromHtml(pages[route]);
      assert.equal(bootBlock, expectedBoot);
      const bootEnd = html.indexOf(bootBlock) + bootBlock.length;
      assert.ok(html.indexOf('<link rel="stylesheet"') > bootEnd, `${route}: synchronous boot before styles`);
      assert.ok(html.indexOf('<script>') < bootEnd, `${route}: inline boot is parsed synchronously before any other script`);
      contains(html.slice(html.indexOf('<script>'), bootEnd), 'Ztqing4Sci: prefer the validated legacy key', `${route}: build guards the boot before it runs`);
    }
    const escaped = renderToTop({ back_to_top: 'Back "& <top>' });
    assert.equal(attribute(escaped, 'aria-label'), 'Back &quot;&amp; &lt;top&gt;');
    assert.equal(attribute(escaped, 'title'), 'Back &quot;&amp; &lt;top&gt;');
    assert.equal(startTags(escaped, 'svg').length, 1);
    assert.ok(escaped.endsWith('</button>'));
    assert.equal(startTags(escaped, 'button').length, 1);
  });

  test('404 keeps the minimized page and excludes the home-only back-to-top control and script', async (t) => {
    const { tmp, env } = await withTempRepo(t);
    const built = await buildIn(tmp, env);
    assert.equal(built.exitCode, 0, built.stderr);
    const { pages, data, boot, versions } = await renderTemplates();
    const html = pages['404.html'];
    const onDisk = await fs.readFile(path.join(tmp, 'dist/404.html'), 'utf8');
    for (const name of ['index.html', 'zh/index.html', 'icassp2026-prism/index.html']) {
      const built = await fs.readFile(path.join(tmp, 'dist', name), 'utf8');
      assert.equal(built.split('<title>').length, 2, `${name}: one document title`);
      const start = built.indexOf('<title>');
      const end = built.indexOf('</title>', start);
      const title = built.slice(start + '<title>'.length, end);
      if (name === 'icassp2026-prism/index.html') {
        assert.equal(title, 'PRISM: Propagating-Based Refined Semantic Features with Bipartite Matching for Visible-Infrared Group Re-Identification');
      } else {
        assert.equal(title, data.site.meta[name === 'zh/index.html' ? 'zh' : 'en'].title, `${name}: original homepage title`);
      }
    }
    assert.equal(data.site.ui.en.not_found_document_title, 'Page Not Found', 'English 404 document title has no site suffix');
    assert.equal(data.site.ui.zh.not_found_document_title, '页面未找到', 'Chinese 404 document title has no site suffix');
    assert.equal(data.site.meta.en.title, 'Ztqing4Sci · Open Research in Computer Vision and AI');
    assert.equal(data.site.meta.zh.title, 'Ztqing4Sci · 计算机视觉与人工智能研究');
    for (const output of [html, onDisk]) {
      assert.equal(output.split('<title>Page Not Found</title>').length, 2, 'actual 404 output has the concise English title');
      assert.equal(output.split('<title>').length, 2, '404 emits one title element');
    }
    contains(loadFromHtml(html), boot.trimEnd(), 'template contains the complete original vendor boot');
    const diskBoot = loadFromHtml(onDisk);
    contains(diskBoot, '/* Managed by folio-design (folio-design/v1.2.4). Do not edit directly. */', 'built boot keeps the vendor header');
    contains(diskBoot, '/* Ztqing4Sci: prefer the validated legacy key; boot still falls back to folio.theme. */', 'built boot has the legacy guard');
    contains(diskBoot, 'var stored = window.localStorage.getItem(STORAGE_KEY);', 'built boot retains the preference read');
    for (const output of [html, onDisk]) {
      excludes(output, 'class="to-top"');
      excludes(output, 'data-to-top');
      excludes(output, 'to-top.js');
      excludes(output, 'lightbox.js');
      excludes(output, 'paper.css');
      excludes(output, 'speculationrules');
      excludes(output, 'language.js');
      excludes(output, 'data-lang-toggle');
      assert.equal(count(output, '<button'), 1);
      assert.equal(startTags(output, 'script').length, 2);
      assert.ok(output.indexOf('<footer') > output.indexOf('</main>') && output.indexOf('</footer>') > 0 && output.indexOf('</body>') > output.indexOf('</footer>'), 'footer follows main and contains no back-to-top button');
      excludes(output.slice(output.indexOf('<footer')), '<button');
      assert.deepEqual(output.match(/<script [^>]+><\/script>/g), ['foliocompat.js', 'theme.js'].map((name) => `<script defer src="/assets/js/${name}?v=${versions[`assets/js/${name}`]}"></script>`).reverse());
      for (const label of [data.site.ui.en.not_found_title, data.site.ui.zh.not_found_title, data.site.ui.en.not_found_home_en, data.site.ui.zh.not_found_home_zh]) contains(output, label, '404 localizes its copy');
      const links = [...output.matchAll(/(<a\b[^>]+>)[^<]*/g)].map(([link]) => link);

      assert.equal(links.length, 6, 'skip link, brand, two home actions and two footer links');
      const [skip, brand, home, homeZh, github, homepage] = links;
      assert.ok(brand.startsWith('<a class="brand brand--home" href="/">'));
      assert.equal(home, `<a class="btn btn-primary" href="/" lang="en" hreflang="en">${data.site.ui.en.not_found_home_en}`);
      assert.equal(homeZh, `<a class="btn btn-secondary" href="/zh/" lang="zh-CN" hreflang="zh-CN">${data.site.ui.zh.not_found_home_zh}`);
      assert.equal(github, `<a href="${data.site.links.github}" target="_blank" rel="noopener noreferrer">${data.site.ui.en.link_github}`);
      assert.equal(homepage, `<a href="${data.site.links.homepage}" target="_blank" rel="noopener noreferrer">${data.site.ui.en.link_homepage}`);
      assert.ok(skip.startsWith('<a class="skip-link" href="#main">'));
      const main = output.slice(output.indexOf('<main'), output.indexOf('</main>'));
      assert.equal(startTags(main, 'a').length, 2, 'one home link for each language');
      contains(output, '<meta name="robots" content="noindex">');
      excludes(output, '<link rel="canonical"');
      excludes(output, 'hreflang="x-default"');
      excludes(output, 'property="og:title"');
    }
    contains(html, renderThemeToggle(data.site.ui.en), 'rendered theme toggle');
    excludes(html, 'speculationrules'); excludes(html, 'language.js'); excludes(html, 'data-lang-toggle');
    const headerStart = html.indexOf(header);
    const headerEnd = html.indexOf('  </header>', headerStart);
    assert.ok(headerStart >= 0 && headerEnd > headerStart, 'has header');
    const headerHtml = html.slice(headerStart + header.length, headerEnd);
    assert.equal(startTags(headerHtml, 'a').length, 1);
    excludes(headerHtml, 'class="lang-toggle"');
    excludes(headerHtml, 'header-links');
      excludes(html.slice(0, html.indexOf('<main')), `href="${data.site.links.github}"`, 'no GitHub link in 404 head or header');
  });

  test('PRISM uses the brand breadcrumb and keeps its existing resource and artwork contract', async () => {
    const { boot, versions } = await renderTemplates();
    const html = rewritePaperPage(await read(prism), 'icassp2026-prism', versions, boot);
    const source = await read(prism);
    const expectedHeader = `      <div class="header-left">
        <a class="brand" href="../">
          <span class="brand-mark" aria-hidden="true">${expectedSvg}</span>
          <span class="brand-name">Ztqing4Sci</span>
        </a>
        <span class="brand-sep" aria-hidden="true">/</span>
        <span class="brand-page" aria-current="page">PRISM</span>
      </div>`;
    assert.equal(html.split(expectedHeader).length - 1, 1);
    assert.equal(html.split('brand-back').length - 1, 0);
    contains(html, expectedSvg);
    const positions = [html.indexOf(header), html.indexOf(expectedHeader), html.indexOf('class="header-tools"')];
    assert.equal(positions[0] >= 0 && positions[0] < positions[1] && positions[1] < positions[2], true, 'breadcrumb stays on the left, before controls');
    assert.doesNotMatch(html, /class="brand[^"\n]*"[^>]*aria-label="Back to/i, 'brand link is not an arrow');
    const refs = documentTags(html).filter((tag) => (tag.startsWith('<link ') && attribute(tag, 'rel') !== 'icon') || tag.startsWith('<script ')).map((tag) => attribute(tag, 'href') ?? attribute(tag, 'src')).filter(Boolean).map((url) => url.split('?')[0]);
    assert.equal(refs.length, 8);
    const headStart = html.indexOf('<head>');
    const headEnd = html.indexOf('</head>');
    assert.equal(headStart > 0 && headEnd > headStart, true, 'has a non-empty head');
    const headHtml = html.slice(headStart, headEnd);
    const styles = startTags(headHtml, 'link').filter((tag) => attribute(tag, 'rel') === 'stylesheet');
    assert.deepEqual(cssAssetOrder(styles), ['tokens.css', 'base.css', 'paper.css', 'site-compat.css']);
    assert.equal(startTags(headHtml, 'script').length, 5);
    expectPrefetchAtHeadEnd(html, 'PRISM');
    excludes(html, 'language.js');
    excludes(html, 'data-lang-toggle');
    assert.deepEqual(headHtml.match(/<script [^>]+><\/script>/g).map((tag) => attribute(tag, 'src').split('/').at(-1).split('?')[0]), ['foliocompat.js', 'theme.js', 'to-top.js', 'lightbox.js']);
    for (const url of html.matchAll(/\/assets\/(?:css|js)\/[a-z-]+\.(?:css|js)\?v=[0-9a-f]{8}/g)) contains(html, url[0]);
    assert.deepEqual(headHtml.match(/<script [^>]+><\/script>/g).map((tag) => /^<script defer /.test(tag)), [false, true, true, true]);
    assert.equal(html.split(paperBack).length - 1, 1, 'paper retains #to-top rather than [data-to-top]');
    excludes(html, 'data-to-top');
    assert.doesNotMatch(html, /<!-- THEME_BOOT -->|<!-- FAVICON_DATA_URI -->/);
    const bodySource = source.slice(source.indexOf(paper));
    const bodyOutput = html.slice(html.indexOf(paper));
    assert.ok(bodySource.length > 0 && bodyOutput.length > 0, 'original body starts both documents');
    assert.equal(bodyOutput.split('  <script>').length, bodySource.split('  <script>').length);
    // The inline copy script is the unchanged final script after the footer.
    const beforeScript = (text) => text.slice(0, text.indexOf('  <script>'));
    assert.equal(beforeScript(bodyOutput), beforeScript(bodySource), 'original body, BibTeX, figures and footer preserved');
    contains(bodyOutput, scriptAfterTitle, 'original BibTeX instruction preserved');
    assert.equal(html.split(article).length - 1, 1);
    contains(html, source.slice(source.indexOf(article), source.indexOf(paper)), 'paper hero unchanged');
    assert.ok(bodyOutput.length > 0 && html.includes(`href="${FAVICON_DATA_URI}"`), 'real output has non-empty body and favicon');
    const unindent = (text) => text.split('\n').map((line) => line.trimStart()).join('\n');
    contains(unindent(html), unindent(boot.trimEnd()), 'PRISM boot comes from vendor source');
    const srcVersionCheck = [...source.matchAll(/\b(?:href|src)="\/assets\/[^"]+"/g)].map((m) => m[0]);
    assert.equal(srcVersionCheck.length, 8);
      assert.equal(srcVersionCheck.every((s) => !s.includes('?v=')), true, 'free-page references are assetUrl inputs');
  });
});

describe('Styles, persistence compatibility and build rewriting', () => {
  test('local compatibility complements v1.2.4 without overriding the seal, breadcrumb or PRISM alignment', async () => {
    const fixed = await assets();
    const base = fixed['assets/css/base.css'].content;
    const compat = fixed['assets/css/site-compat.css'].content;

    contains(base, '/* Managed by folio-design (folio-design/v1.2.4). Do not edit directly. */', 'base is v1.2.4');
    contains(compat, '/*\n * Ztqing4Sci overrides for Folio Design v1.2.4.', 'compat targets v1.2.4');
    for (const css of [base, compat]) excludes(css, 'folio-design/v1.2.0', 'no stale managed reference');
    const owned = ['.brand', '.brand-mark', '.brand-mark__svg', '.brand-mark__dot', '.brand-sep', '.brand-page'];
    const rules = cssRules(compat);
    assert.ok(rules.length > 8);
    for (const { selector } of rules) {
      assert.ok(!/[{}]/.test(selector), `parsed selector: ${selector}`);
      const classes = [...selector.matchAll(/\.[a-z][\w-]*/gi)].map(([name]) => name);
      for (const name of classes) assert.ok(!owned.includes(name), `compat does not style ${name}: ${selector}`);
    }
    for (const expected of [
      '.not-found', '.not-found__code', '.not-found__title', '.not-found__message', '.not-found__actions',
      'html[lang="zh-CN"] .paper-card__title', '.paper-main ~ .site-footer',
    ]) {
      assert.ok(rules.some(({ selector }) => selector === expected), `existing adjustment kept: ${expected}`);
    }
    assert.ok(rules.filter(({ selector }) => selector === '.to-top').every(({ context, body }) => context.some((condition) => /600px/.test(condition)) && body === 'right: 1rem; bottom: 1rem;'), 'only the existing narrow-screen 404 inset is retained');
    assert.ok(rules.some(({ context, selector, body }) => context.length === 0 && selector === '.paper-main ~ .site-footer' && body === 'padding-bottom: 1.75rem;'), 'PRISM keeps its own footer alignment');
    assert.ok(rules.every(({ selector }) => !selector.includes('footer-links')), 'the managed paper footer owns link clearance');
    assert.ok(rules.some(({ context, selector, body }) => context.some((condition) => /^@media (?:screen and )?\(max-width: 340px\)$/.test(condition)) && selector === '.brand--home .brand-name' && body === 'display: inline;'), 'organisation name stays visible');
    assert.ok(rules.filter(({ selector }) => selector === '.site-footer').every(({ body }) => /padding-bottom:\s*0(?:;|$)/.test(body)), 'no blanket footer padding override');
    const vendorRules = cssRules(base);
    for (const [selector, media, conditions] of [
      ['.brand-mark', null, { 'background-color': 'var(--action-bg)', color: 'var(--action-fg)', border: '1px solid var(--action-bg)' }],
      ['[data-theme="dark"] .brand-mark__dot', null, { fill: '#71717A' }],
      ['.brand-sep', /600px/, { display: 'none' }], ['.brand-page', /600px/, { display: 'none' }],
      ['.brand--home .brand-name', /340px/, { display: 'none' }],
      ['.site-footer', null, { padding: '1.75rem 0', 'border-top': '1px solid var(--border)' }],
    ]) {
      const blocks = vendorRules.filter((rule) => rule.selector.split(',').some((name) => name.trim() === selector) && (media === null ? rule.context.length === 0 : rule.context.some((condition) => media.test(condition))));
      assert.ok(blocks.length > 0, selector);
      const body = blocks.map(({ body }) => body).join(';');
      for (const [property, value] of Object.entries(conditions)) {
        assert.ok(body.split(';').some((declaration) => declaration.trim() === `${property}: ${value}`), `${selector}: ${property}: ${value}; got ${body}`);
      }
    }
    const footerRules = vendorRules.filter(({ selector }) => selector === '.site-footer');
    assert.deepEqual(footerRules.map(({ context, body }) => [context, body]), [[[], 'padding: 1.75rem 0; border-top: 1px solid var(--border); background-color: var(--bg-subtle);'], [['@media print'], 'padding-bottom: 1.75rem;']], 'the vendor footer keeps its screen and print padding, with no lifted-button height reserved at any breakpoint');
    assert.ok(footerRules.every(({ context }) => context.length === 0 || context.includes('@media print')), 'no responsive footer padding overrides remain');
    const paperRules = cssRules(fixed['assets/css/paper.css'].content);
    const linkRules = paperRules.filter((rule) => rule.selector === '.site-footer .footer-links');
    assert.deepEqual(linkRules.map(({ context, body }) => [context, body]), [[['@media screen and (max-width: 1088px)'], 'margin-right: 3rem;']], 'the managed paper template owns narrow footer-link clearance');
    const liftRules = vendorRules.filter(({ selector }) => selector === '.to-top');
    for (const [breakpoint, condition] of [['1.5rem', r => r.context.length === 0], ['1rem', r => r.context.some((line) => /^@media \(max-width: 600px\)$/.test(line))]]) {
      const bodies = liftRules.filter(condition).map(({ body }) => body).join(';');
      const bottoms = [...bodies.matchAll(/bottom\s*:\s*([^;]+)/g)].map(([, value]) => value.trim());
      assert.ok(bottoms.includes(`calc(max(${breakpoint}, env(safe-area-inset-bottom, 0px)) + var(--to-top-lift, 0px))`), `back-to-top lift at the ${breakpoint === '1.5rem' ? 'default' : 'narrow'} offset: got ${bottoms.join(', ')}`);
    }
    contains(base, 'folio-design/v1.2.4', 'version recorded in managed base');
    for (const color of ['#F4F4F5', '#0B0C0F', '#71717A']) contains(await read('src/css/vendor/tokens.css'), color);
  });

  test('boot preserves legacy precedence, drops invalid values and inlines the vendor source', async (t) => {
    const { tmp, env } = await withTempRepo(t);
    const built = await buildIn(tmp, env);
    assert.equal(built.exitCode, 0, built.stderr);
    const { boot, pages } = await renderTemplates();
    const vendorBoot = loadFromHtml(pages['index.html']).replace(/^<script>|<\/script>$/g, '');
    const guard = "try{if(!['system','light','dark'].includes(localStorage.getItem('ztqing4sci.theme')))localStorage.removeItem('ztqing4sci.theme')}catch{}";
    for (const route of routes) {
      const html = await fs.readFile(path.join(tmp, 'dist', route), 'utf8');
      const inline = loadFromHtml(html);
      const guardStart = inline.indexOf('/* Ztqing4Sci:');
      const anchor = 'var stored = window.localStorage.getItem(STORAGE_KEY);';
      assert.ok(guardStart > 0 && guardStart < inline.indexOf(anchor), `${route}: legacy guard precedes vendor read`);
      assert.equal(inline.split(guard).length - 1, 1, `${route}: one guard`);
      for (const [old, shared, colorScheme, wantLegacy, wantShared, wantPreference, wantResolved] of [
        [undefined, undefined, 'light', undefined, undefined, 'system', 'light'],
        [undefined, undefined, 'dark', undefined, undefined, 'system', 'dark'],
        [undefined, 'light', 'dark', undefined, 'light', 'light', 'light'],
        [undefined, 'dark', 'light', undefined, 'dark', 'dark', 'dark'],
        ['light', 'dark', 'dark', 'light', 'dark', 'dark', 'dark'],
        ['dark', 'light', 'light', 'dark', 'light', 'light', 'light'],
        ['system', 'dark', 'dark', 'system', 'dark', 'dark', 'dark'],
        ['invalid', 'dark', 'light', undefined, 'dark', 'dark', 'dark'],
        ['invalid', 'bogus', 'dark', undefined, 'bogus', 'system', 'dark'],
        ['', 'light', 'dark', undefined, 'light', 'light', 'light'],
        [undefined, 'system', 'light', undefined, 'system', 'system', 'light'],
      ]) {
        const result = runBoot(vendorBoot, { guardCode: `(() => { ${guard.replace('localStorage', 'window.localStorage')} })();`, legacy: old, shared, colorScheme });
        const state = `${route}: legacy=${old}, shared=${shared}, colorScheme=${colorScheme}`;
        assert.equal(result.storage.get('folio.theme'), wantShared, `${state}: original shared value preserved, no implicit default write`);
        assert.equal(result.storage.get('ztqing4sci.theme'), wantLegacy, `${state}: remove only invalid legacy, never write a default or valid value`);
        const bootPreference = shared === 'light' || shared === 'dark' ? shared : wantPreference;
        const bootResolved = shared === 'dark' || (bootPreference === 'system' && colorScheme === 'dark') ? 'dark' : 'light';
        assert.equal(result.attributes.get('data-theme'), bootResolved, `${state}: first paint theme`);
        assert.equal(result.attributes.get('data-theme-preference'), bootPreference, `${state}: boot preference`);
        assert.equal(result.attributes.get('content'), bootResolved === 'dark' ? '#0B0C0F' : '#FFFFFF', `${state}: browser colour`);
      }
    }

    const theme = await read('src/js/vendor/theme.js');
    assert.match(theme, /window\.FolioTheme = Object\.freeze\(\{/);
    assert.doesNotMatch(theme.slice(theme.indexOf('window.FolioTheme =')), /\bsetPreference\b/, 'do not reintroduce a missing vendor setter');
    assert.match(await read('src/js/foliocompat.js'), /return window\.FolioTheme\.getPreference\(\)/);
  });

  test('PRISM remains runnable with real boot/favicon; the build only fills those two fragments', async (t) => {
    const source = await read(prism);
    const { tmp, env } = await withTempRepo(t);
    const built = await buildIn(tmp, env);
    assert.equal(built.exitCode, 0, built.stderr);
    const output = await fs.readFile(path.join(tmp, 'dist/icassp2026-prism/index.html'), 'utf8');
    assert.match(built.stdout, /wrote 21 files to dist\/.*\/icassp2026-prism\//);
    const head = loadFromHtml(output);
    assert.ok(head.indexOf('/* Managed by folio-design') > 0);
    const guard = "try{if(!['system','light','dark'].includes(localStorage.getItem('ztqing4sci.theme')))localStorage.removeItem('ztqing4sci.theme')}catch{}";
    assert.equal(head.split(guard).length - 1, 1);
    const withoutGuard = head.split('\n').filter((line) => !line.includes('prefer the validated legacy key') && !line.includes(guard)).join('\n').replace(/^(\s+)var stored = window\.localStorage\.getItem\(STORAGE_KEY\);/m, '$1  var stored = window.localStorage.getItem(STORAGE_KEY);');
    const vendor = (await read('src/js/vendor/theme-boot.js')).trimEnd();
    const indent = (lines, count) => lines.split('\n').map((line) => line && ' '.repeat(count) + line).join('\n');
    assert.equal(withoutGuard, `<script>\n${indent(vendor, 4)}\n  </script>`, 'single boot preserves the vendor source and only adds the legacy guard');
    assert.equal(output.replace(head, '<!-- THEME_BOOT -->').replace(`href="${FAVICON_DATA_URI}"`, 'href="<!-- FAVICON_DATA_URI -->"').replace(/(["'])(\/assets\/(?:css|js)\/[^"'?#]+)\?v=[a-f0-9]{8}\1/g, (_all, quote, url) => quote + url + quote), source, 'only the inline boot, favicon URI and asset versions change');
  });

  test('rewriting refuses missing or duplicate favicon placeholders, and limits raw href substitution to one icon', () => {
    const toggle = '<button class="theme-toggle" data-label-system="s" data-label-light="l" data-label-dark="d">Theme</button>';
    const source = '<!-- THEME_BOOT --><link rel="icon" type="image/svg+xml" href="<!-- FAVICON_DATA_URI -->">' + toggle;
    const versions = { 'assets/js/theme.js': '12345678' };
    const output = rewritePaperPage(source, 'fixture', versions, 'boot');
    assert.equal(output, source.replace('<!-- THEME_BOOT -->', '<script>\n    boot\n  </script>').replace('<!-- FAVICON_DATA_URI -->', FAVICON_DATA_URI));
    for (const [bad, reason] of [
      [source.replace('<!-- FAVICON_DATA_URI -->', ''), 'expected exactly one <!-- FAVICON_DATA_URI --> placeholder, found 0'],
      [source.replace('href="<!-- FAVICON_DATA_URI -->"', 'href="<!-- FAVICON_DATA_URI --><!-- FAVICON_DATA_URI -->"'), 'expected exactly one <!-- FAVICON_DATA_URI --> placeholder, found 2'],
      [source + '<!-- FAVICON_DATA_URI -->', 'expected exactly one <!-- FAVICON_DATA_URI --> placeholder, found 2'],
    ]) assert.throws(() => rewritePaperPage(bad, 'fixture', versions, 'boot'), (error) => error.message === `papers/fixture/index.html: ${reason}`, bad);
    const rawAttribute = rewritePaperPage(source.replace('href="<!-- FAVICON_DATA_URI -->"', 'data-href="<!-- FAVICON_DATA_URI -->"'), 'fixture', versions, 'boot');
    contains(rawAttribute, `data-href="${FAVICON_DATA_URI}"`, 'current rewriter fills the sole raw attribute placeholder');
    assert.ok(!rawAttribute.includes('href="<!-- FAVICON_DATA_URI -->"'));
    // Single-quoted href is a valid attribute value; leave its quoting intact.
    const quoted = source.replace('href="<!-- FAVICON_DATA_URI -->"', 'href=\'<!-- FAVICON_DATA_URI -->\'');
    contains(rewritePaperPage(quoted, 'fixture', versions, 'boot'), `href='${FAVICON_DATA_URI}'`, 'single-quoted favicon href preserved');
    const comment = '<!-- footnote: FAVICON_DATA_URI and THEME_BOOT -->';
    const body = '<p>FAVICON_DATA_URI / THEME_BOOT</p>';
    const padded = rewritePaperPage(`${source}${comment}${body}`, 'fixture', versions, 'boot');
    contains(padded, comment, 'unrelated comments unchanged');
    contains(padded, body, 'unrelated text unchanged');
    contains(padded, `href="${FAVICON_DATA_URI}">`, 'favicon href replaced');
    assert.equal(padded.split(FAVICON_DATA_URI).length - 1, 1);
    const hrefToken = source.replace('href="<!-- FAVICON_DATA_URI -->"', 'href="<!-- FAVICON_DATA_URI -->#unused"');
    // The single literal placeholder in this href is replaced and its suffix retained.
    contains(rewritePaperPage(hrefToken, 'fixture', versions, 'boot'), `href="${FAVICON_DATA_URI}#unused"`);
    // A second literal placeholder is rejected even inside the same quoted value.
    assert.throws(() => rewritePaperPage(`${hrefToken}<!-- FAVICON_DATA_URI -->`, 'fixture', versions, 'boot'), (error) => error.message === 'papers/fixture/index.html: expected exactly one <!-- FAVICON_DATA_URI --> placeholder, found 2');
    for (const [bad, expected] of [
      ['<!-- THEME_BOOT -->' + source, 'expected exactly one <!-- THEME_BOOT --> placeholder, found 2'],
      [toggle + '<!-- FAVICON_DATA_URI -->', 'missing <!-- THEME_BOOT --> placeholder'],
    ]) assert.throws(() => rewritePaperPage(bad, 'fixture', versions, 'boot'), (error) => error.message.includes(expected));
  });

  test('real build contract in an isolated repository: hashes, copied assets, deterministic output and failure isolation', async (t) => {
    const { tempRoot, tmp, env } = await withTempRepo(t);
    const dist = path.join(tmp, 'dist');
    const realRoot = await fs.realpath(root);
    const runs = [];
    let first;
    for (let index = 0; index < 2; index += 1) {
      const built = await buildIn(tmp, env);
      assert.equal(built.exitCode, 0, built.stderr);
      assert.match(built.stdout, /^\[build\] wrote 21 files to dist\/ \(routes: \/, \/zh\/, \/icassp2026-prism\/, \/404\.html\)\n$/);
      const files = await snapshot(dist);
      if (!first) first = files;
      else assert.equal(JSON.stringify(files), JSON.stringify(first), 'unchanged source renders the exact same byte tree');
      runs.push(Object.values(files).reduce((sum, stat) => sum + stat.size, 0));
    }
    assert.equal(runs[0], runs[1]);
    assert.deepEqual(Array.from(discoverPaperSlugs(tmp)), ['icassp2026-prism']);
    const fixed = await assets();
    for (const [relative, { content, fingerprint }] of Object.entries(fixed)) {
      const output = await fs.readFile(path.join(tmp, 'dist', relative));
      assert.equal(sha256(output), sha256(Buffer.from(content, 'utf8')), `copied verbatim: ${relative}`);
      assert.equal(fingerprint, sha256(output).slice(0, 8));
    }
    for (const route of routes) {
      const index = await fs.readFile(path.join(tmp, 'dist', route), 'utf8');
      assert.equal(sha256(index), sha256(await read(`dist/${route}`)), `${route}: isolated build matches the generated CLI output`);
      const refs = [...index.matchAll(/\/assets\/(?:css|js)\/[^"]+/g)];
      assert.ok(refs.length >= 5, `${route}: rendered assets present`);
      for (const [{ length }] of refs) assert.ok(Number.isInteger(length) && length > 16);
      for (const [url] of index.matchAll(/\/assets\/(?:css|js)\/[\w.-]+\?v=([a-f0-9]{8})[^"']*/g)) {
        assert.equal(url.split('?v=')[1].slice(0, 8), fixed[url.slice(1).split('?v=')[0]].fingerprint);
      }
    }
    contains(await fs.readFile(path.join(tmp, 'dist/index.html'), 'utf8'), expectedSvg, 'built home contains exact brand seal');
    assert.equal(await fs.stat(path.join(tmp, 'dist/assets/js/theme-boot.js')).catch((error) => error.code), 'ENOENT');
    const assetsOnDisk = await snapshot(path.join(tmp, 'dist/assets'));
    assert.equal(Object.keys(assetsOnDisk).length, 10);
    assert.equal(fixed['assets/js/language.js'] !== undefined, true);
    // Corrupting the source is confined to the disposable copy after a real build.
    const before = await snapshot(dist);
    await fs.writeFile(path.join(tmp, prism), '<!-- THEME_BOOT --><!-- FAVICON_DATA_URI --><p>No theme toggle</p>');
    const failed = await buildIn(tmp, env);
    assert.equal(failed.exitCode, 1);
    assert.match(failed.stderr, /missing the \.theme-toggle button/);
    assert.equal(failed.stdout, '');
    assert.equal(JSON.stringify(await snapshot(dist)), JSON.stringify(before), 'failure preserves every byte of existing dist');
    assert.equal((await fs.readdir(tmp)).some((name) => /^\.dist-(tmp|old)-/.test(name)), false, 'no swap leaves a temporary directory');
    await fs.rm(dist, { recursive: true });
    const failedWithoutDist = await buildIn(tmp, env);
    assert.equal(failedWithoutDist.exitCode, 1);
    assert.match(failedWithoutDist.stderr, /missing the \.theme-toggle button/);
    await assert.rejects(fs.stat(dist), { code: 'ENOENT' }, 'failure does not create dist');
    assert.equal(before['index.html'].sha256, sha256(await read('dist/index.html')), 'the disposable copy retained the repository home, not the failed render');
    assert.equal(await fs.realpath(tmp), path.join(tempRoot, 'repo'), 'the test copy remains separate');
    assert.equal(failed.stderr.includes(path.join(realRoot, 'papers')), false, 'CLI reported the isolated path, never the real repository');
    assert.ok(failed.stderr.includes(`papers/icassp2026-prism/index.html: missing the .theme-toggle button`), failed.stderr);
    assert.equal(runs.every((size) => size > 0), true);
  });
});
