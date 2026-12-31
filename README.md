# MOVLYGAMES

A single-page games and web-app hub built with HTML, CSS, and vanilla JavaScript.

## Features

- Game catalog with search, sorting, favorites, recently played games, and local play-time tracking.
- Game launch settings choose the built-in preview or a new tab; new tabs can use about:blank, a Blob URL, or the normal game URL. Blob URL prefixes vary by browser and site origin.
- Settings keeps themes and quick toggles visible, with fonts, cloak, panic-key, and interface controls in accessible modal panels.
- Home dashboard and announcements page.
- Multiple themes, tab disguise options, an about:blank launcher, and a configurable panic key.
- Optional live-site updates. In Settings, **Debug mode: on** keeps the page on its local HTML, CSS, and JavaScript. **Debug mode: off** allows the live repository sync. The choice is saved in local storage and takes effect after a reload.

## Project layout

- `index.html` — Page markup and script/style entry points.
- `css/` — Base, theme, profile, game-player, feedback, and background styles.
- `js/app.js` — App coordinator, navigation, settings, and page-level state.
- `js/modules/` — Feature modules for catalog loading, game playback, announcements, tutorial, live sync, theme settings, authentication, profile, and feedback.
- `announcements.md` — Local announcement content used by Debug mode.

Feature scripts register their initializers under `window.MovlyModules`; `index.html` loads those modules before `js/app.js`.
