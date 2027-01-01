// Runs in the isolated world on YouTube pages.
// Handles the in-player fallback (auto-skip, mute, overlay close), the CSS
// flags for ad/shorts hiding, and the "blocked" counter reports.
(() => {
  'use strict';

  const DEFAULTS = { enabled: true, pausedUntil: 0, autoSkip: true, hideShorts: false };
  const settings = { ...DEFAULTS };

  let mutedByUs = false;
  let adInProgress = false;
  let lastActive = null;

  function isActive() {
    return settings.enabled !== false && !(settings.pausedUntil > Date.now());
  }

  function setFlags() {
    const root = document.documentElement;
    if (!root) return;
    root.setAttribute('data-ytab', isActive() ? '1' : '0');
    root.setAttribute('data-ytab-shorts', settings.hideShorts === true ? '1' : '0');
  }

  function reportStats(count) {
    try {
      chrome.runtime.sendMessage({ type: 'add-stats', count }).catch(() => {});
    } catch {
      // Extension context may be invalidated after reload/update.
    }
  }

  function restoreAudio() {
    if (!mutedByUs) return;
    const video = document.querySelector('#movie_player video') || document.querySelector('video');
    if (video) video.muted = false;
    mutedByUs = false;
  }

  function closeOverlayAds() {
    document
      .querySelectorAll('.ytp-ad-overlay-close-button, .ytp-ad-overlay-close-container')
      .forEach((btn) => {
        try {
          btn.click();
        } catch {
          // ignore
        }
      });
  }

  function skipAds() {
    closeOverlayAds();

    const player = document.getElementById('movie_player');
    if (!player) return;

    const adShowing =
      player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting');

    if (!adShowing) {
      adInProgress = false;
      restoreAudio();
      return;
    }

    if (!adInProgress) {
      adInProgress = true;
      reportStats(1);
    }

    const video = player.querySelector('video.html5-main-video') || player.querySelector('video');
    if (!video) return;

    // Click "Skip Ad" when YouTube offers it.
    document
      .querySelectorAll('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button')
      .forEach((btn) => {
        try {
          btn.click();
        } catch {
          // ignore
        }
      });

    // Mute the ad while fast-forwarding it.
    if (!video.muted) {
      video.muted = true;
      mutedByUs = true;
    }

    // Jump to the end of the ad so the player ends it immediately.
    const duration = video.duration;
    if (Number.isFinite(duration) && duration > 0 && video.currentTime < duration - 0.05) {
      try {
        video.currentTime = duration;
      } catch {
        // ignore
      }
    }
  }

  function tick() {
    const active = isActive();

    if (active !== lastActive) {
      lastActive = active;
      setFlags();
      if (!active) {
        restoreAudio();
        adInProgress = false;
        return;
      }
    }

    if (!active || settings.autoSkip === false) {
      if (mutedByUs) restoreAudio();
      adInProgress = false;
      return;
    }

    skipAds();
  }

  // Stats reported by the MAIN-world player hook when it strips ads.
  window.addEventListener('ytab-ads-stripped', (event) => {
    if (!isActive()) return;
    const raw = Number(event && event.detail);
    const count = Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 50) : 1;
    reportStats(count);
  });

  function applyStored(values) {
    for (const key of Object.keys(DEFAULTS)) {
      if (values && values[key] !== undefined) settings[key] = values[key];
    }
  }

  chrome.storage.local
    .get(DEFAULTS)
    .then((stored) => {
      applyStored(stored);
      lastActive = isActive();
      setFlags();
      tick();
    })
    .catch(() => {
      lastActive = isActive();
      setFlags();
    });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let touched = false;
    for (const key of Object.keys(DEFAULTS)) {
      if (changes[key]) {
        settings[key] = changes[key].newValue !== undefined ? changes[key].newValue : DEFAULTS[key];
        touched = true;
      }
    }
    if (touched) {
      setFlags();
      tick();
    }
  });

  setInterval(tick, 250);

  // If documentElement was not ready at document_start, apply flags once it exists.
  if (!document.documentElement) {
    document.addEventListener('DOMContentLoaded', setFlags, { once: true });
  }
})();
