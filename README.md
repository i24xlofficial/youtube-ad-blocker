<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="YouTube Ad Blocker icon" />
</p>

<h1 align="center">YouTube Ad Blocker</h1>
<p align="center"><strong>🎬 Clean, uninterrupted viewing on YouTube</strong></p>

<p align="center">
  <img alt="Chrome Extension" src="https://img.shields.io/badge/Chrome-Extension-E11D2E?style=flat-square&labelColor=111111" />
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-E11D2E?style=flat-square&labelColor=111111" />
  <img alt="Four blocking layers" src="https://img.shields.io/badge/4-Layers-E11D2E?style=flat-square&labelColor=111111" />
  <img alt="No tracking" src="https://img.shields.io/badge/No_Tracking-E11D2E?style=flat-square&labelColor=111111" />
  <img alt="MIT License" src="https://img.shields.io/badge/License-MIT-E11D2E?style=flat-square&labelColor=111111" />
  <img alt="Version 1.3.0" src="https://img.shields.io/badge/Version-1.3.0-E11D2E?style=flat-square&labelColor=111111" />
</p>

<p align="center">
  <strong>Watch YouTube without the ads.</strong><br />
  Four layers that back each other up — network blocking, player response stripping, in-player auto-skip and ad-slot hiding.<br />
  White &amp; red. Sharp corners. No build step. Zero accounts. Zero servers. Zero analytics.
</p>

---

## ✨ What it does

YouTube Ad Blocker is a self-contained Manifest V3 Chrome extension that blocks ads on YouTube at every layer it can reach — the network, the player response, the video player itself and the page's ad slots. No dependencies, no remote code, no analytics.

- 🌐 **Network blocking** — blocks YouTube's ad and tracking endpoints before they load.
- 🎬 **Player response stripping** — deletes ad metadata from YouTube's player JSON, so the player never learns about the ad in the first place.
- ⏭️ **In-player fallback** — if an ad still starts, it clicks Skip, mutes the ad, jumps to its end and closes overlay ads.
- 🙈 **Ad-slot hiding** — removes feed, sidebar, masthead, overlay, companion and Shorts ads from the page, plus the empty grid items that wrap them.
- 🎚️ **Full control** — live on/off switch, pause for 1 hour, auto-skip option, optional Shorts hiding and a toolbar badge with today's blocked count.
- 🔒 **Local-only & private** — everything lives in `chrome.storage.local` on your device. No account, no server, no analytics, no remote code.

## 🚀 Install (unpacked)

No build step. No dependencies. Just load the folder.

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this `youtube-ad-blocker` folder (the one containing `manifest.json`).
4. Open or reload `https://www.youtube.com`.
5. Pin **YouTube Ad Blocker** from the puzzle-piece menu to reach the toggle from the toolbar.

> Requires Chrome **111** or newer.

## 🎛️ Features (v1.3)

- 🎨 **White & red redesign** — white background, red icon and red accents, with sharper, less rounded corners across the popup, badge and logo.
- 🎚️ **On/off toggle** — in the popup, applied live (DNR ruleset + page flags).
- 🔢 **Toolbar badge** — shows today's blocked count on the extension icon while protection is active (hidden when off/paused or when the count is 0; compact `1.2k` style above 1000). Red pill, white digits.
- 📊 **Blocked counter** — shows ads blocked *today* and *all time*. It counts ads stripped from player responses (largest ad array per response) plus ads caught by the in-player skip fallback. It is an activity indicator, not an exact network-request count.
- ⏸️ **Pause for 1 hour** — temporarily disables blocking, then auto-resumes via a `chrome.alarms` alarm. The popup shows the remaining time and offers **Resume now**. Pausing is refused while the master switch is off.
- ⏭️ **Auto-skip leftover ads** — turn the in-player skip/mute/overlay fallback on or off without disabling network/player blocking.
- 🙈 **Hide Shorts** — hides Shorts shelves, Shorts grid items and Shorts navigation entries.
- ⌨️ **Keyboard shortcut** — `Ctrl+Shift+Y` (`Command+Shift+Y` on macOS) toggles blocking on/off. Pressing it while paused resumes immediately.
- 🔴 **Logo** — red gradient tile with only slightly rounded corners and a white YouTube-style play badge whose triangle is cut out to show the red tile (generated at 16/32/48/128 px).
- ⚪🔴 **White & red theme** — popup, switches, buttons, badge and logo use a white background with red accents and 1–2px corners. The popup stays white in both light and dark system themes.

## 🧱 The four blocking layers

| Layer | Where | What it blocks |
| --- | --- | --- |
| 🌐 **Network blocking** | `rules/ads.json` (`declarativeNetRequest`) | YouTube ad/tracking endpoints (`/pagead/`, `/ptracking`, `/api/stats/ads`, `/api/stats/atr`, `/get_midroll_info`, `/youtubei/v1/player/ad_break`) and the ad networks YouTube loads (`doubleclick.net`, `googlesyndication.com`, `googleadservices.com`, `adservice.google.com`, `googletagservices.com`, `2mdn.net`). Scoped to YouTube pages via `initiatorDomains`. |
| 🎬 **Player response stripping** | `src/main-hook.js` (MAIN world, `document_start`) | Removes `adPlacements`, `adSlots`, `playerAds` and `adBreakHeartbeatParams` from the initial `ytInitialPlayerResponse`, from `fetch`/`XMLHttpRequest` calls to `/youtubei/v1/player`, and from any JSON parsed by page scripts. |
| ⏭️ **In-player fallback** | `src/content.js` | If an ad still starts (`.ad-showing`), clicks Skip when offered, mutes the ad, jumps `video.currentTime` to the ad's end, and closes banner/image overlay ads. Restores audio when the main video resumes. |
| 🙈 **Ad-slot hiding** | `src/content.css` | Hides feed, Shorts, sidebar, masthead, overlay and companion ad renderers, including the empty grid items that wrap them. |

## 🕹️ Using the popup

Click the toolbar icon to see status, the blocked counters, the pause/resume button and the two option switches. After toggling the master switch, reload open YouTube tabs so the MAIN-world page hook runs again; the other changes (pause, on/off CSS flags, options) apply live through `chrome.storage.onChanged`.

- ✅ **Protection on** — network rules enabled, ad slots hidden, badge counting today's blocks.
- ⏸️ **Paused** — button turns into **Resume now** and counts the time left until blocking returns automatically.
- ⚪ **Protection off** — master switch off; blocking and fallback both stop until you turn it back on.

## 🔐 Permissions & privacy

| Permission | Why |
| --- | --- |
| `storage` | Remembers settings, pause state and stats in `chrome.storage.local`. |
| `declarativeNetRequest` | Applies the static blocking rules in `rules/ads.json`. |
| `alarms` | Wakes the service worker to end a pause automatically. |
| Content-script match `*://*.youtube.com/*` | Injects the page hook, CSS and skip logic only on YouTube. |
| `commands` (manifest key, no permission prompt) | The keyboard shortcut. |

- ❌ No `tabs`, `cookies`, `webRequest`, `<all_urls>`, or remote host access.
- ❌ No remote code, no `eval`/`new Function`, no inline scripts, no network requests from the extension itself, no data collection.
- ✅ Blocking rules are scoped to requests initiated by `youtube.com`; the extension does not change behavior on other sites.
- ✅ The page hook only deletes ad-related keys from player responses and falls back to the original response/value on any error.

## ⚠️ Honest limits

- 🔄 **YouTube changes often** — its player and DOM are updated regularly; if ads reappear, the selectors in `content.js` / `content.css` likely need updating.
- 📺 **Server-stitched ads** — ads stitched into the video stream server-side can't be removed by response stripping; they rely on the skip/mute fallback and may be unskippable if YouTube serves them that way.
- 🚧 **Ad-blocker detection** — YouTube may detect modified player responses and show an "ad blocker" warning or limit playback. If that happens, reload the tab or toggle the extension off; this is a cat-and-mouse area and no unpacked extension can guarantee permanent evasion.
- 🧮 **Approximate counter** — a single response with three ad placements counts as 3, while a skipped ad counts as 1. Ad slots merely hidden by CSS are not counted.
- 🙈 **Best-effort Shorts hiding** — works against YouTube's current markup and may miss new Shorts renderer names.
- ⚖️ **Not an official API** — uses YouTube-facing internals that are not part of a stable public API and may conflict with YouTube's Terms of Service. Use for personal use at your own discretion; not affiliated with or endorsed by YouTube/Google.
- 💻 **Desktop-first** — works on desktop YouTube (`www.youtube.com`, `music.youtube.com`, `m.youtube.com`); the skip logic targets the desktop HTML5 player.

## 🗂️ Project layout

```
youtube-ad-blocker/
├── manifest.json            MV3 manifest, commands, DNR ruleset, content scripts
├── rules/
│   └── ads.json             static declarativeNetRequest rules
├── src/
│   ├── background.js        service worker: settings, pause alarm, stats, commands
│   ├── main-hook.js         MAIN-world page hook (player response stripping + stats events)
│   ├── content.js           isolated-world auto-skip / mute / overlay close / flags
│   ├── content.css          scoped ad-slot hiding + optional Shorts hiding
│   ├── popup.html           popup markup: toggle, stats, pause, options
│   ├── popup.css            white & red theme, always-white background, 2px corners
│   └── popup.js             popup logic: state, pause timer, switches
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── tools/
│   └── generate-icons.js    dependency-free PNG icon generator
├── .gitignore               OS junk and local packaging artifacts
├── LICENSE                  MIT
└── README.md
```

## 🎨 Design

- ⚪🔴 **Palette:** white `#ffffff` background, ink `#111111`, muted `#6b6b6b`, card `#fafafa`, border `#e4e4e4`, brand red `#e11d2e` (hover `#c41425`, soft `#fdecee`, track `#d4d4d4`). Always white — the popup keeps its white background in both light and dark system themes.
- 📐 **Sharp, not soft:** corners are 1–2px with 1px borders — deliberately less rounded than a typical soft-card popup.
- 📦 **Popup size:** 330px wide; header, toggle, counters, pause button, option switches and footer hint.
- 🔴 **Icon:** a red gradient tile with slightly rounded corners and a white play badge whose triangle is cut out so the red tile shows through.

## 🛠️ Regenerate icons

Icons are generated from code — no image libraries needed:

```bash
node tools/generate-icons.js
```

Writes `icons/icon16.png`, `icon32.png`, `icon48.png`, `icon128.png`.

## 🧪 Development checks

There is no bundler or test runner in this folder. To sanity-check the scripts:

```bash
node --check src/background.js
node --check src/main-hook.js
node --check src/content.js
node --check src/popup.js
node tools/generate-icons.js
```

Then load the folder unpacked in Chrome and open `https://www.youtube.com`.

## 📄 License

[MIT](LICENSE) — free to use, modify and share.
