
(function () {
    "use strict";

    function init() {
        const select = document.getElementById("lang");

        if (!select || document.getElementById("treeLanguageButtons")) {
            return;
        }

        const group = document.createElement("div");

        group.id = "treeLanguageButtons";
        group.className = "tree-language-buttons";
        group.setAttribute("role", "group");

        const buttons = [];

        function sync() {
            const ru = select.value === "ru";

            group.setAttribute(
                "aria-label",
                ru ? "\u042f\u0437\u044b\u043a" : "Language"
            );

            buttons.forEach(function (button) {
                const active = button.dataset.language === select.value;

                button.classList.toggle("active", active);

                button.setAttribute(
                    "aria-pressed",
                    String(active)
                );
            });
        }

        ["ru", "en"].forEach(function (language) {
            const button = document.createElement("button");

            button.type = "button";
            button.textContent = language.toUpperCase();
            button.dataset.language = language;
            button.className = "tree-language-button";

            button.addEventListener("click", function () {
                if (select.value !== language) {
                    select.value = language;

                    select.dispatchEvent(
                        new Event("change", { bubbles: true })
                    );
                }

                sync();
            });

            buttons.push(button);
            group.appendChild(button);
        });

        select.addEventListener("change", sync);

        select.insertAdjacentElement("afterend", group);

        sync();

        select.classList.add("ux004-technical-select");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
