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
            let body = '';
            res.setEncoding('utf-8');
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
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

    await test('redundant template assets were removed and referenced assets exist', () => {
        assert.strictEqual(fs.existsSync(path.join(ROOT, 'template', 'js', 'docsify.min.js')), false);
        assert.strictEqual(fs.existsSync(path.join(ROOT, 'template', 'js', 'zoom-image.min.js')), false);
        assert.strictEqual(fs.existsSync(path.join(ROOT, 'template', 'js', 'docsify@4.js')), true);
    });

    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'kuaiblog-test-'));
    const blogDir = path.join(tmpBase, 'site');
    const siblingDir = path.join(tmpBase, 'site-secret');

    try {
        await test('init scaffolds workspace and skips empty folders / root filename categories', () => {
            kuaiblog.init(blogDir);
            assert.ok(fs.existsSync(path.join(blogDir, 'index.html')));
            assert.ok(fs.existsSync(path.join(blogDir, '_sidebar.md')));
            assert.ok(fs.existsSync(path.join(blogDir, 'js', 'search-version.js')));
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

        await test('standalone build_sidebar.js and build_feed.js match library output', () => {
            const beforeSidebar = fs.readFileSync(path.join(blogDir, '_sidebar.md'), 'utf-8');
            const beforeVer = fs.readFileSync(path.join(blogDir, 'js', 'search-version.js'), 'utf-8');

            execFileSync(process.execPath, ['build_sidebar.js'], { cwd: blogDir, stdio: 'pipe' });
            execFileSync(process.execPath, ['build_feed.js'], { cwd: blogDir, stdio: 'pipe' });

            assert.strictEqual(fs.readFileSync(path.join(blogDir, '_sidebar.md'), 'utf-8'), beforeSidebar);
            assert.strictEqual(fs.readFileSync(path.join(blogDir, 'js', 'search-version.js'), 'utf-8'), beforeVer);
            const standaloneFeed = fs.readFileSync(path.join(blogDir, 'feed.xml'), 'utf-8');
            assert.ok(standaloneFeed.includes('<category>Tech</category>'));
            assert.strictEqual(standaloneFeed.includes('<category>Getting-Started.md</category>'), false);
        });

        await test('serve serves static files and blocks path traversal & malformed URIs', async () => {
            fs.mkdirSync(siblingDir, { recursive: true });
            fs.writeFileSync(path.join(siblingDir, 'leak.txt'), 'TOP_SECRET');

            const server = kuaiblog.serve(blogDir, 0);
            await new Promise(resolve => server.once('listening', resolve));
            const port = server.address().port;

            try {
                const okRes = await httpGet(port, '/');
                assert.strictEqual(okRes.status, 200);
                assert.ok(okRes.body.includes('window.$docsify'));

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

        await test('template/index.html hook.beforeEach protects code blocks from shortcode/bold transforms', () => {
            const html = fs.readFileSync(path.join(ROOT, 'template', 'index.html'), 'utf-8');
            const match = html.match(/hook\.beforeEach\(function \(content\) \{([\s\S]*?)return content;\s*\}\);/);
            assert.ok(match, 'Could not locate hook.beforeEach in template/index.html');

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
                '正文里的 **`<tag>`** 与 **注意：**文字 和 @[video](media/videos/real.mp4) 以及 \\\\(a+b\\\\) 应被转换。'
            ].join('\n');

            const out = transform(sample, escapeHtml);
            assert.ok(out.includes('```markdown\n@[video](media/videos/demo.mp4)\n**注意：**代码块内不应被替换'), 'Fenced code block must remain intact');
            assert.ok(out.includes('`@[video](media/videos/inline.mp4)`'), 'Inline code shortcode must remain intact');
            assert.ok(out.includes('`**测试：**`'), 'Inline code bold text must remain intact');
            assert.ok(out.includes('<strong><code>&lt;tag&gt;</code></strong>'), 'Bold inline code outside fences should be converted and escaped');
            assert.ok(out.includes('<strong>注意：</strong>文字'), 'CJK punctuation bold should be converted');
            assert.ok(out.includes('<tukuai-player url="media/videos/real.mp4"></tukuai-player>'), 'Real shortcode should be converted');
            assert.ok(out.includes('\\(a+b\\)'), 'Double-escaped LaTeX should be normalized');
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
