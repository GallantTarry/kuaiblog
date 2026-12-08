const fs = require('fs');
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

const configPath = path.resolve(process.cwd(), 'kuaiblog.config.js');
const config = fs.existsSync(configPath) ? require(configPath) : {};
const rssCfg = config.rss || {};

if (rssCfg.enable === false) {
    console.log('[KuaiBlog] RSS generation is disabled in kuaiblog.config.js.');
    process.exit(0);
}

const targetDir = normalizeRelDir(config.contentDir || 'posts');
const outputFile = rssCfg.outputFile || 'feed.xml';
const siteTitle = config.title || 'KuaiBlog';
const siteDesc = config.description || '';
const maxItems = rssCfg.maxItems || 30;
const language = rssCfg.language || 'zh-CN';
const excludeDirs = Array.isArray(rssCfg.excludeDirs) ? rssCfg.excludeDirs : ['Private'];

let siteUrl = typeof config.siteUrl === 'string' ? config.siteUrl.trim() : '';
if (!siteUrl && fs.existsSync('CNAME')) {
    const cname = fs.readFileSync('CNAME', 'utf-8').trim();
    if (cname) {
        siteUrl = /^https?:\/\//i.test(cname) ? cname : 'https://' + cname;
    }
}
if (!siteUrl) {
    siteUrl = 'https://example.com/';
}
if (!siteUrl.endsWith('/')) {
    siteUrl += '/';
}

function xmlEscape(s) {
    return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function collectMd(dir, list = []) {
    if (!fs.existsSync(dir)) return list;
    sortNames(fs.readdirSync(dir)).forEach(name => {
        if (name.startsWith('.')) return;
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) {
            if (excludeDirs.includes(name)) return;
            collectMd(full, list);
        } else if (/\.md$/i.test(name)) {
            list.push(full.replace(/\\/g, '/'));
        }
    });
    return list;
}

function gitFirstCommitDates() {
    const map = new Map();
    try {
        const out = execFileSync(
            'git', ['-c', 'core.quotepath=false', 'log', '--relative', '--name-only', '--format=@@%aI', '--', targetDir],
            { encoding: 'utf-8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }
        );
        let date = null;
        out.split(/\r?\n/).forEach(line => {
            if (line.startsWith('@@')) date = line.slice(2);
            else if (line.trim() && date) map.set(line.trim(), date);
        });
    } catch (_) {
        // Fallback to file mtime if git history is unavailable
    }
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

console.log(`[KuaiBlog] Generating ${outputFile}...`);
const dates = gitFirstCommitDates();
const targetPrefix = targetDir + '/';
const items = collectMd(targetDir).map(file => {
    const content = fs.readFileSync(file, 'utf-8');
    const dt = new Date(dates.get(file) || fs.statSync(file).mtime);
    const encoded = file.split('/').map(encodeURIComponent).join('/');
    const innerRel = file.startsWith(targetPrefix) ? file.slice(targetPrefix.length) : file;
    const innerParts = innerRel.split('/');
    const category = innerParts.length > 1 ? innerParts[0] : '';
    return {
        title: extractTitle(content, path.basename(file, path.extname(file))),
        link: `${siteUrl}#/${encoded}`,
        date: dt,
        desc: summarize(content),
        category
    };
}).sort((a, b) => b.date - a.date).slice(0, maxItems);

const lastBuild = items.length ? items[0].date : new Date();
const safeSiteUrl = xmlEscape(siteUrl);
const safeSelfUrl = xmlEscape(`${siteUrl}${outputFile.replace(/^\/+/, '')}`);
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
console.log(`[KuaiBlog] Updated ${outputFile} (${items.length} items).`);
