(function () {
    'use strict';

    const translations = {
        ru: {
            heading: 'ЛЕТОПИСЬ ПОКОЛЕНИЙ',
            surname: 'СМАГАРИНСКИЕ',
            quote: 'У него нет единого адреса — только общие корни.',
            motto: 'Сохраняя прошлое, объединяем поколения',
            enter: 'Открыть семейное дерево',
            author: 'От автора',
            about: 'О проекте',
            description: 'Семейный историко-генеалогический проект',
            version: 'Версия 3.0 · Декабрь 2026',
            logoAlt: 'Общие корни'
        },
        en: {
            heading: 'CHRONICLE OF GENERATIONS',
            surname: 'SMAGARINSKY',
            quote: 'It has no single address — only shared roots.',
            motto: 'Preserving the past, uniting generations',
            enter: 'Explore the Family Tree',
            author: 'From the Author',
            about: 'About the Project',
            description: 'A Family History and Genealogy Project',
            version: 'Version 3.0 · December 2026',
            logoAlt: 'Common Roots'
        }
    };

    function normalizeLanguage(lang) {
        return lang === 'en' ? 'en' : 'ru';
    }

    function getTranslations(lang) {
        return Object.assign(
            {},
            translations[normalizeLanguage(lang)]
        );
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined) {
            element.textContent = text;
        }

        return element;
    }

    function createScreen(language, actions = {}) {
        let lang = normalizeLanguage(language);

        const screen = createElement(
            'section',
            'welcome-screen'
        );

        screen.id = 'welcomeScreen';
        screen.hidden = true;
        screen.setAttribute(
            'aria-labelledby',
            'welcomeHeading'
        );

        const content = createElement(
            'div',
            'welcome-content'
        );

        const languageBar = createElement(
            'div',
            'welcome-language'
        );

        const ruButton = createElement(
            'button',
            'welcome-language-button',
            'RU'
        );

        const enButton = createElement(
            'button',
            'welcome-language-button',
            'EN'
        );

        ruButton.type = 'button';
        enButton.type = 'button';

        languageBar.append(ruButton, enButton);

        const logo = createElement(
            'img',
            'welcome-logo'
        );

        logo.src = 'assets/branding/logo-primary.svg';
        logo.width = 240;
        logo.height = 240;

        const heading = createElement(
            'h1',
            'welcome-heading'
        );

        heading.id = 'welcomeHeading';

        const surname = createElement(
            'p',
            'welcome-surname'
        );

        const divider = createElement(
            'hr',
            'welcome-divider'
        );

        const quote = createElement(
            'p',
            'welcome-quote'
        );

        const motto = createElement(
            'p',
            'welcome-motto'
        );

        const navigation = createElement(
            'nav',
            'welcome-navigation'
        );

        const enter = createElement(
            'button',
            'welcome-enter'
        );

        const secondary = createElement(
            'div',
            'welcome-secondary'
        );

        const author = createElement(
            'button',
            'welcome-author'
        );

        const about = createElement(
            'button',
            'welcome-about'
        );

        [enter, author, about].forEach(button => {
            button.type = 'button';
        });

        secondary.append(author, about);
        navigation.append(enter, secondary);

        const footer = createElement(
            'footer',
            'welcome-footer'
        );

        const description = createElement(
            'p',
            'welcome-description'
        );

        const version = createElement(
            'p',
            'welcome-version'
        );

        footer.append(description, version);

        content.append(
            languageBar,
            logo,
            heading,
            surname,
            divider,
            quote,
            motto,
            navigation,
            footer
        );

        screen.append(content);

        function setLanguage(value) {
            lang = normalizeLanguage(value);

            const t = getTranslations(lang);

            screen.lang = lang;
            logo.alt = t.logoAlt;
            heading.textContent = t.heading;
            surname.textContent = t.surname;
            quote.textContent = t.quote;
            motto.textContent = t.motto;
            enter.textContent = t.enter;
            author.textContent = t.author;
            about.textContent = t.about;
            description.textContent = t.description;
            version.textContent = t.version;

            navigation.setAttribute(
                'aria-label',
                lang === 'en'
                    ? 'Project navigation'
                    : 'Навигация проекта'
            );

            ruButton.classList.toggle(
                'active',
                lang === 'ru'
            );

            enButton.classList.toggle(
                'active',
                lang === 'en'
            );

            ruButton.setAttribute(
                'aria-pressed',
                String(lang === 'ru')
            );

            enButton.setAttribute(
                'aria-pressed',
                String(lang === 'en')
            );
        }

        function changeLanguage(value) {
            setLanguage(value);

            if (typeof actions.onLanguage === 'function') {
                actions.onLanguage(lang);
            }
        }

        ruButton.onclick = () => changeLanguage('ru');
        enButton.onclick = () => changeLanguage('en');

        enter.onclick = () => {
            if (typeof actions.onEnter === 'function') {
                actions.onEnter(lang);
            }
        };

        author.onclick = () => {
            if (typeof actions.onAuthor === 'function') {
                actions.onAuthor(lang);
            }
        };

        about.onclick = () => {
            if (typeof actions.onAbout === 'function') {
                actions.onAbout(lang);
            }
        };

        setLanguage(lang);

        return {
            element: screen,
            setLanguage,
            getLanguage: () => lang
        };
    }

    window.SmagarinskyWelcome = Object.freeze({
        normalizeLanguage,
        getTranslations,
        createScreen
    });

})();