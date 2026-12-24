/*
 * Ztqing4Sci compatibility for Folio Design v1.2.4.
 *
 * Load synchronously before the deferred, read-only vendor theme controller.
 * First align the stores to the boot's precedence, then let that one real
 * controller render, read preferences and handle clicks, media and storage.
 * On the deferred pass, mirror every controller render without changing its
 * state. This file is not managed by folio-sync.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var LEGACY_KEY = 'ztqing4sci.theme';
  var SHARED_KEY = 'folio.theme';
  var valid = ['system', 'light', 'dark'];

  /** Read a stored choice without treating unavailable storage as a choice. */
  function read(key) {
    try {
      var value = window.localStorage.getItem(key);
      return valid.indexOf(value) === -1 ? null : value;
    } catch (error) {
      return null;
    }
  }

  /** Both keys follow the chosen preference; a failed write never hides a failed read. */
  function mirror(preference, chosenShared) {
    try { window.localStorage.setItem(LEGACY_KEY, preference); } catch (error) { /* Keep the compatibility view alive. */ }
    if (chosenShared) return;
    try { window.localStorage.setItem(SHARED_KEY, preference); } catch (error) { /* Folio can still use the session's state. */ }
  }

  // The ordinary single store behind both public preference APIs is the shared
  // controller key. A valid legacy key takes precedence before its first read.
  // The deferred controller precedes any later storage listener in registration order.
  if (!window.FolioTheme) {
    var preference = read(LEGACY_KEY);
    if (preference === null) preference = read(SHARED_KEY);
    if (preference !== null) mirror(preference);
    return;
  }

  // Expose only the shared controller's existing two read methods, with no
  // private state or extra controller. The site compatibility event is a second
  // listener name over the same resolved detail, including the real startup event.
  var compatibility = window.Ztqing4SciTheme = Object.freeze({
    getPreference: function () { return window.FolioTheme.getPreference(); },
    getResolvedTheme: function () { return window.FolioTheme.getResolvedTheme(); },
  });
  window.addEventListener('ztqing4sci:themechange', function (event) {
    root.dispatchEvent(new CustomEvent('folio:themechange', { detail: event.detail }));
  });

  // The earlier adapter listener aligns the shared key for a legacy-key storage
  // update event. The later managed listener alone handles that event and renders.
  window.addEventListener('storage', function (event) {
    if (event.key !== LEGACY_KEY) return;
    var preference = valid.indexOf(event.newValue) === -1 ? null : event.newValue;
    if (preference === null) preference = compatibility.getPreference();
    try { window.localStorage.setItem(SHARED_KEY, preference); } catch (error) { /* Keep the session theme. */ }
  });

  // Mirror after the controller's real render. Its resolved preference is
  // authoritative even when either storage store is unavailable.
  root.addEventListener('folio:themechange', function (event) {
    mirror(event.detail.preference, true);
  });
})();
