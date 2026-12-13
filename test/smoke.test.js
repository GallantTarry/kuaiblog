const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BIN = path.join(ROOT, 'bin', 'kuaiblog.js');
const pkg = require(path.join(ROOT, 'package.json'));
const kuaiblog = require(path.join(ROOT, 'lib', 'index.js'));

function httpGet(port, reqPath) {
    return new Promise((resolve, reject) => {
        const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method: 'GET' }, (res) => {
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('end', () => {
                const buf = Buffer.concat(chunks);
                resolve({ status: res.statusCode, headers: res.headers, body: buf.toString('utf-8'), raw: buf });
            });
        });
        req.on('error', reject);
        req.end();
    });
}

async function runTests() {
    let passed = 0;
    async function test(name, fn) {
        await fn();
        passed++;
        console.log(`  PASS: ${name}`);
    }

    console.log('[KuaiBlog Smoke Tests]');

    await test('bin/kuaiblog.js uses LF line endings and valid shebang', () => {
        const raw = fs.readFileSync(BIN);
        assert.ok(raw.toString('utf-8').startsWith('#!/usr/bin/env node\n'), 'Shebang must end with LF');
        assert.strictEqual(raw.includes(0x0d), false, 'bin/kuaiblog.js must not contain CR bytes');
    });

    await test('CLI --version and --help work and reject invalid ports', () => {
        const ver = execFileSync(process.execPath, [BIN, '--version'], { encoding: 'utf-8' }).trim();
        assert.strictEqual(ver, pkg.version);

        const help = execFileSync(process.execPath, [BIN, '--help'], { encoding: 'utf-8' });
        assert.ok(help.includes(`KuaiBlog CLI v${pkg.version}`));

        let failed = false;
        try {
            execFileSync(process.execPath, [BIN, 'serve', '--port=99999'], { stdio: 'pipe' });
        } catch (err) {
            failed = err.status === 1;
        }
        assert.strictEqual(failed, true, 'Invalid port should exit with code 1');
    });

    await test('lib/index.d.ts exists and declares all runtime exports', () => {
        const dtsPath = path.join(ROOT, pkg.types);
        assert.ok(fs.existsSync(dtsPath), 'package.json types target must exist');
        const dts = fs.readFileSync(dtsPath, 'utf-8');
        Object.keys(kuaiblog).forEach((fnName) => {
            assert.ok(dts.includes(`export function ${fnName}(`), `Missing declaration for ${fnName}`);
        });
    });

    await test('modular template/assets structure, offline woff2 fonts, zero CDN & zero personal leftovers', () => {
        const tplDir = path.join(ROOT, 'template');
        const assetsDir = path.join(tplDir, 'assets');

        // Legacy directories & removed plugins must not exist
        assert.strictEqual(fs.existsSync(path.join(tplDir, 'css')), false, 'Legacy template/css should be removed');
        assert.strictEqual(fs.existsSync(path.join(tplDir, 'js')), false, 'Legacy template/js should be removed');
        assert.strictEqual(fs.existsSync(path.join(assetsDir, 'js', 'docsify.min.js')), false);
        assert.strictEqual(fs.existsSync(path.join(assetsDir, 'js', 'zoom-image.min.js')), false);
        assert.strictEqual(fs.existsSync(path.join(assetsDir, 'js', 'docsify-sidebar-collapse.min.js')), false);
        assert.strictEqual(fs.existsSync(path.join(assetsDir, 'css', 'Inter_and_Noto_Serif_SC.css')), false);
        assert.strictEqual(fs.existsSync(path.join(assetsDir, 'css', 'Cinzel+Decorative.css')), false);

        // Required modular files must exist
        [
            'assets/css/fonts.css',
            'assets/css/theme-dark.css',
            'assets/css/theme-light.css',
            'assets/js/docsify@4.js',
            'assets/js/site-auth.js',
            'assets/js/docsify-setup.js',
            'assets/js/site-interactions.js',
            'assets/js/tukuai-audio.js',
            'assets/js/tukuai-player.js'
        ].forEach((rel) => {
            assert.ok(fs.existsSync(path.join(tplDir, rel)), `Missing required template file: ${rel}`);
        });

        // Every ./assets/... href/src referenced in template/index.html must exist
        const html = fs.readFileSync(path.join(tplDir, 'index.html'), 'utf-8');
        const assetRefs = [...html.matchAll(/(?:href|src)="(\.\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)].map(m => m[1]);
        assert.ok(assetRefs.length >= 25, 'Expected modular CSS and JS references in template/index.html');
        assetRefs.forEach((ref) => {
            const abs = path.resolve(tplDir, ref);
            assert.ok(fs.existsSync(abs), `Broken asset reference in template/index.html: ${ref}`);
        });

        // Every woff2 referenced in assets/css/fonts.css must exist and start with wOF2 magic bytes
        const fontsCssPath = path.join(assetsDir, 'css', 'fonts.css');
        const fontsCss = fs.readFileSync(fontsCssPath, 'utf-8');
        const fontUrls = [...fontsCss.matchAll(/url\(['"]?([^'")\s]+\.woff2)['"]?\)/g)].map(m => m[1]);
        assert.ok(fontUrls.length >= 100, `Expected >= 100 bundled woff2 references, got ${fontUrls.length}`);
        const uniqueFonts = new Set(fontUrls);
        uniqueFonts.forEach((relUrl) => {
            const absFont = path.resolve(path.dirname(fontsCssPath), relUrl);
            assert.ok(fs.existsSync(absFont), `Missing bundled font file: ${relUrl}`);
            const header = fs.readFileSync(absFont).subarray(0, 4).toString('ascii');
            assert.strictEqual(header, 'wOF2', `Invalid WOFF2 magic header for ${relUrl}`);
        });

        // Zero external Google Fonts URLs in template/index.html and template/assets/css/*.css
        assert.strictEqual(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html), false, 'index.html must not reference Google Fonts');
        fs.readdirSync(path.join(assetsDir, 'css')).forEach((file) => {
            if (!file.endsWith('.css')) return;
            const css = fs.readFileSync(path.join(assetsDir, 'css', file), 'utf-8');
            assert.strictEqual(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(css), false, `${file} must not reference Google Fonts`);
        });

        // Zero personal site leftovers & zero Chinese prose/comments in authored template HTML/CSS/JS
        const personalKeywords = ['满载而归', '野生土块', '个人创作', '574185', '少侠', 'udsye', 'kale...', '土块'];
        const cjkCharRe = /[\u3400-\u9FFF\uF900-\uFAFF]/;
        const authoredFiles = [
            path.join(ROOT, 'bin', 'kuaiblog.js'),
            path.join(ROOT, 'lib', 'index.js'),
            path.join(ROOT, 'lib', 'index.d.ts'),
            path.join(tplDir, 'index.html'),
            path.join(tplDir, 'kuaiblog.config.js'),
            path.join(tplDir, 'build_sidebar.js'),
            path.join(tplDir, 'build_feed.js'),
            ...fs.readdirSync(path.join(assetsDir, 'css')).filter(f => f.endsWith('.css')).map(f => path.join(assetsDir, 'css', f)),
            ...['site-auth.js', 'docsify-setup.js', 'site-interactions.js', 'tukuai-audio.js', 'tukuai-player.js', 'docsify-mermaid.js']
                .map(f => path.join(assetsDir, 'js', f))
        ];
        authoredFiles.forEach((filePath) => {
            const txt = fs.readFileSync(filePath, 'utf-8');
            personalKeywords.forEach((kw) => {
                assert.strictEqual(txt.includes(kw), false, `Personal keyword "${kw}" leaked in ${path.relative(ROOT, filePath)}`);
            });
            assert.strictEqual(cjkCharRe.test(txt), false, `Unexpected CJK characters found in ${path.relative(ROOT, filePath)}`);
        });

        // Node syntax check on all authored JS files
        [
            path.join(ROOT, 'bin', 'kuaiblog.js'),
            path.join(ROOT, 'lib', 'index.js'),
            path.join(tplDir, 'build_sidebar.js'),
            path.join(tplDir, 'build_feed.js'),
            path.join(assetsDir, 'js', 'site-auth.js'),
            path.join(assetsDir, 'js', 'docsify-setup.js'),
            path.join(assetsDir, 'js', 'site-interactions.js'),
            path.join(assetsDir, 'js', 'tukuai-audio.js'),
            path.join(assetsDir, 'js', 'tukuai-player.js'),
            path.join(assetsDir, 'js', 'docsify-mermaid.js')
        ].forEach((jsFile) => {
            execFileSync(process.execPath, ['--check', jsFile], { stdio: 'pipe' });
        });
    });

    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'kuaiblog-test-'));
    const blogDir = path.join(tmpBase, 'site');
    const legacyDir = path.join(tmpBase, 'legacy-site');
    const siblingDir = path.join(tmpBase, 'site-secret');

    try {
        await test('init scaffolds workspace and skips empty folders / root filename categories', () => {
            kuaiblog.init(blogDir);
            assert.ok(fs.existsSync(path.join(blogDir, 'index.html')));
            assert.ok(fs.existsSync(path.join(blogDir, '_sidebar.md')));
            assert.ok(fs.existsSync(path.join(blogDir, 'assets', 'js', 'search-version.js')));
            assert.ok(fs.existsSync(path.join(blogDir, 'assets', 'css', 'fonts.css')));
            assert.ok(fs.existsSync(path.join(blogDir, 'feed.xml')));

            const initialFeed = fs.readFileSync(path.join(blogDir, 'feed.xml'), 'utf-8');
            assert.strictEqual(initialFeed.includes('<category>Getting-Started.md</category>'), false);

            // Add empty folder, nested post, private folder, and CNAME
            fs.mkdirSync(path.join(blogDir, 'posts', 'EmptyAssets'), { recursive: true });
            fs.mkdirSync(path.join(blogDir, 'posts', 'Tech'), { recursive: true });
            fs.mkdirSync(path.join(blogDir, 'posts', 'Private'), { recursive: true });
            fs.writeFileSync(path.join(blogDir, 'posts', 'Tech', 'Note 2.md'), '# Second Note\n\nThis is a nested article with enough summary text.\n');
            fs.writeFileSync(path.join(blogDir, 'posts', 'Private', 'Secret.md'), '# Secret\n\nShould be excluded from RSS feed.\n');
            fs.writeFileSync(path.join(blogDir, 'CNAME'), 'blog.example.org\n');

            const res = kuaiblog.build(blogDir);
            assert.strictEqual(res.feed.skipped, false);
            assert.strictEqual(res.feed.count, 2);

            const sidebar = fs.readFileSync(path.join(blogDir, '_sidebar.md'), 'utf-8');
            assert.strictEqual(sidebar.includes('EmptyAssets'), false, 'Empty directories should not appear in sidebar');
            assert.ok(sidebar.includes('* Tech\n'), 'Non-empty directory should appear in sidebar');
            assert.ok(sidebar.includes('[Note 2](posts/Tech/Note%202.md)'), 'Spaces should be URL-encoded');

            const feed = fs.readFileSync(path.join(blogDir, 'feed.xml'), 'utf-8');
            assert.ok(feed.includes('<link>https://blog.example.org/</link>'), 'CNAME should auto-populate siteUrl');
            assert.ok(feed.includes('<category>Tech</category>'), 'Nested directory should become category');
            assert.strictEqual(feed.includes('Secret'), false, 'Private folder should be excluded from RSS');
        });

        await test('buildSidebar preserves legacy js/search-version.js for pre-v1.2.0 workspaces', () => {
            fs.mkdirSync(path.join(legacyDir, 'js'), { recursive: true });
            fs.mkdirSync(path.join(legacyDir, 'posts'), { recursive: true });
            fs.writeFileSync(path.join(legacyDir, 'index.html'), '<script src="./js/search-version.js"></script>\n');
            fs.writeFileSync(path.join(legacyDir, 'posts', 'Hello.md'), '# Hello\n\nLegacy layout test.\n');

            kuaiblog.buildSidebar(legacyDir);
            assert.ok(fs.existsSync(path.join(legacyDir, 'js', 'search-version.js')), 'Legacy workspace should update js/search-version.js');
            assert.strictEqual(fs.existsSync(path.join(legacyDir, 'assets')), false, 'Legacy workspace should not create assets/ directory');
        });

        await test('standalone build_sidebar.js and build_feed.js match library output', () => {
            const beforeSidebar = fs.readFileSync(path.join(blogDir, '_sidebar.md'), 'utf-8');
            const beforeVer = fs.readFileSync(path.join(blogDir, 'assets', 'js', 'search-version.js'), 'utf-8');

            execFileSync(process.execPath, ['build_sidebar.js'], { cwd: blogDir, stdio: 'pipe' });
            execFileSync(process.execPath, ['build_feed.js'], { cwd: blogDir, stdio: 'pipe' });

            assert.strictEqual(fs.readFileSync(path.join(blogDir, '_sidebar.md'), 'utf-8'), beforeSidebar);
            assert.strictEqual(fs.readFileSync(path.join(blogDir, 'assets', 'js', 'search-version.js'), 'utf-8'), beforeVer);
            const standaloneFeed = fs.readFileSync(path.join(blogDir, 'feed.xml'), 'utf-8');
            assert.ok(standaloneFeed.includes('<category>Tech</category>'));
            assert.strictEqual(standaloneFeed.includes('<category>Getting-Started.md</category>'), false);
        });

        await test('serve serves modular assets & woff2 fonts and blocks path traversal & malformed URIs', async () => {
            fs.mkdirSync(siblingDir, { recursive: true });
            fs.writeFileSync(path.join(siblingDir, 'leak.txt'), 'TOP_SECRET');

            const server = kuaiblog.serve(blogDir, 0);
            await new Promise(resolve => server.once('listening', resolve));
            const port = server.address().port;

            try {
                const okRes = await httpGet(port, '/');
                assert.strictEqual(okRes.status, 200);
                assert.ok(okRes.body.includes('./assets/js/docsify-setup.js'));

                const setupRes = await httpGet(port, '/assets/js/docsify-setup.js');
                assert.strictEqual(setupRes.status, 200);
                assert.ok(setupRes.body.includes('window.$docsify'));

                const fontsCssRes = await httpGet(port, '/assets/css/fonts.css');
                assert.strictEqual(fontsCssRes.status, 200);
                const firstFontMatch = fontsCssRes.body.match(/url\(['"]?\.\.\/(fonts\/[^'")\s]+\.woff2)['"]?\)/);
                assert.ok(firstFontMatch, 'fonts.css should reference local ../fonts/*.woff2 files');

                const fontRes = await httpGet(port, `/assets/${firstFontMatch[1]}`);
                assert.strictEqual(fontRes.status, 200);
                assert.strictEqual(fontRes.headers['content-type'], 'font/woff2');
                assert.strictEqual(fontRes.raw.subarray(0, 4).toString('ascii'), 'wOF2');

                const notFound = await httpGet(port, '/does-not-exist.txt');
                assert.strictEqual(notFound.status, 404);

                const badUri = await httpGet(port, '/%E0%A4%A');
                assert.strictEqual(badUri.status, 400);

                // Encoded slash traversal bypasses WHATWG URL dot-segment normalization; must return 403
                const traversal1 = await httpGet(port, '/..%2fsite-secret/leak.txt');
                assert.strictEqual(traversal1.status, 403);
                assert.strictEqual(traversal1.body.includes('TOP_SECRET'), false);

                const traversal2 = await httpGet(port, '/posts/..%2f..%2fsite-secret/leak.txt');
                assert.strictEqual(traversal2.status, 403);
                assert.strictEqual(traversal2.body.includes('TOP_SECRET'), false);

                // Encoded dot-segment clamped by URL parser must never leak sibling content
                const traversal3 = await httpGet(port, '/%2e%2e/site-secret/leak.txt');
                assert.ok(traversal3.status === 403 || traversal3.status === 404);
                assert.strictEqual(traversal3.body.includes('TOP_SECRET'), false);
            } finally {
                await new Promise(resolve => server.close(resolve));
            }
        });

        await test('template/assets/js/docsify-setup.js hook.beforeEach protects code, isolates media dividers, and fixes table CJK bold', () => {
            const setupJs = fs.readFileSync(path.join(ROOT, 'template', 'assets', 'js', 'docsify-setup.js'), 'utf-8');
            const match = setupJs.match(/hook\.beforeEach\(function \(content\) \{([\s\S]*?)return content;\s*\}\);/);
            assert.ok(match, 'Could not locate hook.beforeEach in template/assets/js/docsify-setup.js');

            const escapeHtml = (str) => String(str)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
            const transform = new Function('content', 'escapeHtml', `${match[1]} return content;`);

            const sample = [
                '```markdown',
                '@[video](media/videos/demo.mp4)',
                '**注意：**代码块内不应被替换',
                '\\(x + y\\)',
                '```',
                '',
                '行内 `@[video](media/videos/inline.mp4)` 与 `**测试：**` 应保留。',
                '',
                '正文里的 **`<tag>`** 与 **注意：**文字 和 @[video](media/videos/real.mp4) 以及 \\\\(a+b\\\\) 应被转换。',
                '',
                '| 年份 | 事件 |',
                '| :--- | :--- |',
                '| **2014** | 社区分裂，**io.js** 诞生 |',
                '',
                '<tukuai-player url="media/videos/Yellow.mp4" title="Yellow"></tukuai-player>',
                '---',
                '',
                '<tukuai-audio',
                '  url="media/music/demo.mp3"',
                '  name="Track"',
                '  artist="Artist">',
                '</tukuai-audio>',
                '---'
            ].join('\n');

            const out = transform(sample, escapeHtml);
            assert.ok(out.includes('```markdown\n@[video](media/videos/demo.mp4)\n**注意：**代码块内不应被替换'), 'Fenced code block must remain intact');
            assert.ok(out.includes('`@[video](media/videos/inline.mp4)`'), 'Inline code shortcode must remain intact');
            assert.ok(out.includes('`**测试：**`'), 'Inline code bold text must remain intact');
            assert.ok(out.includes('<strong><code>&lt;tag&gt;</code></strong>'), 'Bold inline code outside fences should be converted and escaped');
            assert.ok(out.includes('<strong>注意：</strong>文字'), 'CJK punctuation bold should be converted');
            assert.ok(out.includes('<tukuai-player url="media/videos/real.mp4"></tukuai-player>'), 'Real shortcode should be converted');
            assert.ok(out.includes('\\(a+b\\)'), 'Double-escaped LaTeX should be normalized');
            assert.ok(out.includes('| **2014** | 社区分裂，<strong>io.js</strong> 诞生 |'), 'Table CJK bold must not cross cells');
            assert.ok(out.includes('<tukuai-player url="media/videos/Yellow.mp4" title="Yellow"></tukuai-player>\n\n\n---') || out.includes('<tukuai-player url="media/videos/Yellow.mp4" title="Yellow"></tukuai-player>\n\n---'), 'Single-line media tag must be separated from following --- by blank line');
            assert.ok(/<\/tukuai-audio>\n\n+---/.test(out), 'Multi-line media tag must be separated from following --- by blank line');
        });
    } finally {
        fs.rmSync(tmpBase, { recursive: true, force: true });
    }

    console.log(`\n[KuaiBlog] All ${passed} smoke tests passed.`);
}

runTests().catch((err) => {
    console.error('\n[KuaiBlog] Smoke test failed:', err);
    process.exit(1);
});
