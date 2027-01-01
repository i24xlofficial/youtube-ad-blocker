'use strict';

// Static declarativeNetRequest ruleset declared in manifest.json.
const RULESET_ID = 'ads';
const RESUME_ALARM = 'ytab-resume';
const DEFAULT_SETTINGS = { enabled: true, pausedUntil: 0, autoSkip: true, hideShorts: false };
const DEFAULT_STATS = { date: '', today: 0, total: 0 };
const DEFAULT_PAUSE_MS = 60 * 60 * 1000;

function dateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function loadSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

function isActive(settings, now = Date.now()) {
  return settings.enabled !== false && !(settings.pausedUntil > now);
}

async function setRuleset(on) {
  try {
    await chrome.declarativeNetRequest.updateEnabledRulesets(
      on ? { enableRulesetIds: [RULESET_ID] } : { disableRulesetIds: [RULESET_ID] }
    );
  } catch (err) {
    console.error('[yt-ad-blocker] Failed to update ruleset:', err);
  }
}

async function clearAlarm() {
  try {
    await chrome.alarms.clear(RESUME_ALARM);
  } catch {
    // ignore
  }
}

function badgeTextFor(count) {
  const n = Math.max(0, Number(count) || 0);
  if (n <= 0) return '';
  if (n < 1000) return String(n);
  if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  if (n < 1000000) return Math.floor(n / 1000) + 'k';
  return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
}

// Toolbar badge: shows today's blocked count while protection is active.
async function updateBadge() {
  try {
    if (!chrome.action || !chrome.action.setBadgeText) return;
    const settings = await loadSettings();
    let text = '';
    if (isActive(settings)) {
      const stats = await loadStats();
      text = badgeTextFor(stats.today);
    }
    // Strict black & white badge: white pill, black digits.
    await chrome.action.setBadgeBackgroundColor({ color: '#ffffff' });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#000000' });
    }
    await chrome.action.setBadgeText({ text });
  } catch {
    // Badge updates are cosmetic; never break core flows.
  }
}

async function scheduleResume(pausedUntil) {
  try {
    await chrome.alarms.create(RESUME_ALARM, { when: pausedUntil });
  } catch (err) {
    console.error('[yt-ad-blocker] Failed to schedule resume alarm:', err);
  }
}

// Clears an expired pause and keeps the DNR ruleset in sync with settings.
async function normalizePause() {
  const settings = await loadSettings();
  const now = Date.now();
  if (settings.pausedUntil && settings.pausedUntil <= now) {
    settings.pausedUntil = 0;
    await chrome.storage.local.set({ pausedUntil: 0 });
    await clearAlarm();
  } else if (settings.pausedUntil > now) {
    // Re-arm on startup / popup open in case the alarm was lost.
    await scheduleResume(settings.pausedUntil);
  }
  await setRuleset(isActive(settings));
  await updateBadge();
  return settings;
}

async function loadStats() {
  const { stats } = await chrome.storage.local.get({ stats: DEFAULT_STATS });
  const key = dateKey();
  return {
    date: key,
    today: stats && stats.date === key ? Math.max(0, Number(stats.today) || 0) : 0,
    total: Math.max(0, Number(stats && stats.total) || 0),
  };
}

// Serialize stat increments so concurrent messages cannot overwrite each other.
let statsChain = Promise.resolve();
function addStats(count) {
  const n = Math.min(Math.max(Math.floor(Number(count) || 0), 0), 50);
  if (!n) return Promise.resolve();
  statsChain = statsChain
    .then(async () => {
      const stats = await loadStats();
      await chrome.storage.local.set({
        stats: { date: stats.date, today: stats.today + n, total: stats.total + n },
      });
      await updateBadge();
    })
    .catch(() => {});
  return statsChain;
}

async function getState() {
  const settings = await normalizePause();
  const stats = await loadStats();
  return {
    enabled: settings.enabled !== false,
    pausedUntil: settings.pausedUntil || 0,
    active: isActive(settings),
    autoSkip: settings.autoSkip !== false,
    hideShorts: settings.hideShorts === true,
    stats,
  };
}

async function setEnabled(enabled) {
  const on = Boolean(enabled);
  await chrome.storage.local.set({ enabled: on, pausedUntil: 0 });
  await clearAlarm();
  await setRuleset(on);
}

async function pause(durationMs) {
  const settings = await loadSettings();
  if (settings.enabled === false) return getState();
  const ms = Math.min(Math.max(Number(durationMs) || DEFAULT_PAUSE_MS, 60 * 1000), 24 * 60 * 60 * 1000);
  const pausedUntil = Date.now() + ms;
  await chrome.storage.local.set({ pausedUntil });
  await setRuleset(false);
  await scheduleResume(pausedUntil);
  return getState();
}

async function resume() {
  await chrome.storage.local.set({ pausedUntil: 0 });
  await clearAlarm();
  const settings = await loadSettings();
  await setRuleset(isActive(settings));
  return getState();
}

async function toggleEnabled() {
  const settings = await loadSettings();
  await setEnabled(!isActive(settings));
  return getState();
}

async function setOption(key, value) {
  if (key === 'autoSkip' || key === 'hideShorts') {
    await chrome.storage.local.set({ [key]: Boolean(value) });
  }
  return getState();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return;

  const respond = (promise) => {
    promise
      .then(sendResponse)
      .catch((err) => sendResponse({ error: String(err) }));
    return true;
  };

  switch (message.type) {
    case 'get-state':
      return respond(getState());
    case 'set-enabled':
      return respond(
        (async () => {
          await setEnabled(message.enabled);
          return getState();
        })()
      );
    case 'toggle-enabled':
      return respond(toggleEnabled());
    case 'pause':
      return respond(pause(message.durationMs));
    case 'resume':
      return respond(resume());
    case 'set-option':
      return respond(setOption(message.key, message.value));
    case 'add-stats':
      return respond(addStats(message.count).then(() => ({ ok: true })));
    default:
      return;
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-enabled') {
    toggleEnabled().catch((err) => console.error('[yt-ad-blocker] Command failed:', err));
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm && alarm.name === RESUME_ALARM) {
    normalizePause().catch((err) => console.error('[yt-ad-blocker] Resume failed:', err));
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  await chrome.storage.local.set({
    enabled: stored.enabled !== false,
    autoSkip: stored.autoSkip !== false,
    hideShorts: stored.hideShorts === true,
  });
  await normalizePause();
});

chrome.runtime.onStartup.addListener(() => {
  normalizePause().catch((err) => console.error('[yt-ad-blocker] Startup sync failed:', err));
});
