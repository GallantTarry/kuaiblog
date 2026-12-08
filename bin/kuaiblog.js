#!/usr/bin/env node

const path = require('path');
const pkg = require('../package.json');
const { init, build, serve } = require('../lib/index.js');

const args = process.argv.slice(2);
const cmd = args[0] || 'help';

function printHelp() {
    console.log(`
KuaiBlog CLI v${pkg.version}

Usage:
  npx kuaiblog init [dir] [--force]        Initialize a new KuaiBlog project
  npx kuaiblog build                       Regenerate _sidebar.md, search-version.js, and feed.xml
  npx kuaiblog serve [-p|--port 3000]      Start a local preview server with auto-sidebar refresh
  npx kuaiblog --version                   Show version number
  npx kuaiblog --help                      Show this help message
`);
}

function parsePort(cliArgs) {
    let raw = null;
    for (let i = 1; i < cliArgs.length; i++) {
        const arg = cliArgs[i];
        if (arg === '--port' || arg === '-p') {
            raw = cliArgs[i + 1];
            if (raw === undefined) {
                console.error('[KuaiBlog] Missing value for --port option.');
                process.exit(1);
            }
            break;
        }
        if (arg.startsWith('--port=')) {
            raw = arg.slice('--port='.length);
            break;
        }
        if (arg.startsWith('-p=')) {
            raw = arg.slice('-p='.length);
            break;
        }
    }
    if (raw === null) return 3000;
    const port = Number(raw);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        console.error(`[KuaiBlog] Invalid port "${raw}". Expected an integer between 1 and 65535.`);
        process.exit(1);
    }
    return port;
}

if (cmd === '--version' || cmd === '-v') {
    console.log(pkg.version);
    process.exit(0);
}

if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    printHelp();
    process.exit(0);
}

if (cmd === 'init') {
    const dirArg = args.slice(1).find(a => !a.startsWith('-')) || '.';
    const force = args.includes('--force') || args.includes('-f');
    init(path.resolve(process.cwd(), dirArg), { force });
} else if (cmd === 'build' || cmd === 'refresh') {
    build(process.cwd());
} else if (cmd === 'serve' || cmd === 'dev') {
    const port = parsePort(args);
    const server = serve(process.cwd(), port);
    server.on('error', (err) => {
        if (err && err.code === 'EADDRINUSE') {
            console.error(`[KuaiBlog] Port ${port} is already in use. Try another port with --port <number>.`);
        } else {
            console.error(`[KuaiBlog] Failed to start preview server: ${err.message}`);
        }
        process.exit(1);
    });
} else {
    console.error(`[KuaiBlog] Unknown command: ${cmd}`);
    printHelp();
    process.exit(1);
}
