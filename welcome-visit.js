(function () {
    'use strict';

    const VISIT_KEY = 'smagarinsky-welcome-seen-v3';

    function createVisitState(storage) {
        let seenInSession = false;

        function hasSeen() {
            if (seenInSession) return true;

            try {
                return storage.getItem(VISIT_KEY) === '1';
            } catch (error) {
                return false;
            }
        }

        function shouldShow() {
            return !hasSeen();
        }

        function markSeen() {
            seenInSession = true;

            try {
                storage.setItem(VISIT_KEY, '1');
                return true;
            } catch (error) {
                return false;
            }
        }

        return Object.freeze({
            hasSeen,
            shouldShow,
            markSeen
        });
    }

    window.SmagarinskyWelcomeVisit = Object.freeze({
        VISIT_KEY,
        createVisitState
    });

})();