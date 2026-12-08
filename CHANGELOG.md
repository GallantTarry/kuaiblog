# Changelog

All notable changes to **KuaiBlog** are documented in this file.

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
