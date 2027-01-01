// Runs in the page's MAIN world at document_start.
// Strips ad metadata from YouTube's player responses before the player sees it.
(() => {
  'use strict';

  const AD_FIELDS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];

  function isEnabled() {
    const root = document.documentElement;
    if (!root) return true;
    return root.getAttribute('data-ytab') !== '0';
  }

  function reportStripped(count) {
    if (!(count > 0)) return;
    try {
      // Heard by content.js (isolated world) to update the popup counter.
      window.dispatchEvent(new CustomEvent('ytab-ads-stripped', { detail: count }));
    } catch {
      // ignore
    }
  }

  // Deletes ad keys from a player response. `removed` approximates how many ads
  // were cancelled (the largest ad array, or 1 for a lone heartbeat parameter).
  function stripPlayerAds(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { changed: false, removed: 0 };
    }
    let changed = false;
    let removed = 0;
    let heartbeat = false;
    for (const key of AD_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      const value = obj[key];
      changed = true;
      if (Array.isArray(value)) removed = Math.max(removed, value.length);
      else if (value) heartbeat = true;
      delete obj[key];
    }
    if (removed === 0 && heartbeat) removed = 1;
    return { changed, removed };
  }

  function isPlayerUrl(url) {
    if (!url) return false;
    try {
      const u = new URL(url, location.href);
      return u.hostname.endsWith('youtube.com') && u.pathname.startsWith('/youtubei/v1/player');
    } catch {
      return String(url).includes('/youtubei/v1/player');
    }
  }

  // 1. Initial page payload: `var ytInitialPlayerResponse = {...}`.
  //    Defining an accessor before page scripts run lets us clean the object on assignment.
  let initialPlayerResponse;
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      enumerable: true,
      get() {
        return initialPlayerResponse;
      },
      set(value) {
        if (isEnabled()) {
          const result = stripPlayerAds(value);
          reportStripped(result.removed);
        }
        initialPlayerResponse = value;
      },
    });
  } catch {
    // If the property cannot be defined, the other hooks still apply.
  }

  // 2. Any JSON parsed by page scripts.
  const nativeParse = JSON.parse;
  JSON.parse = function parse(text, reviver) {
    const result = nativeParse.call(this, text, reviver);
    if (isEnabled()) {
      try {
        reportStripped(stripPlayerAds(result).removed);
      } catch {
        // Never break page parsing.
      }
    }
    return result;
  };

  // 3. fetch() player responses.
  const nativeFetch = window.fetch;
  if (typeof nativeFetch === 'function') {
    window.fetch = async function fetch(input) {
      const response = await nativeFetch.apply(this, arguments);
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (!isPlayerUrl(url) || !isEnabled() || !response || !response.ok) {
          return response;
        }
        const data = await response.clone().json();
        const result = stripPlayerAds(data);
        if (!result.changed) return response;
        reportStripped(result.removed);
        return new Response(JSON.stringify(data), {
          status: response.status,
          statusText: response.statusText,
          headers: { 'Content-Type': 'application/json' },
        });
      } catch {
        return response;
      }
    };
  }

  // 4. XMLHttpRequest player responses (shadow the prototype getters per instance).
  const xhrProto = XMLHttpRequest.prototype;
  const nativeOpen = xhrProto.open;
  const responseDesc = Object.getOwnPropertyDescriptor(xhrProto, 'response');
  const responseTextDesc = Object.getOwnPropertyDescriptor(xhrProto, 'responseText');

  function patchXhr(xhr) {
    if (!responseDesc || !responseTextDesc) return;

    Object.defineProperty(xhr, 'response', {
      configurable: true,
      get() {
        const value = responseDesc.get.call(this);
        if (!isEnabled() || this.readyState !== 4) return value;
        if (value && typeof value === 'object') {
          try {
            reportStripped(stripPlayerAds(value).removed);
          } catch {
            // ignore
          }
          return value;
        }
        if (typeof value === 'string' && value.length > 0) {
          try {
            const data = nativeParse(value);
            const result = stripPlayerAds(data);
            if (result.changed) {
              const text = JSON.stringify(data);
              this.__ytabText = text;
              reportStripped(result.removed);
              return text;
            }
          } catch {
            // ignore
          }
        }
        return value;
      },
    });

    Object.defineProperty(xhr, 'responseText', {
      configurable: true,
      get() {
        if (this.__ytabText !== undefined) return this.__ytabText;
        const value = responseTextDesc.get.call(this);
        if (!isEnabled() || this.readyState !== 4 || typeof value !== 'string' || value.length === 0) {
          return value;
        }
        try {
          const data = nativeParse(value);
          const result = stripPlayerAds(data);
          if (result.changed) {
            const text = JSON.stringify(data);
            this.__ytabText = text;
            reportStripped(result.removed);
            return text;
          }
        } catch {
          // ignore
        }
        return value;
      },
    });
  }

  xhrProto.open = function open(method, url) {
    try {
      if (isPlayerUrl(String(url))) patchXhr(this);
    } catch {
      // ignore
    }
    return nativeOpen.apply(this, arguments);
  };
})();
