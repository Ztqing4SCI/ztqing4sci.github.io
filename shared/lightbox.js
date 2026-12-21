/*
 * Ztqing4Sci figure lightbox — zero dependencies, progressive enhancement.
 *
 * - Targets every .paper-figure img. Each image becomes keyboard-focusable
 *   (role="button", tabindex="0") and opens on click, Enter or Space.
 * - The native <dialog> is created lazily on the first open and promoted to
 *   the top layer with showModal(), so the page behind it is inert.
 * - Close paths: the close button, any click outside the enlarged frame and
 *   close button (panel side bands and dialog padding included), and Escape.
 * - Button/background/Escape closures release the scroll lock synchronously;
 *   the async native close event remains as an idempotent fallback.
 * - While open the page is scroll-locked with a scrollbar-width compensation;
 *   focus moves to the close button and returns to the originating image on close.
 * - The enlarged <img> reuses the image's current src and alt. Without this
 *   script the inline figure is untouched and remains ordinary page content.
 */
(function () {
  'use strict';

  var triggers = Array.prototype.slice.call(document.querySelectorAll('.paper-figure img'));
  if (!triggers.length) return;

  // The enhancement needs the native modal dialog API; otherwise leave images alone.
  var probe = document.createElement('dialog');
  if (typeof HTMLDialogElement === 'undefined' || typeof probe.showModal !== 'function') return;

  var root = document.documentElement;
  var CLOSE_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  var dialog = null;
  var dialogImage = null;
  var closeButton = null;
  var lastTrigger = null;

  /** Lazily create the single shared modal and wire its close paths. */
  function createDialog() {
    var element = document.createElement('dialog');
    element.className = 'lightbox';
    element.setAttribute('aria-label', 'Enlarged figure preview');

    var panel = document.createElement('div');
    panel.className = 'lightbox__panel';

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'lightbox__close';
    button.setAttribute('aria-label', 'Close enlarged figure');
    button.title = 'Close';
    button.innerHTML = CLOSE_ICON;

    var frame = document.createElement('div');
    frame.className = 'figure-frame lightbox__frame';

    var image = document.createElement('img');
    image.className = 'lightbox__image';
    image.decoding = 'async';
    image.alt = '';

    frame.appendChild(image);
    panel.appendChild(button);
    panel.appendChild(frame);
    element.appendChild(panel);
    document.body.appendChild(element);

    button.addEventListener('click', closeLightbox);

    // The frame, the figure image inside it and the close button are the only
    // non-dismissing targets. Panel side bands and dialog padding both close.
    element.addEventListener('click', function (event) {
      var target = event.target;
      if (target instanceof Element && target.closest('.lightbox__frame, .lightbox__close')) {
        return;
      }
      closeLightbox();
    });

    element.addEventListener('cancel', function (event) {
      // Take over Escape so the scroll lock is released before the close task,
      // without waiting for a native close event that may be deferred.
      event.preventDefault();
      closeLightbox();
    });
    element.addEventListener('close', handleClose);

    dialog = element;
    dialogImage = image;
    closeButton = button;
    return element;
  }

  /** Open the modal on the given figure image. */
  function openLightbox(trigger) {
    if (dialog && dialog.open) return;

    if (!dialog) {
      createDialog();
    }
    lastTrigger = trigger;

    dialogImage.alt = trigger.alt || '';
    var naturalWidth = trigger.naturalWidth || parseInt(trigger.getAttribute('width'), 10) || 0;
    var naturalHeight = trigger.naturalHeight || parseInt(trigger.getAttribute('height'), 10) || 0;
    if (naturalWidth > 0 && naturalHeight > 0) {
      dialogImage.width = naturalWidth;
      dialogImage.height = naturalHeight;
    } else {
      dialogImage.removeAttribute('width');
      dialogImage.removeAttribute('height');
    }
    dialogImage.src = trigger.currentSrc || trigger.src;

    // Measure the scrollbar before locking, then compensate so the sticky
    // header and the centred column do not jump horizontally.
    var scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    root.style.setProperty('--lightbox-scrollbar', scrollbarWidth + 'px');
    root.classList.add('lightbox-open');

    dialog.showModal();
    closeButton.focus({ preventScroll: true });
  }

  /** Release the page scroll lock; safe to call repeatedly. */
  function releaseScrollLock() {
    root.classList.remove('lightbox-open');
    root.style.removeProperty('--lightbox-scrollbar');
  }

  /** Hand focus back to the figure that opened the dialog, exactly once. */
  function restoreFocus() {
    var trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && document.contains(trigger)) {
      trigger.focus({ preventScroll: true });
    }
  }

  /**
   * Idempotent completion/fallback for the native `close` event. A stale close
   * task from a previous open must not unlock a dialog that was reopened.
   */
  function handleClose() {
    if (dialog && dialog.open) return;
    releaseScrollLock();
    restoreFocus();
  }

  /**
   * Close on the button, on background clicks and on Escape. Unlock scrolling
   * synchronously before close(), then restore focus once the dialog is closed;
   * the queued `close` event is left as a harmless fallback.
   */
  function closeLightbox() {
    if (!dialog || !dialog.open) return;
    releaseScrollLock();
    dialog.close();
    handleClose();
  }

  triggers.forEach(function (trigger) {
    var description = trigger.alt || '';
    trigger.setAttribute('data-lightbox-ready', '');
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('tabindex', '0');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-label', description ? 'Enlarge figure: ' + description : 'Enlarge figure');
    trigger.setAttribute('title', 'Click to enlarge');

    trigger.addEventListener('click', function () {
      openLightbox(trigger);
    });

    trigger.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        openLightbox(trigger);
      }
    });
  });
})();
