/* ============================================================
   widget-themes.js — per-widget theme system (GitHub section)
   ------------------------------------------------------------
   One shared, non-hard-coded theme system drives every widget
   of the "GitHub" section:

     stats      GitHub Stats card
     languages  Top Languages card
     streak     GitHub Streak card
     trophies   GitHub Trophies
     visitors   Visitor count badge
     extra      Activity graph ("Additional Stuff")

   Every widget owns the SAME core configuration:

     theme            inherit | preset | custom
     background       show / hide the widget background
     border           show / hide the widget border
     colors           background, text, title, border, accent
     custom_colors    per-slot overrides on top of the preset

   plus a few component-specific fields (layout, icon, style,
   colour family, stat visibility ...).

   Nothing here is hard-coded into the renderer: readme-render.js
   asks this module for a fully resolved configuration and for
   the widget image URLs.  The backend keeps an exact mirror of
   build() so the exported markdown and the live preview always
   agree.

   Colour parameters are only emitted when the widget left the
   "inherit" mode, so a untouched configuration reproduces the
   historical output byte for byte.
   ============================================================ */

const WIDGET_COMPONENTS = ['stats', 'languages', 'streak', 'trophies', 'visitors', 'extra'];

const WIDGET_COMPONENT_LABELS = {
    stats: 'GitHub Stats',
    languages: 'Top Languages',
    streak: 'GitHub Streak',
    trophies: 'GitHub Trophies',
    visitors: 'Visitor Count',
    extra: 'Additional Stuff',
};

const WIDGET_COLOR_SLOTS = [
    { key: 'background', label: 'Background' },
    { key: 'text', label: 'Text' },
    { key: 'title', label: 'Title' },
    { key: 'border', label: 'Border' },
    { key: 'accent', label: 'Accent' },
];

/* Presets offered by every component's Theme dropdown.
   The first entry is the special "inherit" mode: it keeps the
   widget driven by the README theme, exactly like before the
   per-widget system existed. */
const WIDGET_PRESET_ORDER = [
    'inherit',
    'dark', 'light', 'purple', 'blue', 'green', 'cyan',
    'dracula', 'radical', 'gruvbox', 'tokyonight', 'nord', 'monokai',
    'cyberpunk', 'neon', 'ocean', 'midnight', 'forest', 'sunset',
    'purple-haze', 'crimson', 'minimal-dark', 'minimal-light',
    'catppuccin', 'custom',
];

/* id, label, description, background, text, title, border, accent,
   github-readme-stats theme, streak-stats theme, trophy theme        */
function _wp(id, label, description, bg, text, title, border, accent, st, sk, tp) {
    return {
        id, label, description,
        colors: { background: bg, text, title, border, accent },
        stats_theme: st, streak_theme: sk, trophy_theme: tp,
    };
}

const WIDGET_PRESET_LIST = [
    _wp('inherit', 'README Theme', 'Follow the active README theme',
        '#0b0b0e', '#e4e4e7', '#e9d5ff', '#3f3f46', '#8b5cf6',
        'radical', 'radical', 'radical'),
    _wp('dark', 'Dark', 'Classic GitHub dark surface',
        '#0d1117', '#c9d1d9', '#58a6ff', '#30363d', '#58a6ff',
        'dark', 'dark', 'onedark'),
    _wp('light', 'Light', 'Clean GitHub light surface',
        '#ffffff', '#24292f', '#0969da', '#d0d7de', '#0969da',
        'light', 'github-light', 'chalk'),
    _wp('purple', 'Purple', 'Deep violet with a bright lilac accent',
        '#1b1035', '#e9d5ff', '#c084fc', '#4c1d95', '#a855f7',
        'radical', 'radical', 'radical'),
    _wp('blue', 'Blue', 'Corporate navy and electric blue',
        '#0a192f', '#c9d8ff', '#58a6ff', '#1f3a5f', '#3b82f6',
        'cobalt', 'cobalt', 'nord'),
    _wp('green', 'Green', 'Emerald on near-black',
        '#07200f', '#c6f6d5', '#4ade80', '#14532d', '#22c55e',
        'merko', 'merko', 'matrix'),
    _wp('cyan', 'Cyan', 'Ice cold aqua highlights',
        '#04212a', '#cffafe', '#22d3ee', '#155e75', '#06b6d4',
        'dark', 'cobalt', 'algolia'),
    _wp('dracula', 'Dracula', 'The Dracula colour scheme',
        '#282a36', '#f8f8f2', '#ff79c6', '#44475a', '#bd93f9',
        'dracula', 'dracula', 'dracula'),
    _wp('radical', 'Radical', 'Magenta and mint, high energy',
        '#141321', '#a9fef7', '#fe428d', '#413b6d', '#f8d847',
        'radical', 'radical', 'radical'),
    _wp('gruvbox', 'Gruvbox', 'Retro groove warm tones',
        '#282828', '#ebdbb2', '#83a598', '#504945', '#fabd2f',
        'gruvbox', 'gruvbox', 'gruvbox'),
    _wp('tokyonight', 'Tokyo Night', 'Night city blues and violets',
        '#1a1b26', '#a9b1d6', '#7aa2f7', '#3b4261', '#bb9af7',
        'tokyonight', 'tokyonight', 'tokyonight'),
    _wp('nord', 'Nord', 'Arctic, north-blue palette',
        '#2e3440', '#d8dee9', '#88c0d0', '#4c566a', '#81a1c1',
        'nord', 'nord', 'nord'),
    _wp('monokai', 'Monokai', 'Editor classic, green and pink',
        '#272822', '#f8f8f2', '#a6e22e', '#49483e', '#f92672',
        'monokai', 'monokai', 'monokai'),
    _wp('cyberpunk', 'Cyberpunk', 'Neon magenta on deep indigo',
        '#0d0221', '#00f0ff', '#ff2a9d', '#2a0f4d', '#ff2a9d',
        'synthwave', 'synthwave', 'radical'),
    _wp('neon', 'Neon', 'Terminal green on pure black',
        '#000000', '#00ff9c', '#39ff14', '#0f3d2e', '#39ff14',
        'synthwave', 'neon-dark', 'matrix'),
    _wp('ocean', 'Ocean', 'Calm navy with cyan surf',
        '#041824', '#cffafe', '#22d3ee', '#134e5f', '#06b6d4',
        'dark', 'ocean-dark', 'algolia'),
    _wp('midnight', 'Midnight', 'Deep space blue with soft gold',
        '#0a1120', '#dbe4f0', '#60a5fa', '#1e3a5f', '#3b82f6',
        'tokyonight', 'cobalt', 'nord'),
    _wp('forest', 'Forest', 'Pine green, quiet and focused',
        '#0b1f14', '#d1fae5', '#34d399', '#14532d', '#10b981',
        'merko', 'garden', 'matrix'),
    _wp('sunset', 'Sunset', 'Warm orange into red',
        '#1a0b06', '#ffedd5', '#fb923c', '#7c2d12', '#f97316',
        'gruvbox', 'sunset-gradient', 'juicyfresh'),
    _wp('purple-haze', 'Purple Haze', 'Lavender haze, dreamy purple',
        '#16091f', '#f3e8ff', '#d946ef', '#581c87', '#a855f7',
        'shades-of-purple', 'shades-of-purple', 'radical'),
    _wp('crimson', 'Crimson', 'Blood red on dark maroon',
        '#2a0a12', '#ffe4e6', '#fb7185', '#881337', '#e11d48',
        'radical', 'blood', 'juicyfresh'),
    _wp('minimal-dark', 'Minimal Dark', 'Almost monochrome dark',
        '#16161a', '#d4d4d8', '#fafafa', '#3f3f46', '#a1a1aa',
        'dark', 'dark', 'flat'),
    _wp('minimal-light', 'Minimal Light', 'Almost monochrome light',
        '#ffffff', '#3f3f46', '#18181b', '#d4d4d8', '#71717a',
        'default', 'default', 'flat'),
    _wp('catppuccin', 'Catppuccin', 'Soft pastel macchiato',
        '#1e1e2e', '#cdd6f4', '#cba6f7', '#45475a', '#89b4fa',
        'onedark', 'catppuccin-mocha', 'dark_dimmed'),
    _wp('custom', 'Custom', 'Your own colour combination',
        '#16161a', '#e4e4e7', '#a78bfa', '#3f3f46', '#8b5cf6',
        'radical', 'dark', 'flat'),
];

const WIDGET_PRESETS = {};
WIDGET_PRESET_LIST.forEach((p) => { WIDGET_PRESETS[p.id] = p; });

/* github-readme-stats accepts a fixed theme vocabulary. Anything
   outside this list is mapped to `dark` so the URL stays valid. */
const WIDGET_STATS_THEMES = [
    'light', 'dark', 'default', 'radical', 'merko', 'gruvbox',
    'tokyonight', 'onedark', 'cobalt', 'synthwave', 'highcontrast',
    'dracula', 'monokai', 'nord', 'vue', 'vue-dark', 'shades-of-purple',
    'nightowl', 'solarized-light', 'solarized-dark', 'gotham',
    'material-palenight', 'algolia', 'great-gatsby', 'darcula', 'bear',
    'a11y-dark', 'midnight-purple', 'calm', 'omni', 'react', 'jolly',
    'maroongold', 'yeblu', 'blueberry', 'slateorange', 'kacho-ga',
    'ads-juicy-fresh', 'black-ice', 'soft-green', 'blood', 'city-lights',
    'earth', 'deepblue', 'ayu-light', 'javascript', 'github-dark',
    'github-dark-blue', 'github-light', 'elegant', 'hacker', 'garden',
    'apprentice', 'rose', 'sunset-gradient', 'ambient-gradient',
    'catppuccin-latte', 'catppuccin-mocha', 'discord', 'aura',
    'one-dark-pro', 'panda', 'cobalt2', 'swift', 'date-night', 'outrun',
    'ocean-dark', 'meta-light', 'meta-dark', 'windows-dark', 'sea',
    'violet-dark', 'horizon', 'modern-lilac', 'halloween', 'iceberg',
    'vision-friendly-dark', 'ayu-mirage', 'graywhite',
];

/* streak-stats theme vocabulary (their docs + theme gallery). */
const WIDGET_STREAK_THEMES = [
    'default', 'dark', 'highcontrast', 'transparent', 'radical', 'merko',
    'gruvbox', 'gruvbox-duo', 'tokyonight', 'tokyonight-duo', 'onedark',
    'onedark-duo', 'cobalt', 'synthwave', 'dracula', 'monokai', 'vue',
    'vue-dark', 'shades-of-purple', 'nightowl', 'buefy', 'blue-green',
    'algolia', 'great-gatsby', 'darcula', 'bear', 'solarized-dark',
    'solarized-light', 'chartreuse-dark', 'nord', 'gotham', 'material',
    'material-palenight', 'graywhite', 'vision-friendly-dark', 'ayu-mirage',
    'midnight-purple', 'calm', 'flag-india', 'omni', 'react', 'jolly',
    'maroongold', 'yeblu', 'blueberry', 'slateorange', 'kacho-ga',
    'ads-juicy-fresh', 'black-ice', 'soft-green', 'blood', 'blood-dark',
    'neon-dark', 'city-lights', 'earth', 'deepblue', 'ayu-light',
    'javascript', 'javascript-dark', 'github-dark', 'github-dark-blue',
    'github-light', 'elegant', 'leafy', 'navy-gear', 'hacker', 'garden',
    'icegray', 'yellowdark', 'windows-dark', 'python-dark', 'sea',
    'violet-dark', 'horizon', 'modern-lilac', 'halloween', 'violet-punch',
    'rising-sun', 'gruvbox-light', 'outrun', 'ocean-dark', 'discord-old-blurple',
    'aura-dark', 'panda', 'cobalt2', 'swift', 'aura', 'apprentice',
    'moltack', 'codestackr', 'rose', 'date-night', 'one-dark-pro', 'rose',
    'sunset-gradient', 'ocean-gradient', 'ambient-gradient',
    'catppuccin-latte', 'catppuccin-frappe', 'catppuccin-macchiato',
    'catppuccin-mocha', 'burnt-neon', 'github-dark-dimmed', 'blue-navy',
    'carbonfox', 'dawnfox', 'dayfox', 'duskfox', 'nightfox', 'nordfox',
    'terafox', 'iceberg', 'dark-minimalist', 'telegram', 'taiga',
    'microsoft', 'microsoft-dark', 'hacker-inverted', 'vitesse',
    'everforest-dark', 'nord-aurora', 'dark-aura', 'everforest-light',
    'oceanic-next', 'sakura-x', 'kanagawa-paper',
];

/* github-profile-trophy theme vocabulary (official repo). */
const WIDGET_TROPHY_THEMES = [
    'flat', 'onedark', 'gruvbox', 'dracula', 'monokai', 'chalk', 'nord',
    'alduin', 'darkhub', 'juicyfresh', 'buddhism', 'oldie', 'radical',
    'onestar', 'discord', 'algolia', 'gitdimmed', 'tokyonight', 'matrix',
    'apprentice', 'dark_dimmed', 'dark_lover', 'kimbie_dark', 'aura',
];

/* Requirement: a colour family picker for the trophy card. The trophy
   service paints the whole card from its `theme` vocabulary, so the
   family travels as its own `color` query parameter beside the Theme
   dropdown's `theme` - the two never fight over one slot. */
const WIDGET_TROPHY_COLORS = [
    { id: 'theme', label: 'Theme', theme: null },
    { id: 'cyan', label: 'Cyan', theme: 'algolia' },
    { id: 'blue', label: 'Blue', theme: 'nord' },
    { id: 'green', label: 'Green', theme: 'matrix' },
    { id: 'yellow', label: 'Yellow', theme: 'alduin' },
    { id: 'orange', label: 'Orange', theme: 'gruvbox' },
    { id: 'red', label: 'Red', theme: 'juicyfresh' },
    { id: 'pink', label: 'Pink', theme: 'discord' },
    { id: 'purple', label: 'Purple', theme: 'radical' },
    { id: 'white', label: 'White', theme: 'chalk' },
];

/* shields.io badge styles for the visitor count badge. */
const WIDGET_BADGE_STYLES = [
    { id: 'flat', label: 'Flat' },
    { id: 'flat-square', label: 'Flat Square' },
    { id: 'plastic', label: 'Plastic' },
    { id: 'for-the-badge', label: 'For the Badge' },
    { id: 'social', label: 'Social' },
    { id: 'default', label: 'Default' },
];

/* Named accent colours for the visitor badge. */
const WIDGET_BADGE_COLORS = [
    { id: 'theme', label: 'Theme', color: null },
    { id: 'cyan', label: 'Cyan', color: '#22d3ee' },
    { id: 'blue', label: 'Blue', color: '#3b82f6' },
    { id: 'green', label: 'Green', color: '#22c55e' },
    { id: 'yellow', label: 'Yellow', color: '#eab308' },
    { id: 'orange', label: 'Orange', color: '#f97316' },
    { id: 'red', label: 'Red', color: '#ef4444' },
    { id: 'pink', label: 'Pink', color: '#ec4899' },
    { id: 'purple', label: 'Purple', color: '#a855f7' },
    { id: 'white', label: 'White', color: '#ffffff' },
    { id: 'black', label: 'Black', color: '#000000' },
];

/* Emoji decorations. `title` is the trophy card heading, `custom_title`
   the language card heading, `prefix` is rendered before the section
   heading for the activity graph. */
const WIDGET_ICONS = [
    { id: 'default', label: 'Default', emoji: '' },
    { id: 'chart', label: 'Chart', emoji: '📊' },
    { id: 'trophy', label: 'Trophy', emoji: '🏆' },
    { id: 'star', label: 'Star', emoji: '⭐' },
    { id: 'medal', label: 'Medal', emoji: '🎖️' },
    { id: 'fire', label: 'Fire', emoji: '🔥' },
    { id: 'rocket', label: 'Rocket', emoji: '🚀' },
    { id: 'hundred', label: 'Hundred', emoji: '💯' },
    { id: 'globe', label: 'Globe', emoji: '🌐' },
    { id: 'laptop', label: 'Laptop', emoji: '💻' },
    { id: 'keyboard', label: 'Keyboard', emoji: '🔤' },
];

/* Top Languages layout -> the service's own `layout` enum. */
const WIDGET_LANG_LAYOUTS = [
    { id: 'horizontal', label: 'Horizontal', layout: 'normal' },
    { id: 'vertical', label: 'Vertical', layout: 'donut-vertical' },
    { id: 'compact', label: 'Compact', layout: 'compact' },
    { id: 'cards', label: 'Cards', layout: 'donut' },
];

const WIDGET_STATS_ROWS = [
    { key: 'stars', label: 'Total Stars', hide: 'stars' },
    { key: 'commits', label: 'Total Commits', hide: 'commits' },
    { key: 'prs', label: 'Total PRs', hide: 'prs' },
    { key: 'issues', label: 'Total Issues', hide: 'issues' },
    { key: 'contributions', label: 'Contributions', hide: 'contribs' },
];

const WidgetThemes = (function () {
    const EVENT = 'widgetthemechange';

    function isHex(value) {
        return /^#?(?:[0-9a-f]{6})$/i.test(String(value || '').trim());
    }

    function normHex(value, fallback) {
        const raw = String(value || '').trim();
        const m = /^#?([0-9a-f]{6})$/i.exec(raw);
        return '#' + (m ? m[1] : fallback).replace('#', '').toLowerCase();
    }

    /* Validates a hex entry box: accepts `abc`, `#abc`, `abcdef`,
       `#abcdef` in any case and normalises to `#rrggbb`. Returns null
       for anything that is not a colour, so the caller can keep the
       previous value instead of writing nonsense into the URL. */
    function parseHex(value) {
        const raw = String(value || '').trim();
        const six = /^#?([0-9a-f]{6})$/i.exec(raw);
        if (six) return '#' + six[1].toLowerCase();
        const three = /^#?([0-9a-f]{3})$/i.exec(raw);
        if (three) return '#' + three[1].replace(/./g, (c) => c + c).toLowerCase();
        return null;
    }

    /* url form: lowercase, no leading # */
    function urlHex(value, fallback) {
        return normHex(value, fallback).slice(1);
    }

    function pick(value, allowed, fallback) {
        return allowed.indexOf(value) !== -1 ? value : fallback;
    }

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    /* ---------- service theme mapping (README theme -> widget) ---------- */

    function statsThemeOf(id) {
        return pick(id, WIDGET_STATS_THEMES, 'dark');
    }

    function streakThemeOf(id) {
        if (id === 'light') return 'github-light';
        return pick(id, WIDGET_STREAK_THEMES, 'dark');
    }

    function trophyThemeOf(id) {
        const map = {
            light: 'chalk', dark: 'onedark', default: 'flat', radical: 'radical',
            merko: 'flat', gruvbox: 'gruvbox', tokyonight: 'tokyonight',
            onedark: 'onedark', cobalt: 'flat', synthwave: 'aura',
            highcontrast: 'chalk', dracula: 'dracula', nord: 'nord',
            monokai: 'monokai', shades_of_purple: 'radical',
        };
        if (map[id]) return map[id];
        return pick(id, WIDGET_TROPHY_THEMES, 'flat');
    }

    /* ---------- defaults ---------- */

    function defaults(component) {
        const cfg = {
            theme: 'inherit',
            background: true,
            border: true,
            colors: {},
            custom_colors: {},
        };
        if (component === 'stats') {
            cfg.lifetime_commits = false;
            cfg.private_commits = false;
            cfg.stats = { stars: true, commits: true, prs: true, issues: true, contributions: true };
        } else if (component === 'languages') {
            /* The default matches the card this generator shipped with
               before the per-widget system existed. */
            cfg.layout = 'compact';
            cfg.icon = 'default';
        } else if (component === 'streak') {
            /* Nothing to default: the streak card has no widget-level
               arrangement option. */
        } else if (component === 'trophies') {
            cfg.color = 'theme';
            cfg.icon = 'default';
        } else if (component === 'visitors') {
            cfg.color = 'theme';
            cfg.style = 'flat';
        } else if (component === 'extra') {
            cfg.icon = 'default';
        }
        return cfg;
    }

    /* ---------- normalisation of stored / incoming state ---------- */

    function normalizeComponent(component, raw) {
        const cfg = defaults(component);
        const src = raw && typeof raw === 'object' ? raw : {};
        cfg.theme = src.theme && WIDGET_PRESETS[src.theme] ? src.theme : 'inherit';
        cfg.background = src.background === undefined ? cfg.background : !!src.background;
        cfg.border = src.border === undefined ? cfg.border : !!src.border;

        const colors = {};
        WIDGET_COLOR_SLOTS.forEach((slot) => {
            const v = src.colors && src.colors[slot.key];
            if (isHex(v)) colors[slot.key] = normHex(v, cfg.colors[slot.key]);
        });
        cfg.colors = colors;

        const custom = {};
        WIDGET_COLOR_SLOTS.forEach((slot) => {
            const v = src.custom_colors && src.custom_colors[slot.key];
            if (isHex(v)) custom[slot.key] = normHex(v, '#000000');
        });
        cfg.custom_colors = custom;

        if (component === 'stats') {
            cfg.lifetime_commits = !!src.lifetime_commits;
            cfg.private_commits = !!src.private_commits;
            WIDGET_STATS_ROWS.forEach((row) => {
                const v = src.stats ? src.stats[row.key] : undefined;
                cfg.stats[row.key] = v === undefined ? true : !!v;
            });
        } else if (component === 'languages') {
            cfg.layout = pick(src.layout, ['horizontal', 'vertical', 'compact', 'cards'], 'compact');
            cfg.icon = pick(src.icon, WIDGET_ICONS.map((i) => i.id), 'default');
        } else if (component === 'streak') {
            /* No per-widget arrangement for the streak card. */
        } else if (component === 'trophies') {
            cfg.color = pick(src.color, WIDGET_TROPHY_COLORS.map((c) => c.id), 'theme');
            cfg.icon = pick(src.icon, WIDGET_ICONS.map((i) => i.id), 'default');
        } else if (component === 'visitors') {
            cfg.color = pick(src.color, WIDGET_BADGE_COLORS.map((c) => c.id), 'theme');
            cfg.style = pick(src.style, WIDGET_BADGE_STYLES.map((s) => s.id), 'flat');
        } else if (component === 'extra') {
            cfg.icon = pick(src.icon, WIDGET_ICONS.map((i) => i.id), 'default');
        }
        return cfg;
    }

    function normalize(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const out = {};
        WIDGET_COMPONENTS.forEach((c) => { out[c] = normalizeComponent(c, src[c]); });
        return out;
    }

    /* ---------- resolution against the active README theme ---------- */

    function inheritPalette(palette) {
        const p = palette || {};
        const bg = normHex(p.background, '#0b0b0e');
        return {
            colors: {
                background: bg,
                text: normHex(p.text, '#e4e4e7'),
                title: normHex(p.heading, '#e9d5ff'),
                border: normHex(p.border, '#3f3f46'),
                accent: normHex(p.primary, '#8b5cf6'),
            },
            statsTheme: statsThemeOf(p.statsTheme || 'radical'),
            streakTheme: streakThemeOf(p.statsTheme || 'radical'),
            trophyTheme: trophyThemeOf(p.statsTheme || 'radical'),
        };
    }

    /* resolve() returns everything a renderer needs for one widget. */
    function resolve(component, rawCfg, palette) {
        const cfg = normalizeComponent(component, rawCfg);
        const inherit = cfg.theme === 'inherit';
        const base = inherit ? inheritPalette(palette) : null;
        const preset = WIDGET_PRESETS[cfg.theme] || WIDGET_PRESETS.custom;

        const colors = inherit
            ? clone(base.colors)
            : Object.assign({}, preset.colors, cfg.custom_colors);

        const out = {
            component,
            mode: inherit ? 'inherit' : (cfg.theme === 'custom' ? 'custom' : 'preset'),
            theme: cfg.theme,
            emitColors: !inherit,
            background: cfg.background,
            border: cfg.border,
            colors,
            statsTheme: inherit ? base.statsTheme : statsThemeOf(preset.stats_theme),
            streakTheme: inherit ? base.streakTheme : streakThemeOf(preset.streak_theme),
            trophyTheme: inherit ? base.trophyTheme : trophyThemeOf(preset.trophy_theme),
            accent: colors.accent,
            backgroundHex: cfg.background ? colors.background : null,
            cfg,
        };

        if (component === 'stats') {
            out.lifetimeCommits = cfg.lifetime_commits;
            out.privateCommits = cfg.private_commits;
            out.hide = WIDGET_STATS_ROWS
                .filter((row) => cfg.stats && cfg.stats[row.key] === false)
                .map((row) => row.hide);
        } else if (component === 'languages') {
            const def = WIDGET_LANG_LAYOUTS.filter((l) => l.id === cfg.layout)[0] || WIDGET_LANG_LAYOUTS[0];
            out.layout = def.layout;
            out.layoutId = def.id;
            out.icon = iconOf(cfg.icon);
        } else if (component === 'streak') {
            /* Nothing extra: the streak card has no arrangement option. */
        } else if (component === 'trophies') {
            /* The colour family is reported on its own (`trophyColor`) and
               never rewrites `trophyTheme`: the Theme dropdown stays the
               single source of truth for the trophy `theme=` parameter. */
            const colour = WIDGET_TROPHY_COLORS.filter((c) => c.id === cfg.color)[0] || WIDGET_TROPHY_COLORS[0];
            out.trophyColor = colour.id;
            out.icon = iconOf(cfg.icon);
        } else if (component === 'visitors') {
            const colour = WIDGET_BADGE_COLORS.filter((c) => c.id === cfg.color)[0] || WIDGET_BADGE_COLORS[0];
            out.badgeColor = colour.color || colors.accent;
            out.style = cfg.style;
        } else if (component === 'extra') {
            out.icon = iconOf(cfg.icon);
        }
        return out;
    }

    function iconOf(id) {
        return WIDGET_ICONS.filter((i) => i.id === id)[0] || WIDGET_ICONS[0];
    }

    /* ---------- mutation helpers (used by the builder UI) ---------- */

    function setTheme(component, themeId) {
        if (!WIDGET_PRESETS[themeId]) themeId = 'inherit';
        return { theme: themeId, custom_colors: {} };
    }

    function setColor(component, slot, value) {
        const patch = {};
        patch[slot] = normHex(value, '#000000');
        return patch;
    }

    function optionList(component) {
        if (component === 'languages') return WIDGET_LANG_LAYOUTS;
        if (component === 'trophies') return WIDGET_TROPHY_COLORS;
        if (component === 'visitors') return WIDGET_BADGE_STYLES;
        return [];
    }

    function colorList(component) {
        if (component === 'visitors') return WIDGET_BADGE_COLORS;
        return [];
    }

    /* ---------- URL builders (mirrored exactly in the backend) ---------- */

    function q(pairs) {
        /* deterministic order, only non-null entries */
        const out = [];
        pairs.forEach((p) => {
            if (p && p[1] !== null && p[1] !== undefined && p[1] !== '') {
                out.push(encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1]));
            }
        });
        return out.join('&');
    }

    function statsUrl(username, r) {
        const pairs = [
            ['username', username],
            ['show_icons', 'true'],
            ['theme', r.statsTheme],
        ];
        if (r.emitColors) {
            pairs.push(['title_color', urlHex(r.colors.title, '#58a6ff')]);
            pairs.push(['text_color', urlHex(r.colors.text, '#c9d1d9')]);
            pairs.push(['icon_color', urlHex(r.colors.accent, '#58a6ff')]);
            pairs.push(['border_color', urlHex(r.colors.border, '#30363d')]);
            pairs.push(['ring_color', urlHex(r.colors.accent, '#58a6ff')]);
            pairs.push(['bg_color', r.background ? urlHex(r.colors.background, '#0d1117') : '00000000']);
            if (!r.border) pairs.push(['hide_border', 'true']);
        }
        if (r.lifetimeCommits) pairs.push(['include_all_commits', 'true']);
        if (r.privateCommits) pairs.push(['count_private', 'true']);
        if (r.hide && r.hide.length) pairs.push(['hide', r.hide.join(',')]);
        /* The original public instance (github-readme-stats.vercel.app) is
           paused and answers 503 DEPLOYMENT_PAUSED, so the stats card now
           points at the maintained drop-in successor, GitHub Stats Extended.
           It accepts the same paths and parameters. */
        return 'https://github-stats-extended.vercel.app/api?' + q(pairs);
    }

    function languagesUrl(username, r) {
        const pairs = [
            ['username', username],
            ['layout', r.layout],
            ['theme', r.statsTheme],
        ];
        if (r.emitColors) {
            pairs.push(['title_color', urlHex(r.colors.title, '#58a6ff')]);
            pairs.push(['text_color', urlHex(r.colors.text, '#c9d1d9')]);
            pairs.push(['bg_color', r.background ? urlHex(r.colors.background, '#0d1117') : '00000000']);
            pairs.push(['border_color', urlHex(r.colors.border, '#30363d')]);
            if (!r.border) pairs.push(['hide_border', 'true']);
        }
        if (r.icon && r.icon.emoji) pairs.push(['custom_title', r.icon.emoji + ' Top Languages']);
        /* Same successor host as statsUrl; the /api/top-langs/ route is the
           drop-in replacement for github-readme-stats. */
        return 'https://github-stats-extended.vercel.app/api/top-langs/?' + q(pairs);
    }

    function streakUrl(username, r) {
        const pairs = [['user', username], ['theme', r.streakTheme]];
        if (r.emitColors) {
            pairs.push(['background', r.background ? urlHex(r.colors.background, '#0d1117') : 'transparent']);
            pairs.push(['border', urlHex(r.colors.border, '#30363d')]);
            pairs.push(['ring', urlHex(r.colors.accent, '#58a6ff')]);
            pairs.push(['fire', urlHex(r.colors.accent, '#58a6ff')]);
            pairs.push(['currStreakNum', urlHex(r.colors.text, '#c9d1d9')]);
            pairs.push(['currStreakLabel', urlHex(r.colors.title, '#58a6ff')]);
            pairs.push(['sideNums', urlHex(r.colors.text, '#c9d1d9')]);
            pairs.push(['sideLabels', urlHex(r.colors.title, '#58a6ff')]);
            pairs.push(['dates', urlHex(r.colors.text, '#c9d1d9')]);
            pairs.push(['stroke', urlHex(r.colors.border, '#30363d')]);
            if (!r.border) pairs.push(['hide_border', 'true']);
        }
        return 'https://streak-stats.demolab.com/?' + q(pairs);
    }

    function trophiesUrl(username, r) {
        /* Parameter order matters only for readability - `q()` keeps the
           pairs in this exact sequence. `theme` comes straight from the
           Theme dropdown; the colour family rides along as `color` so it
           never overwrites that choice. The five colour slots are emitted
           whenever the widget left inherit mode, so every colour control
           changes the generated URL. */
        const pairs = [['username', username], ['theme', r.trophyTheme]];
        if (r.trophyColor && r.trophyColor !== 'theme') pairs.push(['color', r.trophyColor]);
        if (!r.background) pairs.push(['no-bg', 'true']);
        if (!r.border) pairs.push(['no-frame', 'true']);
        if (r.emitColors) {
            const c = r.colors;
            pairs.push(['bg_color', urlHex(c.background, '#0d1117')]);
            pairs.push(['text_color', urlHex(c.text, '#c9d1d9')]);
            pairs.push(['title_color', urlHex(c.title, '#58a6ff')]);
            pairs.push(['border_color', urlHex(c.border, '#30363d')]);
            pairs.push(['accent_color', urlHex(c.accent, '#58a6ff')]);
        }
        /* The upstream free-tier deployment (github-profile-trophy.vercel.app)
           now answers 402 DEPLOYMENT_DISABLED, which blanks the card on
           GitHub. This published mirror runs the same project and renders
           every parameter below, so the generated README stays valid. */
        return 'https://github-profile-trophy-dun.vercel.app/?' + q(pairs);
    }

    function visitorsUrl(username, r) {
        const pairs = [
            ['username', username],
            ['color', urlHex(r.badgeColor, '#8b5cf6')],
        ];
        if (r.style && r.style !== 'default') pairs.push(['style', r.style]);
        return 'https://komarev.com/ghpvc/?' + q(pairs);
    }

    function graphUrl(username, r) {
        const pairs = [
            ['username', username],
            ['bg_color', r.emitColors
                ? (r.background ? urlHex(r.colors.background, '#0d1117') : 'transparent')
                : r.inheritGraph.bg],
            ['color', r.emitColors ? urlHex(r.colors.accent, '#8b5cf6') : r.inheritGraph.color],
            ['line', r.emitColors ? urlHex(r.colors.title, '#e9d5ff') : r.inheritGraph.line],
            ['point', r.emitColors ? urlHex(r.colors.accent, '#8b5cf6') : r.inheritGraph.point],
            ['area', 'true'],
            ['area_color', r.emitColors ? urlHex(r.colors.accent, '#8b5cf6') : r.inheritGraph.point],
            ['hide_border', r.emitColors && !r.border ? 'true' : 'false'],
        ];
        /* The upstream free-tier deployment
           (github-readme-activity-graph.vercel.app) now answers 402
           DEPLOYMENT_DISABLED, which blanks the graph on GitHub. This
           published mirror runs the same project and renders every
           parameter below, so the generated README stays valid. */
        return 'https://gh-readme-activity-graph.vercel.app/graph?' + q(pairs);
    }

    /* Build every widget URL the enabled toggles ask for.
       `gh`       -> github_settings (toggles + stat visibility)
       `palette`  -> effective README theme palette (for inherit mode) */
    function build(username, gh, rawCfgs, palette) {
        const cfgs = normalize(rawCfgs);
        const g = gh || {};
        const out = {};
        const r = (c) => resolve(c, cfgs[c], palette);

        if (g.show_stats) out.stats = statsUrl(username, r('stats'));
        if (g.show_top_languages) out.languages = languagesUrl(username, r('languages'));
        if (g.show_streak) out.streak = streakUrl(username, r('streak'));
        if (g.show_trophies) out.trophies = trophiesUrl(username, r('trophies'));
        if (g.show_profile_views) out.visitors = visitorsUrl(username, r('visitors'));
        if (g.show_contribution_graph) {
            const extra = r('extra');
            extra.inheritGraph = {
                bg: urlHex(palette && palette.background, '#0b0b0e'),
                color: urlHex(palette && palette.primary, '#8b5cf6'),
                line: urlHex(palette && palette.secondary, '#22d3ee'),
                point: urlHex(palette && palette.primary, '#8b5cf6'),
            };
            out.graph = graphUrl(username, extra);
        }
        return out;
    }

    /* Widgets whose upstream host is a community deployment that is
       occasionally offline. The builder shows a warning when one of these
       is enabled, but the exported Markdown is never changed - the widget
       still ships, GitHub just shows its own fallback image until the host
       comes back. `key` matches the object key returned by build(). */
    const FLAKY_WIDGETS = {
        trophies: {
            label: 'GitHub Trophies',
            host: 'github-profile-trophy-dun.vercel.app',
        },
        graph: {
            label: 'Contribution Graph',
            host: 'gh-readme-activity-graph.vercel.app',
        },
    };

    /* The flaky widgets that are actually enabled in this state, so the
       caller can warn about exactly the ones that are switched on. */
    function unavailableList(gh) {
        const g = gh || {};
        const enabled = {
            stats: g.show_stats,
            languages: g.show_top_languages,
            streak: g.show_streak,
            trophies: g.show_trophies,
            visitors: g.show_profile_views,
            graph: g.show_contribution_graph,
        };
        return Object.keys(FLAKY_WIDGETS)
            .filter((key) => enabled[key])
            .map((key) => FLAKY_WIDGETS[key]);
    }

    return {
        EVENT,
        COMPONENTS: WIDGET_COMPONENTS,
        LABELS: WIDGET_COMPONENT_LABELS,
        COLOR_SLOTS: WIDGET_COLOR_SLOTS,
        PRESETS: WIDGET_PRESETS,
        PRESET_ORDER: WIDGET_PRESET_ORDER,
        PRESET_LIST: WIDGET_PRESET_LIST,
        STATS_THEMES: WIDGET_STATS_THEMES,
        STREAK_THEMES: WIDGET_STREAK_THEMES,
        TROPHY_THEMES: WIDGET_TROPHY_THEMES,
        TROPHY_COLORS: WIDGET_TROPHY_COLORS,
        BADGE_STYLES: WIDGET_BADGE_STYLES,
        BADGE_COLORS: WIDGET_BADGE_COLORS,
        ICONS: WIDGET_ICONS,
        LANG_LAYOUTS: WIDGET_LANG_LAYOUTS,
        STATS_ROWS: WIDGET_STATS_ROWS,
        FLAKY_WIDGETS: FLAKY_WIDGETS,
        isHex, normHex, parseHex, urlHex, pick, clone,
        defaults, normalize, normalizeComponent, resolve,
        setTheme, setColor, optionList, colorList, iconOf,
        statsThemeOf, streakThemeOf, trophyThemeOf,
        statsUrl, languagesUrl, streakUrl, trophiesUrl, visitorsUrl, graphUrl,
        build, unavailableList,
    };
})();

/* A top-level `const` in a classic script only creates a global lexical
   binding - it is reachable as a bare `WidgetThemes` but never as
   `window.WidgetThemes`. Publish it explicitly so every consumer can use
   the same `window.WidgetThemes` form. */
if (typeof window !== 'undefined') {
    window.WidgetThemes = WidgetThemes;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WidgetThemes, WIDGET_PRESETS, WIDGET_PRESET_ORDER };
}
