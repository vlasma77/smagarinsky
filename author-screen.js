(function () {
    'use strict';

    const translations = Object.freeze({
        ru: Object.freeze({
            title: 'От автора',
            paragraphs: Object.freeze([
                'Это дерево растёт сразу в разных городах и странах, на разных языках и в разных часовых поясах. У него нет единого адреса — только общие корни.',

                'Кто-то из вас живёт в двух шагах от места, где родился прадед; кто-то — за тысячи километров и знает о нём лишь по рассказам. Кто-то прочтёт эти строки на языке, которого не знали наши бабушки. А кто-то ещё не родился — и когда-нибудь откроет эту страницу, чтобы понять, откуда он.',

                'Этот проект — не просто схема с квадратиками и стрелками. Это карта нашего рода.',

                'Я собирал это дерево не для того, чтобы поставить точку. Наоборот — чтобы у каждого из вас появилась точка опоры. Здесь имена, даты и лица соединены в единую историю, но в ней нет прямых линий: есть переезды и разлуки, умолчания и находки, документы с печатями и семейные легенды без печатей. Где-то ветвь обрывается — там память молчит, и это тоже часть нашей истории.',

                'Пусть это дерево будет не памятником, а приглашением: вспомнить, спросить, записать, добавить. У него много ветвей — и каждая из них важна.',

                'Добро пожаловать в нашу общую историю. Она продолжается — и в ней есть место для каждого из нас.'
            ]),
            signature: 'Владимир Смагаринский',
            date: 'Декабрь 2026 года',
            back: '← На приветственный экран',
            languageLabel: 'Язык'
        }),

        en: Object.freeze({
            title: 'From the Author',
            paragraphs: Object.freeze([
                'This tree grows in many cities and countries at once, across languages and time zones. It has no single address — only shared roots.',

                'Some of you live just a stone’s throw from the place where your great-grandfather was born; others live thousands of miles away and know him only through family stories. Some will read these words in a language our grandmothers never knew. And some have yet to be born — but one day they will open this page to discover where they come from.',

                'This project is more than a diagram of boxes and arrows. It is a map of our family.',

                'I put this tree together not to bring the story to an end, but to give each of you a place to begin. Here, names, dates and faces are woven into a single story, though its path is anything but straight. There are journeys and separations, silences and discoveries, documents bearing official seals and family legends bearing none. In some places, a branch comes to an end — there, memory falls silent, and that too is part of our history.',

                'May this tree be not a monument, but an invitation: to remember, to ask, to record and to contribute. It has many branches — and every one of them matters.',

                'Welcome to our shared story. It continues — and there is a place in it for each of us.'
            ]),
            signature: 'Vladimir Smagarinsky',
            date: 'December 2026',
            back: '← Back to the Welcome Screen',
            languageLabel: 'Language'
        })
    });

    function normalizeLanguage(language) {
        return String(language || '').toLowerCase() === 'en'
            ? 'en'
            : 'ru';
    }

    function getTranslations(language) {
        return translations[normalizeLanguage(language)];
    }

    function createElement(tag, className) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        return element;
    }

    function createScreen(language, actions = {}) {
        let lang = normalizeLanguage(language);

        const screen = createElement(
            'section',
            'author-screen'
        );

        screen.id = 'authorScreen';
        screen.hidden = true;

        screen.setAttribute(
            'aria-labelledby',
            'authorHeading'
        );

        const content = createElement(
            'div',
            'author-content'
        );

        const languages = createElement(
            'div',
            'author-languages'
        );

        languages.setAttribute('role', 'group');

        const languageButtons = {};

        for (const code of ['ru', 'en']) {
            const button = createElement(
                'button',
                'author-language-button'
            );

            button.type = 'button';
            button.textContent = code.toUpperCase();

            button.addEventListener('click', function () {
                setLanguage(code);

                if (typeof actions.onLanguage === 'function') {
                    actions.onLanguage(code);
                }
            });

            languageButtons[code] = button;
            languages.append(button);
        }

        const logo = createElement(
            'img',
            'author-logo'
        );

        logo.src = 'assets/branding/logo-primary.svg';
        logo.alt = '';
        logo.width = 88;
        logo.height = 88;

        const ornament = createElement(
            'div',
            'author-ornament'
        );

        ornament.setAttribute('aria-hidden', 'true');

        const heading = createElement(
            'h1',
            'author-heading'
        );

        heading.id = 'authorHeading';
        heading.tabIndex = -1;

        const article = createElement(
            'article',
            'author-article'
        );

        const paragraphs = [];

        for (let i = 0; i < 6; i++) {
            const paragraph = createElement(
                'p',
                i === 2
                    ? 'author-paragraph author-highlight'
                    : 'author-paragraph'
            );

            paragraphs.push(paragraph);
            article.append(paragraph);
        }

        const signatureBlock = createElement(
            'div',
            'author-signature-block'
        );

        const signature = createElement(
            'p',
            'author-signature'
        );

        const date = createElement(
            'p',
            'author-date'
        );

        signatureBlock.append(signature, date);

        const footer = createElement(
            'div',
            'author-footer'
        );

        const back = createElement(
            'button',
            'author-back'
        );

        back.type = 'button';

        back.addEventListener('click', function () {
            if (typeof actions.onBack === 'function') {
                actions.onBack(lang);
            }
        });

        footer.append(back);

        content.append(
            languages,
            logo,
            ornament,
            heading,
            article,
            signatureBlock,
            footer
        );

        screen.append(content);

        function setLanguage(value) {
            lang = normalizeLanguage(value);

            const t = getTranslations(lang);

            screen.lang = lang;

            heading.textContent = t.title;

            paragraphs.forEach(function (paragraph, index) {
                paragraph.textContent = t.paragraphs[index];
            });

            signature.textContent = t.signature;
            date.textContent = t.date;
            back.textContent = t.back;

            languages.setAttribute(
                'aria-label',
                t.languageLabel
            );

            for (const code of ['ru', 'en']) {
                languageButtons[code].setAttribute(
                    'aria-pressed',
                    String(code === lang)
                );
            }
        }

        setLanguage(lang);

        return Object.freeze({
            element: screen,
            setLanguage,
            getLanguage: function () {
                return lang;
            }
        });
    }

    window.SmagarinskyAuthor = Object.freeze({
        normalizeLanguage,
        getTranslations,
        createScreen
    });
})();