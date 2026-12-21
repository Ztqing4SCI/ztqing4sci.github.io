/*
 * Ztqing4Sci shared three-state theme controller (light | dark | system).
 *
 * - Storage key: localStorage['ztqing4sci.theme'], default 'system'.
 * - Resolves system via matchMedia('(prefers-color-scheme: dark)').
 * - Syncs <html data-theme>, <html data-theme-preference>, style.colorScheme,
 *   <meta name="theme-color"> and .theme-btn[data-theme-value] aria-pressed.
 * - Same parsing rules as the inline zero-FOUC boot script in each page head.
 * - Every storage access is guarded; failures keep in-session switching alive.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'ztqing4sci.theme';
  var DEFAULT_PREFERENCE = 'system';
  var VALID_PREFERENCES = ['light', 'dark', 'system'];
  var THEME_COLORS = { light: '#FFFFFF', dark: '#0B0C0F' };

  var root = document.documentElement;
  var metaThemeColor = document.querySelector('meta[name="theme-color"]');
  var mediaQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
  var buttons = Array.prototype.slice.call(document.querySelectorAll('.theme-btn[data-theme-value]'));
  var preference = DEFAULT_PREFERENCE;

  /** Normalise a stored or requested value; anything unknown falls back to system. */
  function normalizePreference(value) {
    return VALID_PREFERENCES.indexOf(value) === -1 ? DEFAULT_PREFERENCE : value;
  }

  /** Read the stored preference; throw-safe (SecurityError etc.) and invalid values fall back. */
  function readStoredPreference() {
    try {
      return normalizePreference(window.localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return DEFAULT_PREFERENCE;
    }
  }

  /** Persist the preference; disabled/quota-full storage must never break the click. */
  function savePreference(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      // Keep the in-memory preference for this page session.
    }
  }

  /** Resolve the preference to the concrete palette currently in effect. */
  function resolveTheme(pref) {
    if (pref !== 'system') return pref;
    return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
  }

  /** Apply root attributes, browser colour-scheme/theme-colour hints and pressed states. */
  function renderTheme(pref) {
    var resolved = resolveTheme(pref);
    root.dataset.theme = resolved;
    root.dataset.themePreference = pref;
    root.style.colorScheme = resolved;

    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_COLORS[resolved]);
    }

    buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.themeValue === pref));
    });
  }

  /** Change preference (optionally persisting it) and repaint. */
  function applyPreference(value, options) {
    preference = normalizePreference(value);
    if (options && options.persist === true) {
      savePreference(preference);
    }
    renderTheme(preference);
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      applyPreference(button.dataset.themeValue, { persist: true });
    });
  });

  // System mode follows OS changes live; explicit light/dark modes ignore them.
  if (mediaQuery) {
    var handleSystemChange = function () {
      if (preference === 'system') {
        renderTheme(preference);
      }
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleSystemChange);
    }
  }

  // Another tab changed, removed or cleared the preference: mirror it without re-saving.
  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    applyPreference(event.key === null ? DEFAULT_PREFERENCE : normalizePreference(event.newValue), {
      persist: false
    });
  });

  // Initial paint: mirror the head boot script and finish the JS-only sync (meta, aria-pressed).
  preference = readStoredPreference();
  renderTheme(preference);
})();
