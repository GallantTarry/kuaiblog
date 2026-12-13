/* Global UI interactions: mobile sidebar guard, CRT reboot animation, and long-press dual-theme toggle */

/* 1. Mobile sidebar keep-open fallback for clicks outside the sidebar */
(function () {
    document.addEventListener('click', function (e) {
        if (window.innerWidth > 768) return;

        // Ignore the floating toggle button and sidebar interior (handled without flicker in docsify-setup.js)
        if (e.target.closest('.sidebar-toggle, .sidebar')) return;

        const isSidebarOpen = document.body.classList.contains('close');

        if (isSidebarOpen) {
            setTimeout(function () {
                document.body.classList.add('close');
            }, 10);
        }
    }, true);
})();

/* 2. CRT power-off / reboot animation on sidebar title click */
document.addEventListener('click', function (e) {
    const trigger = e.target.closest('.reboot-trigger') || e.target.closest('.sidebar h1');

    if (trigger) {
        e.preventDefault();
        const appContainer = document.body;

        appContainer.classList.remove('crt-turn-on');
        appContainer.classList.add('crt-turn-off');

        setTimeout(() => {
            const redirectUrl = window.$kuaiblog && window.$kuaiblog.rebootRedirectUrl;
            if (redirectUrl) {
                window.location.href = redirectUrl;
            } else {
                window.location.hash = '#/';
                appContainer.classList.remove('crt-turn-off');
                appContainer.classList.add('crt-turn-on');
                const cleanUp = () => {
                    appContainer.classList.remove('crt-turn-on');
                };
                appContainer.addEventListener('animationend', cleanUp, { once: true });
                setTimeout(cleanUp, 550);
            }
        }, 400);
    }
});

/* 3. Long-press bottom-right floating button (500ms) to toggle dark/light themes */
(function () {
    let pressTimer = null;
    let longPressTriggered = false;
    const LONG_PRESS_MS = 500;

    document.addEventListener('pointerdown', function (e) {
        const toggleBtn = e.target.closest('.sidebar-toggle');
        if (!toggleBtn) return;

        longPressTriggered = false;
        toggleBtn.classList.add('long-pressing');

        clearTimeout(pressTimer);
        pressTimer = setTimeout(function () {
            longPressTriggered = true;
            toggleBtn.classList.remove('long-pressing');

            const isLight = document.body.classList.contains('theme-light');
            window.applySiteTheme(isLight ? 'dark' : 'light');

            if (navigator.vibrate) navigator.vibrate(30);
        }, LONG_PRESS_MS);
    });

    function cancelLongPress() {
        clearTimeout(pressTimer);
        const toggleBtn = document.querySelector('.sidebar-toggle');
        if (toggleBtn) toggleBtn.classList.remove('long-pressing');
    }

    document.addEventListener('pointerup', cancelLongPress);
    document.addEventListener('pointercancel', cancelLongPress);

    document.addEventListener('click', function (e) {
        if (e.target.closest('.sidebar-toggle') && longPressTriggered) {
            e.stopImmediatePropagation();
            e.preventDefault();
            longPressTriggered = false;
        }
    }, true);

    document.addEventListener('contextmenu', function (e) {
        if (e.target.closest('.sidebar-toggle')) {
            e.preventDefault();
        }
    });
})();
