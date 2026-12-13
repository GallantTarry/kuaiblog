# Changelog

All notable changes to **KuaiBlog** are documented in this file.

## [1.2.0] - 2026-12-13

### Added
- **100% offline local web fonts (`template/assets/fonts/` + `assets/css/fonts.css`)**: Locally bundled 115 `.woff2` font files for `Noto Serif SC`, `Cinzel Decorative`, `JetBrains Mono`, and `Playfair Display`, removing all external `fonts.googleapis.com` / `fonts.gstatic.com` network dependencies.
- **Modular `template/assets/` architecture**: Refactored `template/index.html` from 2,117 lines down to ~163 lines by extracting theme styles and runtime logic into `assets/css/theme-dark.css`, `assets/css/theme-light.css`, `assets/css/fonts.css`, `assets/js/site-auth.js`, `assets/js/docsify-setup.js`, and `assets/js/site-interactions.js`, keeping only a compact inline first-paint theme sync script to prevent flash-of-wrong-theme on reload.
- **Flicker-free no-refresh accordion sidebar**: Replaced `docsify-sidebar-collapse.min.js` with native `.sidebar-nav` DOM reuse in `assets/js/docsify-setup.js`. Switching articles only refreshes the main content pane without rebuilding the sidebar DOM, preserves accordion folder behavior with `scrollTop` height compensation, caches link metadata in memory, and eliminates Docsify's repeated anonymous `window.scroll` listener leak.
- **Native color Emoji protection in headings (`h1–h6`)**: Added `enhanceHeadingEmojis()` in `assets/js/docsify-setup.js` with matching CSS rules so emojis inside headings render in native system color emoji fonts rather than being clipped by `h1` gradient `background-clip: text` or captured by serif font glyphs.
- **Backward-compatible search fingerprint path (`lib/index.js`)**: `buildSidebar()` now writes `assets/js/search-version.js` by default while automatically detecting and preserving legacy `js/search-version.js` in pre-v1.2.0 blog workspaces.

### Changed
- **Unified system default body typography**: Switched body prose, inputs, Mermaid diagrams, and APlayer timestamps across both Geek Dark and Pastel Light themes to each device's native system font stack (`--font-sans`), ensuring identical prose typography in dark and light modes while keeping serif/decorative/monospace fonts for headings and code.
- **Cleaner heading visual hierarchy**: Removed the bottom border underline under `h2` headings in both themes and restored proper `h1–h6` theme color inheritance across Docsify `.anchor` links.
- **Article navigation frame-rate optimization**: Preserved the original Scroll Reveal pop-in transition (`translateY(30px)`, `0.8s`) while removing static mass `will-change`, deferring `IntersectionObserver` registration via `requestAnimationFrame`, skipping redundant Prism double-highlighting on already-compiled blocks, deferring `Viewer.js` setup via `requestIdleCallback`, moving light-mode fixed aurora gradients to `body.theme-light::before`, and removing full-page `backdrop-filter` from light-mode `.markdown-section`.

### Fixed
- **Custom media tags (`<tukuai-player>` / `<tukuai-audio>`) + `---` divider bug**: Fixed adjacent `---` rules disappearing or turning media tags into Setext `<h2>` headings by automatically isolating standalone media tags with blank lines in `hook.beforeEach`, styling custom element hosts as `display: block; width: 100%`, adding dark/light themed `<hr>` gradients, and adding `_initTimer` cleanup + re-entry destroy guards in both Web Components.
- **CJK punctuation bolding & narrow table column wrapping**: Replaced multi-pass bold regexes with a single-pass paired matcher scoped per table cell (preventing cross-cell corruption such as `| **2014** | ... **io.js** |`), and updated table cell wrapping to `word-break: normal; overflow-wrap: break-word` with `white-space: nowrap` on `<th>`.
- **Runtime hardening**: Wrapped `decodeURIComponent(vm.route.path)` in `try/catch`, replaced deprecated `keypress` with `keydown` in `site-auth.js`, avoided unnecessary text-node writes in `updateSidebarLock()`, and prevented mobile sidebar interior clicks from triggering bounce flicker.

### Removed
- Removed `docsify-sidebar-collapse.min.js` (keeping `assets/css/sidebar.min.css` for arrow icons), external Google Fonts `@import` rules from `home.css` and `vue.css`, and legacy `css/Inter_and_Noto_Serif_SC.css` / `css/Cinzel+Decorative.css`.

## [1.1.0] - 2026-12-08

### Added
- **TypeScript declarations (`lib/index.d.ts`)**: Added full type definitions for the programmatic Node.js API (`loadConfig`, `buildSidebar`, `buildFeed`, `build`, `init`, `serve`), `KuaiBlogConfig`, and browser global `window.$kuaiblog`, exposed via `package.json` `types` and `exports`.
- **Repository standards & documentation**: Added `.gitignore`, `.gitattributes`, `THIRD-PARTY-LICENSES.md`, `CHANGELOG.md`, and a zero-dependency automated smoke test suite (`test/smoke.test.js`).
- **CLI port flag improvements**: `kuaiblog serve` now supports `--port 3000`, `--port=3000`, `-p 3000`, port validation, and friendly `EADDRINUSE` error messages.
- **OpenGraph cover meta tag**: Added `<meta property="og:image" content="favicon/treasure-cover.png">` in `template/index.html`.

### Fixed
- **Cross-platform CLI execution**: Converted `bin/kuaiblog.js` (and all `.js` files) to LF line endings and set executable permissions (`100755`), fixing `env: node\r: No such file or directory` on macOS and Linux.
- **Dev server security & stability (`serve`)**: Fixed path traversal prefix-bypass vulnerability and relative `cwd` bug using `path.relative`, caught malformed URI `URIError` (returns `400 Bad Request`), expanded static MIME types, and added stream/server error handlers.
- **RSS feed generation (`buildFeed` / `build_feed.js`)**:
  - Fixed `<category>` erroneously outputting root `.md` filenames (e.g. `Getting-Started.md`); categories are now emitted only for nested subdirectories.
  - Cleared default `siteUrl` in `template/kuaiblog.config.js` so `CNAME` auto-detection works out of the box (still falls back to `https://example.com/`).
  - Normalized `contentDir` so `git log` commit timestamps reliably match file paths, and escaped `siteUrl`/`outputFile` in XML output.
- **Sidebar generation (`buildSidebar` / `build_sidebar.js`)**: Added deterministic cross-OS sorting and skipped empty subdirectories that contain no `.md` files.
- **Markdown preprocessing (`template/index.html`)**: Ensured `@[audio]`, `@[video]`, bold-code, and CJK bolding regexes skip fenced code blocks, inline code, and `<pre>`/`<code>` elements so code samples are never corrupted.
- **Browser runtime hardening (`template/index.html`)**:
  - Wrapped `localStorage` and `sessionStorage` accesses in `try/catch` for private-browsing compatibility.
  - Updated `updateSidebarLock()` to modify text nodes via `TreeWalker` instead of rewriting `li.innerHTML`.
  - Escaped `sidebarTitle` before inserting into HTML, cleaned up `IntersectionObserver` instances on route changes, and added `@media print` visibility rules.
  - Removed `maximum-scale=1.0, user-scalable=no` from the viewport meta tag for mobile accessibility.
- **Documentation accuracy**: Reorganized `README.md` and `README.zh-CN.md` to lead with introduction and usage (placing the Mermaid architecture diagram at the end), fixed the `kuaiblog.config.js` example to use the real UMD wrapper, and documented the `media` config section.

### Removed
- Deleted duplicate `template/js/docsify.min.js` (157 KB, byte-identical to `template/js/docsify@4.js`) and unused `template/js/zoom-image.min.js` (9.2 KB).
- Removed dead `#theme-popover` HTML/CSS and legacy `?v=20261117` cache query from `template/index.html`, plus personal default folder names and redundant Google Fonts `@import` in `template/css/home.css`.

## [1.0.3] - 2026-11-27
- Added PWA web manifest (`site.webmanifest`), multi-size icons, root `favicon.ico`, and Docsify root `_sidebar.md` route alias.
- Documented client-side private folder lock security limitations.

## [1.0.2] - 2026-11-25
- Polished Markdown typography and inline code styling.

## [1.0.1] - 2026-11-22
- Documented `<tukuai-player>`, `<tukuai-audio>`, and Markdown image path resolution rules.

## [1.0.0] - 2026-11-22
- Initial public release of KuaiBlog CLI (`init`, `build`, `serve`) and offline Docsify template.
