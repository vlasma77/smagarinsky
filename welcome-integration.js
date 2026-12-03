(function () {
    'use strict';

    const LANGUAGE_KEY = 'smagarinsky-language';

    function normalizeLanguage(value) {
        return value === 'en' ? 'en' : 'ru';
    }

    function readLanguage(storage) {
        try {
            return normalizeLanguage(
                storage.getItem(LANGUAGE_KEY)
            );
        } catch (error) {
            return 'ru';
        }
    }

    function createLanguageBridge(select, screen) {
        if (!select ||
            typeof select.addEventListener !== 'function' ||
            typeof select.dispatchEvent !== 'function') {
            throw new TypeError('Invalid language selector');
        }

        if (!screen ||
            typeof screen.setLanguage !== 'function') {
            throw new TypeError('Invalid welcome screen');
        }

        let disposed = false;

        function syncFromTree() {
            if (disposed) return;

            screen.setLanguage(
                normalizeLanguage(select.value)
            );
        }

        function syncFromWelcome(value) {
            if (disposed) return;

            const lang = normalizeLanguage(value);

            if (select.value !== lang) {
                select.value = lang;

                select.dispatchEvent(
                    new Event('change', {
                        bubbles: true
                    })
                );
            }

            syncFromTree();
        }

        function destroy() {
            if (disposed) return;

            disposed = true;

            select.removeEventListener(
                'change',
                syncFromTree
            );
        }

        select.addEventListener(
            'change',
            syncFromTree
        );

        syncFromTree();

        return Object.freeze({
            syncFromTree,
            syncFromWelcome,
            destroy
        });
    }

    window.SmagarinskyWelcomeIntegration = Object.freeze({
        LANGUAGE_KEY,
        normalizeLanguage,
        readLanguage,
        createLanguageBridge
    });

})();