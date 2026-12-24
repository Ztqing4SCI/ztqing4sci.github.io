/**
 * Inline SVG icon library and the inline brand favicon.
 * Every icon is a 24x24 stroke drawing (Feather-style line geometry) and is
 * hidden from assistive technology; visible labels live next to the icon.
 */

const BRAND_PATH = 'M12 15h29v6.5L22.5 42H41v7H12v-6.5L29.5 22H12z';
const ICONS = Object.freeze({
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  external: '<path d="M7 17 17 7M8 7h9v9"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'arrow-up': '<path d="M12 19V5M5 12l7-7 7 7"/>',
});

/** Solid Z. seal shared with the adaptive favicon. The colour is inherited. */
export function brandMarkSvg() {
  return `<svg class="brand-mark__svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="${BRAND_PATH}" fill="currentColor"/><circle class="brand-mark__dot" cx="49" cy="45.5" r="5.5"/></svg>`;
}

/**
 * Self-contained favicon with light and dark SVG variants in one data URI.
 * Both variants embed the shared geometry as a fallback for SVG favicons that
 * ignore media queries; the surrounding media branch recolours the tile, Z
 * and dot without loading a separate icon file.
 */
export const FAVICON_DATA_URI = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">`
  + '<style>'
  + `rect{fill:#18181B}path{fill:#FFFFFF}circle{fill:#A1A1AA}@media (prefers-color-scheme: dark){rect{fill:#F4F4F5}path{fill:#0B0C0F}circle{fill:#71717A}}`
  + '</style>'
  + `<rect width="64" height="64" rx="14" fill="#18181B"/><path d="${BRAND_PATH}" fill="#FFFFFF"/><circle cx="49" cy="45.5" r="5.5" fill="#A1A1AA"/>`
  + '</svg>',
)}`;

/**
 * Render one inline icon.
 *
 * @param {string} name One of the ICONS keys.
 * @param {string} [extraAttrs] Additional attributes, each preceded by a space.
 * @returns {string}
 */
export function icon(name, extraAttrs = '') {
  if (!Object.prototype.hasOwnProperty.call(ICONS, name)) {
    throw new Error(`Unknown icon: ${name}`);
  }
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extraAttrs}>${ICONS[name]}</svg>`;
}
