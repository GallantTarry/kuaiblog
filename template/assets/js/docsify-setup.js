/* Docsify core config, flicker-free accordion sidebar reuse, content enhancement plugins, search cache validator, and MathJax config */
(function () {
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    var kbCfg = window.$kuaiblog || {};
    var searchCfg = kbCfg.search || {};
    var sidebarHeading = kbCfg.sidebarTitle || 'Experience more.';
    var revealObserver = null;
    var revealRafId = 0;

    window.$docsify = {
        name: '<a href="javascript:void(0)" class="reboot-trigger">' + escapeHtml(sidebarHeading) + '</a>',
        repo: '',
        loadSidebar: true,
        alias: {
            '/.*/_sidebar.md': '/_sidebar.md'
        },
        subMaxLevel: 0,
        sidebarDisplayLevel: 0,
        auto2top: true,
        routerMode: 'hash',
        executeScript: true,
        search: {
            maxAge: 86400000,
            paths: 'auto',
            placeholder: searchCfg.placeholder || '🔍 Search articles...',
            noData: searchCfg.noData || '😭 No matching results found!',
            depth: searchCfg.depth || 6,
            hideOtherSidebarContent: false,
        },
        latex: {
            inlineMath: [['$', '$'], ['\\(', '\\)']],
            displayMath: [['$$', '$$'], ['\\[', '\\]']]
        },
        plugins: [
            function (hook, vm) {

                // === 0. Sidebar DOM reuse + flicker-free accordion (refresh only article content on navigation) ===
                var baseSiteTitle = (kbCfg && kbCfg.title) || document.title;
                var lastSidebarSource = null;
                var cachedSidebarLinks = [];
                var currentActiveLi = null;

                function safeDecodeURI(str) {
                    try {
                        return decodeURI(str);
                    } catch (_) {
                        return str;
                    }
                }

                function collapseFolderTree(li) {
                    li.classList.remove('open');
                    li.classList.add('collapse');
                    li.querySelectorAll('li.folder.open').forEach(function (nested) {
                        nested.classList.remove('open');
                        nested.classList.add('collapse');
                    });
                }

                function getDirectAncestors(nav, li) {
                    var ancestors = [];
                    var curr = li ? li.parentElement : null;
                    while (curr && curr !== nav) {
                        if (curr.tagName === 'LI' && curr.classList.contains('folder')) {
                            ancestors.unshift(curr);
                        }
                        curr = curr.parentElement;
                    }
                    return ancestors;
                }

                function markSidebarTree(nav) {
                    if (!nav) return;
                    nav.querySelectorAll('li').forEach(function (li) {
                        if (li.querySelector(':scope > ul:not(.app-sub-sidebar)')) {
                            li.classList.add('folder');
                            li.classList.remove('file');
                        } else {
                            li.classList.add('file');
                            li.classList.remove('folder');
                        }
                    });
                    var rootUl = nav.querySelector(':scope > ul');
                    var displayLevel = (window.$docsify && typeof window.$docsify.sidebarDisplayLevel === 'number')
                        ? window.$docsify.sidebarDisplayLevel
                        : 0;
                    function tagLevels(ul, level) {
                        if (!ul) return;
                        Array.prototype.forEach.call(ul.children, function (li) {
                            if (!li.classList || !li.classList.contains('folder')) return;
                            li.classList.add('level-' + level);
                            if (displayLevel > 0 && level <= displayLevel) {
                                li.classList.add('open');
                                li.classList.remove('collapse');
                            }
                            var subUl = li.querySelector(':scope > ul:not(.app-sub-sidebar)');
                            if (subUl) tagLevels(subUl, level + 1);
                        });
                    }
                    tagLevels(rootUl, 1);

                    // Cache decoded hrefs, titles, and ancestor folders once on initial render for zero-reflow route matching
                    cachedSidebarLinks = Array.prototype.map.call(nav.querySelectorAll('a'), function (link) {
                        var rawHref = link.getAttribute('href') || '';
                        var decodedHref = safeDecodeURI(rawHref);
                        var label = link.title || (link.textContent || '').trim();
                        if (!link.title && label) link.title = label;
                        return {
                            link: link,
                            li: link.parentNode,
                            href: decodedHref,
                            sortLen: rawHref.length,
                            title: label,
                            ancestors: getDirectAncestors(nav, link.parentNode)
                        };
                    }).sort(function (a, b) {
                        return b.href.length - a.href.length;
                    });
                    currentActiveLi = nav.querySelector('li.active');
                }

                function updateActiveSidebarLink(router) {
                    if (!router || !cachedSidebarLinks.length) return null;
                    var currentUrl = safeDecodeURI(router.toURL(router.getCurrentPath()));
                    var matched = null;
                    for (var i = 0; i < cachedSidebarLinks.length; i++) {
                        var entry = cachedSidebarLinks[i];
                        if (entry.href && currentUrl.indexOf(entry.href) === 0) {
                            matched = entry;
                            break;
                        }
                    }

                    var nextActiveLi = matched ? matched.li : null;
                    if (currentActiveLi && currentActiveLi !== nextActiveLi) {
                        currentActiveLi.classList.remove('active');
                    }
                    if (nextActiveLi && nextActiveLi !== currentActiveLi) {
                        nextActiveLi.classList.add('active');
                    }
                    currentActiveLi = nextActiveLi;

                    document.title = matched && matched.title
                        ? matched.title + ' - ' + baseSiteTitle
                        : baseSiteTitle;
                    return matched;
                }

                function syncAccordionToAncestors(ancestors) {
                    if (!ancestors || !ancestors.length) return;
                    // Skip DOM mutations when all ancestor folders are already open to avoid reflow and animation replay
                    if (ancestors.every(function (folder) { return folder.classList.contains('open'); })) {
                        return;
                    }
                    ancestors.forEach(function (folder) {
                        var parentUl = folder.parentElement;
                        if (parentUl) {
                            Array.prototype.forEach.call(parentUl.children, function (sibling) {
                                if (sibling !== folder && sibling.classList.contains('open')) {
                                    collapseFolderTree(sibling);
                                }
                            });
                        }
                        folder.classList.add('open');
                        folder.classList.remove('collapse');
                    });
                }

                function toggleAccordionFolder(folderLi) {
                    var sidebar = document.querySelector('.sidebar');
                    var beforeTop = folderLi.getBoundingClientRect().top;

                    if (folderLi.classList.contains('open')) {
                        collapseFolderTree(folderLi);
                    } else {
                        // Accordion mode: collapse sibling folders at the same level when opening this folder
                        var parentUl = folderLi.parentElement;
                        if (parentUl) {
                            Array.prototype.forEach.call(parentUl.children, function (sibling) {
                                if (sibling !== folderLi && sibling.classList.contains('open')) {
                                    collapseFolderTree(sibling);
                                }
                            });
                        }
                        folderLi.classList.add('open');
                        folderLi.classList.remove('collapse');
                    }

                    // Compensate scrollTop for collapsed folders above so the clicked folder stays anchored in place
                    if (sidebar) {
                        var afterTop = folderLi.getBoundingClientRect().top;
                        var delta = afterTop - beforeTop;
                        if (delta !== 0) {
                            sidebar.scrollTop += delta;
                        }
                    }
                }

                hook.init(function () {
                    var origRenderSidebar = vm._renderSidebar;
                    vm._renderSidebar = function (content) {
                        var nav = document.querySelector('.sidebar-nav');
                        var canReuse = Boolean(
                            !this.config.hideSidebar &&
                            !this.config.subMaxLevel &&
                            lastSidebarSource !== null &&
                            content === lastSidebarSource &&
                            nav && cachedSidebarLinks.length > 0 && nav.querySelector('ul')
                        );

                        if (!canReuse) {
                            lastSidebarSource = content;
                            var ret = origRenderSidebar.call(this, content);
                            nav = document.querySelector('.sidebar-nav');
                            markSidebarTree(nav);
                            if (currentActiveLi) {
                                syncAccordionToAncestors(getDirectAncestors(nav, currentActiveLi));
                            }
                            return ret;
                        }

                        // Match active link in memory and toggle at most two <li> classes in place.
                        // Avoid re-invoking _bindEventOnRendered so Docsify does not leak window scroll listeners per route.
                        var matched = updateActiveSidebarLink(this.router);
                        if (matched) {
                            syncAccordionToAncestors(matched.ancestors);
                        }
                        this.compiler.subSidebar();
                    };
                });

                hook.ready(function () {
                    var nav = document.querySelector('.sidebar-nav');
                    if (nav && !nav.dataset.accordionBound) {
                        nav.dataset.accordionBound = '1';
                        nav.addEventListener('click', function (e) {
                            // Keep folder state unchanged when clicking article links; let the router update only content
                            var clickedLink = e.target.closest('a');
                            if (clickedLink && nav.contains(clickedLink)) return;

                            var li = e.target.closest('li');
                            if (!li || !nav.contains(li) || !li.classList.contains('folder')) return;
                            toggleAccordionFolder(li);
                        });
                    }

                    // Mobile: stop sidebar interior clicks from bubbling to body to prevent Docsify close/reopen bounce
                    var sidebarEl = document.querySelector('.sidebar');
                    if (sidebarEl && !sidebarEl.dataset.mobileGuardBound) {
                        sidebarEl.dataset.mobileGuardBound = '1';
                        sidebarEl.addEventListener('click', function (e) {
                            if (window.innerWidth > 768) return;
                            if (e.target.closest('.reboot-trigger, .sidebar h1, .sidebar-toggle')) return;
                            if (document.body.classList.contains('close')) {
                                e.stopPropagation();
                            }
                        });
                    }
                });

                // === 1. Markdown preprocessing: LaTeX normalization, media shortcodes, bold-code, and CJK bolding (code-block safe) ===
                hook.beforeEach(function (content) {
                    var codePlaceholders = [];
                    // Protect fenced code blocks and raw <pre>/<code> elements
                    content = content.replace(/(```[\s\S]*?```|~~~[\s\S]*?~~~|<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/g, function (match) {
                        var token = '\u0000KB_CODE_' + codePlaceholders.length + '\u0000';
                        codePlaceholders.push(match);
                        return token;
                    });

                    // Fix bold inline code parsing edge case (**`code`**)
                    content = content.replace(/\*\*`([^`\n]+?)`\*\*/g, function (_, inner) {
                        var token = '\u0000KB_CODE_' + codePlaceholders.length + '\u0000';
                        codePlaceholders.push('<strong><code>' + escapeHtml(inner) + '</code></strong>');
                        return token;
                    });

                    // Protect remaining inline code spans
                    content = content.replace(/(`[^`\n]+`)/g, function (match) {
                        var token = '\u0000KB_CODE_' + codePlaceholders.length + '\u0000';
                        codePlaceholders.push(match);
                        return token;
                    });

                    // Normalize double-escaped LaTeX delimiters (\\[...\\] and \\(...\\)) copied from AI tools
                    content = content.replace(/\\\\\[([\s\S]*?)\\\\\]/g, '\\[$1\\]');
                    content = content.replace(/\\\\\(([^\n]*?)\\\\\)/g, '\\($1\\)');

                    // Expand @[audio](...) and @[video](...) shortcodes into custom Web Components with escaped attributes
                    content = content.replace(/@\[audio\]\(([^,\n)]+),\s*([^,\n)]+),\s*([^,\n)]+)(?:,\s*([^\n)]*))?\)/g,
                        function (_, url, name, artist, cover) {
                            return '<tukuai-audio url="' + escapeHtml(url.trim()) +
                                '" name="' + escapeHtml(name.trim()) +
                                '" artist="' + escapeHtml(artist.trim()) +
                                '" cover="' + escapeHtml((cover || '').trim()) + '"></tukuai-audio>';
                        });
                    content = content.replace(/@\[video\]\(([^\n)]+)\)/g, function (_, url) {
                        return '<tukuai-player url="' + escapeHtml(url.trim()) + '"></tukuai-player>';
                    });

                    // Surround standalone custom media elements with blank lines so a following --- divider
                    // is not misparsed as a Setext <h2> heading or swallowed inside a multi-line HTML block
                    content = content.replace(
                        /(^|\r?\n)[ \t]*(<tukuai-(player|audio)\b[^>]*>[\s\S]*?<\/tukuai-\3>)[ \t]*(?=\r?\n|$)/gi,
                        function (_, lead, tag) {
                            return (lead ? '\n\n' : '') + tag + '\n\n';
                        }
                    );

                    // Fix bold spans adjacent to or containing CJK punctuation using a single left-to-right pass
                    // to prevent cross-pair or cross-table-cell mis-matching
                    var punctEdgeRe = /^[、，。！？；：（）【】《》“”‘’「」『』—….,!?;:()\[\]{}"'<>%+\-#@~^&_=/\\|]|[、，。！？；：（）【】《》“”‘’「」『』—….,!?;:()\[\]{}"'<>%+\-#@~^&_=/\\|]$/;
                    var cjkPunctRe = /[、，。！？；：（）【】《》“”‘’「」『』—…]/;
                    var fixBoldInSegment = function (seg) {
                        return seg.replace(
                            /(^|[^\\*])\*\*([^\s\n*](?:(?:[^\n*]|\*(?!\*))*?[^\s\n*])?)\*\*(?!\*)/g,
                            function (match, before, inner, offset, str) {
                                if (/\\$/.test(inner)) return match;
                                var after = str.charAt(offset + match.length);
                                if (punctEdgeRe.test(inner) || cjkPunctRe.test(before) || cjkPunctRe.test(after)) {
                                    return before + '<strong>' + inner + '</strong>';
                                }
                                return match;
                            }
                        );
                    };
                    content = content.split('\n').map(function (line) {
                        // Process table rows cell by cell (splitting on unescaped |) to prevent cross-cell leakage
                        if (/^\s*(?:>\s*)*\|/.test(line)) {
                            return line.replace(/(?:\\.|[^|])+/g, fixBoldInSegment);
                        }
                        return fixBoldInSegment(line);
                    }).join('\n');

                    // Restore protected code blocks and inline code spans
                    content = content.replace(/\u0000KB_CODE_(\d+)\u0000/g, function (_, idx) {
                        return codePlaceholders[Number(idx)];
                    });
                    return content;
                });

                hook.doneEach(function () {

                    // === 2. Route protection and sidebar lock icon refresh ===
                    if (typeof window.updateSidebarLock === 'function') window.updateSidebarLock();

                    const authScreen = document.getElementById('auth-screen');
                    const authContentBox = document.querySelector('.markdown-section');

                    let currentPath = vm.route.path || '';
                    try {
                        currentPath = decodeURIComponent(currentPath);
                    } catch (_) {
                        // Ignore malformed URI encoding so subsequent hooks continue running
                    }
                    const authCfg = (window.$kuaiblog && window.$kuaiblog.auth) || {};
                    const lockKey = authCfg.lockedDirKeyword || 'Private';

                    if (authCfg.enable !== false && lockKey && currentPath.includes(lockKey)) {
                        if (safeStorageGet(sessionStorage, 'personal_unlocked') === 'true') {
                            if (authContentBox) authContentBox.style.display = 'block';
                            if (authScreen) {
                                authScreen.style.display = 'none';
                                authScreen.style.opacity = '0';
                                authScreen.style.pointerEvents = 'none';
                            }
                        } else {
                            if (authContentBox) authContentBox.style.display = 'none';
                            if (authScreen) {
                                authScreen.style.display = 'flex';
                                requestAnimationFrame(() => {
                                    authScreen.style.opacity = '1';
                                    authScreen.style.pointerEvents = 'auto';
                                });
                                const pwdInput = document.getElementById('auth-input');
                                if (pwdInput) {
                                    pwdInput.value = '';
                                    pwdInput.focus();
                                }
                            }
                        }
                    } else {
                        if (authContentBox) authContentBox.style.display = 'block';
                        if (authScreen) {
                            authScreen.style.display = 'none';
                            authScreen.style.opacity = '0';
                            authScreen.style.pointerEvents = 'none';
                        }
                    }

                    // === 2.5. Preserve native color emojis inside headings (exempt from h1 gradient clip and serif capture) ===
                    (function enhanceHeadingEmojis() {
                        var mdRoot = document.querySelector('.markdown-section');
                        if (!mdRoot) return;
                        var emojiRe;
                        try {
                            emojiRe = new RegExp('(\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier}|(?:\\u200D\\p{Extended_Pictographic}))*)', 'gu');
                        } catch (_) {
                            return;
                        }
                        var firstH1 = mdRoot.querySelector('h1:first-of-type');
                        var headings = mdRoot.querySelectorAll('h1, h2, h3, h4, h5, h6');
                        headings.forEach(function (heading) {
                            if (heading.dataset.emojiEnhanced) return;
                            var isGradientH1 = heading === firstH1;
                            var textNodes = [];
                            var walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT, null);
                            var node;
                            while ((node = walker.nextNode())) {
                                if (!node.nodeValue) continue;
                                var parentEl = node.parentElement;
                                if (parentEl && parentEl.closest('code, pre, .tk-heading-emoji, .tk-h1-text')) continue;
                                textNodes.push(node);
                            }
                            var hasEmoji = textNodes.some(function (n) {
                                emojiRe.lastIndex = 0;
                                return emojiRe.test(n.nodeValue);
                            });
                            if (!hasEmoji) return;

                            heading.dataset.emojiEnhanced = '1';
                            if (isGradientH1) {
                                heading.classList.add('has-heading-emoji');
                            }

                            textNodes.forEach(function (textNode) {
                                var val = textNode.nodeValue;
                                emojiRe.lastIndex = 0;
                                if (!emojiRe.test(val)) {
                                    if (isGradientH1 && val.trim()) {
                                        var plainSpan = document.createElement('span');
                                        plainSpan.className = 'tk-h1-text';
                                        plainSpan.textContent = val;
                                        textNode.parentNode.replaceChild(plainSpan, textNode);
                                    }
                                    return;
                                }
                                emojiRe.lastIndex = 0;
                                var frag = document.createDocumentFragment();
                                var lastIdx = 0;
                                var match;
                                while ((match = emojiRe.exec(val)) !== null) {
                                    if (match.index > lastIdx) {
                                        var seg = val.slice(lastIdx, match.index);
                                        if (isGradientH1) {
                                            var txtSpan = document.createElement('span');
                                            txtSpan.className = 'tk-h1-text';
                                            txtSpan.textContent = seg;
                                            frag.appendChild(txtSpan);
                                        } else {
                                            frag.appendChild(document.createTextNode(seg));
                                        }
                                    }
                                    var emojiSpan = document.createElement('span');
                                    emojiSpan.className = 'tk-heading-emoji';
                                    emojiSpan.textContent = match[0];
                                    frag.appendChild(emojiSpan);
                                    lastIdx = match.index + match[0].length;
                                }
                                if (lastIdx < val.length) {
                                    var tail = val.slice(lastIdx);
                                    if (isGradientH1) {
                                        var tailSpan = document.createElement('span');
                                        tailSpan.className = 'tk-h1-text';
                                        tailSpan.textContent = tail;
                                        frag.appendChild(tailSpan);
                                    } else {
                                        frag.appendChild(document.createTextNode(tail));
                                    }
                                }
                                textNode.parentNode.replaceChild(frag, textNode);
                            });
                        });
                    })();

                    // === 3. Responsive table wrapper for horizontal mobile scrolling ===
                    var tables = document.querySelectorAll('.markdown-section table');
                    tables.forEach(function (table) {
                        if (!table.parentNode.classList.contains('table-wrapper')) {
                            var wrapper = document.createElement('div');
                            wrapper.className = 'table-wrapper';
                            table.parentNode.insertBefore(wrapper, table);
                            wrapper.appendChild(table);
                        }
                    });

                    // === 3.5. Prism language alias fallback and IDE-grade token subdivision (skip double-highlighting) ===
                    if (window.Prism) {
                        if (!Prism.languages.vue) {
                            Prism.languages.vue = Prism.languages.markup;
                        }
                        var typeWords = /^(int|char|void|float|double|long|short|unsigned|signed|bool|_Bool|byte|rune|string|error|size_t|int8_t|int16_t|int32_t|int64_t|uint8_t|uint16_t|uint32_t|uint64_t|uintptr|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|float32|float64|boolean|var|let|const|auto|chan|map)$/;
                        var ctrlWords = /^(if|else|elif|switch|case|default|for|while|do|break|continue|return|goto|try|catch|finally|throw|throws|defer|go|select|fallthrough|range|match|with|as|yield|async|await|pass|raise|except)$/;
                        var aliasMap = { js: 'javascript', py: 'python', golang: 'go', sh: 'bash', shell: 'bash', html: 'markup', xml: 'markup' };

                        document.querySelectorAll('.markdown-section pre[data-lang]').forEach(function (pre) {
                            var origLang = (pre.getAttribute('data-lang') || 'text').trim();
                            var rawLang = origLang.toLowerCase();
                            var lang = aliasMap[rawLang] || rawLang;

                            pre.className = 'language-' + lang;
                            var code = pre.querySelector('code');
                            if (code && !code.getAttribute('data-prism-enhanced')) {
                                code.className = 'language-' + lang;
                                // Re-run Prism only if Docsify missed highlighting (unknown case/alias or no .token spans)
                                var needsRehighlight = (origLang !== lang && !Prism.languages[origLang]) || !code.querySelector('.token');
                                if (needsRehighlight && Prism.languages[lang]) {
                                    Prism.highlightElement(code);
                                }
                                code.querySelectorAll('.token.keyword').forEach(function (kw) {
                                    var txt = kw.textContent.trim();
                                    if (typeWords.test(txt)) {
                                        kw.classList.add('token-type');
                                    } else if (ctrlWords.test(txt)) {
                                        kw.classList.add('token-control');
                                    }
                                });
                                code.setAttribute('data-prism-enhanced', 'true');
                            }
                        });
                    }

                    // === 4. Scroll Reveal animation (deferred to next animation frame for smoother route transitions) ===
                    if (revealRafId) {
                        cancelAnimationFrame(revealRafId);
                        revealRafId = 0;
                    }
                    if (revealObserver) {
                        revealObserver.disconnect();
                    }
                    var elements = document.querySelectorAll('.markdown-section > p, .markdown-section > h2, .markdown-section > h3, .markdown-section > h4, .markdown-section > pre, .markdown-section > blockquote, .markdown-section > ul, .markdown-section > ol, .markdown-section > img, .markdown-section > .table-wrapper');
                    if (elements.length > 0) {
                        revealRafId = requestAnimationFrame(function () {
                            revealRafId = 0;
                            revealObserver = new IntersectionObserver(function (entries, obs) {
                                entries.forEach(function (entry) {
                                    if (entry.isIntersecting) {
                                        entry.target.classList.add('reveal-visible');
                                        obs.unobserve(entry.target);
                                    }
                                });
                            }, {
                                rootMargin: "0px 0px 50px 0px",
                                threshold: 0
                            });
                            elements.forEach(function (el) {
                                revealObserver.observe(el);
                            });
                        });
                    }

                    // === 5. Deferred Viewer.js image lightbox initialization via requestIdleCallback ===
                    var viewerContentBox = document.querySelector('.markdown-section');
                    if (viewerContentBox) {
                        if (viewerContentBox.viewer) {
                            viewerContentBox.viewer.destroy();
                        }

                        var isZoomableImg = function (img) {
                            if (!img) return false;
                            var src = img.getAttribute('src') || '';
                            if (!src || /^data:image\/gif/i.test(src)) return false;
                            if (img.hasAttribute('data-no-zoom')) return false;
                            if (img.style && img.style.display === 'none') return false;
                            return true;
                        };

                        var hasZoomableImg = Array.prototype.some.call(
                            viewerContentBox.querySelectorAll('img'),
                            isZoomableImg
                        );

                        if (hasZoomableImg && window.Viewer) {
                            var initViewer = function () {
                                if (!viewerContentBox.isConnected || viewerContentBox.viewer) return;
                                new Viewer(viewerContentBox, {
                                    filter: isZoomableImg,
                                    zoomable: true, movable: true, wheel: true, navbar: false, button: false,
                                    toolbar: {
                                        zoomIn: 1,
                                        zoomOut: 1,
                                        oneToOne: 1,
                                        reset: 1,
                                        prev: 0,
                                        play: 0,
                                        next: 0,
                                        rotateLeft: 0,
                                        rotateRight: 0,
                                        flipHorizontal: 0,
                                        flipVertical: 0
                                    }
                                });
                            };
                            if (typeof window.requestIdleCallback === 'function') {
                                window.requestIdleCallback(initViewer, { timeout: 300 });
                            } else {
                                setTimeout(initViewer, 60);
                            }
                        }
                    }

                    // === 6. Homepage HELLO WORLD mosaic tooltip and broken-image fallback ===
                    var hwStage = document.getElementById('tk-hw-stage');
                    var hwTip = document.getElementById('tk-hw-tooltip');
                    if (hwStage && !hwStage.dataset.hwBound) {
                        hwStage.dataset.hwBound = '1';
                        var makeFallbackSvg = function (label) {
                            var base = (label || '?').split(' · ')[0].trim();
                            var parts = base.split(/\s+/);
                            var abbr = parts.length >= 2
                                ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
                                : base.slice(0, 2).toUpperCase();
                            var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' +
                                '<rect width="48" height="48" rx="8" fill="#18181b"/>' +
                                '<text x="24" y="29" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#10b981">' +
                                abbr.replace(/[<>&]/g, '') + '</text></svg>';
                            return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
                        };
                        var applyFallback = function (img) {
                            if (img.dataset.fallbackApplied) return;
                            img.dataset.fallbackApplied = '1';
                            img.src = makeFallbackSvg(img.getAttribute('alt') || img.dataset.label);
                        };
                        hwStage.querySelectorAll('img.tk-hw-tile').forEach(function (img) {
                            if (img.complete && img.naturalWidth === 0) applyFallback(img);
                            img.addEventListener('error', function () { applyFallback(img); });
                        });
                        if (hwTip) {
                            var showTip = function (img) {
                                var rect = img.getBoundingClientRect();
                                var stageRect = hwStage.getBoundingClientRect();
                                hwTip.textContent = img.dataset.label || img.alt || '';
                                var halfW = (hwTip.offsetWidth || 120) / 2;
                                var rawLeft = rect.left - stageRect.left - hwStage.clientLeft + hwStage.scrollLeft + rect.width / 2;
                                var minLeft = hwStage.scrollLeft + halfW + 8;
                                var maxLeft = hwStage.scrollLeft + hwStage.clientWidth - halfW - 8;
                                var clampedLeft = maxLeft > minLeft ? Math.min(Math.max(rawLeft, minLeft), maxLeft) : rawLeft;
                                var relTop = rect.top - stageRect.top - hwStage.clientTop + hwStage.scrollTop;
                                var stageOverflowY = window.getComputedStyle(hwStage).overflowY;
                                if (rect.top < 48 || (stageOverflowY !== 'visible' && relTop < 44)) {
                                    hwTip.style.transform = 'translate(-50%, 0)';
                                    hwTip.style.top = (rect.bottom - stageRect.top - hwStage.clientTop + hwStage.scrollTop + 18) + 'px';
                                } else {
                                    hwTip.style.transform = 'translate(-50%, -100%)';
                                    hwTip.style.top = (relTop - 20) + 'px';
                                }
                                hwTip.style.left = clampedLeft + 'px';
                                hwTip.style.opacity = '1';
                            };
                            hwStage.addEventListener('mouseover', function (e) {
                                var img = e.target.closest('img.tk-hw-tile');
                                if (img) showTip(img);
                            });
                            hwStage.addEventListener('mouseout', function (e) {
                                if (e.target.closest('img.tk-hw-tile')) hwTip.style.opacity = '0';
                            });
                            hwStage.addEventListener('mouseleave', function () {
                                hwTip.style.opacity = '0';
                            });
                            hwStage.addEventListener('click', function (e) {
                                var img = e.target.closest('img.tk-hw-tile');
                                if (img) showTip(img);
                                else hwTip.style.opacity = '0';
                            });
                        }
                    }
                });
            }
        ]
    };
})();

/* Search cache invalidation: purge stale docsify.search.* entries when content fingerprint changes */
(function () {
    var version = window.__SEARCH_VERSION__;
    if (!version) return;
    try {
        var versionKey = 'site_search_version';
        if (localStorage.getItem(versionKey) !== version) {
            for (var i = localStorage.length - 1; i >= 0; i--) {
                var key = localStorage.key(i);
                if (key && key.indexOf('docsify.search.') === 0) {
                    localStorage.removeItem(key);
                }
            }
            localStorage.setItem(versionKey, version);
        }
    } catch (e) {
        // Ignore storage errors in private browsing or restricted environments
    }
})();

/* MathJax configuration (declared before tex-mml-svg.js loads) */
window.MathJax = {
    tex: {
        inlineMath: [['$', '$'], ['\\(', '\\)']],
        displayMath: [['$$', '$$'], ['\\[', '\\]']]
    }
};
