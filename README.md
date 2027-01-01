# YouTube Ad Blocker

**Made By i24xl**

Black & white UI and logo (strict grayscale, no other colors).

A self-contained Manifest V3 Chrome extension that blocks ads on YouTube using
four layers that back each other up. No build step, no dependencies, no remote
code, no analytics.

## Preview

| Light | Dark |
| --- | --- |
| ![Popup — light theme](docs/popup-light.png) | ![Popup — dark theme](docs/popup-dark.png) |

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this `youtube-ad-blocker` folder.
4. Open or reload `https://www.youtube.com`.
5. Pin the extension via the puzzle-piece menu to reach the toggle from the toolbar.

## What it does

| Layer | Where | What it blocks |
| --- | --- | --- |
| **Network blocking** | `rules/ads.json` (`declarativeNetRequest`) | YouTube ad/tracking endpoints (`/pagead/`, `/ptracking`, `/api/stats/ads`, `/api/stats/atr`, `/get_midroll_info`, `/youtubei/v1/player/ad_break`) and the ad networks YouTube loads (`doubleclick.net`, `googlesyndication.com`, `googleadservices.com`, `adservice.google.com`, `googletagservices.com`, `2mdn.net`). Scoped to YouTube pages via `initiatorDomains`. |
| **Player response stripping** | `src/main-hook.js` (MAIN world, `document_start`) | Removes `adPlacements`, `adSlots`, `playerAds` and `adBreakHeartbeatParams` from the initial `ytInitialPlayerResponse`, from `fetch`/`XMLHttpRequest` calls to `/youtubei/v1/player`, and from any JSON parsed by page scripts. |
| **In-player fallback** | `src/content.js` | If an ad still starts (`.ad-showing`), clicks Skip when offered, mutes the ad, jumps `video.currentTime` to the ad's end, and closes banner/image overlay ads. Restores audio when the main video resumes. |
| **Ad-slot hiding** | `src/content.css` | Hides feed, Shorts, sidebar, masthead, overlay and companion ad renderers, including the empty grid items that wrap them. |

## Features (v1.2)

- **On/off toggle** in the popup, applied live (DNR ruleset + page flags).
- **Toolbar badge** — shows today's blocked count on the extension icon while
  protection is active (hidden when off/paused or when the count is 0; compact
  `1.2k` style above 1000).
- **Blocked counter** — shows ads blocked *today* and *all time*. It counts ads
  stripped from player responses (largest ad array per response) plus ads caught
  by the in-player skip fallback. It is an activity indicator, not an exact
  network-request count.
- **Pause for 1 hour** — temporarily disables blocking, then auto-resumes via a
  `chrome.alarms` alarm. The popup shows the remaining time and offers
  **Resume now**. Pausing is refused while the master switch is off.
- **Auto-skip leftover ads** option — turn the in-player skip/mute/overlay
  fallback on or off without disabling network/player blocking.
- **Hide Shorts** option — hides Shorts shelves, Shorts grid items and Shorts
  navigation entries.
- **Keyboard shortcut** — `Ctrl+Shift+Y` (`Command+Shift+Y` on macOS) toggles
  blocking on/off. Pressing it while paused resumes immediately.
- **Popup credit** — "Made By i24xl".
- **Logo** — black gradient squircle tile with a white YouTube-style play badge
  whose triangle is cut out to show the black tile (generated at 16/32/48/128 px).
- **Black & white theme** — popup, switches, buttons, badge and logo use only
  black, white and gray in both light and dark system themes.

## Popup

Click the toolbar icon to see status, the blocked counters, the pause/resume
button, the two option switches and the credit line. After toggling the master
switch, reload open YouTube tabs so the MAIN-world page hook runs again; the
other changes (pause, on/off CSS flags, options) apply live through
`chrome.storage.onChanged`.

## Permissions

- `storage` — remembers settings, pause state and stats.
- `declarativeNetRequest` — applies the static blocking rules in `rules/ads.json`.
- `alarms` — wakes the service worker to end a pause automatically.
- Content-script match `*://*.youtube.com/*` — injects the page hook, CSS and skip logic only on YouTube.
- `commands` (manifest key, no permission prompt) — the keyboard shortcut.

No `tabs`, `cookies`, `webRequest`, `<all_urls>`, or remote host access.

## Files

```
youtube-ad-blocker/
├─ manifest.json          MV3 manifest, commands, DNR ruleset, content scripts
├─ rules/ads.json         static declarativeNetRequest rules
├─ src/
│  ├─ background.js       service worker: settings, pause alarm, stats, commands
│  ├─ main-hook.js        MAIN-world page hook (player response stripping + stats events)
│  ├─ content.js          isolated-world auto-skip / mute / overlay close / flags
│  ├─ content.css         scoped ad-slot hiding + optional Shorts hiding
│  ├─ popup.html/.css/.js toolbar popup: toggle, stats, pause, options, credit
├─ icons/                 generated PNG icons (16/32/48/128)
├─ tools/generate-icons.js dependency-free icon generator
├─ docs/                  popup screenshots used in this README
├─ .gitignore             OS junk and local packaging artifacts
└─ README.md
```

Regenerate icons with `node tools/generate-icons.js`.

## Security notes

- No remote code, no `eval`/`new Function`, no inline scripts, no network
  requests from the extension itself, no data collection.
- Blocking rules are scoped to requests initiated by `youtube.com`; the
  extension does not change behavior on other sites.
- The page hook only deletes ad-related keys from player responses and falls
  back to the original response/value on any error.

## Limitations (honest ones)

- YouTube changes its player and DOM regularly; if ads reappear, the selectors
  in `content.js` / `content.css` likely need updating.
- Ads stitched into the video stream server-side can't be removed by response
  stripping; they rely on the skip/mute fallback and may be unskippable if
  YouTube serves them that way.
- YouTube may detect modified player responses and show an "ad blocker"
  warning or limit playback. If that happens, reload the tab or toggle the
  extension off; this is a cat-and-mouse area and no unpacked extension can
  guarantee permanent evasion.
- The "Blocked" counter is approximate: a single response with three ad
  placements counts as 3, while a skipped ad counts as 1. Ad slots merely hidden
  by CSS are not counted.
- "Hide Shorts" is best-effort against YouTube's current markup and may miss
  new Shorts renderer names.
- Uses YouTube-facing internals that are not part of a stable public API and
  may conflict with YouTube's Terms of Service. Use for personal use at your
  own discretion; not affiliated with or endorsed by YouTube/Google.
- Works on desktop YouTube (`www.youtube.com`, `music.youtube.com`, `m.youtube.com`);
  the skip logic targets the desktop HTML5 player.
