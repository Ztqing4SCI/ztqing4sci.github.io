/**
 * Data loading and contract validation for ztqing4sci.github.io.
 *
 * Shared by scripts/check-data.mjs and scripts/build.mjs. Importing this
 * module has no side effects; loadAndValidate() only reads data/*.yml and
 * inspects public/ and papers/ for referenced images and page routes.
 * It collects every error in one pass instead of stopping at the first one.
 */
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'js-yaml';
import { isOwnerAuthor } from '../../src/templates/home.mjs';

/** The two data files every checkout must provide (without extension). */
export const DATA_FILES = Object.freeze(['site', 'papers']);

/** Kebab-case id / paper page directory pattern. */
export const PAPER_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** UI keys every language map in site.yml ui must define, and nothing else. */
export const UI_KEYS = Object.freeze([
  'skip_link',
  'header_links_label',
  'link_github',
  'link_homepage',
  'lang_switch_text',
  'lang_switch_label',
  'theme_system',
  'theme_light',
  'theme_dark',
  'page_title',
  'action_project',
  'action_paper',
  'action_code',
  'footer_nav_label',
  'copyright',
  'not_found_title',
  'not_found_document_title',
  'not_found_text',
  'not_found_home_en',
  'not_found_home_zh',
  'back_to_top',
]);

const SITE_KEYS = Object.freeze([
  'site_url', 'org_name', 'brand_letter', 'owner_names', 'links', 'tagline', 'meta', 'og', 'ui',
]);
const LINK_KEYS = Object.freeze(['github', 'homepage']);
const OG_KEYS = Object.freeze(['image', 'image_width', 'image_height']);
const PAPER_KEYS = Object.freeze([
  'id', 'venue', 'title', 'authors', 'summary_en', 'summary_zh', 'image', 'links', 'actions',
]);
const IMAGE_KEYS = Object.freeze(['src', 'width', 'height', 'alt_en', 'alt_zh']);
const PAPER_LINK_KEYS = Object.freeze(['title', 'image']);
const ACTION_KEYS = Object.freeze(['kind', 'href', 'variant']);
const ACTION_KINDS = Object.freeze(['project', 'paper', 'code']);
const ACTION_VARIANTS = Object.freeze(['primary', 'secondary']);

/* -------------------------------------------------------------------------- */
/* Small type and format helpers                                              */
/* -------------------------------------------------------------------------- */

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function childPath(basePath, key) {
  return basePath ? `${basePath}.${key}` : key;
}

/** Parse an https URL and require https plus no surrounding whitespace. */
function isHttpsUrl(value) {
  if (typeof value !== 'string' || value === '' || value !== value.trim() || /\s/.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname !== '';
  } catch (error) {
    return false;
  }
}

/** Require a non-empty string field; reports missing, wrong type and empty. */
function reqString(object, key, basePath, err) {
  const field = childPath(basePath, key);
  if (!hasOwn(object, key)) {
    err(field, '缺少必填字段');
    return undefined;
  }
  const value = object[key];
  if (typeof value !== 'string') {
    err(field, '必须是字符串');
    return undefined;
  }
  if (value.trim() === '') {
    err(field, '不能为空');
    return undefined;
  }
  return value;
}

/** Require a positive integer field. */
function reqPositiveInt(object, key, basePath, err) {
  const field = childPath(basePath, key);
  if (!hasOwn(object, key)) {
    err(field, '缺少必填字段');
    return undefined;
  }
  const value = object[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    err(field, '必须是正整数（图片的真实像素尺寸）');
    return undefined;
  }
  return value;
}

/** Report every key that is not in the allowed list. */
function rejectUnknownKeys(object, allowedKeys, basePath, err) {
  for (const key of Object.keys(object)) {
    if (allowedKeys.includes(key)) continue;
    const field = childPath(basePath, key);
    err(field, `未知字段 "${key}"`);
  }
}

/* -------------------------------------------------------------------------- */
/* Discovery and path checks                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Discover paper page directories: real (non-symlink), non-hidden directories
 * directly under papers/ that contain a regular index.html file. The result
 * is sorted with the default Array#sort() so every consumer sees one order.
 *
 * @param {string} rootDir Repository root containing papers/.
 * @returns {string[]} Sorted directory names (slugs).
 */
export function discoverPaperSlugs(rootDir) {
  const papersDir = path.join(rootDir, 'papers');
  let entries;
  try {
    entries = fs.readdirSync(papersDir, { withFileTypes: true });
  } catch (error) {
    return [];
  }
  const slugs = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const indexPath = path.join(papersDir, entry.name, 'index.html');
    try {
      if (fs.lstatSync(indexPath).isFile()) slugs.push(entry.name);
    } catch (error) {
      // Not a paper page: no regular index.html directly inside this directory.
    }
  }
  slugs.sort();
  return slugs;
}

/**
 * Verify a root-relative image path points at a real regular file without
 * escaping its allowed root.
 *   /images/...  -> public/images/...
 *   /<slug>/...  -> papers/<slug>/...  (slug must be a discovered paper page)
 * Returns a readable reason (including the expected disk path) or null.
 */
function imagePathProblem(value, rootDir, slugs) {
  if (typeof value !== 'string' || value === '') return '必须是非空的站内图片路径';
  if (value.includes('\\')) return '路径不得包含反斜杠';
  if (value.includes('?') || value.includes('#')) return '路径不得包含查询串或锚点';
  if (value.split('/').includes('..')) return '路径不得包含 ..';

  let baseRoot;
  let relative;
  if (value.startsWith('/images/')) {
    baseRoot = path.join(rootDir, 'public');
    relative = value.slice(1);
  } else {
    const match = /^\/([^/]+)\/(.+)$/.exec(value);
    if (!match) return '必须是 /images/… 或 /<slug>/… 形式的站内图片路径';
    const slug = match[1];
    if (!slugs.includes(slug)) {
      return `引用的论文页目录不存在（期望磁盘路径：papers/${slug}/${match[2]}）`;
    }
    baseRoot = path.join(rootDir, 'papers', slug);
    relative = match[2];
  }

  const resolvedRoot = path.resolve(baseRoot);
  const resolved = path.resolve(resolvedRoot, relative);
  const expected = path.relative(rootDir, resolved).split(path.sep).join('/');
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + path.sep)) {
    return `路径越出允许的目录（期望磁盘路径：${expected}）`;
  }
  try {
    if (!fs.lstatSync(resolved).isFile()) return `不是普通文件（期望磁盘路径：${expected}）`;
  } catch (error) {
    return `文件不存在（期望磁盘路径：${expected}）`;
  }
  return null;
}

/**
 * Validate a links/actions href: an https:// URL, or one of the site routes
 * "/", "/zh/" or "/<slug>/" where <slug> is an existing paper page directory.
 * Returns a readable reason or null.
 */
function hrefProblem(value, slugs) {
  if (typeof value !== 'string' || value.trim() === '') return '必须是非空字符串';
  if (value !== value.trim() || /\s/.test(value)) return 'URL 不得包含空白';
  if (value.startsWith('https://')) {
    return isHttpsUrl(value) ? null : '不是合法的 https:// URL';
  }
  if (value === '/' || value === '/zh/') return null;
  if (value.startsWith('/')) {
    const match = /^\/([^/]+)\/$/.exec(value);
    if (match) {
      if (slugs.includes(match[1])) return null;
      return `站内路径指向的论文页不存在：papers/${match[1]}/index.html`;
    }
    return '站内链接只允许 /、/zh/ 或 /<slug>/（slug 为已存在的论文页目录）';
  }
  return '链接只允许 https:// 外链或站内路径 /、/zh/、/<slug>/';
}

/* -------------------------------------------------------------------------- */
/* Per-file validators                                                        */
/* -------------------------------------------------------------------------- */

function validateUi(ui, err) {
  rejectUnknownKeys(ui, ['en', 'zh'], 'ui', err);
  const maps = {};
  for (const lang of ['en', 'zh']) {
    const field = `ui.${lang}`;
    if (!hasOwn(ui, lang)) {
      err(field, '缺少必填字段');
      continue;
    }
    if (!isPlainObject(ui[lang])) {
      err(field, '必须是映射');
      continue;
    }
    const map = ui[lang];
    maps[lang] = map;
    for (const key of Object.keys(map)) {
      if (!UI_KEYS.includes(key)) {
        err(`${field}.${key}`, `未知的界面文案键（ui 必须恰好包含 UI_KEYS 的 ${UI_KEYS.length} 个键）`);
        continue;
      }
      const value = map[key];
      if (typeof value !== 'string') err(`${field}.${key}`, '必须是字符串');
      else if (value.trim() === '') err(`${field}.${key}`, '不能为空');
    }
    for (const key of UI_KEYS) {
      if (!hasOwn(map, key)) err(`${field}.${key}`, '缺少必备的界面文案键');
    }
  }
  if (maps.en && maps.zh) {
    for (const key of UI_KEYS) {
      if (hasOwn(maps.en, key) && !hasOwn(maps.zh, key)) {
        err(`ui.zh.${key}`, 'ui.en 与 ui.zh 的键集合必须一致（此处缺少该键）');
      }
      if (hasOwn(maps.zh, key) && !hasOwn(maps.en, key)) {
        err(`ui.en.${key}`, 'ui.en 与 ui.zh 的键集合必须一致（此处缺少该键）');
      }
    }
  }
}

function validateSite(site, err, rootDir, slugs) {
  rejectUnknownKeys(site, SITE_KEYS, '', err);

  const siteUrl = reqString(site, 'site_url', '', err);
  if (siteUrl !== undefined) {
    if (!isHttpsUrl(siteUrl)) err('site_url', '必须是可解析的 https:// URL');
    else if (siteUrl.endsWith('/')) err('site_url', '不能以 / 结尾');
  }
  reqString(site, 'org_name', '', err);
  reqString(site, 'brand_letter', '', err);

  // owner_names: non-empty array of unique non-empty strings.
  if (!hasOwn(site, 'owner_names')) {
    err('owner_names', '缺少必填字段');
  } else if (!Array.isArray(site.owner_names)) {
    err('owner_names', '必须是字符串数组');
  } else if (site.owner_names.length === 0) {
    err('owner_names', '至少需要一个作者姓名');
  } else {
    const seenOwners = new Set();
    site.owner_names.forEach((name, index) => {
      const field = `owner_names[${index}]`;
      if (typeof name !== 'string') err(field, '必须是字符串');
      else if (name.trim() === '') err(field, '不能为空');
      else if (seenOwners.has(name)) err(field, `作者姓名 "${name}" 重复`);
      else seenOwners.add(name);
    });
  }

  // links: both required https URLs; homepage must end with "/".
  if (!hasOwn(site, 'links')) {
    err('links', '缺少必填字段');
  } else if (!isPlainObject(site.links)) {
    err('links', '必须是映射（只允许 github / homepage）');
  } else {
    rejectUnknownKeys(site.links, LINK_KEYS, 'links', err);
    const github = reqString(site.links, 'github', 'links', err);
    if (github !== undefined && !isHttpsUrl(github)) {
      err('links.github', '必须是可解析的 https:// URL');
    }
    const homepage = reqString(site.links, 'homepage', 'links', err);
    if (homepage !== undefined) {
      if (!isHttpsUrl(homepage)) err('links.homepage', '必须是可解析的 https:// URL');
      else if (!homepage.endsWith('/')) err('links.homepage', '必须以 / 结尾');
    }
  }

  // tagline: {en, zh}
  if (!hasOwn(site, 'tagline')) {
    err('tagline', '缺少必填字段');
  } else if (!isPlainObject(site.tagline)) {
    err('tagline', '必须是映射（只允许 en / zh）');
  } else {
    rejectUnknownKeys(site.tagline, ['en', 'zh'], 'tagline', err);
    for (const lang of ['en', 'zh']) reqString(site.tagline, lang, 'tagline', err);
  }

  // meta: {en, zh} x {title, description}
  if (!hasOwn(site, 'meta')) {
    err('meta', '缺少必填字段');
  } else if (!isPlainObject(site.meta)) {
    err('meta', '必须是映射（只允许 en / zh）');
  } else {
    rejectUnknownKeys(site.meta, ['en', 'zh'], 'meta', err);
    for (const lang of ['en', 'zh']) {
      const field = `meta.${lang}`;
      if (!hasOwn(site.meta, lang)) {
        err(field, '缺少必填字段');
        continue;
      }
      if (!isPlainObject(site.meta[lang])) {
        err(field, '必须是映射（只允许 title / description）');
        continue;
      }
      rejectUnknownKeys(site.meta[lang], ['title', 'description'], field, err);
      reqString(site.meta[lang], 'title', field, err);
      reqString(site.meta[lang], 'description', field, err);
    }
  }

  // og: {image, image_width, image_height}
  if (!hasOwn(site, 'og')) {
    err('og', '缺少必填字段');
  } else if (!isPlainObject(site.og)) {
    err('og', '必须是映射（只允许 image / image_width / image_height）');
  } else {
    rejectUnknownKeys(site.og, OG_KEYS, 'og', err);
    const image = reqString(site.og, 'image', 'og', err);
    if (image !== undefined) {
      const problem = imagePathProblem(image, rootDir, slugs);
      if (problem) err('og.image', problem);
    }
    reqPositiveInt(site.og, 'image_width', 'og', err);
    reqPositiveInt(site.og, 'image_height', 'og', err);
  }

  // ui: bilingual maps with the exact same key set as UI_KEYS.
  if (!hasOwn(site, 'ui')) {
    err('ui', '缺少必填字段');
  } else if (!isPlainObject(site.ui)) {
    err('ui', '必须是映射（只允许 en / zh）');
  } else {
    validateUi(site.ui, err);
  }
}

function validateHrefField(object, key, basePath, err, slugs) {
  const value = reqString(object, key, basePath, err);
  if (value === undefined) return;
  const problem = hrefProblem(value, slugs);
  if (problem) err(childPath(basePath, key), problem);
}

function validateImage(image, basePath, err, rootDir, slugs) {
  rejectUnknownKeys(image, IMAGE_KEYS, basePath, err);
  const src = reqString(image, 'src', basePath, err);
  if (src !== undefined) {
    const problem = imagePathProblem(src, rootDir, slugs);
    if (problem) err(`${basePath}.src`, problem);
  }
  reqPositiveInt(image, 'width', basePath, err);
  reqPositiveInt(image, 'height', basePath, err);
  reqString(image, 'alt_en', basePath, err);
  reqString(image, 'alt_zh', basePath, err);
}

function validateAction(action, basePath, err, slugs) {
  if (!isPlainObject(action)) {
    err(basePath, '必须是映射');
    return;
  }
  rejectUnknownKeys(action, ACTION_KEYS, basePath, err);
  const kind = reqString(action, 'kind', basePath, err);
  if (kind !== undefined && !ACTION_KINDS.includes(kind)) {
    err(`${basePath}.kind`, `必须是 ${ACTION_KINDS.join(' / ')} 之一`);
  }
  const variant = reqString(action, 'variant', basePath, err);
  if (variant !== undefined && !ACTION_VARIANTS.includes(variant)) {
    err(`${basePath}.variant`, `必须是 ${ACTION_VARIANTS.join(' / ')} 之一`);
  }
  validateHrefField(action, 'href', basePath, err, slugs);
}

function validatePapers(list, err, rootDir, slugs) {
  const seenIds = new Set();
  list.forEach((item, index) => {
    const base = `[${index}]`;
    if (!isPlainObject(item)) {
      err(base, '必须是映射');
      return;
    }
    rejectUnknownKeys(item, PAPER_KEYS, base, err);
    const id = reqString(item, 'id', base, err);
    if (id !== undefined) {
      if (!PAPER_SLUG_PATTERN.test(id)) {
        err(`${base}.id`, '必须是 kebab-case（小写字母、数字与连字符）');
      }
      if (seenIds.has(id)) err(`${base}.id`, `论文 id "${id}" 重复`);
      seenIds.add(id);
    }
    reqString(item, 'venue', base, err);
    reqString(item, 'title', base, err);
    reqString(item, 'summary_en', base, err);
    reqString(item, 'summary_zh', base, err);

    if (!hasOwn(item, 'authors')) {
      err(`${base}.authors`, '缺少必填字段');
    } else if (!Array.isArray(item.authors)) {
      err(`${base}.authors`, '必须是字符串数组');
    } else if (item.authors.length === 0) {
      err(`${base}.authors`, '至少需要一位作者');
    } else {
      item.authors.forEach((author, authorIndex) => {
        const field = `${base}.authors[${authorIndex}]`;
        if (typeof author !== 'string') err(field, '必须是字符串');
        else if (author.trim() === '') err(field, '不能为空');
      });
    }

    if (!hasOwn(item, 'image')) {
      err(`${base}.image`, '缺少必填字段');
    } else if (!isPlainObject(item.image)) {
      err(`${base}.image`, '必须是映射（只允许 src / width / height / alt_en / alt_zh）');
    } else {
      validateImage(item.image, `${base}.image`, err, rootDir, slugs);
    }

    if (!hasOwn(item, 'links')) {
      err(`${base}.links`, '缺少必填字段（只允许 title / image）');
    } else if (!isPlainObject(item.links)) {
      err(`${base}.links`, '必须是映射（只允许 title / image）');
    } else {
      rejectUnknownKeys(item.links, PAPER_LINK_KEYS, `${base}.links`, err);
      validateHrefField(item.links, 'title', `${base}.links`, err, slugs);
      validateHrefField(item.links, 'image', `${base}.links`, err, slugs);
    }

    if (!hasOwn(item, 'actions')) {
      err(`${base}.actions`, '缺少必填字段');
    } else if (!Array.isArray(item.actions)) {
      err(`${base}.actions`, '必须是数组');
    } else if (item.actions.length === 0) {
      err(`${base}.actions`, '至少需要一个按钮');
    } else {
      item.actions.forEach((action, actionIndex) => {
        validateAction(action, `${base}.actions[${actionIndex}]`, err, slugs);
      });
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Load data/site.yml and data/papers.yml and validate them against the
 * contracts, collecting every error before returning.
 *
 * @param {string} rootDir Repository root containing data/, public/ and papers/.
 * @returns {{data: Record<string, any>, errors: string[], warnings: string[]}}
 */
export function loadAndValidate(rootDir) {
  const errors = [];
  const warnings = [];
  const data = {};
  const errFor = (file) => (field, message) => {
    errors.push(`data/${file}.yml → ${field}：${message}`);
  };

  const slugs = discoverPaperSlugs(rootDir);
  for (const slug of slugs) {
    if (!PAPER_SLUG_PATTERN.test(slug)) {
      errors.push(`papers/${slug}/index.html：目录名必须是 kebab-case（小写字母、数字与连字符）`);
    }
  }

  const dataDir = path.join(rootDir, 'data');
  for (const name of DATA_FILES) {
    const filePath = path.join(dataDir, `${name}.yml`);
    let text;
    try {
      text = fs.readFileSync(filePath, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') errFor(name)('(file)', '缺少约定的数据文件');
      else errFor(name)('(file)', `无法读取：${error.message}`);
      continue;
    }
    if (text.trim() === '') {
      errFor(name)('(file)', name === 'papers' ? '文件为空；空列表请写 []' : '文件为空');
      continue;
    }
    try {
      data[name] = load(text);
    } catch (error) {
      const line = error && error.mark && Number.isInteger(error.mark.line) ? error.mark.line + 1 : null;
      errFor(name)(line === null ? '(file)' : `第 ${line} 行`, `YAML 解析失败：${error && error.reason ? error.reason : String(error)}`);
      continue;
    }
    if (name === 'site') {
      if (!isPlainObject(data.site)) {
        errFor('site')('(root)', '顶层必须是映射（key: value）');
        delete data.site;
      }
    } else if (!Array.isArray(data.papers)) {
      errFor('papers')('(root)', '顶层必须是列表（以 "- " 开头；空列表写 []）');
      delete data.papers;
    }
  }

  if (isPlainObject(data.site)) validateSite(data.site, errFor('site'), rootDir, slugs);
  if (Array.isArray(data.papers)) {
    validatePapers(data.papers, errFor('papers'), rootDir, slugs);
    if (data.papers.length === 0) {
      warnings.push('data/papers.yml → (root)：论文列表为空，主页将不会显示任何论文卡片');
    }
  }

  // Internal convenience for formatSummary()/build; templates never read it.
  data.paperSlugs = slugs;

  return { data, errors, warnings };
}

/**
 * One-line summary printed by scripts/check-data.mjs on success.
 *
 * @param {Record<string, any>} data Parsed data returned by loadAndValidate().
 */
export function formatSummary(data) {
  const papers = Array.isArray(data.papers) ? data.papers : [];
  const slugs = Array.isArray(data.paperSlugs) ? data.paperSlugs : [];
  const owners = data.site && Array.isArray(data.site.owner_names) ? data.site.owner_names : [];
  let highlighted = 0;
  for (const paper of papers) {
    const authors = paper && Array.isArray(paper.authors) ? paper.authors : [];
    for (const author of authors) {
      if (isOwnerAuthor(author, owners)) highlighted += 1;
    }
  }
  const pages = slugs.length === 0
    ? '0 paper pages'
    : `${slugs.length} paper page${slugs.length === 1 ? '' : 's'} (${slugs.join(', ')})`;
  return `Data check passed: ${papers.length} paper${papers.length === 1 ? '' : 's'}, ${pages}; ${highlighted} highlighted author${highlighted === 1 ? '' : 's'}.`;
}
