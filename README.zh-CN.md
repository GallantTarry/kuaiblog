[English](README.md) | 简体中文

# KuaiBlog

**KuaiBlog** (`kuaiblog`) 是一款免打包构建、100% 离线运行的 Docsify Markdown 博客与知识库引擎，可将纯 `.md` 文章文件夹一键转化为完整的静态站点——可直接部署到 GitHub Pages、Cloudflare Pages、Netlify 或任意静态文件服务器。

### 核心特性
- **零构建步骤、100% 离线开箱即用**：无需 Webpack/Vite 打包，也无任何外部字体 CDN 依赖。所有静态资源统一收敛在 `assets/` 下，内置本地版 Docsify v4、MathJax、Mermaid 12.2.0、Chart.js、D3.js v7、Spectral.js、APlayer、DPlayer、Viewer.js 以及离线 `.woff2` 字体（`Noto Serif SC`、`Cinzel Decorative`、`JetBrains Mono`、`Playfair Display`）。
- **双套视觉主题与原生排版体验**：长按右下角悬浮圆点 500 毫秒，即可在**极客暗黑 (Geek Dark)** 与**温柔幻彩 (Pastel Light)** 两套主题之间无缝切换。暗/亮两套主题正文统一使用各设备系统默认字体（`--font-sans`），各级标题自动保护原生彩色 Emoji 渲染。
- **侧边栏无刷新手风琴与流畅切页**：切文章时原地复用 `.sidebar-nav` DOM，仅刷新右侧正文，彻底消除侧边栏闪动；保留手风琴展开/收起与滚动高度补偿，并结合 `requestAnimationFrame` / `requestIdleCallback` 调度保证高帧率切换体验。
- **富文本技术写作与音视频**：内置避免重复编译的 IDE 级 Prism 语义高亮、MathJax 数学公式（自动修复 AI 双反斜杠公式）、表格安全的中文标点加粗修复、Mermaid 流程图、自动隔离 `---` 分隔线且切页自动销毁的 `<tukuai-audio>` / `<tukuai-player>` 自定义组件，以及 Viewer.js 图片画廊灯箱。
- **自动化目录、搜索缓存失效与 CLI/API**：确定性排序生成 `_sidebar.md`（自动跳过空目录）、SHA-256 全文搜索缓存指纹（`assets/js/search-version.js`，自动兼容旧版 `js/search-version.js`）、读取 Git 首次提交时间的 RSS 2.0 订阅源（`feed.xml`）、Windows 双击 `.bat` 刷新脚本与完整 TypeScript 类型声明（`lib/index.d.ts`）。

---

## 快速上手与 CLI 命令

### 1. 初始化新博客

在空白目录下运行 `npx kuaiblog init`（或指定目标文件夹名称）：

```bash
npx kuaiblog init my-blog
cd my-blog
```

### 2. 撰写 Markdown 文章

直接把你的 `.md` 文章和子文件夹放进 `posts/` 目录（或在 `kuaiblog.config.js` 的 `contentDir` 中自定义的名称）。

### 3. 刷新侧边栏目录与 RSS 订阅

每当新增、重命名或删除 Markdown 文章后，运行：

```bash
npx kuaiblog build
```

该命令会自动更新 `_sidebar.md`、`assets/js/search-version.js` 和 `feed.xml`。

### 4. 启动本地预览服务器

启动本地静态服务器，并在 `posts/` 下的文件变动时自动刷新侧边栏：

```bash
npx kuaiblog serve --port 3000
# 简写：npx kuaiblog serve -p 3000
```

### 5. Node.js / TypeScript 编程调用

KuaiBlog 同时导出 Node.js API，并内置完整 TypeScript 类型定义（`lib/index.d.ts`）：

```javascript
const { init, build, buildSidebar, buildFeed, serve, loadConfig } = require('kuaiblog');

// 以编程方式初始化、构建或启动本地预览服务
init('./my-blog', { force: false });
const { sidebar, feed } = build('./my-blog');
const server = serve('./my-blog', 3000);
```

---

## Windows 一键快速刷新目录教程（`.bat` 批处理指南）

在 Windows 系统上，你每次写完或改名文章后**不需要打开终端敲命令**。你可以直接用 `.bat` 批处理文件，鼠标双击一下就自动更新 `_sidebar.md`、`assets/js/search-version.js` 和 `feed.xml`。

### 1. 开箱自带的 `refresh_sidebar.bat`

当你运行 `npx kuaiblog init` 初始化博客时，根目录已经自动为你生成好了现成的 `refresh_sidebar.bat` 文件。

### 2. 如何自己动手编写 `.bat` 文件

如果你想自己新建或定制这个批处理脚本，操作步骤如下：

1. 在你的博客根目录（即包含 `index.html`、`build_sidebar.js` 和 `build_feed.js` 的文件夹）空白处点击**鼠标右键**。
2. 选择 **新建 -> 文本文档**，将其重命名为 `refresh_sidebar.bat`（注意：确保文件后缀名是 `.bat` 而不是 `.bat.txt`）。
3. 右键点击 `refresh_sidebar.bat`，选择 **编辑**（或用记事本 / VS Code 打开），粘贴以下内容并以 **UTF-8** 编码保存：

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

#### 每一行命令的作用解析：
- `@echo off`：隐藏命令行自身的路径回显，让黑框里的输出干净整洁。
- `chcp 65001 >nul`：将 Windows 命令行窗口切换为 UTF-8 编码，防止中文文件名或特殊符号在控制台显示乱码。
- `cd /d "%~dp0"`：自动将当前工作目录切换到该 `.bat` 文件所在的文件夹（哪怕你把这个 `.bat` 发送到了桌面快捷方式，或者跨 `C:` / `D:` 盘点击，它也能精准定位到你的博客根目录）。
- `node build_sidebar.js`：扫描你的文章目录（`contentDir`），对所有路径做 URL 编码生成 `_sidebar.md`，并计算 SHA-256 内容指纹写入 `assets/js/search-version.js`。
- `node build_feed.js`：根据最新文章重新生成 RSS 2.0 订阅文件 `feed.xml`。
- `pause >nul`：执行完毕后保持窗口不闪退，方便你一眼看到扫描了多少篇文章，按任意键即可关闭窗口。

> **使用 `npx` 的替代写法**：如果你不想在博客根目录保留 `build_sidebar.js` 和 `build_feed.js` 两个脚本文件，也可以把 `.bat` 里的两行 `node ...` 替换为一行 `call npx kuaiblog build`。

### 3. 如何使用

1. 确保你的 Windows 电脑已安装 [Node.js](https://nodejs.org/)（建议 v16 及以上版本）。
2. 在 `posts/` 文件夹里新建、修改、重命名或移动你的 `.md` 文章。
3. 在文件夹里直接**鼠标双击 `refresh_sidebar.bat`**。
4. 等待约 1 秒钟，看到黑框提示 `Updated _sidebar.md` 和 `Done! Press any key to close this window...` 后，按键盘任意键关闭窗口即可。
5. *（效率小技巧）* 右键点击 `refresh_sidebar.bat`，选择 **发送到 -> 桌面快捷方式**，以后写完文章直接在桌面双击图标就能刷新目录！

---

## 配置文件说明 (`kuaiblog.config.js`)

全站所有设置均集中在博客根目录的 `kuaiblog.config.js` 中，修改后无需改动 `index.html`。文件采用 UMD 包装，以便 Node.js 构建脚本（`require`）与浏览器运行时（`window.$kuaiblog`）共享同一份配置：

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
        // 1. 站点基础信息
        title: 'KuaiBlog',
        description: 'A Geek-Dark & Pastel-Light Docsify blog engine with rich media and visualization support.',
        // 留空时自动从根目录 CNAME 文件读取域名，也可手动填写如 'https://yourdomain.com/'
        siteUrl: '',

        // 2. 存放 Markdown 文章的文件夹名与首页配置
        contentDir: 'posts',
        homeLabel: 'Home',
        homeFile: 'README.md',

        // 3. 侧边栏顶部标题与主题设置
        sidebarTitle: 'Experience more.',
        rebootRedirectUrl: '', // 点击侧边栏标题触发 CRT 关机动画后跳转的网址（留空则回到首页）
        defaultTheme: 'dark',  // 默认主题：'dark' (极客暗黑) | 'light' (温柔幻彩)

        // 4. 全文搜索配置
        search: {
            placeholder: '🔍 Search articles...',
            noData: '😭 No matching results found!',
            depth: 6
        },

        // 5. 私密文件夹前端密码锁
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

        // 6. 音视频组件默认参数（<tukuai-audio> 与 <tukuai-player>）
        media: {
            defaultArtist: 'KuaiBlog',
            defaultAlbum: 'KuaiBlog Audio',
            defaultVideoTitle: 'snapshot'
        },

        // 7. RSS 2.0 订阅源配置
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

> **安全提示（仅前端密码锁）**：私密目录密码锁完全运行在浏览器端，密码以明文形式保存在 `kuaiblog.config.js` 中。它仅能阻挡普通访客的随意浏览，并不提供真正的加密或服务端访问控制——**请勿在加密目录中存放真正私密或敏感的信息**。

---

## 内置特性与推荐 Markdown 语法

### 1. 插入视频播放器 (`<tukuai-player>`)
推荐使用 `<tukuai-player>` 原生自定义标签插入视频（可通过 `title` 属性自定义点击播放器内照相机截图时保存的 `.png` 文件名；紧邻其下的 `---` 分隔线会自动隔离，切走页面时自动销毁不留残音）：

```html
<tukuai-player url="media/videos/demo.mp4" title="demo"></tukuai-player>
```
> *简写替代语法*：`@[video](media/videos/demo.mp4)`（不需要自定义截图文件名时可用）。

### 2. 插入音乐播放器 (`<tukuai-audio>`)
推荐使用 `<tukuai-audio>` 原生自定义标签插入 APlayer 音乐卡片（支持系统级锁屏媒体控制栏与切页自动停播销毁）：

```html
<tukuai-audio
  url="media/music/demo.mp3"
  name="歌曲名称"
  artist="歌手或作者"
  cover="media/music/cover.png">
</tukuai-audio>
```
> *简写替代语法*：`@[audio](media/music/demo.mp3, 歌曲名称, 歌手或作者, media/music/cover.png)`

### 3. 插入图片与路径层级规则 (`![描述](...)`)
使用标准 Markdown 图片语法（点击图片自动触发 Viewer.js 全屏毛玻璃画廊缩放预览）：

```markdown
![架构示意图](../../media/diagram.jpg)
```

> **关键路径写法说明（为什么视频写 `media/...` 而图片写 `../media/...` 或 `../../media/...`？）**：
> - **音视频 HTML 标签（`<tukuai-player>` / `<tukuai-audio>`）**：浏览器直接以网站根目录的 `index.html` 为基准解析路径，因此无论文章在几级子文件夹下，路径都直接写 `media/videos/demo.mp4` 或 `media/music/demo.mp3`。
> - **Markdown 原生图片（`![...](...)`）**：Docsify 会以**当前 `.md` 文章所在的子文件夹位置**为基准计算相对路径。例如文章放在一级目录（如 `posts/文章.md`），就退一层写 `../media/diagram.jpg`；如果文章放在二级目录（如 `posts/分类名/文章.md`），就需要退两层写 `../../media/diagram.jpg`。

### 4. 双主题切换、离线字体、数学公式与可视化
- **长按切换双主题**：单击右下角悬浮圆点（`.sidebar-toggle`）可收起/展开侧边栏；**长按该圆点 500 毫秒（0.5 秒）**即可在**极客暗黑 (Geek Dark)** 与**温柔幻彩 (Pastel Light)** 两套主题之间无缝切换（首屏内联脚本同步主题，避免白昼模式刷新闪黑）。
- **零 CDN 离线字体排版**：正文统一自动适配各操作系统默认字体（`--font-sans`），标题、装饰体与代码块全部加载本地打包的 `.woff2` 字体（`assets/fonts/`），并自动保留各级标题中的原生彩色 Emoji。
- **LaTeX 数学公式**：原生支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]`，并自动兼容直接从 AI 聊天框复制出来的双反斜杠公式 `\\(...\\)` / `\\[...\\]`（同时安全跳过代码块）。
- **离线可视化全家桶**：内置本地版 Mermaid 12.2.0、Chart.js、D3.js v7 与 Spectral.js 颜料物理混色库。

---

## 目录结构

```text
kuaiblog/
├── package.json                  # npm 包清单、CLI 命令 (bin) 与 TypeScript 导出配置
├── CHANGELOG.md                  # 版本更新日志
├── THIRD-PARTY-LICENSES.md       # 内置离线第三方开源库与网页字体协议清单
├── bin/
│   └── kuaiblog.js               # CLI 命令行入口 (支持 init, build, serve)
├── lib/
│   ├── index.js                  # 脚手架初始化、目录/RSS 构建与本地预览服务器的核心实现
│   └── index.d.ts                # Node.js API 与 KuaiBlogConfig 的 TypeScript 类型声明
└── template/                     # 执行 `npx kuaiblog init` 时复制到用户目录的博客模板
    ├── index.html                # 精简运行时入口（约 163 行，含首屏主题防闪烁内联脚本）
    ├── site.webmanifest          # PWA Web App Manifest 配置（声明 192x192 与 512x512 桌面图标）
    ├── favicon.ico               # 根目录站点图标（避免浏览器默认请求 `/favicon.ico` 产生 404）
    ├── kuaiblog.config.js        # Node.js 脚本与浏览器运行时共享的 UMD 统一配置文件
    ├── build_sidebar.js          # 独立可运行的侧边栏生成与 SHA-256 搜索指纹更新脚本
    ├── build_feed.js             # 独立可运行的 RSS 2.0 订阅源生成脚本
    ├── refresh_sidebar.bat       # Windows 一键刷新侧边栏与 RSS 的批处理脚本
    ├── README.md                 # 默认博客首页（内置交互式 HELLO WORLD 计算机先驱拼图墙）
    ├── posts/
    │   └── Getting-Started.md    # 示例 Markdown 文章（演示代码高亮、公式、流程图与音视频标签）
    ├── assets/                   # 统一静态资源目录（零外部 CDN 依赖）
    │   ├── css/                  # 模块化样式表 (theme-dark, theme-light, fonts, home, vue, prism, 媒体与 Mermaid)
    │   ├── js/                   # 模块化运行时 (site-auth, docsify-setup, site-interactions) 与本地引擎库
    │   └── fonts/                # 本地打包的 .woff2 字体 (Noto Serif SC, Cinzel Decorative, JetBrains Mono, Playfair Display)
    ├── favicon/                  # 默认站点图标与 OpenGraph 封面资源
    └── media/
        └── hw-cell.svg           # 首页 HELLO WORLD 拼图墙空白格矢量占位资源
```

---

## 全链路架构与数据流转图

```mermaid
flowchart TD
    subgraph ConfigLayer["1. 统一配置层 (Unified Configuration Layer)"]
        CFG["kuaiblog.config.js (UMD 双端配置: Node.js + window.$kuaiblog)"]
    end

    subgraph BuildLayer["2. Node.js 索引与订阅构建层 (CLI / .bat)"]
        MD["posts/**/*.md + README.md"]
        CLI["bin/kuaiblog.js + lib/index.js"]
        SB["build_sidebar.js (确定性排序扫描 + encodeURIComponent 编码)"]
        FD["build_feed.js (git log 首次提交时间提取 + 摘要提取器)"]
        OUT_SB["_sidebar.md (Docsify 侧边栏目录树)"]
        OUT_VER["assets/js/search-version.js (12 位 SHA-256 内容指纹)"]
        OUT_RSS["feed.xml (RSS 2.0 Atom 订阅源)"]
    end

    subgraph RuntimeLayer["3. 模块化浏览器运行时 (index.html + assets/)"]
        THEME["首屏主题同步 + 本地字体 (assets/css/theme-dark, theme-light, fonts)"]
        VER_CHK["搜索缓存校验器 (清理过期 localStorage docsify.search.*)"]
        DOC["assets/js/docsify-setup.js (Docsify v4 + 侧边栏无刷新手风琴)"]
        PRE["Markdown 预处理器 (代码块保护公式 + 媒体空行隔离 + 表格安全加粗)"]
        RENDER["DOM 增强渲染 (标题彩色 Emoji + Prism 防重排 + rAF 渐显 + 空闲 Viewer.js)"]
        WC["自定义 Web Components (tukuai-audio APlayer + tukuai-player DPlayer)"]
        UI["site-auth.js + site-interactions.js (私密锁 + 500ms 长按切主题 + CRT 重启)"]
    end

    CFG -->|"Node.js 中 require() 读取"| CLI
    CFG -->|"Node.js 中 require() 读取"| SB
    CFG -->|"Node.js 中 require() 读取"| FD
    CFG -->|"script 标签注入 window.$kuaiblog"| THEME
    CFG -->|"script 标签注入 window.$kuaiblog"| UI
    CFG -->|"script 标签注入 window.$kuaiblog"| DOC

    MD -->|"fs.readdirSync + fs.readFileSync"| SB
    MD -->|"git log --relative --format=@@%aI + fs.statSync"| FD
    CLI -->|"npx kuaiblog build"| SB
    CLI -->|"npx kuaiblog build"| FD
    SB -->|"URL 编码后的 Markdown 链接"| OUT_SB
    SB -->|"crypto.createHash('sha256')"| OUT_VER
    FD -->|"XML 转义后的文章条目"| OUT_RSS

    OUT_VER -->|"window.__SEARCH_VERSION__"| VER_CHK
    OUT_SB -->|"Hash 路由拉取与 DOM 复用"| DOC
    VER_CHK -->|"自动清除过期全文索引"| DOC
    DOC -->|"hook.beforeEach"| PRE
    PRE -->|"转换后的 Markdown"| RENDER
    PRE -->|"空行隔离后的媒体标签"| WC
    RENDER -->|"挂载完成的正文 DOM"| UI
```

### 分阶段流程与核心技术栈

| 阶段 | 数据流向（从哪到哪） | 采用的核心专业技术 | 具体完成的工作 |
| :--- | :--- | :--- | :--- |
| **1. 博客脚手架初始化与统一配置** | `template/*` -> 用户博客目录 + `kuaiblog.config.js` | Node.js `fs.copyFileSync`、UMD 双端模块导出 (`module.exports` / `window.$kuaiblog`)、TypeScript `.d.ts` | 初始化自带统一 `assets/{css,js,fonts}` 结构的静态博客工作区，使 Node.js 构建脚本与浏览器前端运行时共享同一份配置文件，无需任何打包器。 |
| **2. 侧边栏目录树与搜索指纹生成** | `posts/**/*.md` + `README.md` -> `_sidebar.md` + `assets/js/search-version.js` | 确定性排序遍历、空目录剪枝、逐段路径 `encodeURIComponent` 编码、`crypto.createHash('sha256')` | 生成支持空格、Emoji 与中文路径的多级 Markdown 侧边栏，并计算确定性的 12 位 SHA-256 内容指纹（对旧版 `js/search-version.js` 目录自动兼容回落）。 |
| **3. RSS 2.0 订阅源构建** | `posts/**/*.md` + `.git` history -> `feed.xml` | `child_process.execFileSync('git')` (`--relative`)、正文首段摘要提取、XML 实体转义、`CNAME` 自动探测 | 自动提取每篇文章的 H1 标题、Git 首次提交时间戳（无 Git 时回退至 `mtime`）、子目录分类及纯文本摘要，并跳过私密目录。 |
| **4. 首屏主题、离线字体与侧边栏复用** | `index.html` + `assets/css/fonts.css` + `_sidebar.md` -> 稳定外壳 | 首屏内联 `localStorage` 主题同步、115 个本地 `.woff2` 字体文件、`vm._renderSidebar` DOM 复用与内存链接缓存 | 消除刷新主题闪黑，实现零 CDN 离线字体与系统默认正文字体（`--font-sans`），自动清理过期全文搜索缓存，并实现切文章仅刷新正文、侧边栏零闪动的手风琴交互。 |
| **5. Markdown 预处理与音视频挂载** | 原始 `.md` 文本 -> `hook.beforeEach` -> Custom Elements | 代码块保护占位管线、按表格单元格切分的单遍加粗匹配、媒体标签空行隔离、Web Components (`<tukuai-audio>`, `<tukuai-player>`)、APlayer、DPlayer、`navigator.mediaSession` | 在跳过代码块与行内代码的前提下，还原 AI 双反斜杠公式（`\\[...\\]`、`\\(...\\)`）、彻底修复跨列加粗串味与 `---` 分隔线消失问题，并通过 `_initTimer` 与 `disconnectedCallback()` 防止切页残音与重复挂载。 |
| **6. 渲染后 DOM 增强与交互外壳** | `.markdown-section` -> `hook.doneEach` -> 交互 UI | `TreeWalker` 标题 Emoji 包裹 (`.tk-heading-emoji`)、防重复编译的 Prism 词法细分染色、`requestAnimationFrame` 滚动渐显、`requestIdleCallback` Viewer.js、`site-auth.js`、`site-interactions.js` | 保护各级标题原生彩色 Emoji、执行 IDE 级关键字着色、保留流畅滚动渐显动效与响应式表格包裹、执行基于 `sessionStorage` 的私密目录密码锁，以及长按右下角圆点 500ms 切换暗/亮双主题。 |

---

## 开源协议

MIT — 详见 [LICENSE](LICENSE)。内置离线第三方开源库与网页字体的许可协议清单见 [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)。
