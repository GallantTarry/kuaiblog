/* Mermaid 12.2.0: https://cdn.jsdelivr.net/npm/mermaid@12.2.0/dist/mermaid.min.js
 * Bundled offline build (see mermaid.LICENSE); no external CDN chunks required.
 */
(function () {
    'use strict';

    const config = window.$docsify = window.$docsify || {};
    let revision = 0;
    let rendering = false;
    let diagramId = 0;
    let theme = currentTheme();

    function currentTheme() {
        return document.body.classList.contains('theme-light') ? 'light' : 'dark';
    }

    function mermaidConfig(card) {
        const css = getComputedStyle(card);
        const color = name => css.getPropertyValue('--mermaid-' + name).trim();
        const text = color('text');
        const line = color('line');
        return {
            startOnLoad: false,
            securityLevel: 'strict',
            suppressErrorRendering: true,
            theme: 'base',
            look: 'classic',
            fontFamily: color('font'),
            flowchart: { htmlLabels: true, useMaxWidth: false },
            sequence: { useMaxWidth: false },
            themeVariables: {
                darkMode: currentTheme() === 'dark',
                fontFamily: color('font'),
                fontSize: '14px',
                background: color('label-bg'),
                primaryColor: color('primary'),
                primaryBorderColor: color('primary-border'),
                primaryTextColor: text,
                secondaryColor: color('secondary'),
                secondaryBorderColor: color('secondary-border'),
                secondaryTextColor: text,
                tertiaryColor: color('tertiary'),
                tertiaryBorderColor: color('tertiary-border'),
                tertiaryTextColor: text,
                textColor: text,
                lineColor: line,
                edgeLabelBackground: color('label-bg'),
                clusterBkg: color('cluster'),
                clusterBorder: color('cluster-border'),
                titleColor: text,
                actorBkg: color('primary'),
                actorBorder: color('primary-border'),
                actorTextColor: text,
                actorLineColor: line,
                signalColor: line,
                signalTextColor: text,
                labelBoxBkgColor: color('secondary'),
                labelBoxBorderColor: color('secondary-border'),
                labelTextColor: text,
                loopTextColor: text,
                noteBkgColor: color('tertiary'),
                noteBorderColor: color('tertiary-border'),
                noteTextColor: text,
                activationBkgColor: color('secondary'),
                activationBorderColor: color('secondary-border'),
                sequenceNumberColor: color('label-bg')
            }
        };
    }

    function prepareDiagrams(html) {
        const template = document.createElement('template');
        template.innerHTML = html;
        template.content.querySelectorAll('pre').forEach(pre => {
            const code = pre.querySelector('code');
            const language = (pre.dataset.lang || '').trim().split(/\s+/)[0].toLowerCase();
            if (language !== 'mermaid' && !code?.matches('.language-mermaid, .lang-mermaid')) return;

            const card = document.createElement('div');
            card.className = 'mermaid-card is-loading';
            card.dataset.mermaidSource = (code || pre).textContent;
            card.setAttribute('aria-busy', 'true');
            card.innerHTML = '<div class="mermaid-status" role="status">Rendering diagram…</div>' +
                '<div class="mermaid-diagram" tabindex="0" role="region" aria-label="Mermaid diagram, horizontally scrollable" hidden></div>';
            pre.replaceWith(card);
        });
        return template.innerHTML;
    }

    function showError(card) {
        card.classList.add('is-error');
        const message = document.createElement('div');
        message.className = 'mermaid-error';
        message.setAttribute('role', 'status');
        message.textContent = 'Unable to render diagram. Please check the Mermaid syntax or reload the page.';
        const details = document.createElement('details');
        details.className = 'mermaid-source';
        const summary = document.createElement('summary');
        summary.textContent = 'View diagram source';
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = card.dataset.mermaidSource;
        pre.appendChild(code);
        details.append(summary, pre);
        card.append(message, details);
    }

    // Mermaid configuration is global: serialize renders and discard stale runs after rapid theme/route changes.
    async function renderDiagrams() {
        revision++;
        if (rendering) return;
        rendering = true;
        let completedRevision;
        try {
            do {
                completedRevision = revision;
                // Fallback pass: convert Mermaid code blocks that were temporarily masked by other plugins (e.g. docsify-latex) during afterEach
                document.querySelectorAll('.markdown-section pre').forEach(pre => {
                    const code = pre.querySelector('code');
                    const language = (pre.dataset.lang || '').trim().split(/\s+/)[0].toLowerCase();
                    if (language === 'mermaid' || code?.matches('.language-mermaid, .lang-mermaid')) {
                        const card = document.createElement('div');
                        card.className = 'mermaid-card is-loading';
                        card.dataset.mermaidSource = (code || pre).textContent;
                        card.setAttribute('aria-busy', 'true');
                        card.innerHTML = '<div class="mermaid-status" role="status">Rendering diagram…</div>' +
                            '<div class="mermaid-diagram" tabindex="0" role="region" aria-label="Mermaid diagram, horizontally scrollable" hidden></div>';
                        pre.replaceWith(card);
                    }
                });
                const cards = document.querySelectorAll('.markdown-section .mermaid-card');
                for (const card of cards) {
                    if (completedRevision !== revision) break;
                    if (!card.isConnected) continue;
                    const viewport = card.querySelector('.mermaid-diagram');
                    const status = card.querySelector('.mermaid-status');
                    card.querySelectorAll('.mermaid-error, .mermaid-source').forEach(node => node.remove());
                    card.classList.remove('is-error');
                    card.classList.add('is-loading');
                    card.setAttribute('aria-busy', 'true');
                    status.hidden = false;
                    viewport.hidden = true;
                    try {
                        if (!window.mermaid) throw new Error('Mermaid is not loaded');
                        window.mermaid.initialize(mermaidConfig(card));
                        const result = await window.mermaid.render('site-mermaid-' + (++diagramId), card.dataset.mermaidSource);
                        if (completedRevision !== revision || !card.isConnected) continue;
                        viewport.innerHTML = result.svg;
                        const svg = viewport.querySelector('svg');
                        const width = svg.viewBox.baseVal.width;
                        if (width > 0) {
                            // Preserve natural label font size and scroll wide diagrams horizontally instead of shrinking text
                            svg.style.width = width + 'px';
                            svg.style.maxWidth = 'none';
                            svg.style.height = 'auto';
                        }
                        result.bindFunctions?.(viewport);
                        viewport.hidden = false;
                        card.dataset.renderedTheme = currentTheme();
                    } catch (error) {
                        if (completedRevision !== revision || !card.isConnected) continue;
                        viewport.replaceChildren();
                        showError(card);
                        console.warn('[Mermaid] Failed to render diagram:', error);
                    } finally {
                        if (completedRevision === revision && card.isConnected) {
                            card.classList.remove('is-loading');
                            card.setAttribute('aria-busy', 'false');
                            status.hidden = true;
                        }
                    }
                }
            } while (completedRevision !== revision);
        } finally {
            rendering = false;
        }
    }

    config.plugins = (config.plugins || []).concat(function (hook) {
        hook.afterEach(prepareDiagrams);
        hook.doneEach(renderDiagrams);
    });

    // React only to actual theme switches (sidebar toggling and CRT animations also mutate body.class)
    new MutationObserver(function () {
        const nextTheme = currentTheme();
        if (nextTheme !== theme) {
            theme = nextTheme;
            renderDiagrams();
        }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // Re-measure text labels once web fonts finish loading to avoid clipped labels
    document.fonts?.ready.then(renderDiagrams);
})();
