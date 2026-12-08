English | [简体中文](README.zh-CN.md)

# KuaiBlog

**KuaiBlog** (`kuaiblog`) is a zero-bundler Docsify Markdown blog and knowledge-base engine that transforms a plain folder of `.md` articles into a full-featured static site — ready to host on GitHub Pages, Cloudflare Pages, Netlify, or any static file server.

### Key Highlights
- **Zero Build Step & Offline-Ready**: No Webpack/Vite bundler required. Bundles Docsify v4, MathJax, Mermaid 12.2.0, Chart.js, D3.js v7, Spectral.js, APlayer, DPlayer, and Viewer.js locally out of the box.
- **Dual Visual Themes**: Seamlessly toggle between **Geek Dark** (emerald & zinc glassmorphism) and **Pastel Light** (aurora gradient) via a 500ms long-press on the bottom-right floating button.
- **Rich Technical & Media Writing**: IDE-grade Prism token highlighting, LaTeX math (including AI double-backslash auto-fix), Mermaid diagrams, `<tukuai-audio>` / `<tukuai-player>` Web Components with automatic route-leave cleanup, and Viewer.js image lightbox.
- **Automatic Indexing & Cache Invalidation**: Deterministic `_sidebar.md` generation, SHA-256 search cache fingerprinting (`js/search-version.js`), and RSS 2.0 (`feed.xml`) with Git first-commit timestamps.
- **CLI + Programmatic API with TypeScript Types**: Ships with `npx kuaiblog` commands, a Windows double-click `.bat` helper, and full TypeScript declarations (`lib/index.d.ts`).

---

## Quick Start & CLI Commands

### 1. Initialize a New Blog

Run `npx kuaiblog init` inside an empty folder (or pass a target directory name):

```bash
npx kuaiblog init my-blog
cd my-blog
```

### 2. Write Markdown Articles

Place your `.md` files and subfolders inside `posts/` (or whatever directory name you set in `contentDir` inside `kuaiblog.config.js`).

### 3. Refresh Sidebar & RSS Feed

Whenever you add, rename, or delete Markdown files, run:

```bash
npx kuaiblog build
```

This regenerates `_sidebar.md`, `js/search-version.js`, and `feed.xml`.

### 4. Local Preview Server

Start a local static server with automatic sidebar regeneration when files in `posts/` change:

```bash
npx kuaiblog serve --port 3000
# Shorthand: npx kuaiblog serve -p 3000
```

### 5. Programmatic Node.js / TypeScript API

KuaiBlog also exports its Node.js API with bundled TypeScript declarations (`lib/index.d.ts`):

```javascript
const { init, build, buildSidebar, buildFeed, serve, loadConfig } = require('kuaiblog');

// Scaffold, build, or preview programmatically
init('./my-blog', { force: false });
const { sidebar, feed } = build('./my-blog');
const server = serve('./my-blog', 3000);
```

---

## Windows One-Click Sidebar Refresh (`.bat` Guide)

On Windows, you do not need to open a terminal and type commands every time you add or rename an article. You can use a `.bat` batch file to refresh `_sidebar.md`, `js/search-version.js`, and `feed.xml` with a single double-click.

### 1. Built-In `refresh_sidebar.bat`

When you run `npx kuaiblog init`, a ready-to-use `refresh_sidebar.bat` file is automatically created in your blog's root directory.

### 2. How to Write the `.bat` File Manually

If you ever want to create or customize this batch script yourself:

1. Right-click inside your blog's root folder (the same folder that contains `index.html`, `build_sidebar.js`, and `build_feed.js`).
2. Select **New -> Text Document**, and rename it to `refresh_sidebar.bat` (make sure the file extension is `.bat` and not `.bat.txt`).
3. Right-click `refresh_sidebar.bat`, click **Edit** (or open with Notepad / VS Code), paste the following script, and save it with **UTF-8** encoding:

```bat
@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ===================================================
echo   [KuaiBlog] Refreshing _sidebar.md and feed.xml...
echo ===================================================
echo.

node build_sidebar.js
node build_feed.js

echo.
echo ===================================================
echo   Done! Press any key to close this window...
echo ===================================================
pause >nul
```

#### What Each Line Does:
- `@echo off`: Hides raw command echoes so the console output stays clean.
- `chcp 65001 >nul`: Switches the Windows command prompt code page to UTF-8 so Unicode symbols and non-ASCII folder names print cleanly.
- `cd /d "%~dp0"`: Automatically changes the working directory to the exact folder where the `.bat` file resides (even if launched via a Desktop shortcut or across drive letters).
- `node build_sidebar.js`: Scans your `contentDir` folder, URL-encodes all file paths into `_sidebar.md`, and updates the SHA-256 search cache fingerprint in `js/search-version.js`.
- `node build_feed.js`: Regenerates the RSS 2.0 `feed.xml` file from your latest articles.
- `pause >nul`: Keeps the console window open after completion so you can verify the article count before pressing any key to exit.

> **Alternative using `npx`**: If you prefer not to keep `build_sidebar.js` and `build_feed.js` in your root folder, replace the two `node ...` lines with `call npx kuaiblog build`.

### 3. How to Use It

1. Make sure [Node.js](https://nodejs.org/) (v16 or newer) is installed on your Windows machine.
2. Add, edit, rename, or move your `.md` articles inside your `posts/` folder.
3. **Double-click `refresh_sidebar.bat`** in Windows File Explorer.
4. Wait about 1 second until the window displays `Updated _sidebar.md` and `Done! Press any key to close this window...`, then press any key to close it.
5. *(Optional Tip)* Right-click `refresh_sidebar.bat` and select **Send to -> Desktop (create shortcut)** so you can refresh your blog directory directly from your Windows Desktop.

---

## Configuration (`kuaiblog.config.js`)

All site settings live in `kuaiblog.config.js` at the root of your blog. It uses a UMD wrapper so both Node.js build scripts (`require`) and the browser runtime (`window.$kuaiblog`) share the same file:

```javascript
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.$kuaiblog = factory();
    }
})(typeof self !== 'undefined' ? self : this, function () {
    /** @type {import('kuaiblog').KuaiBlogConfig} */
    return {
        // 1. Site Metadata
        title: 'KuaiBlog',
        description: 'A Geek-Dark & Pastel-Light Docsify blog engine with rich media and visualization support.',
        // Leave empty to auto-detect from a root CNAME file, or set e.g. 'https://yourdomain.com/'
        siteUrl: '',

        // 2. Content Directory (where your Markdown articles are stored)
        contentDir: 'posts',
        homeLabel: 'Home',
        homeFile: 'README.md',

        // 3. Sidebar & Theme
        sidebarTitle: 'Experience more.',
        rebootRedirectUrl: '', // External URL to open after CRT shutdown animation (empty = return home)
        defaultTheme: 'dark',  // 'dark' | 'light'

        // 4. Full-Text Search
        search: {
            placeholder: '🔍 Search articles...',
            noData: '😭 No matching results found!',
            depth: 6
        },

        // 5. Client-Side Password Lock for Private Folders
        auth: {
            enable: false,
            lockedDirKeyword: 'Private',
            password: '123456',
            title: 'Private Space',
            description: 'Please enter the access code to unlock this area',
            placeholder: 'Password',
            buttonText: 'Unlock',
            errorText: 'Incorrect password, please try again'
        },

        // 6. Media Component Defaults (<tukuai-audio> & <tukuai-player>)
        media: {
            defaultArtist: 'KuaiBlog',
            defaultAlbum: 'KuaiBlog Audio',
            defaultVideoTitle: 'snapshot'
        },

        // 7. RSS 2.0 Feed Generation (feed.xml)
        rss: {
            enable: true,
            outputFile: 'feed.xml',
            maxItems: 30,
            language: 'zh-CN',
            excludeDirs: ['Private']
        }
    };
});
```

> **Security Notice (Client-Side Lock Only):** The Private Folder Lock runs entirely in the browser with the password stored in plain text inside `kuaiblog.config.js`. It only deters casual visitors and does not provide real encryption or server-side access control—**please do not place truly private or sensitive information** in locked folders.

---

## Built-In Features & Recommended Markdown Syntax

### 1. Video Player (`<tukuai-player>`)
Use the `<tukuai-player>` custom component in your Markdown articles (supports setting `title` for the built-in camera snapshot download filename):

```html
<tukuai-player url="media/videos/demo.mp4" title="demo"></tukuai-player>
```
> *Shortcode alternative*: `@[video](media/videos/demo.mp4)` (quick syntax when a custom snapshot title is not needed).

### 2. Audio Player (`<tukuai-audio>`)
Use the `<tukuai-audio>` custom component for APlayer music cards with system MediaSession lock-screen controls and automatic route-leave cleanup:

```html
<tukuai-audio
  url="media/music/demo.mp3"
  name="Track Title"
  artist="Artist Name"
  cover="media/music/cover.png">
</tukuai-audio>
```
> *Shortcode alternative*: `@[audio](media/music/demo.mp3, Track Title, Artist Name, media/music/cover.png)`

### 3. Images & Path Resolution Rules (`![alt](...)`)
Use standard Markdown image syntax (automatically enhanced with Viewer.js zoomable lightbox gallery on click):

```markdown
![Network Diagram](../../media/diagram.jpg)
```

> **Important Note on Relative Paths (`media/...` vs `../media/...` / `../../media/...`)**:
> - **HTML Custom Tags (`<tukuai-player>` / `<tukuai-audio>`)** resolve `url` and `cover` relative to the root `index.html`, so always start directly with `media/videos/demo.mp4` or `media/music/demo.mp3`.
> - **Standard Markdown Images (`![...](...)`)** are resolved by Docsify relative to the **current `.md` article's subfolder depth**. For example, if your article is one level deep (`posts/my-post.md`), use `../media/diagram.jpg`; if it is two levels deep (`posts/category/my-post.md`), use `../../media/diagram.jpg`.

### 4. Dual Themes, Math & Offline Visualization
- **Dual Theme Long-Press Toggle**: Click the bottom-right floating circle button (`.sidebar-toggle`) to collapse/expand the sidebar; **long-press it for 500ms** to switch between **Geek Dark** and **Pastel Light** themes.
- **LaTeX Mathematics**: Supports `$...$`, `$$...$$`, `\(...\)`, `\[...\]`, and automatically normalizes double-escaped `\\(...\\)` / `\\[...\\]` copied from AI assistants (while safely skipping code blocks).
- **Mermaid Diagrams & Data Visualization**: Bundled with offline Mermaid 12.2.0, Chart.js, D3.js v7, and Spectral.js.

---

## Directory Structure

```text
kuaiblog/
├── package.json                  # npm package manifest, CLI bin, and TypeScript exports
├── CHANGELOG.md                  # Release history
├── THIRD-PARTY-LICENSES.md       # Licenses for bundled offline libraries
├── bin/
│   └── kuaiblog.js               # CLI entry point (init, build, serve)
├── lib/
│   ├── index.js                  # Core Node.js implementation for scaffolding, building, and dev server
│   └── index.d.ts                # TypeScript type definitions for the Node.js API & KuaiBlogConfig
└── template/                     # Blog workspace template copied by `npx kuaiblog init`
    ├── index.html                # Docsify runtime shell, dual-theme CSS variables, and plugin pipeline
    ├── site.webmanifest          # PWA Web App Manifest with 192x192 and 512x512 icon declarations
    ├── favicon.ico               # Root multi-size browser icon for zero-404 `/favicon.ico` lookup
    ├── kuaiblog.config.js        # Unified UMD configuration shared by Node.js scripts and browser runtime
    ├── build_sidebar.js          # Standalone sidebar and SHA-256 search fingerprint generator
    ├── build_feed.js             # Standalone RSS 2.0 feed generator
    ├── refresh_sidebar.bat       # Windows one-click batch script to refresh sidebar and RSS feed
    ├── README.md                 # Default homepage featuring the interactive HELLO WORLD pioneer mosaic
    ├── posts/
    │   └── Getting-Started.md    # Starter Markdown article demonstrating syntax, math, diagrams, and media tags
    ├── css/                      # Local stylesheets (home, vue, prism-vsc-dark-plus, APlayer, DPlayer, Viewer, Mermaid)
    ├── js/                       # Local engines (Docsify 4, MathJax, Mermaid 12, Chart.js, D3 v7, Spectral, Web Components)
    ├── favicon/                  # Default site icons and OpenGraph cover assets
    └── media/
        └── hw-cell.svg           # Grid cell vector asset for the homepage HELLO WORLD mosaic
```

---

## Architecture & Data Flow

```mermaid
flowchart TD
    subgraph ConfigLayer["1. Unified Configuration Layer"]
        CFG["kuaiblog.config.js (UMD Config: Node.js + window.$kuaiblog)"]
    end

    subgraph BuildLayer["2. Node.js Index & Feed Builder (CLI / .bat)"]
        MD["posts/**/*.md + README.md"]
        CLI["bin/kuaiblog.js + lib/index.js"]
        SB["build_sidebar.js (Sorted Scanner + encodeURIComponent)"]
        FD["build_feed.js (git log First-Commit Timestamp + Summary Extractor)"]
        OUT_SB["_sidebar.md (Docsify Navigation Tree)"]
        OUT_VER["js/search-version.js (12-char SHA-256 Content Fingerprint)"]
        OUT_RSS["feed.xml (RSS 2.0 Atom Feed)"]
    end

    subgraph RuntimeLayer["3. Browser Client Runtime (index.html)"]
        VER_CHK["Search Cache Validator (localStorage docsify.search.* Purge)"]
        DOC["Docsify v4 Router + Root Sidebar Alias + Hook Pipeline"]
        PRE["Markdown Preprocessor (Code-Safe LaTeX + CJK Bold Fix + Media Shortcodes)"]
        RENDER["DOM Enhancement (Prism Token Subdivision + Viewer.js + IntersectionObserver)"]
        WC["Custom Web Components (tukuai-audio APlayer + tukuai-player DPlayer)"]
        UI["Interactive Shell (500ms Long-Press Theme Toggle + Folder Auth Gate + CRT Reboot)"]
    end

    CFG -->|"require() in Node.js"| CLI
    CFG -->|"require() in Node.js"| SB
    CFG -->|"require() in Node.js"| FD
    CFG -->|"<script> sets window.$kuaiblog"| UI
    CFG -->|"<script> sets window.$kuaiblog"| DOC

    MD -->|"fs.readdirSync + fs.readFileSync"| SB
    MD -->|"git log --relative --format=@@%aI + fs.statSync"| FD
    CLI -->|"npx kuaiblog build"| SB
    CLI -->|"npx kuaiblog build"| FD
    SB -->|"URL-encoded Markdown links"| OUT_SB
    SB -->|"crypto.createHash('sha256')"| OUT_VER
    FD -->|"XML-escaped items"| OUT_RSS

    OUT_VER -->|"window.__SEARCH_VERSION__"| VER_CHK
    OUT_SB -->|"Hash route fetch"| DOC
    VER_CHK -->|"Auto-clear stale index"| DOC
    DOC -->|"hook.beforeEach"| PRE
    PRE -->|"Transformed Markdown"| RENDER
    PRE -->|"@audio / @video tags"| WC
    RENDER -->|"Hydrated article DOM"| UI
```

### End-to-End Flow & Core Technologies

| Stage | Data Flow (From -> To) | Core Technologies | What It Accomplishes |
| :--- | :--- | :--- | :--- |
| **1. Workspace Scaffolding & Config** | `template/*` -> User blog directory + `kuaiblog.config.js` | Node.js `fs.copyFileSync`, UMD module export (`module.exports` / `window.$kuaiblog`), TypeScript `.d.ts` | Initializes a self-contained static blog workspace where Node.js build scripts and the browser runtime share a single config file without bundlers. |
| **2. Sidebar & Search Fingerprint Generation** | `posts/**/*.md` + `README.md` -> `_sidebar.md` + `js/search-version.js` | Deterministic sorted traversal, empty-folder pruning, per-segment `encodeURIComponent`, `crypto.createHash('sha256')` | Generates a nested Markdown sidebar supporting spaces, emojis, and CJK paths, and computes a deterministic 12-character SHA-256 fingerprint of all article contents. |
| **3. RSS 2.0 Feed Construction** | `posts/**/*.md` + `.git` history -> `feed.xml` | `child_process.execFileSync('git')` (`--relative`), paragraph summarizer, XML entity escaping, `CNAME` auto-detection | Extracts each post's H1 title, first-commit timestamp (with `mtime` fallback), subdirectory category, and plain-text summary while excluding private directories. |
| **4. Search Cache & Route Aliasing** | `js/search-version.js` + `_sidebar.md` -> Browser `localStorage` & Router | `window.__SEARCH_VERSION__`, `localStorage` prefix scanning (`docsify.search.*`), Docsify `alias` (`/.*/_sidebar.md` -> `/_sidebar.md`) | Purges stale Docsify full-text search indexes automatically when content hashes change, and routes nested folder navigation to the root `_sidebar.md` without 404 requests. |
| **5. Markdown Preprocessing & Media Hydration** | Raw `.md` response -> Docsify `hook.beforeEach` -> Custom Elements | Code-block-protected regex pipeline, Web Components (`<tukuai-audio>`, `<tukuai-player>`), APlayer, DPlayer, `navigator.mediaSession` | Normalizes double-escaped LaTeX (`\\[...\\]`, `\\(...\\)`), fixes CJK punctuation bolding edge cases without corrupting code fences, and mounts media players with automatic `disconnectedCallback()` teardown. |
| **6. Post-Render DOM & Theme Engine** | Rendered `.markdown-section` -> `hook.doneEach` -> Interactive UI | Prism.js token classification (`token-type`, `token-control`), MathJax (`tex-mml-svg.js`), Mermaid 12.2.0, Viewer.js, `IntersectionObserver`, Pointer Events | Applies IDE-grade syntax coloring, wraps responsive tables, binds image lightbox zoom, animates scroll reveal, enforces session-based folder password locks, and toggles Geek Dark / Pastel Light themes via a 500ms pointer long-press. |

---

## License

MIT — see [LICENSE](LICENSE). Bundled third-party library licenses are listed in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
