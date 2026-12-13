class TukuaiAudioComponent extends HTMLElement {
    connectedCallback() {
        const url = this.getAttribute('url') || this.getAttribute('src');
        if (!url) return;

        if (this._initTimer) {
            clearTimeout(this._initTimer);
            this._initTimer = null;
        }
        if (this.ap) {
            this.disconnectedCallback();
        }

        const mediaCfg = (window.$kuaiblog && window.$kuaiblog.media) || {};
        const name = this.getAttribute('name') || this.getAttribute('title') || 'Unknown Track';
        const artist = this.getAttribute('artist') || this.getAttribute('author') || mediaCfg.defaultArtist || 'KuaiBlog';
        const cover = this.getAttribute('cover') || this.getAttribute('pic') || '';
        const theme = this.getAttribute('theme') || '#10b981';

        // Create an isolated inner container to avoid global ID collisions and duplicate mounts
        const container = document.createElement('div');
        container.className = 'custom-aplayer';
        this.replaceChildren(container);

        this._initTimer = setTimeout(() => {
            this._initTimer = null;
            if (!this.isConnected) return; // Guard against route navigation before mount

            this.ap = new APlayer({
                container: container,
                theme: theme,
                preload: 'metadata',
                audio: [{
                    name: name,
                    artist: artist,
                    url: url,
                    cover: cover
                }]
            });

            this._bindMediaSession(name, artist);
        }, 50);
    }

    _resolveAssetUrl(relPath) {
        return new URL(relPath, document.baseURI || window.location.href).href;
    }

    _syncPositionState(audioEl) {
        if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
        if (!audioEl || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;

        try {
            navigator.mediaSession.setPositionState({
                duration: audioEl.duration,
                playbackRate: audioEl.playbackRate || 1,
                position: Math.min(audioEl.currentTime || 0, audioEl.duration)
            });
        } catch (_) {
            // Silently ignore browsers that restrict position state updates in certain playback states
        }
    }

    _bindMediaSession(name, artist) {
        const audioEl = this.ap && this.ap.audio;
        if (!audioEl || !('mediaSession' in navigator)) return;

        const safeSetAction = (action, handler) => {
            try {
                navigator.mediaSession.setActionHandler(action, handler);
            } catch (_) {
                // Ignore unsupported MediaSession action handlers
            }
        };

        const mediaCfg = (window.$kuaiblog && window.$kuaiblog.media) || {};
        const registerMetadata = () => {
            window.__TK_ACTIVE_AUDIO__ = this;
            navigator.mediaSession.metadata = new MediaMetadata({
                title: name,
                artist: artist || mediaCfg.defaultArtist || 'KuaiBlog',
                album: mediaCfg.defaultAlbum || 'KuaiBlog Audio',
                artwork: [
                    {src: this._resolveAssetUrl('favicon/treasure-cover.png'), sizes: '512x512', type: 'image/png'},
                    {src: this._resolveAssetUrl('favicon/appletreasure.png'), sizes: '180x180', type: 'image/png'}
                ]
            });

            safeSetAction('play', () => this.ap && this.ap.play());
            safeSetAction('pause', () => this.ap && this.ap.pause());
            safeSetAction('seekbackward', (details) => {
                if (!this.ap) return;
                const offset = (details && details.seekOffset) || 10;
                this.ap.seek(Math.max(0, (audioEl.currentTime || 0) - offset));
                this._syncPositionState(audioEl);
            });
            safeSetAction('seekforward', (details) => {
                if (!this.ap || !Number.isFinite(audioEl.duration)) return;
                const offset = (details && details.seekOffset) || 10;
                this.ap.seek(Math.min(audioEl.duration, (audioEl.currentTime || 0) + offset));
                this._syncPositionState(audioEl);
            });
            safeSetAction('seekto', (details) => {
                if (!this.ap || !details || typeof details.seekTime !== 'number' || !Number.isFinite(audioEl.duration)) return;
                this.ap.seek(Math.max(0, Math.min(details.seekTime, audioEl.duration)));
                this._syncPositionState(audioEl);
            });
        };

        this._onPlay = () => {
            registerMetadata();
            navigator.mediaSession.playbackState = 'playing';
            this._syncPositionState(audioEl);
        };

        this._onPause = () => {
            if (window.__TK_ACTIVE_AUDIO__ !== this) return;
            navigator.mediaSession.playbackState = 'paused';
            this._syncPositionState(audioEl);
        };

        this._onSyncPos = () => {
            if (window.__TK_ACTIVE_AUDIO__ !== this) return;
            this._syncPositionState(audioEl);
        };

        audioEl.addEventListener('play', this._onPlay);
        audioEl.addEventListener('pause', this._onPause);
        audioEl.addEventListener('ended', this._onPause);
        audioEl.addEventListener('loadedmetadata', this._onSyncPos);
        audioEl.addEventListener('seeked', this._onSyncPos);
    }

    disconnectedCallback() {
        if (this._initTimer) {
            clearTimeout(this._initTimer);
            this._initTimer = null;
        }
        const audioEl = this.ap && this.ap.audio;
        if (audioEl) {
            if (this._onPlay) audioEl.removeEventListener('play', this._onPlay);
            if (this._onPause) {
                audioEl.removeEventListener('pause', this._onPause);
                audioEl.removeEventListener('ended', this._onPause);
            }
            if (this._onSyncPos) {
                audioEl.removeEventListener('loadedmetadata', this._onSyncPos);
                audioEl.removeEventListener('seeked', this._onSyncPos);
            }
        }

        if (window.__TK_ACTIVE_AUDIO__ === this) {
            window.__TK_ACTIVE_AUDIO__ = null;
            if ('mediaSession' in navigator) {
                navigator.mediaSession.playbackState = 'none';
                ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'].forEach((action) => {
                    try { navigator.mediaSession.setActionHandler(action, null); } catch (_) {}
                });
            }
        }

        // Destroy the APlayer instance on route leave to stop playback immediately and prevent leaks
        if (this.ap) {
            try { this.ap.destroy(); } catch (e) {}
            this.ap = null;
        }
    }
}

customElements.define('tukuai-audio', TukuaiAudioComponent);
