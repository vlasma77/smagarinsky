(function () {
    "use strict";

    const storageKey = "smagarinsky-my-person";

    function getLang() {
        return document.getElementById("lang")?.value === "en"
            ? "en" : "ru";
    }

    function validPerson(id) {
        return Boolean(
            id &&
            window.db &&
            Object.prototype.hasOwnProperty.call(window.db, id)
        );
    }

    function personName(id) {
        if (!validPerson(id)) return "";

        const lang = getLang();

        return window.KinshipDirectoryName?.(id) ||
            window.db[id].name?.[lang] ||
            window.db[id].name?.ru ||
            id;
    }

    let myPerson = null;

    try {
        const saved = localStorage.getItem(storageKey);
        if (validPerson(saved)) myPerson = saved;
    } catch (error) {}

    function getMyPerson() {
        return validPerson(myPerson) ? myPerson : null;
    }

    function setMyPerson(id) {
        if (!validPerson(id)) return false;

        myPerson = id;

        try {
            localStorage.setItem(storageKey, id);
        } catch (error) {}

        return true;
    }


    // UX-001: reference person from direct link.
    const directId = new URLSearchParams(
        window.location.search
    ).get("person");

    if (validPerson(directId)) {
        setMyPerson(directId);
    }

    function clearMyPerson() {
        myPerson = null;

        try {
            localStorage.removeItem(storageKey);
        } catch (error) {}
    }

    function openRelationship(id) {
        const reference = getMyPerson();
        const en = getLang() === "en";

        if (!reference || !validPerson(id)) {
            return false;
        }

        if (reference === id) {
            alert(en
                ? "This is your own person."
                : "Это ваша собственная персона.");
            return false;
        }

        const first = document.getElementById("kinshipPerson1");
        const second = document.getElementById("kinshipPerson2");
        const mode = document.getElementById("kinshipMode");
        const overlay = document.getElementById("kinshipOverlay");
        const find = document.getElementById("kinshipFind");

        if (!first || !second || !mode ||
            !overlay || !find || !window.Kinship) {
            return false;
        }

        const bloodPath = window.Kinship.findPath(
            window.db, reference, id, false
        );

        const selectedMode =
            Array.isArray(bloodPath) && bloodPath.length
                ? "blood" : "all";

        if (![...mode.options].some(
            option => option.value === selectedMode &&
                      !option.disabled
        )) {
            return false;
        }

        first.value = personName(reference);
        first.dataset.personId = reference;

        second.value = personName(id);
        second.dataset.personId = id;

        document.getElementById(
            "kinshipSuggestions1"
        )?.replaceChildren();

        document.getElementById(
            "kinshipSuggestions2"
        )?.replaceChildren();

        mode.value = selectedMode;

        overlay.classList.add("open", "kinship-quick-mode");

        find.click();

        return true;
    }


    // UX-001: hide manual search in quick mode only.
    function initQuickInterface() {
        const overlay = document.getElementById(
            "kinshipOverlay"
        );

        const button = document.getElementById(
            "kinshipButton"
        );

        if (!overlay || !button) return;

        const style = document.createElement("style");

        style.id = "kinship-quick-mode-css";

        style.textContent =
            "#kinshipOverlay.kinship-quick-mode " +
            "#kinshipSearchPanel," +
            "#kinshipOverlay.kinship-quick-mode " +
            "#kinshipSearchToggle" +
            "{display:none!important}";

        document.head.appendChild(style);

        button.addEventListener("click", function () {
            overlay.classList.remove(
                "kinship-quick-mode"
            );
        }, true);

        const observer = new MutationObserver(
            function () {
                if (!overlay.classList.contains("open") &&
                    overlay.classList.contains("kinship-quick-mode")) {
                    overlay.classList.remove(
                        "kinship-quick-mode"
                    );
                }
            }
        );

        observer.observe(overlay, {
            attributes: true,
            attributeFilter: ["class"]
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initQuickInterface
        );
    } else {
        initQuickInterface();
    }

    window.KinshipQuick = {
        getMyPerson,
        setMyPerson,
        clearMyPerson,
        personName,
        openRelationship
    };

})();