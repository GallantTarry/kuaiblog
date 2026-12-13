class TukuaiPlayerComponent extends HTMLElement {
    connectedCallback() {
        const url = this.getAttribute('url') || this.getAttribute('src');
        if (!url) return;

        if (this._initTimer) {
            clearTimeout(this._initTimer);
            this._initTimer = null;
        }
        if (this.dp) {
            try { this.dp.destroy(); } catch (e) {}
            this.dp = null;
        }

        const mediaCfg = (window.$kuaiblog && window.$kuaiblog.media) || {};
        const title = this.getAttribute('title') || mediaCfg.defaultVideoTitle || 'snapshot';
        const pic = this.getAttribute('pic') || '';
        const theme = this.getAttribute('theme') || '#10b981';

        // Build wrapper skeleton DOM
        this.innerHTML = `
      <div class="tukuai-video-wrapper">
        <div class="tukuai-video-glow"></div>
        <div class="tukuai-player-core"></div>
      </div>
    `;

        const container = this.querySelector('.tukuai-player-core');

        // Initialize DPlayer asynchronously
        this._initTimer = setTimeout(() => {
            this._initTimer = null;
            if (!this.isConnected) return; // Abort if unmounted during route navigation

            this.dp = new DPlayer({
                container: container,
                theme: theme,
                screenshot: true,
                video: {
                    url: url,
                    pic: pic
                }
            });

            // Prevent forced native fullscreen takeover on mobile browsers
            if (this.dp.video) {
                this.dp.video.setAttribute('playsinline', 'true');
                this.dp.video.setAttribute('webkit-playsinline', 'true');
                this.dp.video.setAttribute('x5-playsinline', 'true');
            }

            // Disable browser context menu on the player container
            container.addEventListener('contextmenu', (e) => e.preventDefault());

            // Bind custom filename download to the screenshot button
            const cameraBtn = container.querySelector('.dplayer-camera-icon');
            if (cameraBtn) {
                cameraBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    const canvas = document.createElement('canvas');
                    canvas.width = this.dp.video.videoWidth;
                    canvas.height = this.dp.video.videoHeight;
                    canvas.getContext('2d').drawImage(this.dp.video, 0, 0, canvas.width, canvas.height);
                    const a = document.createElement('a');
                    a.href = canvas.toDataURL('image/png');
                    a.download = `${title}.png`;
                    a.click();
                }, true);
            }
        }, 50);
    }

    disconnectedCallback() {
        if (this._initTimer) {
            clearTimeout(this._initTimer);
            this._initTimer = null;
        }
        // Destroy the DPlayer instance on route leave to stop background playback and prevent memory leaks
        if (this.dp) {
            try { this.dp.destroy(); } catch (e) {}
            this.dp = null;
        }
    }
}

customElements.define('tukuai-player', TukuaiPlayerComponent);
