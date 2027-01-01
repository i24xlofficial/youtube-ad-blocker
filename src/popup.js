'use strict';

const el = {
  toggle: document.getElementById('toggle'),
  status: document.getElementById('status'),
  sub: document.getElementById('sub'),
  today: document.getElementById('stat-today'),
  total: document.getElementById('stat-total'),
  pause: document.getElementById('pause'),
  autoSkip: document.getElementById('auto-skip'),
  hideShorts: document.getElementById('hide-shorts'),
};

let state = {
  enabled: true,
  pausedUntil: 0,
  autoSkip: true,
  hideShorts: false,
  stats: { today: 0, total: 0 },
};

function isPaused() {
  return Number(state.pausedUntil) > Date.now();
}

function formatCount(n) {
  const v = Math.max(0, Number(n) || 0);
  if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (v >= 10000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(v);
}

function formatRemaining(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${mins}m`;
}

function render() {
  const paused = isPaused();
  const active = state.enabled !== false && !paused;

  el.toggle.checked = active;
  el.status.textContent = active ? 'Protection on' : paused ? 'Paused' : 'Protection off';
  el.sub.textContent = active
    ? 'Ads are blocked on YouTube.'
    : paused
      ? `Resumes automatically in ${formatRemaining(state.pausedUntil - Date.now())}.`
      : 'Ads will show on YouTube.';
  document.body.classList.toggle('off', !active);

  el.today.textContent = formatCount(state.stats && state.stats.today);
  el.total.textContent = formatCount(state.stats && state.stats.total);

  el.autoSkip.checked = state.autoSkip !== false;
  el.hideShorts.checked = state.hideShorts === true;

  el.pause.textContent = paused ? 'Resume now' : 'Pause for 1 hour';
  el.pause.disabled = state.enabled === false;
  el.pause.classList.toggle('resume', paused);
}

async function send(message) {
  try {
    const res = await chrome.runtime.sendMessage(message);
    return res && !res.error ? res : null;
  } catch {
    return null;
  }
}

function mergeState(res) {
  if (res && !res.error) {
    state = res;
    render();
    return true;
  }
  return false;
}

async function refresh() {
  mergeState(await send({ type: 'get-state' }));
}

el.toggle.addEventListener('change', async () => {
  const wanted = el.toggle.checked;
  state.enabled = wanted;
  state.pausedUntil = 0;
  render();
  if (!mergeState(await send({ type: 'set-enabled', enabled: wanted }))) {
    refresh();
  }
});

el.pause.addEventListener('click', async () => {
  if (el.pause.disabled) return;
  const wasPaused = isPaused();
  const res = await send(
    wasPaused ? { type: 'resume' } : { type: 'pause', durationMs: 60 * 60 * 1000 }
  );
  if (!mergeState(res)) refresh();
});

el.autoSkip.addEventListener('change', async () => {
  const value = el.autoSkip.checked;
  state.autoSkip = value;
  render();
  if (!mergeState(await send({ type: 'set-option', key: 'autoSkip', value }))) {
    refresh();
  }
});

el.hideShorts.addEventListener('change', async () => {
  const value = el.hideShorts.checked;
  state.hideShorts = value;
  render();
  if (!mergeState(await send({ type: 'set-option', key: 'hideShorts', value }))) {
    refresh();
  }
});

refresh();

// Keep the pause countdown fresh and re-sync once the pause should have ended.
setInterval(() => {
  if (!isPaused()) return;
  if (Number(state.pausedUntil) <= Date.now()) refresh();
  else render();
}, 15000);
