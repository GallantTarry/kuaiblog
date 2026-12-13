import type * as http from 'http';

/** Full-text search plugin configuration. */
export interface KuaiBlogSearchConfig {
    placeholder?: string;
    noData?: string;
    depth?: number;
}

/**
 * Client-side folder password lock configuration.
 * Note: This is a browser-side deterrence gate only and does not provide encryption.
 */
export interface KuaiBlogAuthConfig {
    enable?: boolean;
    lockedDirKeyword?: string;
    password?: string;
    title?: string;
    description?: string;
    placeholder?: string;
    buttonText?: string;
    errorText?: string;
}

/** Defaults for <tukuai-audio> and <tukuai-player> Web Components. */
export interface KuaiBlogMediaConfig {
    defaultArtist?: string;
    defaultAlbum?: string;
    defaultVideoTitle?: string;
}

/** RSS 2.0 feed generator configuration. */
export interface KuaiBlogRssConfig {
    enable?: boolean;
    outputFile?: string;
    maxItems?: number;
    language?: string;
    excludeDirs?: string[];
}

/** Unified UMD configuration stored in `kuaiblog.config.js`. */
export interface KuaiBlogConfig {
    title?: string;
    description?: string;
    /** Public site root URL. Leave empty to auto-detect from a `CNAME` file. */
    siteUrl?: string;
    contentDir?: string;
    homeLabel?: string;
    homeFile?: string;
    sidebarTitle?: string;
    rebootRedirectUrl?: string;
    defaultTheme?: 'dark' | 'light';
    search?: KuaiBlogSearchConfig;
    auth?: KuaiBlogAuthConfig;
    media?: KuaiBlogMediaConfig;
    rss?: KuaiBlogRssConfig;
}

/** Options accepted by `init()`. */
export interface InitOptions {
    /** Overwrite existing files in the target directory. Defaults to `false`. */
    force?: boolean;
}

/** Return value of `buildSidebar()`. */
export interface SidebarBuildResult {
    /** 12-character SHA-256 fingerprint of all indexed Markdown contents. */
    searchVersion: string;
    /** Number of Markdown files included in the fingerprint calculation. */
    count: number;
}

/** Return value of `buildFeed()`. */
export interface FeedBuildResult {
    /** Number of articles emitted into the RSS feed. */
    count: number;
    /** `true` when RSS generation is disabled via `rss.enable === false`. */
    skipped: boolean;
}

/** Return value of `build()`. */
export interface BuildResult {
    sidebar: SidebarBuildResult;
    feed: FeedBuildResult;
}

/** Load `kuaiblog.config.js` from the given directory (returns `{}` if absent). */
export function loadConfig(cwd?: string): KuaiBlogConfig;

/** Scan `contentDir` and regenerate `_sidebar.md` and `assets/js/search-version.js` (falls back to legacy `js/search-version.js` if detected). */
export function buildSidebar(cwd?: string): SidebarBuildResult;

/** Scan `contentDir` and regenerate the RSS 2.0 `feed.xml` feed. */
export function buildFeed(cwd?: string): FeedBuildResult;

/** Run both `buildSidebar()` and `buildFeed()`. */
export function build(cwd?: string): BuildResult;

/** Scaffold a new KuaiBlog workspace from the built-in template and run an initial build. */
export function init(targetDir?: string, options?: InitOptions): void;

/** Build the site and start a local static preview server with live sidebar watching. */
export function serve(cwd?: string, port?: number): http.Server;

declare global {
    interface Window {
        $kuaiblog?: KuaiBlogConfig;
        __SEARCH_VERSION__?: string;
    }
}
