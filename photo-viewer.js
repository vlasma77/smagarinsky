(function () {
    'use strict';

    const MIN_ZOOM = 1;
    const MAX_ZOOM = 4;
    const ZOOM_STEP = 0.25;

    const translations = Object.freeze({
        ru: Object.freeze({
            viewer: 'Просмотр фотографии',
            back: '← К документам',
            close: 'Закрыть фотографию',
            zoomIn: 'Увеличить',
            zoomOut: 'Уменьшить',
            reset: 'Исходный масштаб',
            fit: 'Вписать в экран',
            loading: 'Загрузка фотографии…',
            error: 'Не удалось загрузить фотографию.',
            unnamed: 'Архивная фотография'
        }),
        en: Object.freeze({
            viewer: 'Photo viewer',
            back: '← Back to documents',
            close: 'Close photo',
            zoomIn: 'Zoom in',
            zoomOut: 'Zoom out',
            reset: 'Reset zoom',
            fit: 'Fit to screen',
            loading: 'Loading photo…',
            error: 'Unable to load the photo.',
            unnamed: 'Archival photograph'
        })
    });

    function normalizeLanguage(value) {
        return value === 'en' ? 'en' : 'ru';
    }

    function isImageUrl(value) {
        try {
            const url = new URL(value, document.baseURI);

            return (
                ['http:', 'https:', 'file:'].includes(url.protocol) &&
                /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(url.pathname)
            );
        } catch {
            return false;
        }
    }

    let ui = null;
    let language = 'ru';
    let zoom = 1;
    let ready = false;
    let requestId = 0;
    let previousFocus = null;
    let previousOverflow = '';
    let previousScroll = null;
    let observer = null;
    let drag = null;

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;

        return node;
    }

    function button(className, text, handler) {
        const node = element('button', className, text);

        node.type = 'button';
        node.addEventListener('click', handler);

        return node;
    }

    function setLabel(node, label) {
        node.title = label;
        node.setAttribute('aria-label', label);
    }

    function createViewer() {
        if (ui) return ui;

        const dialog = element('dialog', 'photo-viewer');

        dialog.id = 'smagarinskyPhotoViewer';
        dialog.setAttribute(
            'aria-labelledby',
            'smagarinskyPhotoTitle'
        );

        const layout = element('div', 'photo-viewer-layout');
        const header = element('div', 'photo-viewer-header');

        const back = button(
            'photo-viewer-back',
            '',
            close
        );

        const closeButton = button(
            'photo-viewer-close',
            '×',
            close
        );

        header.append(back, closeButton);

        const title = element('h2', 'photo-viewer-title');

        title.id = 'smagarinskyPhotoTitle';

        const viewport = element(
            'div',
            'photo-viewer-viewport'
        );

        const canvas = element(
            'div',
            'photo-viewer-canvas'
        );

        const image = element(
            'img',
            'photo-viewer-image'
        );

        image.draggable = false;
        image.hidden = true;

        const status = element(
            'div',
            'photo-viewer-status'
        );

        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');

        canvas.append(image);
        viewport.append(canvas, status);

        const toolbar = element(
            'div',
            'photo-viewer-toolbar'
        );

        const minus = button(
            'photo-viewer-zoom-out',
            '−',
            () => setZoom(zoom - ZOOM_STEP)
        );

        const reset = button(
            'photo-viewer-reset',
            '100%',
            () => setZoom(1)
        );

        const plus = button(
            'photo-viewer-zoom-in',
            '+',
            () => setZoom(zoom + ZOOM_STEP)
        );

        const fit = button(
            'photo-viewer-fit',
            '⛶',
            () => setZoom(1)
        );

        toolbar.append(minus, reset, plus, fit);

        layout.append(header, title, viewport, toolbar);
        dialog.append(layout);

        ui = {
            dialog,
            back,
            closeButton,
            title,
            viewport,
            canvas,
            image,
            status,
            minus,
            reset,
            plus,
            fit
        };

        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            close();
        });

        dialog.addEventListener('close', cleanup);

        viewport.addEventListener('wheel', event => {
            if (!ready || event.ctrlKey || event.metaKey) return;

            event.preventDefault();

            setZoom(
                zoom + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP),
                event.clientX,
                event.clientY
            );
        }, { passive: false });

        viewport.addEventListener('pointerdown', event => {
            if (
                !ready ||
                zoom <= 1 ||
                event.pointerType !== 'mouse' ||
                event.button !== 0
            ) return;

            event.preventDefault();

            drag = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                left: viewport.scrollLeft,
                top: viewport.scrollTop
            };

            viewport.setPointerCapture(event.pointerId);
            viewport.classList.add('photo-viewer-dragging');
        });

        viewport.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;

            viewport.scrollLeft =
                drag.left - (event.clientX - drag.x);

            viewport.scrollTop =
                drag.top - (event.clientY - drag.y);
        });

        function endDrag() {
            drag = null;
            viewport.classList.remove('photo-viewer-dragging');
        }

        viewport.addEventListener('pointerup', endDrag);
        viewport.addEventListener('pointercancel', endDrag);
        viewport.addEventListener('lostpointercapture', endDrag);

        dialog.addEventListener('keydown', event => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;

            if (event.key === '+' || event.key === '=') {
                event.preventDefault();
                setZoom(zoom + ZOOM_STEP);
            } else if (event.key === '-') {
                event.preventDefault();
                setZoom(zoom - ZOOM_STEP);
            } else if (event.key === '0') {
                event.preventDefault();
                setZoom(1);
            }
        });

        document.body.append(dialog);

        return ui;
    }

    function updateLabels() {
        const t = translations[language];

        ui.dialog.lang = language;
        ui.back.textContent = t.back;

        setLabel(ui.closeButton, t.close);
        setLabel(ui.minus, t.zoomOut);
        setLabel(ui.plus, t.zoomIn);
        setLabel(ui.reset, t.reset);
        setLabel(ui.fit, t.fit);
    }

    function updateControls() {
        ui.minus.disabled = !ready || zoom <= MIN_ZOOM;
        ui.plus.disabled = !ready || zoom >= MAX_ZOOM;
        ui.reset.disabled = !ready;
        ui.fit.disabled = !ready;

        ui.reset.textContent =
            Math.round(zoom * 100) + '%';

        ui.viewport.classList.toggle(
            'photo-viewer-zoomed',
            zoom > 1
        );
    }

    function applyZoom(clientX, clientY) {
        if (!ready || !ui.dialog.open) return;

        const viewport = ui.viewport;
        const image = ui.image;

        const vw = viewport.clientWidth;
        const vh = viewport.clientHeight;

        if (
            vw <= 0 || vh <= 0 ||
            !image.naturalWidth || !image.naturalHeight
        ) return;

        const rect = viewport.getBoundingClientRect();

        const px = Number.isFinite(clientX)
            ? clientX - rect.left
            : vw / 2;

        const py = Number.isFinite(clientY)
            ? clientY - rect.top
            : vh / 2;

        const oldWidth = image.offsetWidth;
        const oldHeight = image.offsetHeight;

        const oldOffsetX = Math.max(0, (vw - oldWidth) / 2);
        const oldOffsetY = Math.max(0, (vh - oldHeight) / 2);

        const relativeX = oldWidth > 0
            ? (viewport.scrollLeft + px - oldOffsetX) / oldWidth
            : 0.5;

        const relativeY = oldHeight > 0
            ? (viewport.scrollTop + py - oldOffsetY) / oldHeight
            : 0.5;

        const scale = Math.min(
            vw / image.naturalWidth,
            vh / image.naturalHeight
        );

        const width = Math.max(
            1,
            Math.round(image.naturalWidth * scale * zoom)
        );

        const height = Math.max(
            1,
            Math.round(image.naturalHeight * scale * zoom)
        );

        image.style.width = width + 'px';
        image.style.height = height + 'px';

        ui.canvas.style.width = Math.max(vw, width) + 'px';
        ui.canvas.style.height = Math.max(vh, height) + 'px';

        const offsetX = Math.max(0, (vw - width) / 2);
        const offsetY = Math.max(0, (vh - height) / 2);

        viewport.scrollLeft =
            relativeX * width + offsetX - px;

        viewport.scrollTop =
            relativeY * height + offsetY - py;

        updateControls();
    }

    function setZoom(value, clientX, clientY) {
        if (!ready) return;

        zoom = Math.max(
            MIN_ZOOM,
            Math.min(MAX_ZOOM, value)
        );

        applyZoom(clientX, clientY);
    }

    function open(options = {}) {
        if (!options.src || !isImageUrl(options.src)) {
            return false;
        }

        const viewer = createViewer();

        if (viewer.dialog.open) return false;

        language = normalizeLanguage(options.lang);

        const t = translations[language];
        const currentRequest = ++requestId;

        previousFocus = options.trigger || document.activeElement;

        previousOverflow = document.body.style.overflow;

        previousScroll = {
            x: window.scrollX,
            y: window.scrollY
        };

        zoom = 1;
        ready = false;
        drag = null;

        updateLabels();

        viewer.title.textContent =
            String(options.title || t.unnamed);

        viewer.image.alt = viewer.title.textContent;
        viewer.image.hidden = true;

        viewer.image.style.width = '';
        viewer.image.style.height = '';
        viewer.canvas.style.width = '';
        viewer.canvas.style.height = '';

        viewer.status.hidden = false;
        viewer.status.textContent = t.loading;

        updateControls();

        viewer.image.onload = function () {
            if (
                currentRequest !== requestId ||
                !viewer.dialog.open
            ) return;

            ready = true;

            viewer.status.hidden = true;
            viewer.image.hidden = false;

            applyZoom();

            viewer.viewport.scrollLeft = 0;
            viewer.viewport.scrollTop = 0;
        };

        viewer.image.onerror = function () {
            if (
                currentRequest !== requestId ||
                !viewer.dialog.open
            ) return;

            ready = false;
            viewer.image.hidden = true;

            viewer.status.hidden = false;
            viewer.status.textContent = t.error;

            updateControls();
        };

        viewer.dialog.showModal();

        document.body.style.overflow = 'hidden';

        viewer.closeButton.focus({
            preventScroll: true
        });

        if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(() => {
                if (ready) applyZoom();
            });

            observer.observe(viewer.viewport);
        }

        viewer.image.src = new URL(
            options.src,
            document.baseURI
        ).href;

        return true;
    }

    function cleanup() {
        if (!ui || ui.dialog.open || !previousScroll) return;

        requestId++;

        if (observer) {
            observer.disconnect();
            observer = null;
        }

        ui.image.onload = null;
        ui.image.onerror = null;
        ui.image.removeAttribute('src');

        ui.image.hidden = true;
        ui.status.hidden = true;

        ready = false;
        zoom = 1;
        drag = null;

        ui.viewport.classList.remove(
            'photo-viewer-dragging',
            'photo-viewer-zoomed'
        );

        document.body.style.overflow = previousOverflow;

        window.scrollTo(
            previousScroll.x,
            previousScroll.y
        );

        if (
            previousFocus &&
            previousFocus.isConnected &&
            typeof previousFocus.focus === 'function'
        ) {
            previousFocus.focus({
                preventScroll: true
            });
        }

        previousFocus = null;
        previousScroll = null;
    }

    function close() {
        if (!ui || !ui.dialog.open) return false;

        ui.dialog.close();
        cleanup();

        return true;
    }

    window.SmagarinskyPhotoViewer = Object.freeze({
        open,
        close,
        isImageUrl,
        isOpen: () => Boolean(ui && ui.dialog.open),
        getZoom: () => zoom
    });
})();