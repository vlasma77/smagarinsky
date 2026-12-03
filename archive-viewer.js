/* Smagarinsky Chronicle 3.0
   Embedded family archive navigation */

(function () {
    'use strict';

    const translations = {
        ru: {
            title: 'Семейный архив',
            back: '← К карточке персоны',
            close: 'Закрыть архив',
            frame: 'Архивные материалы персоны'
        },
        en: {
            title: 'Family Archive',
            back: '← Back to person',
            close: 'Close archive',
            frame: 'Personal archival materials'
        }
    };

    let ui = null;
    let previousState = null;

    function normalizeLanguage(value) {
        return value === 'en' ? 'en' : 'ru';
    }

    function resolveArchiveUrl(value) {
        try {
            const url = new URL(value, document.baseURI);

            const expected = new URL(
                'documents/archive.html',
                document.baseURI
            );

            if (!['http:', 'https:'].includes(url.protocol)) {
                return null;
            }

            if (
                url.origin !== expected.origin ||
                url.pathname !== expected.pathname ||
                !url.searchParams.get('id')
            ) {
                return null;
            }

            url.searchParams.set('embedded', '1');

            return url;
        } catch (_) {
            return null;
        }
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;

        return node;
    }

    function button(className, text) {
        const node = element('button', className, text);

        node.type = 'button';

        return node;
    }

    function createViewer() {
        if (ui) return ui;

        const dialog = element(
            'dialog',
            'archive-viewer'
        );

        dialog.id = 'smagarinskyArchiveViewer';

        dialog.setAttribute(
            'aria-labelledby',
            'smagarinskyArchiveTitle'
        );

        const layout = element(
            'div',
            'archive-viewer-layout'
        );

        const header = element(
            'div',
            'archive-viewer-header'
        );

        const back = button(
            'archive-viewer-back',
            ''
        );

        const title = element(
            'h2',
            'archive-viewer-title',
            ''
        );

        title.id = 'smagarinskyArchiveTitle';

        const closeButton = button(
            'archive-viewer-close',
            '×'
        );

        const content = element(
            'div',
            'archive-viewer-content'
        );

        const frame = element(
            'iframe',
            'archive-viewer-frame'
        );

        frame.setAttribute('allow', 'fullscreen');
        frame.setAttribute('allowfullscreen', '');
        frame.src = 'about:blank';

        header.append(back, title, closeButton);
        content.append(frame);
        layout.append(header, content);
        dialog.append(layout);

        back.addEventListener('click', close);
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

        document.body.append(dialog);

        ui = {
            dialog,
            layout,
            header,
            back,
            title,
            closeButton,
            content,
            frame
        };

        return ui;
    }

    function updateLabels(language) {
        const t = translations[language];

        ui.dialog.lang = language;

        ui.back.textContent = t.back;
        ui.title.textContent = t.title;

        ui.closeButton.setAttribute(
            'aria-label',
            t.close
        );

        ui.closeButton.title = t.close;
        ui.frame.title = t.frame;
    }

    function open(options = {}) {
        const url = resolveArchiveUrl(options.src);

        if (!url) return false;

        if (
            typeof HTMLDialogElement === 'undefined' ||
            typeof HTMLDialogElement.prototype.showModal !== 'function'
        ) {
            return false;
        }

        const viewer = createViewer();

        if (viewer.dialog.open) return false;

        const language = normalizeLanguage(options.lang);

        url.searchParams.set('lang', language);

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

        updateLabels(language);

        try {
            viewer.dialog.showModal();

            document.body.style.overflow = 'hidden';

            viewer.frame.src = url.href;

            viewer.closeButton.focus({
                preventScroll: true
            });

            return true;
        } catch (error) {
            if (viewer.dialog.open) {
                viewer.dialog.close();
            }

            cleanup();

            console.warn(
                'Embedded archive could not be opened.',
                error
            );

            return false;
        }
    }

    function cleanup() {
        if (
            !ui ||
            ui.dialog.open ||
            !previousState
        ) {
            return;
        }

        const state = previousState;

        previousState = null;

        // Unload the archive, including playing media.
        ui.frame.src = 'about:blank';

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

    function isOpen() {
        return Boolean(ui && ui.dialog.open);
    }

    window.addEventListener('message', function (event) {
        if (!ui || !ui.dialog.open) return;

        if (event.origin !== window.location.origin) return;

        if (event.source !== ui.frame.contentWindow) return;

        if (
            event.data &&
            event.data.type === 'smagarinsky-archive-close'
        ) {
            close();
        }
    });

    window.SmagarinskyArchiveViewer = Object.freeze({
        open,
        close,
        isOpen,
        isArchiveUrl: function (value) {
            return Boolean(resolveArchiveUrl(value));
        }
    });

})();