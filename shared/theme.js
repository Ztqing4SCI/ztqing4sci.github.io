/*
 * Ztqing4Sci shared three-state theme controller.
 *
 * - Preference cycle on click: system → light → dark → system.
 * - Storage key: localStorage['ztqing4sci.theme'], default 'system'.
 * - Resolves system via matchMedia('(prefers-color-scheme: dark)').
 * - Syncs <html data-theme>, <html data-theme-preference>, style.colorScheme,
 *   <meta name="theme-color">, the single .theme-toggle icon, title and
 *   aria-label.
 * - Labels are owned here, never by a page script: theme.js derives them from
 *   the document language on every render. After the homepage language script
 *   changes <html lang>/data-lang it calls window.Ztqing4SciTheme.refreshLabels(),
 *   so the two scripts cannot overwrite each other with stale state. The page
 *   has no dependency on theme.js at parse time (it is deferred); the public
 *   API is simply unavailable until then, and theme.js paints the initial labels.
 * - Every render dispatches 'ztqing4sci:themechange' on <html> with
 *   { preference, resolved } for passive observers.
 * - Same parsing rules as the inline zero-FOUC boot script in each page head.
 * - Every storage access is guarded; failures keep in-session switching alive.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'ztqing4sci.theme';
  var DEFAULT_PREFERENCE = 'system';
  var VALID_PREFERENCES = ['light', 'dark', 'system'];
  var NEXT_PREFERENCE = { system: 'light', light: 'dark', dark: 'system' };
  var THEME_COLORS = { light: '#FFFFFF', dark: '#0B0C0F' };
  var LABELS = {
    zh: {
      system: '主题：跟随系统（点击切换）',
      light: '主题：浅色（点击切换）',
      dark: '主题：深色（点击切换）'
    },
    en: {
      system: 'Theme: System (click to switch)',
      light: 'Theme: Light (click to switch)',
      dark: 'Theme: Dark (click to switch)'
    }
  };

  var root = document.documentElement;
  var metaThemeColor = document.querySelector('meta[name="theme-color"]');
  var mediaQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
  var toggle = document.querySelector('.theme-toggle');
  var icons = toggle
    ? Array.prototype.slice.call(toggle.querySelectorAll('[data-theme-icon]'))
    : [];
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

  /** The homepage writes data-lang; other pages inherit their language from <html lang>. */
  function isChineseUI() {
    if (root.dataset.lang) return root.dataset.lang === 'zh';
    return /^zh/i.test(root.lang || '');
  }

  /** Refresh title and aria-label for the current preference and current UI language. */
  function renderLabels(pref) {
    if (!toggle) return;
    var labels = isChineseUI() ? LABELS.zh : LABELS.en;
    var label = labels[pref];
    toggle.setAttribute('title', label);
    toggle.setAttribute('aria-label', label);
  }

  /** Apply root attributes, browser hints, the toggle icon/label and notify observers. */
  function renderTheme(pref) {
    var resolved = resolveTheme(pref);
    root.dataset.theme = resolved;
    root.dataset.themePreference = pref;
    root.style.colorScheme = resolved;

    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_COLORS[resolved]);
    }

    if (toggle) {
      toggle.dataset.themePreference = pref;
      icons.forEach(function (icon) {
        // SVG elements do not reliably reflect the HTMLElement `hidden` IDL
        // property, so toggle the attribute that `[hidden]` in base.css targets.
        if (icon.dataset.themeIcon === pref) {
          icon.removeAttribute('hidden');
        } else {
          icon.setAttribute('hidden', '');
        }
      });
    }
    renderLabels(pref);

    var event;
    try {
      event = new CustomEvent('ztqing4sci:themechange', {
        detail: { preference: pref, resolved: resolved }
      });
    } catch (error) {
      event = null;
    }
    if (event) {
      root.dispatchEvent(event);
    }
  }

  /** Change preference (optionally persisting it) and repaint. */
  function applyPreference(value, options) {
    preference = normalizePreference(value);
    if (options && options.persist === true) {
      savePreference(preference);
    }
    renderTheme(preference);
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      applyPreference(NEXT_PREFERENCE[preference], { persist: true });
    });
  }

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

  // Small public interface: read state and let the homepage language script
  // request a label refresh after it has committed a new language to <html>.
  window.Ztqing4SciTheme = Object.freeze({
    getPreference: function () {
      return preference;
    },
    getResolvedTheme: function () {
      return resolveTheme(preference);
    },
    refreshLabels: function () {
      renderLabels(preference);
    }
  });

  // Initial paint: mirror the head boot script and finish the JS-only sync.
  preference = readStoredPreference();
  renderTheme(preference);
})();
