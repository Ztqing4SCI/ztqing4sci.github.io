#!/usr/bin/env node
/**
 * Static site build for ztqing4sci.github.io (pure Node ESM, no bundler).
 *
 * Pipeline: validate data/*.yml -> read the inline theme boot script and the
 * registered CSS/JS assets -> render both homepages, the 404 document, the free
 * paper pages, copied public/ and paper assets, sitemap.xml and robots.txt
 * entirely in memory -> only then replace dist/ atomically.
 *
 * A validation, rewrite or render error exits non-zero without touching
 * dist/. Output is deterministic: no timestamps, randomness or environment
 * values; line endings are fixed "\n". Every CSS/JS URL carries
 * ?v=<hash>: the first 8 hex digits of the SHA-256 of that file's UTF-8
 * content. src/js/vendor/theme-boot.js is inlined into page heads and never
 * emitted as a standalone asset. With the organisation's legacy-key-first
 * resolution, a guarded fallback precedes the verbatim vendor boot in free
 * and generated HTML. Managed styles and scripts are installed by
 * `npm run sync-folio`; site-compat.css and foliocompat.js are local overrides.
 * Homepages declare conservative page prefetch and defer language.js; 404
 * excludes both. The paper template keeps the matching speculationrules.
 * Language routing uses the vendor script with data-lang-toggle and
 * data-target-base attributes, retaining a working no-JS link.
 */
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAndValidate, discoverPaperSlugs, PAPER_SLUG_PATTERN } from './lib/data.mjs';
import { renderHome } from '../src/templates/home.mjs';
import { renderNotFound } from '../src/templates/not-found.mjs';
import { assetUrl } from '../src/templates/chrome.mjs';
import { FAVICON_DATA_URI } from '../src/templates/icons.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');

/** Source -> output mapping for the ten versioned CSS/JS assets (theme-boot is inline only). */
const ASSETS = Object.freeze([
  ['src/css/vendor/tokens.css', 'assets/css/tokens.css'],
  ['src/css/vendor/base.css', 'assets/css/base.css'],
  ['src/css/vendor/card-row.css', 'assets/css/card-row.css'],
  ['src/css/vendor/paper.css', 'assets/css/paper.css'],
  ['src/css/site-compat.css', 'assets/css/site-compat.css'],
  ['src/js/vendor/theme.js', 'assets/js/theme.js'],
  ['src/js/vendor/to-top.js', 'assets/js/to-top.js'],
  ['src/js/foliocompat.js', 'assets/js/foliocompat.js'],
  ['src/js/vendor/lightbox.js', 'assets/js/lightbox.js'],
  ['src/js/vendor/language.js', 'assets/js/language.js'],
]);

const THEME_BOOT_PLACEHOLDER = '<!-- THEME_BOOT -->';
const FAVICON_PLACEHOLDER = '<!-- FAVICON_DATA_URI -->';
const BOOT_PREFERENCE = "try{if(!['system','light','dark'].includes(localStorage.getItem('ztqing4sci.theme')))localStorage.removeItem('ztqing4sci.theme')}catch{}";

/** Preserve valid legacy values ahead of the unmodified Folio boot (also covers 404). */
function withBootCompatibility(source) {
  const firstPreferenceRead = "var stored = window.localStorage.getItem(STORAGE_KEY);";
  if (!source.includes(firstPreferenceRead)) throw new Error('Folio boot preference read not found; review the legacy-key compatibility');
  const guarded = source.replace(firstPreferenceRead, `/* Ztqing4Sci: prefer the validated legacy key; boot still falls back to folio.theme. */\n  ${BOOT_PREFERENCE}\n  ${firstPreferenceRead}`);
  if (/<\/script/i.test(guarded)) throw new Error('compatible theme boot must not contain a closing script tag');
  return guarded;
}

/** Real href/src attributes inside a start tag; the lookbehind rejects data-href etc. */
const TAG_REFERENCE = /(?<![A-Za-z0-9_:.-])(href|src)(\s*=\s*)(?:"([^"]*)"|'([^']*)')/g;

/**
 * Read a UTF-8 source file relative to the repository root with a precise error.
 * @param {string} relativePath
 * @returns {Promise<string>}
 */
async function readText(relativePath) {
  try {
    return await fs.readFile(path.join(rootDir, relativePath), 'utf8');
  } catch (error) {
    throw new Error(`cannot read ${relativePath}: ${error.message}`);
  }
}

/**
 * Recursively collect every regular file under a directory as raw bytes.
 * `.DS_Store` is skipped; relative paths use forward slashes; entry names are
 * sorted so traversal order is deterministic.
 *
 * @param {string} directory Absolute directory to scan.
 * @param {string} label Human-readable directory name for errors.
 * @param {string} [relativeDir] Path relative to `directory`.
 * @returns {Promise<{relative: string, bytes: Buffer}[]>}
 */
async function collectFiles(directory, label, relativeDir = '') {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    throw new Error(`cannot read ${label}: ${error.message}`);
  }
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const names = entries.map((entry) => entry.name).filter((name) => name !== '.DS_Store').sort();
  const files = [];
  for (const name of names) {
    const entry = byName.get(name);
    const relative = relativeDir ? `${relativeDir}/${name}` : name;
    const absolute = path.join(directory, name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(absolute, `${label}/${relative}`, relative));
    } else if (entry.isFile()) {
      files.push({ relative, bytes: await fs.readFile(absolute) });
    }
  }
  return files;
}

/* -------------------------------------------------------------------------- */
/* Free paper page rewriting                                                  */
/* -------------------------------------------------------------------------- */

/** Whether a non-/assets/ reference is a relative or legacy shared CSS/JS reference. */
function isForbiddenSharedReference(value) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return false;
  const pathPart = value.split(/[?#]/)[0];
  if (pathPart.startsWith('/')) {
    if (/(^|\/)shared\//.test(pathPart)) return true;
    return /\.(?:css|js)$/i.test(pathPart);
  }
  if (/(^|\/)shared\//.test(pathPart)) return true;
  if (/^assets\//.test(pathPart)) return true;
  return /\.(?:css|js)$/i.test(pathPart);
}

/**
 * Rewrite (or validate) one href/src value from a paper page.
 * Values starting with /assets/ must name a registered asset; any query
 * string is dropped, the asset hash is re-applied and an original #fragment
 * is kept. Unregistered /assets/ paths and relative/legacy shared CSS/JS
 * references throw with the slug and original value.
 */
function rewriteReference(value, slug, assetVersions) {
  if (value.startsWith('/assets/')) {
    const hashIndex = value.indexOf('#');
    const hash = hashIndex === -1 ? '' : value.slice(hashIndex);
    const beforeHash = hashIndex === -1 ? value : value.slice(0, hashIndex);
    const queryIndex = beforeHash.indexOf('?');
    const pathname = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
    const assetKey = pathname.slice(1);
    if (!Object.prototype.hasOwnProperty.call(assetVersions, assetKey)) {
      const registered = Object.keys(assetVersions).map((key) => `/${key}`).join(', ');
      throw new Error(`papers/${slug}/index.html: unregistered /assets/ reference "${value}"; registered assets: ${registered}`);
    }
    return assetUrl(assetVersions, assetKey) + hash;
  }
  if (isForbiddenSharedReference(value)) {
    throw new Error(`papers/${slug}/index.html: shared CSS/JS references must be root-absolute /assets/... paths without a version before the build: "${value}"`);
  }
  return value;
}

/** Rewrite every href/src attribute inside a single start tag, preserving quoting. */
function rewriteTagAttributes(tagText, slug, assetVersions) {
  const re = new RegExp(TAG_REFERENCE.source, 'g');
  return tagText.replace(re, (whole, name, equals, doubleQuoted, singleQuoted) => {
    const isDouble = doubleQuoted !== undefined;
    const quote = isDouble ? '"' : "'";
    const raw = isDouble ? doubleQuoted : singleQuoted;
    const rewritten = rewriteReference(raw, slug, assetVersions);
    if (rewritten === raw) return whole;
    return `${name}${equals}${quote}${rewritten}${quote}`;
  });
}

/** Read a start tag at `start`, ignoring ">" inside quoted attribute values. */
function readStartTag(source, start) {
  const nameMatch = /^<([A-Za-z][A-Za-z0-9:-]*)/.exec(source.slice(start));
  if (!nameMatch) return null;
  let quote = null;
  for (let index = start + 1; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === '>') {
      return { text: source.slice(start, index + 1), name: nameMatch[1].toLowerCase(), end: index + 1 };
    }
  }
  return null;
}

/**
 * Walk HTML, handing every start tag to `transform`. Comments, doctypes,
 * closing tags and the raw text inside <script>/<style> are copied untouched.
 * Returns the rebuilt HTML plus every transformed start tag.
 */
function mapStartTags(source, transform) {
  let output = '';
  let cursor = 0;
  const tags = [];
  while (cursor < source.length) {
    const lt = source.indexOf('<', cursor);
    if (lt === -1) {
      output += source.slice(cursor);
      break;
    }
    output += source.slice(cursor, lt);
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      if (end === -1) {
        output += source.slice(lt);
        break;
      }
      output += source.slice(lt, end + 3);
      cursor = end + 3;
      continue;
    }
    if (source.startsWith('<!', lt) || source.startsWith('<?', lt)) {
      const end = source.indexOf('>', lt + 2);
      if (end === -1) {
        output += source.slice(lt);
        break;
      }
      output += source.slice(lt, end + 1);
      cursor = end + 1;
      continue;
    }
    if (source.startsWith('</', lt)) {
      const end = source.indexOf('>', lt + 2);
      if (end === -1) {
        output += source.slice(lt);
        break;
      }
      output += source.slice(lt, end + 1);
      cursor = end + 1;
      continue;
    }
    const tag = readStartTag(source, lt);
    if (!tag) {
      output += source[lt];
      cursor = lt + 1;
      continue;
    }
    const transformed = transform(tag.name, tag.text);
    tags.push({ name: tag.name, text: transformed });
    output += transformed;
    cursor = tag.end;
    if (tag.name === 'script' || tag.name === 'style') {
      const closeRe = new RegExp(`</${tag.name}\\s*>`, 'ig');
      closeRe.lastIndex = cursor;
      const match = closeRe.exec(source);
      const rawEnd = match ? match.index : source.length;
      output += source.slice(cursor, rawEnd);
      cursor = rawEnd;
    }
  }
  return { output, tags };
}

/** Whether a start tag is the .theme-toggle button (class token match). */
function isThemeToggleTag(tagName, tagText) {
  if (tagName !== 'button') return false;
  const match = /(?<![A-Za-z0-9_:.-])class\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(tagText);
  const classes = match ? (match[1] !== undefined ? match[1] : match[2]) : '';
  return classes.split(/\s+/).includes('theme-toggle');
}

/** Require data-label-system|light|dark with non-empty values on a .theme-toggle button. */
function validateThemeToggle(tagText, slug) {
  for (const state of ['system', 'light', 'dark']) {
    const re = new RegExp(`(?<![A-Za-z0-9_:.-])data-label-${state}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);
    const match = re.exec(tagText);
    if (!match) {
      throw new Error(`papers/${slug}/index.html: .theme-toggle is missing data-label-${state}`);
    }
    const value = match[1] !== undefined ? match[1] : match[2];
    if (value.trim() === '') {
      throw new Error(`papers/${slug}/index.html: .theme-toggle data-label-${state} must not be empty`);
    }
  }
}

/** Final attribute audit: no unversioned /assets/ reference and no doubled ?v=. */
function validateFinalAttributes(html, slug) {
  const { tags } = mapStartTags(html, (name, text) => text);
  for (const tag of tags) {
    const re = new RegExp(TAG_REFERENCE.source, 'g');
    let match;
    while ((match = re.exec(tag.text)) !== null) {
      const value = match[3] !== undefined ? match[3] : match[4];
      if (!value.startsWith('/assets/')) continue;
      const versioned = /^\/assets\/[^?#]+\?v=[0-9a-f]{8}(?:#[^?#]*)?$/.test(value);
      if (!versioned || /\?v=[0-9a-f]{8}\?v=/.test(value)) {
        throw new Error(`papers/${slug}/index.html: invalid asset reference after rewrite: "${value}"`);
      }
    }
  }
}

/**
 * Rewrite a free-form paper page for the build:
 *   1. require exactly one literal <!-- THEME_BOOT --> placeholder;
 *   2. replace the favicon placeholder with the same adaptive data URI as the
 *      generated pages;
 *   3. version registered /assets/ href/src values outside comments and
 *      script/style text, reject unregistered or relative shared CSS/JS refs;
 *   4. require the .theme-toggle button's three data-label-* attributes;
 *   5. replace the placeholder with the inlined synchronous boot script;
 *   6. re-audit every final href/src attribute for a versioned /assets/ URL.
 *
 * @param {string} source Raw UTF-8 contents of papers/<slug>/index.html.
 * @param {string} slug Paper page directory name.
 * @param {Record<string, string>} assetVersions Output-relative asset path -> 8 hex chars.
 * @param {string} bootScript Raw inline theme boot script from src/js/vendor/theme-boot.js.
 * @returns {string} Rewritten HTML.
 */
export function rewritePaperPage(source, slug, assetVersions, bootScript) {
  if (typeof source !== 'string') throw new Error(`papers/${slug}/index.html: source must be a string`);
  if (typeof bootScript !== 'string' || bootScript.trim() === '') {
    throw new Error('src/js/vendor/theme-boot.js is empty');
  }
  if (/<\/script/i.test(bootScript)) {
    throw new Error('src/js/vendor/theme-boot.js must not contain a closing script tag');
  }

  const placeholderCount = source.split(THEME_BOOT_PLACEHOLDER).length - 1;
  if (placeholderCount === 0) {
    throw new Error(`papers/${slug}/index.html: missing ${THEME_BOOT_PLACEHOLDER} placeholder`);
  }
  if (placeholderCount > 1) {
    throw new Error(`papers/${slug}/index.html: expected exactly one ${THEME_BOOT_PLACEHOLDER} placeholder, found ${placeholderCount}`);
  }
  const faviconCount = source.split(FAVICON_PLACEHOLDER).length - 1;
  if (faviconCount !== 1) {
    throw new Error(`papers/${slug}/index.html: expected exactly one ${FAVICON_PLACEHOLDER} placeholder, found ${faviconCount}`);
  }

  let toggleCount = 0;
  const scanned = mapStartTags(source, (name, text) => {
    const rewritten = rewriteTagAttributes(text, slug, assetVersions);
    if (isThemeToggleTag(name, rewritten)) {
      validateThemeToggle(rewritten, slug);
      toggleCount += 1;
    }
    return rewritten;
  });
  if (toggleCount === 0) {
    throw new Error(`papers/${slug}/index.html: missing the .theme-toggle button`);
  }

  const boot = bootScript.replace(/\s+$/, '');
  const indentedBoot = boot.split('\n').map((line) => (line === '' ? '' : `    ${line}`)).join('\n');
  const scriptBlock = `<script>\n${indentedBoot}\n  </script>`;
  let output = scanned.output.replace(THEME_BOOT_PLACEHOLDER, () => scriptBlock);
  output = output.replace(FAVICON_PLACEHOLDER, () => FAVICON_DATA_URI);

  if (output.includes(THEME_BOOT_PLACEHOLDER)) {
    throw new Error(`papers/${slug}/index.html: THEME_BOOT placeholder remained after injection`);
  }
  validateFinalAttributes(output, slug);
  return output;
}

/* -------------------------------------------------------------------------- */
/* Sitemap, robots and the atomic dist swap                                   */
/* -------------------------------------------------------------------------- */

/** Sitemap: both homepages with language alternates, then every paper page. No lastmod. */
function buildSitemap(siteUrl, slugs) {
  const english = `${siteUrl}/`;
  const chinese = `${siteUrl}/zh/`;
  const alternates = [
    `    <xhtml:link rel="alternate" hreflang="en" href="${english}"/>`,
    `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${chinese}"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${english}"/>`,
  ].join('\n');
  const paperUrls = slugs.map((slug) => `  <url>\n    <loc>${siteUrl}/${slug}/</loc>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${english}</loc>
${alternates}
  </url>
  <url>
    <loc>${chinese}</loc>
${alternates}
  </url>
${paperUrls}
</urlset>
`;
}

/** robots.txt: allow everything and point crawlers at the sitemap. */
function buildRobots(siteUrl) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

/**
 * Write every output into a sibling temporary directory, then swap it into
 * place: rename(dist, .dist-old-<pid>) -> rename(tmp, dist) -> rm(old).
 * Any failure removes the temporary directory, restores the old dist and
 * rethrows, so a failed build leaves the previous dist byte-for-byte intact.
 * The temporary directory is always removed in `finally`.
 */
async function replaceDistAtomically(outputs) {
  const outputPaths = [...outputs.keys()].sort();
  const suffix = `${process.pid}`;
  const tmpDir = path.join(rootDir, `.dist-tmp-${suffix}`);
  const oldDir = path.join(rootDir, `.dist-old-${suffix}`);
  await fs.rm(tmpDir, { recursive: true, force: true });
  await fs.rm(oldDir, { recursive: true, force: true });

  let oldMoved = false;
  let newInstalled = false;
  try {
    await fs.mkdir(tmpDir, { recursive: true });
    for (const relativePath of outputPaths) {
      const targetPath = path.join(tmpDir, relativePath);
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, outputs.get(relativePath));
    }

    let distExists = true;
    try {
      await fs.lstat(distDir);
    } catch (error) {
      if (error && error.code === 'ENOENT') distExists = false;
      else throw error;
    }

    if (distExists) {
      await fs.rename(distDir, oldDir);
      oldMoved = true;
      await fs.rename(tmpDir, distDir);
      newInstalled = true;
      await fs.rm(oldDir, { recursive: true, force: true });
      oldMoved = false;
    } else {
      await fs.rename(tmpDir, distDir);
      newInstalled = true;
    }
  } catch (error) {
    if (newInstalled) {
      await fs.rm(distDir, { recursive: true, force: true }).catch(() => {});
    }
    if (oldMoved) {
      await fs.rename(oldDir, distDir).catch(() => {});
      oldMoved = false;
    }
    throw error;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
  return outputPaths.length;
}

/* -------------------------------------------------------------------------- */
/* Main build                                                                 */
/* -------------------------------------------------------------------------- */

async function main() {
  const { data, errors, warnings } = loadAndValidate(rootDir);
  for (const warning of warnings) {
    console.warn(`warning: ${warning}`);
  }
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    console.error(`[build] failed: data validation failed with ${errors.length} error(s); dist/ was not modified.`);
    process.exitCode = 1;
    return;
  }

  const slugs = discoverPaperSlugs(rootDir);
  for (const slug of slugs) {
    if (!PAPER_SLUG_PATTERN.test(slug)) {
      throw new Error(`invalid paper page directory name (must be kebab-case): papers/${slug}/`);
    }
  }

  // Everything below is read and rendered in memory before dist/ is touched.
  const bootScript = await readText('src/js/vendor/theme-boot.js');
  if (bootScript.trim() === '') throw new Error('src/js/vendor/theme-boot.js is empty');
  if (/<\/script/i.test(bootScript)) throw new Error('src/js/vendor/theme-boot.js must not contain a closing script tag');

  // Read every fixed CSS/JS asset before rendering: their content hashes are
  // part of the HTML (<link>/<script> URLs) and of the paper pages.
  const fixedAssetContents = [];
  for (const [source, target] of ASSETS) {
    fixedAssetContents.push([source, target, await readText(source)]);
  }
  /** @type {Record<string, string>} output-relative path -> 8 hex chars */
  const assetVersions = {};
  for (const [, target, content] of fixedAssetContents) {
    assetVersions[target] = createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 8);
  }

  const outputs = new Map();
  const add = (relativePath, content) => {
    if (outputs.has(relativePath)) throw new Error(`duplicate output path: ${relativePath}`);
    outputs.set(relativePath, content);
  };

  // Render all three generated documents once with the same guarded vendor boot.
  // 404 has its own head template, so renderHead cannot be the only compat hook.
  const compatibleBoot = withBootCompatibility(bootScript);
  const generatedPages = new Map([
    ['index.html', { kind: 'home', document: renderHome({ lang: 'en', data, bootScript, assetVersions }) }],
    ['zh/index.html', { kind: 'home', document: renderHome({ lang: 'zh', data, bootScript, assetVersions }) }],
    ['404.html', { kind: '404', document: renderNotFound({ data, bootScript, assetVersions }) }],
  ]);
  for (const [relativePath, { kind, document }] of generatedPages) {
    if (document.split(bootScript.replace(/\s+$/, '')).length !== 2) {
      throw new Error(`${relativePath}: expected one unmodified theme boot block`);
    }
    add(relativePath, document.replace(bootScript.replace(/\s+$/, ''), compatibleBoot.replace(/\s+$/, '')));
  }

  for (const [, target, content] of fixedAssetContents) {
    add(target, content);
  }

  const publicFiles = await collectFiles(path.join(rootDir, 'public'), 'public/');
  for (const file of publicFiles) add(file.relative, file.bytes);

  for (const slug of slugs) {
    const files = await collectFiles(path.join(rootDir, 'papers', slug), `papers/${slug}/`);
    if (!files.some((file) => file.relative === 'index.html')) {
      throw new Error(`papers/${slug}/index.html: paper page entry is missing`);
    }
    for (const file of files) {
      if (file.relative === 'index.html') {
        const rewritten = rewritePaperPage(file.bytes.toString('utf8'), slug, assetVersions, compatibleBoot);
        add(`${slug}/index.html`, rewritten);
      } else {
        add(`${slug}/${file.relative}`, file.bytes);
      }
    }
  }

  const siteUrl = data.site.site_url;
  add('sitemap.xml', buildSitemap(siteUrl, slugs));
  add('robots.txt', buildRobots(siteUrl));

  const written = await replaceDistAtomically(outputs);
  const routes = ['/', '/zh/', ...slugs.map((slug) => `/${slug}/`), '/404.html'].join(', ');
  console.log(`[build] wrote ${written} files to dist/ (routes: ${routes})`);
}

const isEntryPoint = Boolean(process.argv[1])
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntryPoint) {
  main().catch((error) => {
    console.error(`[build] failed: ${error && error.message ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
