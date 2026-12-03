(function () {
    'use strict';

    function deepFreeze(value) {
        if (value && typeof value === 'object') {
            Object.values(value).forEach(deepFreeze);
            Object.freeze(value);
        }

        return value;
    }

    const translations = deepFreeze({
        ru: {
            title: 'О проекте',
            project: 'Летопись поколений — Смагаринские',
            version: 'Версия 3.0',
            languageLabel: 'Язык',
            back: '← На приветственный экран',
            motto: 'Сохраняя прошлое, объединяем поколения.',

            sections: [
                {
                    id: 'purpose',
                    title: 'Назначение проекта',
                    paragraphs: [
                        '«Летопись поколений» — цифровой семейный архив, объединяющий сведения о представителях нашего рода, их судьбах, родственных связях и исторических событиях, оставивших след в жизни семьи.',
                        'Главная цель проекта — сохранить семейную память, сделать её доступной представителям разных поколений и передать накопленные знания нашим потомкам.'
                    ]
                },
                {
                    id: 'features',
                    title: 'Возможности проекта',
                    items: [
                        'Интерактивное генеалогическое дерево.',
                        'Поиск родственников и фамильный список персон.',
                        'Персональные карточки с биографиями, фотографиями и памятными датами.',
                        'Семейный архив документов, фотографий и воспоминаний.',
                        'Определение родственных связей между представителями семьи с наглядным отображением цепочки родства.',
                        'Просмотр отдельных семейных ветвей и возможность поделиться ими с родственниками.',
                        'Русская и английская языковые версии.',
                        'Доступ с компьютеров, планшетов и смартфонов без установки дополнительных программ.'
                    ]
                },
                {
                    id: 'collaboration',
                    title: 'Семейное сотрудничество',
                    paragraphs: [
                        'Семейная история не может быть восстановлена усилиями одного человека. Каждый из нас хранит свою часть общей памяти: фотографии, документы, письма, воспоминания и рассказы старших поколений.',
                        'Даже небольшое уточнение имени, даты или места события может помочь восстановить целую страницу истории нашего рода.',
                        'Особое значение имеет проверка сведений самими представителями семейных ветвей.'
                    ]
                },
                {
                    id: 'participation',
                    title: 'Как принять участие',
                    paragraphs: [
                        'Вы можете внести свой вклад в развитие проекта:'
                    ],
                    items: [
                        'Проверить сведения о себе и своих близких.',
                        'Предложить исправления или дополнения.',
                        'Передать семейные фотографии и исторические документы.',
                        'Поделиться личными воспоминаниями и семейными преданиями.',
                        'Помочь установить неизвестные родственные связи.',
                        'Пригласить других родственников к участию в проекте.'
                    ],
                    after: [
                        'Для передачи предложений предусмотрена специальная функция «Предложить исправление».'
                    ]
                },
                {
                    id: 'responsibility',
                    title: 'Ответственное отношение к информации',
                    paragraphs: [
                        'Сведения семейной летописи основаны на архивных документах, семейных материалах, воспоминаниях и результатах генеалогических исследований.',
                        'Некоторые данные могут быть неполными, неточными или требовать дополнительного подтверждения.',
                        'Предлагаемые изменения рассматриваются автором проекта перед включением в общую летопись.',
                        'При передаче новых материалов необходимо учитывать право других людей на неприкосновенность частной жизни и согласие на публикацию личной информации.',
                        'Проект доступен в интернете. Просим учитывать публичный характер размещённых материалов.'
                    ]
                },
                {
                    id: 'development',
                    title: 'Развитие проекта',
                    paragraphs: [
                        '«Летопись поколений» — открытый для дополнений и дальнейшего развития семейный проект.',
                        'По мере поступления новых материалов будут уточняться биографии, восстанавливаться семейные ветви, пополняться архив и совершенствоваться возможности сайта.',
                        'Мы создаём не завершённую книгу о прошлом, а живую семейную летопись, которую смогут продолжить следующие поколения.'
                    ]
                }
            ]
        },

        en: {
            title: 'About the Project',
            project: 'Chronicle of Generations — Smagarinsky',
            version: 'Version 3.0',
            languageLabel: 'Language',
            back: '← Back to the Welcome Screen',
            motto: 'Preserving the past, uniting generations.',

            sections: [
                {
                    id: 'purpose',
                    title: 'Purpose of the Project',
                    paragraphs: [
                        'Chronicle of Generations is a digital family archive that brings together information about members of our family, their lives, family relationships, and historical events that have shaped our family’s history.',
                        'The main purpose of this project is to preserve our family memory, make it accessible across generations, and pass our accumulated knowledge on to our descendants.'
                    ]
                },
                {
                    id: 'features',
                    title: 'Project Features',
                    items: [
                        'An interactive family tree.',
                        'A family member search and directory.',
                        'Individual profiles with biographies, photographs, and significant dates.',
                        'A family archive of documents, photographs, and personal memories.',
                        'Identification of relationships between family members, with visual diagrams showing how they are connected.',
                        'The ability to explore individual family branches and share them with relatives.',
                        'Russian and English language versions.',
                        'Access from computers, tablets, and smartphones without installing additional software.'
                    ]
                },
                {
                    id: 'collaboration',
                    title: 'Family Collaboration',
                    paragraphs: [
                        'Our family history cannot be reconstructed by one person alone. Each of us holds a piece of our shared memory: photographs, documents, letters, personal recollections, and stories passed down by older generations.',
                        'Even a small clarification of a name, date, or place can help recover an entire chapter of our family history.',
                        'It is particularly important that members of each family branch review and verify their own family records.'
                    ]
                },
                {
                    id: 'participation',
                    title: 'How to Get Involved',
                    paragraphs: [
                        'You can contribute to the development of the project by:'
                    ],
                    items: [
                        'Reviewing information about yourself and your close relatives.',
                        'Suggesting corrections or additions.',
                        'Sharing family photographs and historical documents.',
                        'Contributing personal memories and family stories.',
                        'Helping to establish previously unknown family relationships.',
                        'Inviting other relatives to participate in the project.'
                    ],
                    after: [
                        'A dedicated “Suggest a Correction” feature is available for submitting your contributions.'
                    ]
                },
                {
                    id: 'responsibility',
                    title: 'Responsible Use of Information',
                    paragraphs: [
                        'The information presented in this family chronicle is based on archival documents, family records, personal recollections, and genealogical research.',
                        'Some information may be incomplete, inaccurate, or require further verification.',
                        'Proposed changes are reviewed by the project’s author before being incorporated into the family chronicle.',
                        'When contributing new materials, please respect the privacy of others and ensure that appropriate consent is obtained before personal information is published.',
                        'The project is publicly accessible online. Please bear in mind the public nature of the published materials.'
                    ]
                },
                {
                    id: 'development',
                    title: 'Project Development',
                    paragraphs: [
                        'Chronicle of Generations is a family project that welcomes new contributions and continued development.',
                        'As new materials become available, biographies will be refined, family branches reconstructed, the archive expanded, and the website’s features improved.',
                        'We are not creating a finished book about the past, but a living family chronicle that future generations can continue.'
                    ]
                }
            ]
        }
    });

    const iconPaths = deepFreeze({
        purpose: [
            'M12 7C9 4 5 4 2 5V19C6 18 9 19 12 21C15 19 18 18 22 19V5C19 4 15 4 12 7Z',
            'M12 7V21'
        ],
        features: [
            'M9 2H15V8H9Z',
            'M2 16H8V22H2Z',
            'M16 16H22V22H16Z',
            'M12 8V12H5V16',
            'M12 12H19V16'
        ],
        collaboration: [
            'M16 21V19C16 16 13 15 9 15C5 15 2 16 2 19V21',
            'M9 3A4 4 0 1 0 9 11A4 4 0 1 0 9 3',
            'M17 4A4 4 0 0 1 17 12',
            'M18 15C21 16 22 17 22 21'
        ],
        participation: [
            'M8 12L16 6',
            'M8 12L16 18',
            'M5 9A3 3 0 1 0 5 15A3 3 0 1 0 5 9',
            'M19 2A3 3 0 1 0 19 8A3 3 0 1 0 19 2',
            'M19 16A3 3 0 1 0 19 22A3 3 0 1 0 19 16'
        ],
        responsibility: [
            'M12 2L21 6V12C21 17 17 21 12 23C7 21 3 17 3 12V6Z',
            'M8 12L11 15L16 9'
        ],
        development: [
            'M3 12A9 9 0 1 1 6 19',
            'M3 3V12H12',
            'M12 7V12L16 14'
        ]
    });

    function normalizeLanguage(language) {
        return String(language || '').toLowerCase() === 'en'
            ? 'en'
            : 'ru';
    }

    function getTranslations(language) {
        return translations[normalizeLanguage(language)];
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (typeof text === 'string') {
            element.textContent = text;
        }

        return element;
    }

    function createIcon(id) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');

        svg.setAttribute('class', 'about-icon');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', '28');
        svg.setAttribute('height', '28');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.6');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');

        for (const d of iconPaths[id] || []) {
            const path = document.createElementNS(ns, 'path');

            path.setAttribute('d', d);
            svg.append(path);
        }

        return svg;
    }

    function createScreen(language, actions = {}) {
        let lang = normalizeLanguage(language);

        const screen = createElement(
            'section',
            'about-screen'
        );

        screen.id = 'aboutScreen';
        screen.hidden = true;
        screen.setAttribute('aria-labelledby', 'aboutHeading');

        const content = createElement('div', 'about-content');
        const languages = createElement('div', 'about-languages');

        languages.setAttribute('role', 'group');

        const languageButtons = {};

        for (const code of ['ru', 'en']) {
            const button = createElement(
                'button',
                'about-language-button',
                code.toUpperCase()
            );

            button.type = 'button';

            button.addEventListener('click', function () {
                setLanguage(code);

                if (typeof actions.onLanguage === 'function') {
                    actions.onLanguage(code);
                }
            });

            languageButtons[code] = button;
            languages.append(button);
        }

        const logo = createElement('img', 'about-logo');

        logo.src = 'assets/branding/logo-primary.svg';
        logo.alt = '';
        logo.width = 88;
        logo.height = 88;

        const ornament = createElement('div', 'about-ornament');

        ornament.setAttribute('aria-hidden', 'true');

        const heading = createElement('h1', 'about-heading');

        heading.id = 'aboutHeading';
        heading.tabIndex = -1;

        const project = createElement('p', 'about-project');
        const version = createElement('p', 'about-version');
        const article = createElement('article', 'about-article');
        const motto = createElement('p', 'about-motto');
        const footer = createElement('div', 'about-footer');
        const back = createElement('button', 'about-back');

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
            project,
            version,
            article,
            motto,
            footer
        );

        screen.append(content);

        function appendParagraphs(parent, paragraphs) {
            for (const text of paragraphs || []) {
                parent.append(
                    createElement('p', 'about-paragraph', text)
                );
            }
        }

        function renderSections(sections) {
            const fragment = document.createDocumentFragment();

            for (const data of sections) {
                const section = createElement(
                    'section',
                    'about-section'
                );

                section.dataset.section = data.id;

                const titleRow = createElement(
                    'div',
                    'about-section-heading'
                );

                const title = createElement(
                    'h2',
                    'about-section-title',
                    data.title
                );

                title.id = 'aboutSection-' + data.id;

                section.setAttribute(
                    'aria-labelledby',
                    title.id
                );

                titleRow.append(createIcon(data.id), title);
                section.append(titleRow);

                const body = createElement(
                    'div',
                    'about-section-body'
                );

                appendParagraphs(body, data.paragraphs);

                if (data.items && data.items.length) {
                    const list = createElement(
                        'ul',
                        'about-list'
                    );

                    for (const item of data.items) {
                        list.append(
                            createElement('li', 'about-list-item', item)
                        );
                    }

                    body.append(list);
                }

                appendParagraphs(body, data.after);

                section.append(body);
                fragment.append(section);
            }

            article.replaceChildren(fragment);
        }

        function setLanguage(value) {
            lang = normalizeLanguage(value);

            const t = getTranslations(lang);

            screen.lang = lang;

            heading.textContent = t.title;
            project.textContent = t.project;
            version.textContent = t.version;
            motto.textContent = t.motto;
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

            renderSections(t.sections);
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

    window.SmagarinskyAbout = Object.freeze({
        normalizeLanguage,
        getTranslations,
        createScreen
    });
})();