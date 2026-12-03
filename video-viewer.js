/* Smagarinsky Chronicle 3.0
   Compact native video viewer */

(function () {
    'use strict';

    let ui = null;
    let previousState = null;

    function resolveVideoUrl(value) {
        if (typeof value !== 'string' || !value.trim()) {
            return null;
        }

        try {
            const url = new URL(value, document.baseURI);

            const archive = new URL(
                'documents/',
                document.baseURI
            );

            if (!['http:', 'https:'].includes(url.protocol)) {
                return null;
            }

            if (
                url.origin !== archive.origin ||
                !url.pathname.startsWith(archive.pathname) ||
                !/\.(mp4|webm|mov|m4v)$/i.test(url.pathname)
            ) {
                return null;
            }

            return url;
        } catch (_) {
            return null;
        }
    }

    function createViewer() {
        if (ui) return ui;

        const style = document.createElement('style');

        style.id = 'smagarinskyVideoViewerStyles';

        style.textContent = `
            dialog.smag-video-viewer {
                position: fixed;
                inset: 0;
                width: min(880px, calc(100% - 24px));
                max-width: calc(100% - 24px);
                max-height: calc(100dvh - 24px);
                height: auto;
                margin: auto;
                padding: 0;
                border: 1px solid #B18B50;
                border-radius: 9px;
                overflow: auto;
                box-sizing: border-box;
                background: #171717;
                color: #F5F0E6;
                color-scheme: dark;
                font-family: Georgia, serif;
            }

            dialog.smag-video-viewer:not([open]) {
                display: none !important;
            }

            dialog.smag-video-viewer::backdrop {
                background: rgba(0, 0, 0, 0.75);
            }

            .smag-video-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 8px 12px;
                background: #344E41;
                border-bottom: 2px solid #B18B50;
            }

            .smag-video-viewer .smag-video-title {
                flex: 1;
                min-width: 0;
                margin: 0;
                padding: 0;
                color: #F5F0E6;
                background: transparent;
                font-size: clamp(15px, 2.5vw, 20px);
                line-height: 1.3;
                overflow-wrap: anywhere;
            }

            .smag-video-viewer .smag-video-close {
                flex: 0 0 44px;
                width: 44px;
                height: 44px;
                margin: 0;
                padding: 0;
                border: 1px solid #B18B50;
                border-radius: 6px;
                background: #F5F0E6;
                color: #344E41;
                font: 30px/1 Arial, sans-serif;
                cursor: pointer;
                touch-action: manipulation;
            }

            .smag-video-close:focus-visible {
                outline: 3px solid #B18B50;
                outline-offset: 2px;
            }

            .smag-video-viewer video {
                display: block;
                width: 100%;
                height: auto;
                max-height: min(70dvh, 640px);
                margin: 0;
                background: #000;
                object-fit: contain;
            }

            .smag-video-status {
                margin: 0;
                padding: 12px;
                text-align: center;
                color: #F5F0E6;
            }

            .smag-video-status[hidden] {
                display: none !important;
            }

            @media (max-width: 600px) {
                dialog.smag-video-viewer {
                    width: calc(100% - 16px);
                    max-width: calc(100% - 16px);
                }

                .smag-video-header {
                    padding: 6px 8px;
                }
            }

            @media (max-height: 450px)
                and (orientation: landscape) {
                .smag-video-viewer video {
                    max-height: calc(100dvh - 90px);
                }
            }
        `;

        document.head.append(style);

        const dialog = document.createElement('dialog');

        dialog.id = 'smagarinskyVideoViewer';
        dialog.className = 'smag-video-viewer';

        dialog.setAttribute(
            'aria-labelledby',
            'smagarinskyVideoTitle'
        );

        const header = document.createElement('div');
        header.className = 'smag-video-header';

        const title = document.createElement('h2');
        title.id = 'smagarinskyVideoTitle';
        title.className = 'smag-video-title';

        const closeButton = document.createElement('button');

        closeButton.type = 'button';
        closeButton.className = 'smag-video-close';
        closeButton.textContent = '×';

        const video = document.createElement('video');

        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.autoplay = false;

        const status = document.createElement('p');

        status.className = 'smag-video-status';
        status.setAttribute('role', 'status');
        status.hidden = true;

        header.append(title, closeButton);
        dialog.append(header, video, status);

        document.body.append(dialog);

        ui = {
            dialog,
            title,
            closeButton,
            video,
            status
        };

        closeButton.addEventListener('click', close);

        dialog.addEventListener('cancel', function (event) {
            event.preventDefault();
            close();
        });

        dialog.addEventListener('close', cleanup);

        dialog.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') {
                event.stopPropagation();
            }
        });

        video.addEventListener('error', function () {
            if (!dialog.open || !video.hasAttribute('src')) {
                return;
            }

            status.textContent = dialog.lang === 'en'
                ? 'This video could not be played.'
                : 'Не удалось воспроизвести видео.';

            status.hidden = false;
        });

        return ui;
    }

    function open(options = {}) {
        const url = resolveVideoUrl(options.src);

        if (!url) return false;

        if (
            typeof HTMLDialogElement === 'undefined' ||
            typeof HTMLDialogElement.prototype.showModal !== 'function'
        ) {
            return false;
        }

        const viewer = createViewer();

        if (viewer.dialog.open) return false;

        const language = options.lang === 'en'
            ? 'en'
            : 'ru';

        const panel = document.getElementById('panel');

        previousState = {
            focus: options.trigger || document.activeElement,
            overflow: document.body.style.overflow,
            scrollX: window.scrollX,
            scrollY: window.scrollY,
            panel,
            panelScrollTop: panel ? panel.scrollTop : 0,
            panelScrollLeft: panel ? panel.scrollLeft : 0
        };

        viewer.dialog.lang = language;

        viewer.title.textContent = options.title ||
            (language === 'en' ? 'Video' : 'Видеозапись');

        const closeLabel = language === 'en'
            ? 'Close video'
            : 'Закрыть видео';

        viewer.closeButton.title = closeLabel;

        viewer.closeButton.setAttribute(
            'aria-label',
            closeLabel
        );

        viewer.status.hidden = true;
        viewer.status.textContent = '';

        try {
            viewer.dialog.showModal();

            document.body.style.overflow = 'hidden';

            viewer.video.src = url.href;

            viewer.closeButton.focus({
                preventScroll: true
            });

            return true;
        } catch (error) {
            if (viewer.dialog.open) {
                viewer.dialog.close();
            }

            cleanup();

            console.warn('Video viewer:', error);

            return false;
        }
    }

    function cleanup() {
        if (!ui || ui.dialog.open || !previousState) {
            return;
        }

        const state = previousState;
        previousState = null;

        ui.video.pause();
        ui.video.removeAttribute('src');
        ui.video.load();

        ui.status.hidden = true;
        ui.status.textContent = '';

        document.body.style.overflow = state.overflow;

        window.scrollTo(
            state.scrollX,
            state.scrollY
        );

        if (state.panel && state.panel.isConnected) {
            state.panel.scrollTop = state.panelScrollTop;
            state.panel.scrollLeft = state.panelScrollLeft;
        }

        if (
            state.focus &&
            state.focus.isConnected &&
            typeof state.focus.focus === 'function'
        ) {
            state.focus.focus({
                preventScroll: true
            });
        }
    }

    function close() {
        if (!ui || !ui.dialog.open) return false;

        ui.dialog.close();

        cleanup();

        return true;
    }

    window.SmagarinskyVideoViewer = Object.freeze({
        open,
        close,
        isOpen: () => Boolean(ui && ui.dialog.open),
        isVideoUrl: value => Boolean(resolveVideoUrl(value))
    });

})();