/* Site metadata sync, client-side folder password gate, and sidebar lock icon updater */
(function () {
    const cfg = window.$kuaiblog || {};
    if (cfg.title) {
        document.title = cfg.title;
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', cfg.title);
    }
    if (cfg.description) {
        const descMeta = document.querySelector('meta[name="description"]');
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (descMeta) descMeta.setAttribute('content', cfg.description);
        if (ogDesc) ogDesc.setAttribute('content', cfg.description);
    }
    const authCfg = cfg.auth || {};
    if (authCfg.title) {
        const el = document.querySelector('#auth-screen .auth-title');
        if (el) el.textContent = authCfg.title;
    }
    if (authCfg.description) {
        const el = document.querySelector('#auth-screen .auth-desc');
        if (el) el.textContent = authCfg.description;
    }
    if (authCfg.placeholder) {
        const el = document.getElementById('auth-input');
        if (el) el.setAttribute('placeholder', authCfg.placeholder);
    }
    if (authCfg.buttonText) {
        const el = document.querySelector('#auth-screen .auth-btn');
        if (el) el.textContent = authCfg.buttonText;
    }
    if (authCfg.errorText) {
        const el = document.getElementById('auth-error');
        if (el) el.textContent = authCfg.errorText;
    }
})();

// Submit on Enter key
document.getElementById('auth-input')?.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') checkPassword();
});

window.updateSidebarLock = function () {
    const authCfg = (window.$kuaiblog && window.$kuaiblog.auth) || {};
    if (authCfg.enable === false) return;
    const lockKey = authCfg.lockedDirKeyword || 'Private';
    const isUnlocked = safeStorageGet(sessionStorage, 'personal_unlocked') === 'true';
    const fromIcon = isUnlocked ? /🔒/g : /🔓/g;
    const toIcon = isUnlocked ? '🔓' : '🔒';
    document.querySelectorAll('.sidebar-nav li').forEach(function (li) {
        const labelNodes = [];
        for (let i = 0; i < li.childNodes.length; i++) {
            const child = li.childNodes[i];
            if (child.nodeType === 1 && child.tagName === 'UL') continue;
            labelNodes.push(child);
        }
        const labelText = labelNodes.map(function (n) { return n.textContent || ''; }).join('');
        if (!labelText.includes(lockKey)) return;
        labelNodes.forEach(function (rootNode) {
            if (rootNode.nodeType === 3) {
                if (rootNode.nodeValue) {
                    const nextVal = rootNode.nodeValue.replace(fromIcon, toIcon);
                    if (nextVal !== rootNode.nodeValue) rootNode.nodeValue = nextVal;
                }
                return;
            }
            if (rootNode.nodeType === 1) {
                const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, null);
                let textNode;
                while ((textNode = walker.nextNode())) {
                    if (textNode.nodeValue) {
                        const nextVal = textNode.nodeValue.replace(fromIcon, toIcon);
                        if (nextVal !== textNode.nodeValue) textNode.nodeValue = nextVal;
                    }
                }
            }
        });
    });
};

function checkPassword() {
    const authCfg = (window.$kuaiblog && window.$kuaiblog.auth) || {};
    const expectedPwd = String(authCfg.password || '123456');
    const input = document.getElementById('auth-input').value;
    const errorMsg = document.getElementById('auth-error');
    const authScreen = document.getElementById('auth-screen');
    const mainContent = document.querySelector('.markdown-section');

    if (input === expectedPwd) {
        safeStorageSet(sessionStorage, 'personal_unlocked', 'true');

        authScreen.style.transition = 'opacity 0.4s ease';
        authScreen.style.opacity = '0';
        authScreen.style.pointerEvents = 'none';
        setTimeout(() => {
            authScreen.style.display = 'none';
            if (mainContent) {
                mainContent.style.display = 'block';
                mainContent.style.animation = 'fadeSlideDown 0.5s ease';
                mainContent.addEventListener('animationend', () => {
                    mainContent.style.animation = '';
                }, { once: true });
            }
            if (typeof window.updateSidebarLock === 'function') window.updateSidebarLock();
        }, 400);
    } else {
        errorMsg.style.opacity = '1';
        setTimeout(() => {
            errorMsg.style.opacity = '0';
        }, 2000);
    }
}
