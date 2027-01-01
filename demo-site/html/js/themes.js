/* ============================================================
   themes.js — centralised theme system
   ------------------------------------------------------------
   Single source of truth for the whole application's look.
   Provides:
     ThemeProvider  – applies tokens to :root, persists choice
     ThemeSwitcher  – the header "Theme" button
     ThemeSelector  – the popover with palette previews
   No framework required: the project is plain HTML/CSS/JS, so
   the provider writes CSS custom properties to the document and
   lets every component consume them via var(--token).
   ============================================================ */

const ThemeProvider = (function () {
    const STORAGE_KEY = 'readme_generator_theme';
    const DEFAULT_THEME = 'rose';
    const EVENT = 'themechange';

    /* icon-N = colour of the 11 sidebar section icons.
       They are deliberately varied so the sidebar reads as a
       colourful dashboard, yet each palette is harmonised with
       the theme accent so it never looks random. */
    const THEMES = {
        midnight: {
            name: 'Midnight',
            tokens: {
                '--bg-primary': '#09090b',
                '--bg-secondary': '#0b0b0e',
                '--bg-tertiary': '#0e0e12',
                '--surface': '#111113',
                '--surface-2': '#18181b',
                '--surface-3': '#1f1f23',
                '--surface-hover': '#1d1d21',
                '--border': '#27272a',
                '--border-strong': '#3f3f46',
                '--text-primary': '#fafafa',
                '--text-secondary': '#a1a1aa',
                '--text-muted': '#71717a',
                '--accent': '#8b5cf6',
                '--accent-2': '#a78bfa',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(139, 92, 246, 0.15)',
                '--accent-ring': 'rgba(139, 92, 246, 0.42)',
                '--glow': 'rgba(139, 92, 246, 0.22)',
                '--icon-bg': 'rgba(139, 92, 246, 0.15)',
                '--icon-color': '#a78bfa',
                '--button-bg': '#8b5cf6',
                '--button-hover': '#a78bfa',
                '--danger': '#f87171',
                '--danger-soft': 'rgba(248, 113, 113, 0.13)',
                '--grid-line': 'rgba(250, 250, 250, 0.022)',
                '--wash-a': 'rgba(139, 92, 246, 0.10)',
                '--wash-b': 'rgba(59, 130, 246, 0.06)',
                '--icon-1': '#a78bfa', '--icon-2': '#60a5fa', '--icon-3': '#34d399',
                '--icon-4': '#22d3ee', '--icon-5': '#f472b6', '--icon-6': '#fbbf24',
                '--icon-7': '#38bdf8', '--icon-8': '#2dd4bf', '--icon-9': '#fb923c',
                '--icon-10': '#c084fc', '--icon-11': '#e4e4e7',
            },
        },

        ocean: {
            name: 'Ocean',
            tokens: {
                '--bg-primary': '#050a12',
                '--bg-secondary': '#070f1a',
                '--bg-tertiary': '#0a1422',
                '--surface': '#0c1626',
                '--surface-2': '#111d31',
                '--surface-3': '#17253d',
                '--surface-hover': '#16233a',
                '--border': '#1c2f4a',
                '--border-strong': '#2c4665',
                '--text-primary': '#f0f9ff',
                '--text-secondary': '#93b4d4',
                '--text-muted': '#5f7f9e',
                '--accent': '#0ea5e9',
                '--accent-2': '#38bdf8',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(14, 165, 233, 0.16)',
                '--accent-ring': 'rgba(56, 189, 248, 0.45)',
                '--glow': 'rgba(14, 165, 233, 0.24)',
                '--icon-bg': 'rgba(14, 165, 233, 0.16)',
                '--icon-color': '#38bdf8',
                '--button-bg': '#0ea5e9',
                '--button-hover': '#38bdf8',
                '--danger': '#fb7185',
                '--danger-soft': 'rgba(251, 113, 133, 0.14)',
                '--grid-line': 'rgba(125, 211, 252, 0.028)',
                '--wash-a': 'rgba(14, 165, 233, 0.12)',
                '--wash-b': 'rgba(45, 212, 191, 0.07)',
                '--icon-1': '#38bdf8', '--icon-2': '#22d3ee', '--icon-3': '#5eead4',
                '--icon-4': '#818cf8', '--icon-5': '#a78bfa', '--icon-6': '#2dd4bf',
                '--icon-7': '#67e8f9', '--icon-8': '#60a5fa', '--icon-9': '#fbbf24',
                '--icon-10': '#7dd3fc', '--icon-11': '#dbeafe',
            },
        },

        emerald: {
            name: 'Emerald',
            tokens: {
                '--bg-primary': '#060b09',
                '--bg-secondary': '#08100d',
                '--bg-tertiary': '#0b1611',
                '--surface': '#0d1a15',
                '--surface-2': '#12231c',
                '--surface-3': '#183024',
                '--surface-hover': '#152a22',
                '--border': '#1c3a2d',
                '--border-strong': '#2c5645',
                '--text-primary': '#f0fdf4',
                '--text-secondary': '#93b8a5',
                '--text-muted': '#5e8674',
                '--accent': '#10b981',
                '--accent-2': '#34d399',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(16, 185, 129, 0.16)',
                '--accent-ring': 'rgba(52, 211, 153, 0.45)',
                '--glow': 'rgba(16, 185, 129, 0.22)',
                '--icon-bg': 'rgba(16, 185, 129, 0.16)',
                '--icon-color': '#34d399',
                '--button-bg': '#10b981',
                '--button-hover': '#34d399',
                '--danger': '#fb7185',
                '--danger-soft': 'rgba(251, 113, 133, 0.14)',
                '--grid-line': 'rgba(167, 243, 208, 0.026)',
                '--wash-a': 'rgba(16, 185, 129, 0.11)',
                '--wash-b': 'rgba(163, 230, 53, 0.06)',
                '--icon-1': '#4ade80', '--icon-2': '#22d3ee', '--icon-3': '#a3e635',
                '--icon-4': '#34d399', '--icon-5': '#fbbf24', '--icon-6': '#facc15',
                '--icon-7': '#2dd4bf', '--icon-8': '#86efac', '--icon-9': '#fb923c',
                '--icon-10': '#bef264', '--icon-11': '#d1fae5',
            },
        },

        sunset: {
            name: 'Sunset',
            tokens: {
                '--bg-primary': '#0d0806',
                '--bg-secondary': '#120b08',
                '--bg-tertiary': '#18100b',
                '--surface': '#1c1109',
                '--surface-2': '#26170d',
                '--surface-3': '#331e12',
                '--surface-hover': '#2e1c11',
                '--border': '#402617',
                '--border-strong': '#5f3a22',
                '--text-primary': '#fff7ed',
                '--text-secondary': '#d6b49b',
                '--text-muted': '#a37f65',
                '--accent': '#f97316',
                '--accent-2': '#fb923c',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(249, 115, 22, 0.16)',
                '--accent-ring': 'rgba(251, 146, 60, 0.45)',
                '--glow': 'rgba(249, 115, 22, 0.22)',
                '--icon-bg': 'rgba(249, 115, 22, 0.16)',
                '--icon-color': '#fb923c',
                '--button-bg': '#f97316',
                '--button-hover': '#fb923c',
                '--danger': '#f87171',
                '--danger-soft': 'rgba(248, 113, 113, 0.14)',
                '--grid-line': 'rgba(253, 186, 116, 0.028)',
                '--wash-a': 'rgba(249, 115, 22, 0.12)',
                '--wash-b': 'rgba(239, 68, 68, 0.07)',
                '--icon-1': '#fb923c', '--icon-2': '#f87171', '--icon-3': '#fbbf24',
                '--icon-4': '#fdba74', '--icon-5': '#f472b6', '--icon-6': '#f97316',
                '--icon-7': '#fcd34d', '--icon-8': '#ef4444', '--icon-9': '#f59e0b',
                '--icon-10': '#fca5a5', '--icon-11': '#ffedd5',
            },
        },

        violet: {
            name: 'Violet',
            tokens: {
                '--bg-primary': '#0a0710',
                '--bg-secondary': '#0e0a16',
                '--bg-tertiary': '#130d1e',
                '--surface': '#171022',
                '--surface-2': '#1e1630',
                '--surface-3': '#271c3e',
                '--surface-hover': '#241a39',
                '--border': '#33234f',
                '--border-strong': '#4a3273',
                '--text-primary': '#faf5ff',
                '--text-secondary': '#bfa9dd',
                '--text-muted': '#8a72ab',
                '--accent': '#a855f7',
                '--accent-2': '#c084fc',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(168, 85, 247, 0.17)',
                '--accent-ring': 'rgba(192, 132, 252, 0.46)',
                '--glow': 'rgba(168, 85, 247, 0.24)',
                '--icon-bg': 'rgba(168, 85, 247, 0.17)',
                '--icon-color': '#c084fc',
                '--button-bg': '#a855f7',
                '--button-hover': '#c084fc',
                '--danger': '#fb7185',
                '--danger-soft': 'rgba(251, 113, 133, 0.14)',
                '--grid-line': 'rgba(233, 213, 255, 0.03)',
                '--wash-a': 'rgba(168, 85, 247, 0.12)',
                '--wash-b': 'rgba(236, 72, 153, 0.08)',
                '--icon-1': '#c084fc', '--icon-2': '#e879f9', '--icon-3': '#818cf8',
                '--icon-4': '#a78bfa', '--icon-5': '#f472b6', '--icon-6': '#d946ef',
                '--icon-7': '#f0abfc', '--icon-8': '#8b5cf6', '--icon-9': '#fb7185',
                '--icon-10': '#facc15', '--icon-11': '#f3e8ff',
            },
        },

        rose: {
            name: 'Rose',
            tokens: {
                '--bg-primary': '#0c0709',
                '--bg-secondary': '#120a0d',
                '--bg-tertiary': '#180d11',
                '--surface': '#1c1016',
                '--surface-2': '#25161e',
                '--surface-3': '#301c26',
                '--surface-hover': '#2c1a24',
                '--border': '#432432',
                '--border-strong': '#64374b',
                '--text-primary': '#fff1f5',
                '--text-secondary': '#d8a8b8',
                '--text-muted': '#a8778a',
                '--accent': '#f43f5e',
                '--accent-2': '#fb7185',
                '--accent-contrast': '#ffffff',
                '--accent-soft': 'rgba(244, 63, 94, 0.16)',
                '--accent-ring': 'rgba(251, 113, 133, 0.45)',
                '--glow': 'rgba(244, 63, 94, 0.22)',
                '--icon-bg': 'rgba(244, 63, 94, 0.16)',
                '--icon-color': '#fb7185',
                '--button-bg': '#f43f5e',
                '--button-hover': '#fb7185',
                '--danger': '#fda4af',
                '--danger-soft': 'rgba(253, 164, 175, 0.14)',
                '--grid-line': 'rgba(255, 228, 236, 0.028)',
                '--wash-a': 'rgba(244, 63, 94, 0.12)',
                '--wash-b': 'rgba(168, 85, 247, 0.08)',
                '--icon-1': '#fb7185', '--icon-2': '#f472b6', '--icon-3': '#e879f9',
                '--icon-4': '#f9a8d4', '--icon-5': '#c084fc', '--icon-6': '#fb923c',
                '--icon-7': '#fda4af', '--icon-8': '#f43f5e', '--icon-9': '#fbbf24',
                '--icon-10': '#f9a8d4', '--icon-11': '#ffe4ec',
            },
        },
    };

    let current = DEFAULT_THEME;

    function list() {
        return Object.keys(THEMES).map((id) => ({
            id,
            name: THEMES[id].name,
            swatch: {
                bg: THEMES[id].tokens['--bg-primary'],
                surface: THEMES[id].tokens['--surface-2'],
                accent: THEMES[id].tokens['--accent'],
            },
        }));
    }

    function get() {
        return current;
    }

    function getName(id) {
        return (THEMES[id] || THEMES[DEFAULT_THEME]).name;
    }

    /* Write every token of a theme onto :root. */
    function applyTokens(id) {
        const theme = THEMES[id] || THEMES[DEFAULT_THEME];
        const root = document.documentElement;
        Object.keys(theme.tokens).forEach((token) => {
            root.style.setProperty(token, theme.tokens[token]);
        });
        root.setAttribute('data-theme', id);
        root.style.colorScheme = 'dark';
    }

    /* Enable transitions only for the swap itself, so the rest of
       the app keeps its own hover transitions untouched. */
    function withTransition(fn) {
        const reduce = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
            fn();
            return;
        }
        document.documentElement.classList.add('theme-anim');
        window.setTimeout(() => document.documentElement.classList.remove('theme-anim'), 260);
        fn();
    }

    function set(id, { persist = true, silent = false } = {}) {
        if (!THEMES[id]) id = DEFAULT_THEME;
        current = id;
        withTransition(() => applyTokens(id));
        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEY, id);
            } catch (e) { /* storage unavailable – theme still applies */ }
        }
        if (!silent) {
            document.dispatchEvent(new CustomEvent(EVENT, { detail: { theme: id, name: getName(id) } }));
        }
        return id;
    }

    function cycle() {
        const ids = Object.keys(THEMES);
        const next = ids[(ids.indexOf(current) + 1) % ids.length];
        set(next);
        return next;
    }

    function read() {
        let saved = null;
        try {
            saved = localStorage.getItem(STORAGE_KEY);
        } catch (e) { saved = null; }
        return (saved && THEMES[saved]) ? saved : DEFAULT_THEME;
    }

    /* Runs before first paint when linked in <head>, so a refresh
       never flashes the default palette. */
    function init() {
        const id = read();
        current = id;
        applyTokens(id);
        return id;
    }

    return { THEMES, list, get, getName, set, cycle, init, read, get id() { return current; } };
})();


/* ============================================================
   ThemeSwitcher / ThemeSelector
   Renders the header button + popover, wires keyboard support.
   ============================================================ */

const ThemeSwitcher = (function () {
    const PAINT_ICON =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 2a10 10 0 000 20 2.4 2.4 0 002-3.6 2.4 2.4 0 012-3.6H18a4 4 0 004-4 8 8 0 00-8-8.8z"/>' +
        '<circle cx="7.5" cy="11" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/>' +
        '<circle cx="14.5" cy="8" r="1.1"/></svg>';
    const CARET_ICON =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    const CHECK_ICON =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

    let root = null;
    let trigger = null;
    let popover = null;

    function markup() {
        const wrap = document.createElement('div');
        wrap.className = 'theme-switcher';
        wrap.innerHTML =
            '<button type="button" class="theme-trigger" id="theme-btn" aria-haspopup="true" aria-expanded="false" aria-controls="theme-popover" aria-label="Change colour theme">' +
                `<span class="theme-trigger-icon">${PAINT_ICON}</span>` +
                '<span class="theme-current-dot" aria-hidden="true"></span>' +
                '<span class="theme-trigger-label">Theme</span>' +
                `<span class="theme-caret" aria-hidden="true">${CARET_ICON}</span>` +
            '</button>' +
            '<div class="theme-popover" id="theme-popover" role="dialog" aria-label="Choose theme">' +
                '<div class="theme-popover-header">' +
                    '<span class="theme-popover-title" id="theme-popover-title">Choose Theme</span>' +
                    '<button type="button" class="theme-popover-reset" id="theme-reset">Reset</button>' +
                '</div>' +
                '<div class="theme-list" role="radiogroup" aria-labelledby="theme-popover-title"></div>' +
            '</div>';
        return wrap;
    }

    function renderOptions() {
        const list = popover.querySelector('.theme-list');
        const current = ThemeProvider.get();
        list.innerHTML = '';

        ThemeProvider.list().forEach((theme) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'theme-option';
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', theme.id === current ? 'true' : 'false');
            btn.dataset.theme = theme.id;
            btn.setAttribute('aria-label', `Use ${theme.name} theme`);
            btn.style.setProperty('--sw-bg', theme.swatch.bg);
            btn.style.setProperty('--sw-surface', theme.swatch.surface);
            btn.style.setProperty('--sw-accent', theme.swatch.accent);
            btn.innerHTML =
                `<span class="theme-swatch" aria-hidden="true"><i></i><i></i><i></i></span>` +
                `<span class="theme-option-name">${theme.name}</span>` +
                `<span class="theme-check" aria-hidden="true">${CHECK_ICON}</span>`;
            btn.addEventListener('click', () => {
                ThemeProvider.set(theme.id);
                close();
                trigger.focus();
            });
            list.appendChild(btn);
        });
    }

    function open() {
        renderOptions();
        popover.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
        const active = popover.querySelector('[aria-checked="true"]');
        if (active) active.focus();
    }

    function close() {
        popover.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
    }

    function isOpen() {
        return popover.classList.contains('open');
    }

    function onKeydown(e) {
        if (!isOpen()) return;
        const options = Array.from(popover.querySelectorAll('.theme-option'));
        const index = options.indexOf(document.activeElement);

        if (e.key === 'Escape') {
            e.preventDefault();
            close();
            trigger.focus();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            options[(index + 1 + options.length) % options.length].focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            options[(index - 1 + options.length) % options.length].focus();
        } else if (e.key === 'Tab') {
            /* keep focus inside while the popover is open */
            if (index === -1 && !e.shiftKey) {
                e.preventDefault();
                options[0].focus();
            } else if (index === options.length - 1 && !e.shiftKey) {
                e.preventDefault();
                trigger.focus();
            } else if (index === 0 && e.shiftKey) {
                e.preventDefault();
                trigger.focus();
            }
        }
    }

    function mount(container) {
        if (!container) return null;
        root = markup();
        trigger = root.querySelector('.theme-trigger');
        popover = root.querySelector('.theme-popover');

        const currentName = ThemeProvider.getName(ThemeProvider.get());
        trigger.querySelector('.theme-trigger-label').textContent = 'Theme';
        trigger.setAttribute('title', `Theme: ${currentName}`);

        trigger.addEventListener('click', () => (isOpen() ? close() : open()));
        popover.querySelector('.theme-caret');

        root.querySelector('#theme-reset').addEventListener('click', (e) => {
            e.stopPropagation();
            ThemeProvider.set('rose');
            renderOptions();
        });

        document.addEventListener('click', (e) => {
            if (isOpen() && !root.contains(e.target)) close();
        });
        document.addEventListener('keydown', onKeydown);

        /* keep the header button label in sync when the theme is
           changed from anywhere else (e.g. keyboard shortcut) */
        document.addEventListener('themechange', (e) => {
            trigger.setAttribute('title', `Theme: ${e.detail.name}`);
        });

        container.appendChild(root);
        return root;
    }

    return { mount, open, close, isOpen };
})();


/* Apply the stored theme as early as possible (no flash of the
   default palette on refresh). documentElement already exists while
   the <head> is being parsed, so this is safe here. */
if (typeof document !== 'undefined' && document.documentElement) {
    ThemeProvider.init();

    /* Auto-mount the switcher into its placeholder once the DOM is
       ready. Keeping this here means no page has to wire it up, and
       theme logic stays in exactly one file. */
    const autoMount = () => {
        const slot = document.getElementById('theme-mount');
        if (slot && !slot.children.length) ThemeSwitcher.mount(slot);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoMount);
    } else {
        autoMount();
    }
}
