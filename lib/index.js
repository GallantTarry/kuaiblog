const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync } = require('child_process');

function normalizeRelDir(dir) {
    const cleaned = String(dir || 'posts')
        .replace(/\\/g, '/')
        .replace(/^(\.\/)+/, '')
        .replace(/\/+$/, '');
    return cleaned || 'posts';
}

function sortNames(names) {
    return names.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function loadConfig(cwd = process.cwd()) {
    const configPath = path.resolve(cwd, 'kuaiblog.config.js');
    if (fs.existsSync(configPath)) {
        delete require.cache[require.resolve(configPath)];
        return require(configPath);
    }
    return {};
}

function resolveSearchVersionRelPath(rootDir) {
    const indexPath = path.resolve(rootDir, 'index.html');
    if (fs.existsSync(indexPath)) {
        try {
            const html = fs.readFileSync(indexPath, 'utf-8');
            if (/assets\/js\/search-version\.js/i.test(html)) {
                return path.join('assets', 'js', 'search-version.js');
            }
            if (/(?:^|["'./])js\/search-version\.js/i.test(html)) {
                return path.join('js', 'search-version.js');
            }
        } catch (_) {}
    }
    if (!fs.existsSync(path.resolve(rootDir, 'assets')) && fs.existsSync(path.resolve(rootDir, 'js'))) {
        return path.join('js', 'search-version.js');
    }
    return path.join('assets', 'js', 'search-version.js');
}

function buildSidebar(cwd = process.cwd()) {
    const rootDir = path.resolve(cwd);
    const config = loadConfig(rootDir);
    const targetDir = normalizeRelDir(config.contentDir || 'posts');
    const absTargetDir = path.resolve(rootDir, targetDir);
    const outputFile = path.resolve(rootDir, '_sidebar.md');
    const versionRelPath = resolveSearchVersionRelPath(rootDir);
    const versionFile = path.resolve(rootDir, versionRelPath);
    const versionDisplay = versionRelPath.replace(/\\/g, '/');
    const homeLabel = config.homeLabel || 'Home';
    const homeFile = config.homeFile || 'README.md';
    const absHomeFile = path.resolve(rootDir, homeFile);

    let sidebarContent = `* ${homeLabel}\n  * [README](${homeFile})\n`;
    const hashEntries = [];

    function walk(dir, relDir, level = 0) {
        if (!fs.existsSync(dir)) return '';
        let chunk = '';
        const files = sortNames(fs.readdirSync(dir));
        files.forEach(file => {
            if (file.startsWith('.')) return;
            const fullPath = path.join(dir, file);
            const relPath = path.join(relDir, file);
            const stat = fs.statSync(fullPath);
            const indent = '  '.repeat(level);

            if (stat.isDirectory()) {
                const subChunk = walk(fullPath, relPath, level + 1);
                if (subChunk) {
                    chunk += `${indent}* ${file}\n${subChunk}`;
                }
            } else if (/\.md$/i.test(file)) {
                const fileNameWithoutExt = file.replace(/\.md$/i, '');
                const urlPath = relPath.replace(/\\/g, '/');
                const encodedUrlPath = urlPath.split('/').map(part => encodeURIComponent(part)).join('/');
                chunk += `${indent}  * [${fileNameWithoutExt}](${encodedUrlPath})\n`;
                hashEntries.push({ path: urlPath, data: fs.readFileSync(fullPath) });
            }
        });
        return chunk;
    }

    sidebarContent += walk(absTargetDir, targetDir, 0);
    if (fs.existsSync(absHomeFile)) {
        hashEntries.push({ path: homeFile, data: fs.readFileSync(absHomeFile) });
    }

    const hash = crypto.createHash('sha256');
    hashEntries
        .slice()
        .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
        .forEach(entry => {
            hash.update(entry.path);
            hash.update('\0');
            hash.update(entry.data);
            hash.update('\0');
        });
    const searchVersion = hash.digest('hex').slice(0, 12);

    fs.writeFileSync(outputFile, sidebarContent, 'utf-8');
    fs.mkdirSync(path.dirname(versionFile), { recursive: true });
    fs.writeFileSync(versionFile, `window.__SEARCH_VERSION__ = ${JSON.stringify(searchVersion)};\n`, 'utf-8');

    console.log(`[KuaiBlog] Updated _sidebar.md and ${versionDisplay} (fingerprint: ${searchVersion}, files: ${hashEntries.length}).`);
    return { searchVersion, count: hashEntries.length };
}

function buildFeed(cwd = process.cwd()) {
    const rootDir = path.resolve(cwd);
    const config = loadConfig(rootDir);
    const rssCfg = config.rss || {};
    if (rssCfg.enable === false) {
        return { count: 0, skipped: true };
    }

    const targetDir = normalizeRelDir(config.contentDir || 'posts');
    const absTargetDir = path.resolve(rootDir, targetDir);
    const outputFileName = rssCfg.outputFile || 'feed.xml';
    const outputFile = path.resolve(rootDir, outputFileName);
    const siteTitle = config.title || 'KuaiBlog';
    const siteDesc = config.description || '';
    const maxItems = rssCfg.maxItems || 30;
    const language = rssCfg.language || 'zh-CN';
    const excludeDirs = Array.isArray(rssCfg.excludeDirs) ? rssCfg.excludeDirs : ['Private'];

    let siteUrl = typeof config.siteUrl === 'string' ? config.siteUrl.trim() : '';
    const cnamePath = path.resolve(rootDir, 'CNAME');
    if (!siteUrl && fs.existsSync(cnamePath)) {
        const cname = fs.readFileSync(cnamePath, 'utf-8').trim();
        if (cname) {
            siteUrl = /^https?:\/\//i.test(cname) ? cname : 'https://' + cname;
        }
    }
    if (!siteUrl) siteUrl = 'https://example.com/';
    if (!siteUrl.endsWith('/')) siteUrl += '/';

    function xmlEscape(s) {
        return String(s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    }

    function collectMd(dir, relDir, list = []) {
        if (!fs.existsSync(dir)) return list;
        sortNames(fs.readdirSync(dir)).forEach(name => {
            if (name.startsWith('.')) return;
            const full = path.join(dir, name);
            const rel = path.join(relDir, name);
            if (fs.statSync(full).isDirectory()) {
                if (excludeDirs.includes(name)) return;
                collectMd(full, rel, list);
            } else if (/\.md$/i.test(name)) {
                list.push({ full, rel: rel.replace(/\\/g, '/') });
            }
        });
        return list;
    }

    function gitFirstCommitDates() {
        const map = new Map();
        try {
            const out = execFileSync(
                'git', ['-c', 'core.quotepath=false', 'log', '--relative', '--name-only', '--format=@@%aI', '--', targetDir],
                { cwd: rootDir, encoding: 'utf-8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }
            );
            let date = null;
            out.split(/\r?\n/).forEach(line => {
                if (line.startsWith('@@')) date = line.slice(2);
                else if (line.trim() && date) map.set(line.trim(), date);
            });
        } catch (_) {}
        return map;
    }

    function summarize(text, max = 140) {
        const lines = text.replace(/\r/g, '').split('\n');
        let inCode = false;
        for (const raw of lines) {
            const line = raw.trim();
            if (line.startsWith('```')) { inCode = !inCode; continue; }
            if (inCode || !line) continue;
            if (/^(#|>|<|\||[-*+]\s|\d+\.\s|!\[|---|===)/.test(line)) continue;
            const plain = line
                .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
                .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
                .replace(/[*_`~]/g, '')
                .trim();
            if (plain.length < 8) continue;
            return plain.length > max ? plain.slice(0, max) + '…' : plain;
        }
        return '';
    }

    function extractTitle(text, fallback) {
        const m = text.match(/^#\s+(.+)$/m);
        return (m ? m[1] : fallback).trim();
    }

    const dates = gitFirstCommitDates();
    const targetPrefix = targetDir + '/';
    const items = collectMd(absTargetDir, targetDir).map(({ full, rel }) => {
        const content = fs.readFileSync(full, 'utf-8');
        const dt = new Date(dates.get(rel) || fs.statSync(full).mtime);
        const encoded = rel.split('/').map(encodeURIComponent).join('/');
        const innerRel = rel.startsWith(targetPrefix) ? rel.slice(targetPrefix.length) : rel;
        const innerParts = innerRel.split('/');
        const category = innerParts.length > 1 ? innerParts[0] : '';
        return {
            title: extractTitle(content, path.basename(rel, path.extname(rel))),
            link: `${siteUrl}#/${encoded}`,
            date: dt,
            desc: summarize(content),
            category
        };
    }).sort((a, b) => b.date - a.date).slice(0, maxItems);

    const lastBuild = items.length ? items[0].date : new Date();
    const safeSiteUrl = xmlEscape(siteUrl);
    const safeSelfUrl = xmlEscape(`${siteUrl}${outputFileName.replace(/^\/+/, '')}`);
    const safeIconUrl = xmlEscape(`${siteUrl}favicon/favicon-96x96.png`);

    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        '  <channel>',
        `    <title>${xmlEscape(siteTitle)}</title>`,
        `    <link>${safeSiteUrl}</link>`,
        `    <description>${xmlEscape(siteDesc)}</description>`,
        `    <language>${xmlEscape(language)}</language>`,
        `    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
        `    <atom:link href="${safeSelfUrl}" rel="self" type="application/rss+xml"/>`,
        '    <image>',
        `      <url>${safeIconUrl}</url>`,
        `      <title>${xmlEscape(siteTitle)}</title>`,
        `      <link>${safeSiteUrl}</link>`,
        '      <width>96</width>',
        '      <height>96</height>',
        '    </image>',
        ...items.map(it => [
            '    <item>',
            `      <title>${xmlEscape(it.title)}</title>`,
            `      <link>${xmlEscape(it.link)}</link>`,
            `      <guid isPermaLink="true">${xmlEscape(it.link)}</guid>`,
            `      <pubDate>${it.date.toUTCString()}</pubDate>`,
            it.category ? `      <category>${xmlEscape(it.category)}</category>` : null,
            `      <description>${xmlEscape(it.desc)}</description>`,
            '    </item>'
        ].filter(Boolean).join('\n')),
        '  </channel>',
        '</rss>',
        ''
    ].join('\n');

    fs.writeFileSync(outputFile, xml, 'utf-8');
    console.log(`[KuaiBlog] Updated ${outputFileName} (${items.length} items).`);
    return { count: items.length, skipped: false };
}

function build(cwd = process.cwd()) {
    const sidebarRes = buildSidebar(cwd);
    const feedRes = buildFeed(cwd);
    return { sidebar: sidebarRes, feed: feedRes };
}

function copyRecursive(src, dest, force = false) {
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        fs.readdirSync(src).forEach(child => {
            copyRecursive(path.join(src, child), path.join(dest, child), force);
        });
    } else {
        if (!force && fs.existsSync(dest)) return;
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
    }
}

function init(targetDir = process.cwd(), options = {}) {
    const absTarget = path.resolve(targetDir);
    const templateDir = path.resolve(__dirname, '..', 'template');
    fs.mkdirSync(absTarget, { recursive: true });
    copyRecursive(templateDir, absTarget, Boolean(options.force));
    console.log(`[KuaiBlog] Initialized blog workspace at: ${absTarget}`);
    build(absTarget);
}

function serve(cwd = process.cwd(), port = 3000) {
    const rootDir = path.resolve(cwd);
    build(rootDir);

    const MIME_TYPES = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.map': 'application/json; charset=utf-8',
        '.webmanifest': 'application/manifest+json; charset=utf-8',
        '.md': 'text/markdown; charset=utf-8',
        '.txt': 'text/plain; charset=utf-8',
        '.xml': 'application/xml; charset=utf-8',
        '.pdf': 'application/pdf',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.avif': 'image/avif',
        '.ico': 'image/x-icon',
        '.mp3': 'audio/mpeg',
        '.m4a': 'audio/mp4',
        '.ogg': 'audio/ogg',
        '.wav': 'audio/wav',
        '.flac': 'audio/flac',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf'
    };

    const server = http.createServer((req, res) => {
        let relPath;
        try {
            const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
            relPath = decodeURIComponent(parsedUrl.pathname);
        } catch (_) {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Bad Request');
            return;
        }

        if (relPath.includes('\0')) {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Bad Request');
            return;
        }

        if (relPath === '/') relPath = '/index.html';
        const cleanRel = relPath.replace(/^[/\\]+/, '');
        const safePath = path.resolve(rootDir, cleanRel);
        const relToRoot = path.relative(rootDir, safePath);

        if (relToRoot === '..' || relToRoot.startsWith('..' + path.sep) || path.isAbsolute(relToRoot)) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Forbidden');
            return;
        }

        if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }

        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': 'no-cache'
        });

        const stream = fs.createReadStream(safePath);
        stream.on('error', () => {
            if (!res.headersSent) {
                res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Internal Server Error');
            } else {
                res.end();
            }
        });
        stream.pipe(res);
    });

    const config = loadConfig(rootDir);
    const contentDir = path.resolve(rootDir, normalizeRelDir(config.contentDir || 'posts'));
    let watcher = null;
    let watchTimer = null;

    if (fs.existsSync(contentDir)) {
        const triggerRebuild = () => {
            clearTimeout(watchTimer);
            watchTimer = setTimeout(() => {
                try { buildSidebar(rootDir); } catch (_) {}
            }, 200);
        };
        try {
            watcher = fs.watch(contentDir, { recursive: true }, triggerRebuild);
        } catch (_) {
            try {
                watcher = fs.watch(contentDir, triggerRebuild);
            } catch (_) {}
        }
    }

    server.on('close', () => {
        clearTimeout(watchTimer);
        if (watcher) {
            try { watcher.close(); } catch (_) {}
            watcher = null;
        }
    });

    server.listen(port, () => {
        const addr = server.address();
        const actualPort = addr && typeof addr === 'object' ? addr.port : port;
        console.log(`[KuaiBlog] Local preview server running at http://localhost:${actualPort}`);
    });
    return server;
}

module.exports = {
    loadConfig,
    buildSidebar,
    buildFeed,
    build,
    init,
    serve
};
