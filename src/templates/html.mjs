/**
 * HTML escaping for every piece of data text emitted by the templates.
 * Pure function; no I/O.
 */

/**
 * Escape the five HTML-significant characters in a string.
 *
 * @param {unknown} value Value to escape.
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}
