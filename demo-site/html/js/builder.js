const Builder = (function () {
    const LS_KEY = 'readme_generator_state';
    const LS_DEMO = 'readme_generator_demo_dismissed';

    const state = {
        profile: {
            github_username: '',
            name: '',
            title: '',
            location: '',
            current_work: '',
            portfolio: '',
        },
        about: {
            bio: '',
            currently_learning: '',
            currently_working_on: '',
            looking_for: '',
            interests: '',
        },
        social_links: {
            github: '',
            linkedin: '',
            instagram: '',
            twitter: '',
            portfolio: '',
            email: '',
            youtube: '',
            discord: '',
            leetcode: '',
        },
        github_settings: {
            show_stats: true,
            show_top_languages: true,
            show_streak: true,
            show_trophies: false,
            show_profile_views: false,
            show_contribution_graph: false,
        },
        /* Animated GIF pinned above everything else in the README. There is
           no URL field: `id`/`url`/`category` always come from the curated
           pool in banner-data.js, `filter` is only which category the next
           Shuffle draws from, and `variant` is the chosen colour style
           (an id from BANNER_VARIANT_STYLES, '' = the original accent). */
        hero_banner: { id: '', url: '', category: '', filter: 'all', variant: '' },
        /* Per-widget theming for the GitHub section. Kept in the same save
           blob as everything else so one restore brings the whole look back. */
        widget_themes: {},
        tech_stacks: [],
        education: [],
        experience: [],
        achievements: [],
    };

    let currentSection = 'profile';
    let previewTimer = null;
    let markdown = '';
    let editMode = false;
    /* Builder-only avatar. Deliberately not part of `state`: the README has
       no profile picture (the field was retired), so this exists purely to
       show the fetched GitHub avatar in the About intro and never reaches
       the saved data or the exported Markdown. */
    let githubAvatar = '';

    /* The technology library lives in `js/tech-library.js`: one database for
       category tabs, search, selection, custom skills and README badges. */
    function techColor(name) {
        return TechLibrary.colorOf(name) || '#8b93a7';
    }

    const LIST_ID_TO_STATE_KEY = {
        'education-list': 'education',
        'experience-list': 'experience',
        'achievements-list': 'achievements',
    };

    function generateId() {
        if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
        return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
    }

    function debounce(fn, delay) {
        let t;
        return function (...args) {
            clearTimeout(t);
            t = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = { success: '&#10003;', error: '&#10007;', info: '&#8505;' };
        toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span>${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function escapeHtml(text) {
        const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
        return String(text).replace(/[&<>"']/g, (m) => map[m]);
    }

    /* ---------- Navigation ---------- */
    function switchSection(section) {
        currentSection = section;

        document.querySelectorAll('.sidebar-item').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.section === section);
        });
        document.querySelectorAll('.builder-section').forEach((sec) => {
            sec.classList.toggle('active', sec.id === `section-${section}`);
        });
        document.querySelectorAll('.mobile-tab').forEach((tab) => {
            tab.classList.toggle('active', tab.dataset.section === section);
        });

        document.getElementById('sidebar').classList.remove('open');

        if (section === 'preview') {
            generateReadme();
        } else {
            updateLivePreview();
        }
    }

    function renderMobileTabs() {
        const tabs = ['hero', 'profile', 'about', 'social', 'tech', 'github', 'education', 'experience', 'achievements', 'preview'];
        const labels = {
            hero: 'Hero Banner', profile: 'Profile', about: 'About Me', social: 'Social Links', tech: 'Tech Stack',
            github: 'GitHub Stats', education: 'Education',
            experience: 'Experience', achievements: 'Achievements',
            preview: 'Preview',
        };
        const container = document.getElementById('mobile-tabs');
        container.innerHTML = tabs.map((t) =>
            `<button class="mobile-tab ${t === currentSection ? 'active' : ''}" data-section="${t}">${labels[t]}</button>`
        ).join('');

        container.querySelectorAll('.mobile-tab').forEach((tab) => {
            tab.addEventListener('click', () => switchSection(tab.dataset.section));
        });
    }

    /* ---------- Form binding ---------- */
    function bindForm() {
        const bind = (inputId, targetPath) => {
            const el = document.getElementById(inputId);
            if (!el) return;
            const [key, prop] = targetPath;
            el.value = state[key][prop] || '';
            el.addEventListener('input', () => {
                state[key][prop] = el.value;
                onStateChange();
            });
        };

        bind('github-username', ['profile', 'github_username']);

        /* Second pass on the same field: store the handle in its clean form
           ("@octocat" / " octocat " -> "octocat") so validate(), the widget
           URLs and the exported Markdown never disagree with the preview.
           The visible input keeps whatever was typed, so the caret never
           jumps mid-word. */
        const ghInput = document.getElementById('github-username');
        if (ghInput) {
            ghInput.addEventListener('input', () => {
                const clean = window.ReadmeRenderer
                    ? ReadmeRenderer.cleanUsername(ghInput.value)
                    : ghInput.value;
                if (state.profile.github_username !== clean) {
                    state.profile.github_username = clean;
                    onStateChange();
                }
            });
        }
        bind('profile-name', ['profile', 'name']);
        bind('profile-title', ['profile', 'title']);
        bind('profile-location', ['profile', 'location']);
        bind('profile-work', ['profile', 'current_work']);
        bind('profile-portfolio', ['profile', 'portfolio']);

        bind('about-bio', ['about', 'bio']);
        bind('about-learning', ['about', 'currently_learning']);
        bind('about-working', ['about', 'currently_working_on']);
        bind('about-looking', ['about', 'looking_for']);
        bind('about-interests', ['about', 'interests']);

        bind('social-github', ['social_links', 'github']);
        bind('social-linkedin', ['social_links', 'linkedin']);
        bind('social-instagram', ['social_links', 'instagram']);
        bind('social-twitter', ['social_links', 'twitter']);
        bind('social-discord', ['social_links', 'discord']);
        bind('social-leetcode', ['social_links', 'leetcode']);
        bind('social-youtube', ['social_links', 'youtube']);
        bind('social-email', ['social_links', 'email']);
        bind('social-portfolio', ['social_links', 'portfolio']);

        const toggles = {
            'gh-stats': ['github_settings', 'show_stats'],
            'gh-languages': ['github_settings', 'show_top_languages'],
            'gh-streak': ['github_settings', 'show_streak'],
            'gh-trophies': ['github_settings', 'show_trophies'],
            'gh-views': ['github_settings', 'show_profile_views'],
            'gh-graph': ['github_settings', 'show_contribution_graph'],
        };
        Object.entries(toggles).forEach(([id, path]) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.checked = state[path[0]][path[1]];
            el.addEventListener('change', () => {
                state[path[0]][path[1]] = el.checked;
                onStateChange();
            });
        });

        bindWidgetThemePanel();
    }

    /* UI-only notice: a couple of widgets ride on community-hosted
       deployments that occasionally go offline. When one of those is
       switched on we say so, but the exported Markdown is left untouched -
       the widget still ships and GitHub shows its own fallback until the
       host recovers. */
    function refreshWidgetWarning() {
        const box = document.getElementById('widget-warning');
        const text = document.getElementById('widget-warning-text');
        if (!box || !text) return;
        const list = (window.WidgetThemes && WidgetThemes.unavailableList)
            ? WidgetThemes.unavailableList(state.github_settings)
            : [];
        if (!list.length) {
            box.hidden = true;
            text.textContent = '';
            return;
        }
        const names = list.map((w) => w.label).join(', ');
        const many = list.length > 1;
        text.textContent = names + (many ? ' use' : ' uses') +
            ' a community-hosted service that may be temporarily unavailable. ' +
            'Your README is generated normally, but GitHub may show a ' +
            'placeholder image until the service is back.';
        box.hidden = false;
    }

    function onStateChange() {
        updateLivePreview();
        persistState();
        updateAboutHighlights();
        refreshWidgetWarning();
    }

    function persistState() {
        try {
            localStorage.setItem(LS_KEY, JSON.stringify(state));
        } catch (e) {}
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(LS_KEY);
            if (raw) {
                const saved = JSON.parse(raw);
                let restored = false;
                Object.keys(state).forEach((k) => {
                    if (saved[k] !== undefined) { state[k] = saved[k]; restored = true; }
                });
                /* Drops keys retired from the form (the old profile picture)
                   so a save written by an earlier version cannot reintroduce
                   them into the state, the preview or the README. */
                if (state.profile && typeof state.profile === 'object') {
                    delete state.profile.profile_image;
                }
                /* A save written before the per-widget theming (or by an
                   older build) must still resolve to a complete, valid
                   configuration rather than half-filled objects. */
                if (window.WidgetThemes) {
                    state.widget_themes = WidgetThemes.normalize(state.widget_themes);
                }
                if (state.hero_banner && !state.hero_banner.variant) {
                    state.hero_banner.variant = '';
                }
                if (state.github_settings &&
                    state.github_settings.show_trophies === undefined) {
                    state.github_settings.show_trophies = false;
                }
                return restored;
            }
        } catch (e) {}
        return false;
    }

    /* ---------- Demo data ----------
       Seeded into `state` on a first visit so the builder never opens empty.
       The shape is exactly what the form writes to, so every value renders
       through the normal pipeline and stays editable; nothing is hard-coded
       into the preview or the Markdown generator. */
    function demoState() {
        const tech = (category, technology) =>
            ({ id: generateId(), category, technology });

        return {
            profile: {
                github_username: 'Suryakumar45',
                name: 'Surya .K',
                title: 'Aspiring Full-Stack Developer',
                location: '',
                current_work: '',
                portfolio: '',
            },
            about: {
                bio: 'Passionate BCA student and aspiring full-stack developer. I enjoy building modern web applications, learning new technologies, solving real-world problems, and continuously improving my programming and development skills.',
                currently_learning: 'Full-Stack Web Development with React, Python, FastAPI, and modern database technologies to build scalable web applications.',
                currently_working_on: '',
                looking_for: '',
                interests: '',
            },
            social_links: {
                github: 'https://github.com/Suryakumar45',
                linkedin: 'https://www.linkedin.com/in/surya-kumar-aa6975326',
                instagram: '',
                twitter: '',
                portfolio: '',
                email: 'hvel82453@gmail.com',
                youtube: '',
                discord: '',
                leetcode: '',
            },
            github_settings: {
                show_stats: true,
                show_top_languages: true,
                show_streak: true,
                show_profile_views: false,
                show_contribution_graph: false,
            },
            hero_banner: demoBannerState(),
            tech_stacks: [
                tech('Frontend', 'HTML'),
                tech('Frontend', 'CSS'),
                tech('Languages', 'JavaScript'),
                tech('Frontend', 'React'),
                tech('Frontend', 'Tailwind CSS'),
                tech('Languages', 'Python'),
                tech('Backend', 'FastAPI'),
                tech('Database', 'SQLite'),
                tech('Database', 'MySQL'),
                tech('Tools', 'Git'),
                tech('Tools', 'GitHub'),
                tech('Tools', 'VS Code'),
            ],
            education: [],
            experience: [],
            achievements: [],
        };
    }

    /* Only seed when there is nothing to restore, and never after the user
       has deliberately cleared the demo with "Reset all data". */
    function seedDemoData(fresh) {
        if (!fresh) return false;
        let dismissed = false;
        try { dismissed = localStorage.getItem(LS_DEMO) === '1'; } catch (e) {}
        if (dismissed) return false;
        Object.assign(state, demoState());
        return true;
    }

    /* ---------- Hero banner ----------
       No URL input anywhere. The banner is always one entry from the
       curated pool in banner-data.js - 110 locally generated 1600x400
       animated GIFs across 22 IT domains, each byte-verified to be a
       wide, infinitely looping GIF89a. Stored as a plain relative path
       (assets/banners/<category>/<name>.gif) in state.hero_banner.url so
       the form, the preview, Save and the Markdown generator all read it
       the same way, and so the exported README carries no CDN dependency. */
    const BANNER_FALLBACK = 'assets/banner-fallback.gif';

    function bannerCategories() {
        return window.BANNER_CATEGORIES || [];
    }

    function bannerPool(filter) {
        const pool = window.BANNER_POOL || [];
        if (!filter || filter === 'all') return pool;
        return pool.filter((b) => b.category === filter);
    }

    function findBanner(id) {
        if (!id) return null;
        return (window.BANNER_POOL || []).find((b) => b.id === id) || null;
    }

    function bannerMatchesFilter(banner, filter) {
        return !!banner && (!filter || filter === 'all' || banner.category === filter);
    }

    function bannerFilter() {
        const wanted = state.hero_banner.filter;
        const known = ['all'].concat(bannerCategories().map((c) => c.id));
        return known.indexOf(wanted) === -1 ? 'all' : wanted;
    }

    function applyBanner(banner, variant) {
        if (!banner) return;
        state.hero_banner.id = banner.id;
        state.hero_banner.category = banner.category;
        state.hero_banner.variant = normalizeVariant(variant, state.hero_banner.variant);
        state.hero_banner.url = bannerUrl(banner, state.hero_banner.variant);
    }

    /* Colour styles offered by the Hero "Color Style" dropdown. The first
       entry is the per-category original accent; the rest are the ten
       re-rendered variants shipped as real GIFs in assets/banners/. */
    function variantStyles() {
        const list = window.BANNER_VARIANT_STYLES || [];
        return list.length ? list : [{ id: 'original', label: 'Original', accent: null }];
    }

    function normalizeVariant(value, fallback) {
        const ids = variantStyles().map((v) => v.id);
        const wanted = value === undefined || value === null || value === ''
            ? (fallback || 'original')
            : value;
        return ids.indexOf(wanted) === -1 ? 'original' : wanted;
    }

    /* Resolves a pool entry to the URL of the selected colour style, so the
       preview, the exported Markdown and the fallback handler all agree. */
    function bannerUrl(banner, variant) {
        if (!banner) return '';
        const map = banner.variants || {};
        return map[normalizeVariant(variant)] || map.original || banner.url || '';
    }

    function currentVariant() {
        return normalizeVariant(state.hero_banner.variant, 'original');
    }

    /* Picks from the active category and always excludes the banner already
       on screen, so Shuffle can never hand back the same one twice. The
       colour style is varied as well and written back into the state, so the
       Color Style dropdown shows exactly what Shuffle chose. */
    function pickNextBanner() {
        let pool = bannerPool(bannerFilter());
        if (!pool.length) pool = bannerPool('all');
        if (!pool.length) return null;
        const current = state.hero_banner.id;
        const choices = pool.filter((b) => b.id !== current);
        const list = choices.length ? choices : pool;
        const banner = list[Math.floor(Math.random() * list.length)];
        const ids = variantStyles().map((v) => v.id);
        const others = ids.filter((v) => v !== currentVariant());
        const stylePool = others.length ? others : ids;
        const variant = stylePool[Math.floor(Math.random() * stylePool.length)];
        return { banner, variant };
    }

    /* First run, a stale filter, an old save without a variant and Reset all
       converge on a valid banner + colour style. The saved URL is only
       trusted while it still belongs to this design's own variant set, so a
       colour style chosen before a refresh is restored instead of being
       re-rolled, while a URL from the old remote-GIF era is healed. */
    function ensureBanner() {
        state.hero_banner.filter = bannerFilter();
        const current = findBanner(state.hero_banner.id);
        const variant = currentVariant();
        if (current && bannerMatchesFilter(current, state.hero_banner.filter)) {
            const variants = current.variants || {};
            const owned = Object.keys(variants).map((k) => variants[k]);
            if (!state.hero_banner.url || owned.indexOf(state.hero_banner.url) !== -1) {
                state.hero_banner.variant = variant;
                state.hero_banner.url = bannerUrl(current, variant);
                return;
            }
        }
        const next = pickNextBanner();
        if (next) applyBanner(next.banner, next.variant);
        else if (current) applyBanner(current, variant);
    }

    function demoBannerState() {
        const first = (window.BANNER_POOL || [])[0];
        return first
            ? { id: first.id, url: first.url, category: first.category, filter: 'all', variant: 'original' }
            : { id: '', url: '', category: '', filter: 'all', variant: 'original' };
    }

    function renderBannerFilter() {
        const wrap = document.getElementById('banner-filter');
        if (!wrap) return;
        const active = bannerFilter();
        const chips = [{ id: 'all', label: 'All' }].concat(bannerCategories());
        wrap.innerHTML = chips.map((c) =>
            '<button type="button" class="chip banner-chip' + (c.id === active ? ' active' : '') +
            '" data-banner-category="' + escapeHtml(c.id) + '">' + escapeHtml(c.label) + '</button>'
        ).join('');
    }

    function renderBanner() {
        ensureBanner();
        const banner = state.hero_banner;
        const img = document.getElementById('hero-banner');
        if (img) {
            img.dataset.bannerFallbackApplied = '';
            img.src = banner.url || BANNER_FALLBACK;
        }
        const current = findBanner(banner.id);
        const size = document.getElementById('banner-size');
        if (size) size.textContent = current ? current.w + ' \u00d7 ' + current.h : '';
        const caption = document.getElementById('banner-caption');
        if (caption) {
            caption.textContent = current && current.title
                ? current.title + ' \u00b7 ' + bannerCategories().filter((c) => c.id === current.category).map((c) => c.label).join('')
                : '';
        }
        renderBannerVariant();
        renderBannerFilter();
    }

    /* Keeps the Color Style dropdown in step with whatever Shuffle or a
       restored save ended up using. */
    function renderBannerVariant() {
        const sel = document.getElementById('banner-variant');
        if (!sel) return;
        const active = currentVariant();
        const options = variantStyles().map((v) =>
            '<option value="' + escapeHtml(v.id) + '"' + (v.id === active ? ' selected' : '') + '>' +
            escapeHtml(v.label) + '</option>');
        const existing = sel.options.length;
        if (existing !== options.length ||
            Array.prototype.some.call(sel.options, (o, i) =>
                o.value !== variantStyles()[i].id)) {
            sel.innerHTML = options.join('');
        } else {
            sel.value = active;
        }
    }

    /* ---------- Per-widget theme panel (GitHub section) ----------
       One shared theme system (widget-themes.js) drives every widget:
       Theme, Border, Background, five colour slots and whatever extra
       control that widget owns. Everything lives in state.widget_themes,
       so it saves, restores and exports like any other field. */

    const widgetOpen = {};

    function widgetPalette() {
        return window.ReadmeRenderer ? ReadmeRenderer.PALETTE : null;
    }

    function ensureWidgetThemes() {
        if (!window.WidgetThemes) return {};
        if (!state.widget_themes || typeof state.widget_themes !== 'object') {
            state.widget_themes = {};
        }
        state.widget_themes = WidgetThemes.normalize(state.widget_themes);
        return state.widget_themes;
    }

    function setFieldPath(obj, path, value) {
        const parts = path.split('.');
        let cursor = obj;
        for (let i = 0; i < parts.length - 1; i += 1) {
            if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') cursor[parts[i]] = {};
            cursor = cursor[parts[i]];
        }
        cursor[parts[parts.length - 1]] = value;
    }

    function wtSelect(component, field, options, value, label) {
        const items = options.map((o) =>
            '<option value="' + escapeHtml(o.id) + '"' + (o.id === value ? ' selected' : '') + '>' +
            escapeHtml(o.label) + '</option>').join('');
        return '<label class="wt-field">' +
            '<span class="wt-label">' + escapeHtml(label) + '</span>' +
            '<select class="wt-select" data-wt="' + component + '" data-field="' + field + '">' +
            items + '</select></label>';
    }

    function wtCheck(component, field, checked, label) {
        return '<label class="wt-check">' +
            '<input type="checkbox" data-wt="' + component + '" data-field="' + field + '"' +
            (checked ? ' checked' : '') + '>' +
            '<span>' + escapeHtml(label) + '</span></label>';
    }

    function wtColor(component, slot, value, label) {
        const id = 'wt-' + component + '-' + slot;
        return '<div class="wt-color">' +
            '<label class="wt-label" for="' + id + '">' + escapeHtml(label) + '</label>' +
            '<span class="wt-color-field">' +
            '<input type="color" id="' + id + '" class="wt-color-input" data-wt="' + component +
            '" data-color="' + slot + '" value="' + escapeHtml(value) + '">' +
            '<input type="text" class="wt-color-hex" data-wt="' + component + '" data-hex="' + slot +
            '" value="' + escapeHtml(value) + '" maxlength="7" spellcheck="false" ' +
            'autocomplete="off" aria-label="' + escapeHtml(label) + ' hex value">' +
            '</span></div>';
    }

    function widgetExtras(component, cfg) {
        const WT = window.WidgetThemes;
        if (component === 'stats') {
            const rows = WT.STATS_ROWS.map((row) =>
                wtCheck('stats', 'stats.' + row.key,
                    cfg.stats[row.key] !== false, row.label)).join('');
            return '<div class="wt-group">' +
                '<span class="wt-label">Stats shown</span>' +
                '<div class="wt-checks">' + rows + '</div></div>' +
                '<div class="wt-group">' +
                '<span class="wt-label">Commits</span>' +
                '<div class="wt-checks">' +
                wtCheck('stats', 'lifetime_commits', !!cfg.lifetime_commits, 'Lifetime Commits') +
                wtCheck('stats', 'private_commits', !!cfg.private_commits, 'Count Private Commits') +
                '</div></div>';
        }
        if (component === 'languages') {
            return wtSelect('languages', 'layout', WT.LANG_LAYOUTS, cfg.layout, 'Layout') +
                wtSelect('languages', 'icon', WT.ICONS, cfg.icon, 'Icon');
        }
        if (component === 'trophies') {
            return wtSelect('trophies', 'color', WT.TROPHY_COLORS, cfg.color, 'Color') +
                wtSelect('trophies', 'icon', WT.ICONS, cfg.icon, 'Icon');
        }
        if (component === 'visitors') {
            return wtSelect('visitors', 'color', WT.BADGE_COLORS, cfg.color, 'Color') +
                wtSelect('visitors', 'style', WT.BADGE_STYLES, cfg.style, 'Style');
        }
        if (component === 'extra') {
            return wtSelect('extra', 'icon', WT.ICONS, cfg.icon, 'Icon');
        }
        return '';
    }

    function widgetCardMarkup(component) {
        const WT = window.WidgetThemes;
        const cfg = ensureWidgetThemes()[component];
        const resolved = WT.resolve(component, cfg, widgetPalette());
        const open = !!widgetOpen[component];
        const themeOptions = WT.PRESET_ORDER.map((id) => {
            const p = WT.PRESETS[id];
            return '<option value="' + escapeHtml(id) + '"' +
                (id === cfg.theme ? ' selected' : '') + '>' +
                escapeHtml(p ? p.label : id) + '</option>';
        }).join('');
        const colors = WT.COLOR_SLOTS.map((slot) =>
            wtColor(component, slot.key, resolved.colors[slot.key], slot.label)).join('');

        return '<section class="wt-card' + (open ? ' is-open' : '') + '" data-component="' + component + '">' +
            '<header class="wt-head">' +
                '<button type="button" class="wt-toggle" data-wt-open="' + component + '" ' +
                    'aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="wt-body-' + component + '">' +
                    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
                        'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                        '<polyline points="9 18 15 12 9 6"/></svg>' +
                    '<span>' + escapeHtml(WT.LABELS[component]) + '</span>' +
                '</button>' +
                '<span class="wt-current">' + escapeHtml(resolved.mode === 'inherit'
                    ? WT.PRESETS.inherit.label
                    : (WT.PRESETS[cfg.theme] || {}).label || 'Custom') + '</span>' +
                '<button type="button" class="wt-reset" data-wt-reset="' + component + '" ' +
                    'aria-label="Reset ' + escapeHtml(WT.LABELS[component]) + ' theme">' +
                    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
                        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                        '<path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/>' +
                        '<path d="M3 3v5h5"/></svg>' +
                    '<span>Reset</span></button>' +
            '</header>' +
            '<div class="wt-body" id="wt-body-' + component + '"' + (open ? '' : ' hidden') + '>' +
                '<label class="wt-field wt-field-wide">' +
                    '<span class="wt-label">Theme</span>' +
                    '<select class="wt-select" data-wt="' + component + '" data-field="theme">' +
                    themeOptions + '</select>' +
                '</label>' +
                '<div class="wt-toggles">' +
                    wtCheck(component, 'border', cfg.border !== false, 'Border') +
                    wtCheck(component, 'background', cfg.background !== false, 'Background') +
                '</div>' +
                '<div class="wt-colors">' + colors + '</div>' +
                '<div class="wt-extra">' + widgetExtras(component, cfg) + '</div>' +
            '</div>' +
        '</section>';
    }

    /* `entering` is true only on a full repaint (init, demo load, reset) so
       the card stagger reads as "the panel just appeared" instead of firing
       every time a select or reset rebuilds the markup. */
    let wtEnterTimer = null;

    function renderWidgetThemePanel(entering) {
        const root = document.getElementById('widget-themes');
        if (!root || !window.WidgetThemes) return;
        ensureWidgetThemes();
        const intro = root.querySelector('.wt-intro');
        const html = WidgetThemes.COMPONENTS.map(widgetCardMarkup).join('');
        root.innerHTML = (intro ? intro.outerHTML : '') + html;
        root.classList.toggle('is-entering', !!entering);
        clearTimeout(wtEnterTimer);
        if (entering) {
            wtEnterTimer = setTimeout(() => root.classList.remove('is-entering'), 500);
        }
    }

    function bindWidgetThemePanel() {
        const root = document.getElementById('widget-themes');
        if (!root || root.dataset.wtBound === '1') return;
        root.dataset.wtBound = '1';

        root.addEventListener('click', (e) => {
            const t = e.target;
            if (!t.closest) return;
            const reset = t.closest('[data-wt-reset]');
            if (reset) {
                const component = reset.dataset.wtReset;
                state.widget_themes[component] = window.WidgetThemes
                    ? WidgetThemes.defaults(component) : {};
                renderWidgetThemePanel();
                onStateChange();
                return;
            }
            const head = t.closest('[data-wt-open]');
            if (head) {
                const component = head.dataset.wtOpen;
                widgetOpen[component] = !widgetOpen[component];
                renderWidgetThemePanel();
            }
        });

        root.addEventListener('change', (e) => {
            const el = e.target;
            const component = el.dataset.wt;
            if (!component) return;
            const cfg = ensureWidgetThemes()[component];

            if (el.dataset.color) {
                applyWidgetColor(component, el.dataset.color, el.value);
            } else if (el.dataset.hex) {
                /* Typed HEX entry. Anything that is not a colour never
                   reaches the state: the repaint below restores the last
                   value the control accepted. */
                const hex = window.WidgetThemes ? WidgetThemes.parseHex(el.value) : null;
                if (hex) applyWidgetColor(component, el.dataset.hex, hex);
            } else if (el.dataset.field === 'theme') {
                applyWidgetTheme(component, el.value);
            } else if (el.dataset.field && el.type === 'checkbox') {
                setFieldPath(cfg, el.dataset.field, el.checked);
            } else if (el.dataset.field) {
                setFieldPath(cfg, el.dataset.field, el.value);
            }
            renderWidgetThemePanel();
            onStateChange();
        });

        /* Continuous while the colour picker is dragged, and on every
           keystroke of a HEX field: update the state and the paired
           control only, then rebuild once the interaction ends
           (`change`). */
        root.addEventListener('input', (e) => {
            const el = e.target;
            if (!el.dataset) return;
            if (el.dataset.color) {
                applyWidgetColor(el.dataset.wt, el.dataset.color, el.value);
                const hexBox = el.parentNode && el.parentNode.querySelector('[data-hex]');
                if (hexBox) {
                    hexBox.value = el.value;
                    hexBox.classList.remove('is-invalid');
                }
                onStateChange();
                return;
            }
            if (!el.dataset.hex) return;
            const parsed = window.WidgetThemes ? WidgetThemes.parseHex(el.value) : null;
            el.classList.toggle('is-invalid', !!el.value && !parsed);
            if (!parsed) return;
            applyWidgetColor(el.dataset.wt, el.dataset.hex, parsed);
            const picker = el.parentNode && el.parentNode.querySelector('[data-color]');
            if (picker) picker.value = parsed;
            onStateChange();
        });
    }

    function applyWidgetTheme(component, themeId) {
        const cfg = ensureWidgetThemes()[component];
        if (themeId === 'custom') {
            const resolved = window.WidgetThemes
                ? WidgetThemes.resolve(component, cfg, widgetPalette()) : null;
            cfg.custom_colors = resolved ? Object.assign({}, resolved.colors) : {};
        } else {
            cfg.custom_colors = {};
        }
        cfg.theme = themeId;
    }

    /* Editing a colour must never throw away the Theme selection that
       drives the card: a preset keeps its identity and simply gains the
       edited slot on top (`resolve` layers custom_colors over the preset
       colours). Only an untouched "README Theme" widget has no palette of
       its own to hang the edit on, so it is the one case that flips to
       Custom, seeded with whatever colours it was showing a moment ago. */
    function applyWidgetColor(component, slot, value) {
        const cfg = ensureWidgetThemes()[component];
        if (!window.WidgetThemes) return;
        if (cfg.theme === 'inherit') {
            const resolved = WidgetThemes.resolve(component, cfg, widgetPalette());
            cfg.custom_colors = resolved ? Object.assign({}, resolved.colors) : {};
            cfg.theme = 'custom';
        }
        cfg.custom_colors[slot] = WidgetThemes.normHex(value, '#000000');
    }

        /* Same trick as before: `error` does not bubble, so listen in the
       the capture phase and swap in the local looping GIF whenever the
       selected banner fails to load (repo path not committed, file moved).
       Keeps the preview animated even fully offline. */
    function bindBannerFallback() {
        document.addEventListener('error', (e) => {
            const el = e.target;
            if (!el || el.tagName !== 'IMG' || el.dataset.bannerFallbackApplied === '1') return;
            const src = el.getAttribute('src');
            if (!src || src === BANNER_FALLBACK) return;
            const isOurs = src === state.hero_banner.url ||
                (window.BANNER_POOL || []).some((b) =>
                    b.url === src || Object.keys(b.variants || {}).some((k) => b.variants[k] === src));
            if (!isOurs) return;
            el.dataset.bannerFallbackApplied = '1';
            el.src = BANNER_FALLBACK;
            e.stopPropagation();
        }, true);
    }

    /* The one pipeline that pushes `state` into every piece of the UI: form
       inputs, checkboxes, tech chips, all dynamic lists, the About highlight
       cards, the live preview and the generated Markdown. `init()` and
       "Load Demo Data" both call it, so demo content is displayed through
       exactly the same code as hand-typed content. */
    function renderAllFromState() {
        refreshAllFields();
        renderBanner();
        renderTechGroups();
        renderSelectedTech();
        renderList('education-list', () => state.education.map(educationCard).join(''));
        renderList('experience-list', () => state.experience.map(experienceCard).join(''));
        renderList('achievements-list', () => state.achievements.map(achievementCard).join(''));
        updateLivePreview();
        updateAboutHighlights();
        /* Same draft-saving the form does on keystrokes, so loaded demo data
           survives a refresh exactly like hand-entered data. */
        persistState();
    }

    /* ---------- Load Demo Data button ---------- */
    const DEMO_SPINNER = '<span class="demo-spinner" aria-hidden="true"></span>';
    const DEMO_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z"/></svg>';
    const DEMO_CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    function setDemoButton(mode) {
        const btn = document.getElementById('demo-btn');
        if (!btn) return;
        btn.disabled = mode === 'loading';
        btn.classList.toggle('is-loading', mode === 'loading');
        btn.classList.toggle('is-done', mode === 'done');
        btn.innerHTML = mode === 'loading'
            ? DEMO_SPINNER + '<span>Loading Demo Data...</span>'
            : mode === 'done'
                ? DEMO_CHECK + '<span>Demo Data Loaded</span>'
                : DEMO_ICON + '<span>Load Demo Data</span>';
    }

    let demoTimer = null;
    function loadDemoData() {
        const btn = document.getElementById('demo-btn');
        if (btn && btn.disabled) return;

        setDemoButton('loading');
        document.body.classList.add('demo-loading');

        /* One frame of "Loading Demo Data..." so the state change is visible
           even though the population itself is synchronous. */
        requestAnimationFrame(() => {
            Object.assign(state, demoState());
            /* An explicit request for the demo outranks a previous "Reset". */
            try { localStorage.removeItem(LS_DEMO); } catch (e) {}
            markdown = '';
            document.title = 'README Builder';
            renderAllFromState();
            document.body.classList.remove('demo-loading');

            setDemoButton('done');
            clearTimeout(demoTimer);
            demoTimer = setTimeout(() => setDemoButton('idle'), 1800);
            showToast('Demo data loaded', 'success');
        });
    }

    /* ---------- Load GitHub Profile ----------
       The only path that writes to the form without a keystroke. It hands
       off to GitHubProfile for the network work, then applies the returned
       patch through renderAllFromState() - the same pipeline init() and
       "Load Demo Data" use - so an auto-filled field is rendered, validated
       and saved exactly like a typed one. Nothing refetches on its own:
       after this returns the fields belong to the user again. */
    const LOAD_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/><path d="M16 11l2 2 4-4"/></svg>';
    const LOAD_SPINNER = '<span class="demo-spinner" aria-hidden="true"></span>';
    const LOAD_CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    const LOAD_LABEL = 'Load GitHub Profile';

    function setLoadButton(mode) {
        const btn = document.getElementById('gh-load-btn');
        if (!btn) return;
        btn.disabled = mode === 'loading';
        btn.classList.toggle('is-loading', mode === 'loading');
        btn.classList.toggle('is-done', mode === 'done');
        btn.innerHTML = mode === 'loading'
            ? LOAD_SPINNER + '<span>Loading...</span>'
            : mode === 'done'
                ? LOAD_CHECK + '<span>Profile Loaded</span>'
                : LOAD_ICON + '<span>' + LOAD_LABEL + '</span>';
    }

    function setLoadStatus(message, kind) {
        const el = document.getElementById('gh-load-status');
        if (!el) return;
        el.textContent = message || '';
        el.className = 'gh-load-status' + (kind ? ' is-' + kind : '');
    }

    function applyGitHubResult(result) {
        const patch = result.patch;

        Object.assign(state.profile, patch.profile);
        Object.assign(state.about, patch.about);
        Object.assign(state.social_links, patch.social_links);
        Object.assign(state.github_settings, patch.github_settings);

        /* Languages seen in the user's repositories, but only ones this
           library knows and only ones not already selected: an auto-load
           grows the stack, it never shrinks what the user picked. */
        const picked = selectedTechNames();
        (patch.languages || []).slice(0, 12).forEach((lang) => {
            const category = TechLibrary.categoryOf(lang);
            if (!category || picked.has(lang.toLowerCase())) return;
            state.tech_stacks.push({
                id: generateId(), category, technology: lang,
            });
        });

        githubAvatar = patch.avatar || '';
        markdown = '';
        document.title = 'README Builder';

        renderAllFromState();
        /* A loaded profile is a deliberate action, so it paints now instead
           of waiting out the 250ms typing debounce - "Preview README" must
           show the finished document the moment the fetch lands. */
        clearTimeout(previewTimer);
        flushPreview();

        if (result.reposError) showToast(GitHubProfile.MESSAGE.repos, 'info');
    }

    let ghLoadTimer = null;

    async function loadGitHubProfile() {
        const btn = document.getElementById('gh-load-btn');
        if (btn && btn.disabled) return;

        const input = document.getElementById('github-username');
        const raw = input ? input.value : state.profile.github_username;
        const check = GitHubProfile.validate(raw);
        if (!check.ok) {
            const message = GitHubProfile.MESSAGE[check.code];
            setLoadStatus(message, 'error');
            showToast(message, 'error');
            return;
        }

        setLoadButton('loading');
        setLoadStatus(GitHubProfile.MESSAGE.loading, 'loading');

        try {
            const result = await GitHubProfile.load(check.username);
            applyGitHubResult(result);
            setLoadStatus(GitHubProfile.MESSAGE.success, 'success');
            showToast('GitHub profile loaded', 'success');
            setLoadButton('done');
        } catch (err) {
            const message = (err && err.message) || GitHubProfile.MESSAGE.api;
            setLoadStatus(message, 'error');
            showToast(message, 'error');
            setLoadButton('idle');
            return;
        }

        clearTimeout(ghLoadTimer);
        ghLoadTimer = setTimeout(() => setLoadButton('idle'), 2400);
    }

    function refreshAllFields() {
        const inputMap = {
            'github-username': ['profile', 'github_username'],
            'profile-name': ['profile', 'name'],
            'profile-title': ['profile', 'title'],
            'profile-location': ['profile', 'location'],
            'profile-work': ['profile', 'current_work'],
            'profile-portfolio': ['profile', 'portfolio'],
            'about-bio': ['about', 'bio'],
            'about-learning': ['about', 'currently_learning'],
            'about-working': ['about', 'currently_working_on'],
            'about-looking': ['about', 'looking_for'],
            'about-interests': ['about', 'interests'],
            'social-github': ['social_links', 'github'],
            'social-linkedin': ['social_links', 'linkedin'],
            'social-instagram': ['social_links', 'instagram'],
            'social-twitter': ['social_links', 'twitter'],
            'social-discord': ['social_links', 'discord'],
            'social-leetcode': ['social_links', 'leetcode'],
            'social-youtube': ['social_links', 'youtube'],
            'social-email': ['social_links', 'email'],
            'social-portfolio': ['social_links', 'portfolio'],
        };
        Object.entries(inputMap).forEach(([id, path]) => {
            const el = document.getElementById(id);
            if (el) el.value = state[path[0]][path[1]] || '';
        });

        const toggles = {
            'gh-stats': ['github_settings', 'show_stats'],
            'gh-languages': ['github_settings', 'show_top_languages'],
            'gh-streak': ['github_settings', 'show_streak'],
            'gh-trophies': ['github_settings', 'show_trophies'],
            'gh-views': ['github_settings', 'show_profile_views'],
            'gh-graph': ['github_settings', 'show_contribution_graph'],
        };
        Object.entries(toggles).forEach(([id, path]) => {
            const el = document.getElementById(id);
            if (el) el.checked = !!state[path[0]][path[1]];
        });
        renderWidgetThemePanel(true);
        renderBannerVariant();
        refreshWidgetWarning();
    }

    /* ---------- About intro + highlight cards ---------- */
    function updateAboutHighlights() {
        const nameEl = document.getElementById('about-intro-name');
        if (nameEl) nameEl.textContent = state.profile.name || 'Your Name';
        const titleEl = document.getElementById('about-intro-title');
        if (titleEl) titleEl.textContent = state.profile.title || 'Your Title';

        /* The GitHub avatar, when one was loaded, sits in the same slot as
           the default person glyph. A dead URL falls back to the glyph
           rather than leaving an empty box. */
        const avatarEl = document.getElementById('about-avatar-img');
        if (avatarEl) {
            const glyph = avatarEl.parentElement
                ? avatarEl.parentElement.querySelector('svg') : null;
            const show = !!githubAvatar;
            if (show && avatarEl.getAttribute('src') !== githubAvatar) {
                avatarEl.src = githubAvatar;
            }
            avatarEl.hidden = !show;
            avatarEl.alt = show ? (state.profile.name || state.profile.github_username || 'GitHub avatar') : '';
            if (glyph) glyph.style.display = show ? 'none' : '';
            if (!show) avatarEl.removeAttribute('src');
        }

        const map = {
            'hc-learning': state.about.currently_learning,
            'hc-working': state.about.currently_working_on,
            'hc-looking': state.about.looking_for,
            'hc-interest': state.about.interests,
        };
        Object.entries(map).forEach(([id, val]) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val || '\u2014';
        });
    }

    /* ---------- Tech Stack ---------- */
    let techFilter = 'all';
    let techSearch = '';

    function selectedTechNames() {
        return new Set(state.tech_stacks.map((t) => t.technology.toLowerCase()));
    }

    /* Selected skills that are not part of the built-in library: hand-added
       custom skills, plus anything an older build or an import produced. They
       stay browsable, searchable and removable exactly like built-ins. */
    function customSkills() {
        return state.tech_stacks
            .filter((t) => t && t.technology && !TechLibrary.has(t.technology))
            .map((t) => ({ name: t.technology, category: t.category || 'Custom', aliases: [] }));
    }

    function techGroupsHtml(groups) {
        const selected = selectedTechNames();
        return groups.map((group) => {
            const items = group.items.map((item) => {
                const isSelected = selected.has(item.name.toLowerCase());
                return `<button class="tech-item${isSelected ? ' selected' : ''}" data-tech="${escapeHtml(item.name)}" data-category="${escapeHtml(item.category)}" style="--tc:${techColor(item.name)}">${escapeHtml(item.name)}</button>`;
            }).join('');
            return `<div class="tech-group"><h3>${escapeHtml(group.label)}</h3><div class="tech-items">${items}</div></div>`;
        }).join('');
    }

    function renderTechGroups() {
        const container = document.getElementById('tech-groups');
        const query = techSearch.trim();
        const extras = customSkills();

        /* A query searches the whole library, never just the active tab, so a
           skill from another category still shows up. An empty query falls
           back to the normal category view. */
        const groups = query
            ? TechLibrary.groupByCategory(TechLibrary.search(query, extras))
            : TechLibrary.browse(techFilter, extras);

        let html = techGroupsHtml(groups);

        /* Nothing in the library carries this exact name: offer to create it
           instead of dead-ending on "No results". */
        const canAdd = query && !TechLibrary.has(query) &&
            !extras.some((c) => c.name.toLowerCase() === query.toLowerCase());
        if (canAdd) {
            html += `<div class="tech-group"><h3>${groups.length ? 'Or add your own' : 'Add a custom skill'}</h3>` +
                '<div class="tech-items">' +
                `<button class="tech-item tech-add" data-add="${escapeHtml(query)}">+ Add &quot;${escapeHtml(query)}&quot;</button>` +
                '</div></div>';
        }

        container.innerHTML = html || '<p class="empty-state">No technologies found.</p>';

        container.querySelectorAll('.tech-item').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.dataset.add) addCustomTech(btn.dataset.add);
                else toggleTech(btn.dataset.tech, btn.dataset.category);
            });
        });
    }

    function applyTechItem(tech, category) {
        const item = { id: generateId(), category, technology: tech };
        state.tech_stacks.push(item);
    }

    function dropTechItem(index) {
        state.tech_stacks.splice(index, 1);
    }

    function toggleTech(tech, category) {
        const idx = state.tech_stacks.findIndex((t) => t.technology.toLowerCase() === String(tech).toLowerCase());
        if (idx >= 0) dropTechItem(idx);
        else applyTechItem(tech, category);
        renderTechGroups();
        renderSelectedTech();
        onStateChange();
    }

    /* A search that matches nothing can still create a real, selectable skill. */
    function addCustomTech(name) {
        const clean = String(name || '').trim();
        if (!clean) return;
        if (TechLibrary.has(clean)) return;
        const already = state.tech_stacks.some((t) => t.technology.toLowerCase() === clean.toLowerCase());
        if (already) return;
        applyTechItem(clean, (techFilter && techFilter !== 'all') ? techFilter : 'Custom');
        renderTechGroups();
        renderSelectedTech();
        onStateChange();
    }

    function removeTechByName(name) {
        const idx = state.tech_stacks.findIndex((t) => t.technology === name);
        if (idx >= 0) dropTechItem(idx);
        renderTechGroups();
        renderSelectedTech();
        onStateChange();
    }

    /* The logo <img> for a technology chip, or '' when the library has no
       logo mapping (the colour dot then stays as the visual marker). */
    function techChipLogo(name) {
        if (typeof TechLibrary === 'undefined' || !TechLibrary.logoOf) return '';
        const logo = TechLibrary.logoOf(name);
        if (!logo) return '';
        if (logo.i) {
            return '<img class="tech-chip-logo" alt="" loading="lazy" src="https://skillicons.dev/icons?i=' +
                encodeURIComponent(logo.i) + '" />';
        }
        if (logo.si) {
            const color = techColor(name).replace('#', '');
            return '<img class="tech-chip-logo" alt="" loading="lazy" src="https://img.shields.io/badge/x-' +
                color + '?style=flat-square&logo=' + encodeURIComponent(logo.si) + '&logoColor=white" />';
        }
        return '';
    }

    function renderSelectedTech() {
        const container = document.getElementById('tech-selected-list');
        if (state.tech_stacks.length === 0) {
            container.innerHTML = '<p class="empty-state">No technologies selected yet.</p>';
            return;
        }
        container.innerHTML = state.tech_stacks.map((t) => {
            const logo = techChipLogo(t.technology);
            const marker = logo || '<i></i>';
            return `<span class="tech-chip" style="--tc:${techColor(t.technology)}">${marker}${escapeHtml(t.technology)}<button data-tech="${escapeHtml(t.technology)}" aria-label="Remove">&#10005;</button></span>`;
        }).join('');
        container.querySelectorAll('button').forEach((btn) => {
            btn.addEventListener('click', () => removeTechByName(btn.getAttribute('data-tech')));
        });
    }

    /* ---------- Repeatable items ---------- */

    function fieldHtml(id, label, value, placeholder, type = 'text', full = false, after = '') {
        const cls = full ? 'form-group full-width' : 'form-group';
        return `<div class="${cls}"><label>${label}</label><input type="${type}" id="${id}" value="${escapeHtml(value || '')}" placeholder="${escapeHtml(placeholder || '')}">${after}</div>`;
    }

    function textareaHtml(id, label, value, placeholder, full = true) {
        const cls = full ? 'form-group full-width' : 'form-group';
        return `<div class="${cls}"><label>${label}</label><textarea id="${id}" rows="3" placeholder="${escapeHtml(placeholder || '')}">${escapeHtml(value || '')}</textarea></div>`;
    }

    function educationCard(item) {
        return `
        <div class="item-card" data-id="${item.id}">
            <div class="item-card-header"><h3>${escapeHtml(item.institution || item.degree || 'New Education')}</h3>
                <div class="item-card-actions"><button class="delete-btn" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg></button></div>
            </div>
            <div class="form-grid">
                ${fieldHtml(`e-institution-${item.id}`, 'Institution', item.institution, 'e.g. MIT')}
                ${fieldHtml(`e-degree-${item.id}`, 'Degree', item.degree, 'e.g. B.Tech')}
                ${fieldHtml(`e-field-${item.id}`, 'Field of Study', item.field, 'e.g. Computer Science')}
                ${fieldHtml(`e-year-${item.id}`, 'Year', item.year, 'e.g. 2021 - 2025')}
                ${textareaHtml(`e-desc-${item.id}`, 'Description', item.description, 'Additional details')}
            </div>
        </div>`;
    }

    function experienceCard(item) {
        return `
        <div class="item-card" data-id="${item.id}">
            <div class="item-card-header"><h3>${escapeHtml(item.role || item.company || 'New Experience')}</h3>
                <div class="item-card-actions"><button class="delete-btn" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg></button></div>
            </div>
            <div class="form-grid">
                ${fieldHtml(`x-company-${item.id}`, 'Company', item.company, 'e.g. Google')}
                ${fieldHtml(`x-role-${item.id}`, 'Role', item.role, 'e.g. Software Engineer Intern')}
                ${fieldHtml(`x-duration-${item.id}`, 'Duration', item.duration, 'e.g. Jan 2024 - Jun 2024')}
                ${fieldHtml(`x-tech-${item.id}`, 'Technologies', item.technologies, 'e.g. Python, FastAPI', 'text', true)}
                ${textareaHtml(`x-desc-${item.id}`, 'Description', item.description, 'What you did in this role')}
            </div>
        </div>`;
    }

    function achievementCard(item) {
        return `
        <div class="item-card" data-id="${item.id}">
            <div class="item-card-header"><h3>${escapeHtml(item.title || 'New Achievement')}</h3>
                <div class="item-card-actions"><button class="delete-btn" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg></button></div>
            </div>
            <div class="form-grid">
                ${fieldHtml(`a-title-${item.id}`, 'Title', item.title, 'e.g. Winner - Hackathon 2025')}
                ${fieldHtml(`a-link-${item.id}`, 'Link', item.link, 'https://...', 'url')}
                ${textareaHtml(`a-desc-${item.id}`, 'Description', item.description, 'Short description')}
            </div>
        </div>`;
    }

    function renderList(sectionList, renderer) {
        const container = document.getElementById(sectionList);
        const stateKey = LIST_ID_TO_STATE_KEY[sectionList] || sectionList.replace('-list', '');
        if (state[stateKey].length === 0) {
            const emptyTexts = {
                'education-list': 'No education entries. Click "Add Education" to get started.',
                'experience-list': 'No experience entries. Click "Add Experience" to get started.',
                'achievements-list': 'No achievements added. Click "Add Achievement" to get started.',
            };
            container.innerHTML = `<p class="empty-state">${emptyTexts[sectionList]}</p>`;
            return;
        }
        const items = renderer();
        container.innerHTML = items;
        bindItemCards(sectionList);
    }

    function bindItemCards(sectionList) {
        const container = document.getElementById(sectionList);
        const stateKey = LIST_ID_TO_STATE_KEY[sectionList] || sectionList.replace('-list', '');
        container.querySelectorAll('.item-card').forEach((card) => {
            const id = card.dataset.id;
            card.querySelectorAll('input, textarea').forEach((input) => {
                input.addEventListener('input', () => {
                    const key = stateKey;
                    const item = state[key].find((it) => it.id === id);
                    if (!item) return;
                    const fieldId = input.id;
                    const prefix = fieldId.split('-')[0];
                    const fieldMap = {
                        'e': { 'institution': 'institution', 'degree': 'degree', 'field': 'field', 'year': 'year', 'desc': 'description' },
                        'x': { 'company': 'company', 'role': 'role', 'duration': 'duration', 'tech': 'technologies', 'desc': 'description' },
                        'a': { 'title': 'title', 'desc': 'description', 'link': 'link' },
                    };
                    const keyMap = fieldMap[prefix];
                    if (!keyMap) return;
                    /* Ids look like `p-tech-<uuid>`: drop the prefix and the
                       uuid to get the field token the map is keyed by. */
                    const baseId = fieldId.split('-')[1];
                    const prop = keyMap[baseId];
                    if (prop) {
                        item[prop] = input.value;
                        onStateChange();
                    }
                });
            });

            const deleteBtn = card.querySelector('.delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', () => {
                    const key = stateKey;
                    const item = state[key].find((it) => it.id === id);
                    if (!item) return;
                    const idx = state[key].indexOf(item);
                    state[key].splice(idx, 1);
                    renderList(sectionList, () => state[key].map(getCardRenderer(key)).join(''));
                    onStateChange();
                });
            }
        });
    }

    function getCardRenderer(key) {
        const renderers = {
            education: educationCard,
            experience: experienceCard,
            achievements: achievementCard,
        };
        return renderers[key] || (() => '');
    }

    function addItem(key) {
        const newItem = { id: generateId() };
        const defaults = {
            education: { institution: '', degree: '', field: '', year: '', description: '', display_order: state.education.length },
            experience: { company: '', role: '', duration: '', description: '', technologies: '', display_order: state.experience.length },
            achievements: { title: '', description: '', link: '', display_order: state.achievements.length },
        };
        state[key].push({ ...newItem, ...defaults[key] });
        const listId = { education: 'education-list', experience: 'experience-list', achievements: 'achievements-list' }[key];
        renderList(listId, () => state[key].map(getCardRenderer(key)).join(''));
        showToast('Item added', 'success');
    }

    /* ---------- Live preview ---------- */
    function flushPreview() {
        const emptyEl = document.getElementById('preview-empty');
        if (emptyEl) emptyEl.style.display = 'none';
        /* Every panel - live preview, Markdown tab, Copy, Download - is fed
           from the same string built here, so a toggle made a moment ago can
           never be missing from the file the user takes away. */
        if (!editMode) syncMarkdown();
        renderPreviewFromLocal();
    }

    function updateLivePreview() {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(flushPreview, 250);
    }

    /* The one place `markdown` and #markdown-output are written from state.
       Returns the string so callers can render from it without rebuilding. */
    function syncMarkdown() {
        const md = localMarkdown();
        markdown = md;
        const out = document.getElementById('markdown-output');
        if (out && !editMode) out.value = md;
        setExportEnabled(!!md);
        return md;
    }

    /* What Copy and Download hand back: the export itself in edit mode
       (the user's manual edits win), otherwise the current state. */
    function exportSource() {
        if (editMode) return document.getElementById('markdown-output').value;
        /* State changes paint on a 250ms debounce and an export must not
           wait for it, so rebuild straight from the preview's source. */
        return syncMarkdown();
    }

    /* Loading state for remote preview images. Anything already cached has
       `img.complete === true`, so it is left alone and never flashes a
       skeleton; only a real in-flight fetch gets one, and it is dropped the
       moment the bytes arrive (or the fallback card takes over). */
    function hydrateImages(root) {
        if (!root || !root.querySelectorAll) return;
        root.querySelectorAll('.md-img > img').forEach((img) => {
            if (img.complete) return;
            const wrap = img.parentElement;
            if (!wrap || wrap.classList.contains('is-loading')) return;
            wrap.classList.add('is-loading');
            const done = () => wrap.classList.remove('is-loading');
            img.addEventListener('load', () => {
                done();
                wrap.classList.add('is-ready');
            }, { once: true });
            img.addEventListener('error', () => {
                /* imageFallback may already have queued a mirror retry and
                   re-armed the skeleton; do not tear it down under it. */
                if (wrap.dataset.retrying === '1') return;
                done();
            }, { once: true });
        });
    }

    function renderPreviewFromLocal(md) {
        const preview = document.getElementById('live-preview');
        const previewContent = document.getElementById('preview-content');

        const hasContent = (
            (state.profile.name || state.profile.github_username) ||
            !!(state.hero_banner && state.hero_banner.url) ||
            Object.values(state.about).some(Boolean) ||
            Object.values(state.social_links).some(Boolean) ||
            state.tech_stacks.length > 0 ||
            state.education.length > 0 ||
            state.experience.length > 0 ||
            state.achievements.length > 0
        );

        if (!hasContent) {
            if (preview) preview.innerHTML = '';
            const empty = document.getElementById('preview-empty');
            if (empty) empty.style.display = 'flex';
            return;
        }

        /* Built once: both panels show the identical document. */
        const source = md !== undefined ? md : localMarkdown();
        const rendered = MarkdownRenderer.render(source);
        preview.innerHTML = rendered;
        hydrateImages(preview);

        if (previewContent) {
            const loading = document.getElementById('preview-loading');
            const mdPreview = document.getElementById('markdown-preview');
            if (loading) loading.style.display = 'none';
            if (mdPreview) {
                mdPreview.innerHTML = rendered;
                hydrateImages(mdPreview);
            }
        }
    }

    /* Instant, offline preview. ReadmeRenderer builds the Markdown
       in the browser, so the preview matches the exported file. */
    function localMarkdown() {
        if (typeof ReadmeRenderer === 'undefined') return '';
        return ReadmeRenderer.render(state);
    }

    /* Keeps Copy / Download / Edit in step with whether Markdown exists. */
    function setExportEnabled(enabled) {
        ['copy-btn', 'download-btn', 'edit-btn'].forEach((id) => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !enabled;
        });
    }

    /* ---------- Generate ---------- */
    /* Everything runs in the browser: the Markdown is built by the local
       renderer (js/readme-render.js), so no server is involved. */
    function generateReadme() {
        const previewSection = document.getElementById('section-preview');
        if (previewSection && !previewSection.classList.contains('active')) return;

        const loading = document.getElementById('preview-loading');
        const mdPreview = document.getElementById('markdown-preview');
        const mdOutput = document.getElementById('markdown-output');

        if (loading) loading.style.display = 'flex';
        mdOutput.value = '';
        setExportEnabled(false);

        try {
            const md = localMarkdown();
            markdown = md;
            document.title = 'README Builder';
            mdPreview.innerHTML = MarkdownRenderer.render(markdown);
            hydrateImages(mdPreview);
            mdOutput.value = markdown;
            setExportEnabled(!!markdown);
        } finally {
            if (loading) loading.style.display = 'none';
        }
    }

    function copyMarkdown() {
        const source = exportSource();
        if (!source) {
            showToast('No Markdown to copy', 'error');
            return;
        }
        navigator.clipboard.writeText(source).then(() => {
            showToast('Markdown copied to clipboard', 'success');
        }).catch(() => {
            showToast('Failed to copy. Select manually.', 'error');
        });
    }

    function downloadMarkdown() {
        const source = exportSource();
        if (!source) return;
        const blob = new Blob([source], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'README.md';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('README.md downloaded', 'success');
    }

    /* ---------- Save ---------- */
    /* There is no server and no database: the builder saves the whole
       profile into the browser's localStorage. */
    function validate() {
        const errors = [];
        if (!state.profile.github_username && !state.profile.name) {
            errors.push('GitHub username or name is required');
        }
        if (!state.profile.github_username) {
            return errors;
        }
        const usernamePattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
        if (!usernamePattern.test(state.profile.github_username)) {
            errors.push('GitHub username is invalid (letters, numbers, hyphens only)');
        }
        if (state.profile.portfolio && !/^https?:\/\/.+/.test(state.profile.portfolio)) {
            errors.push('Portfolio must be a valid URL starting with http(s)');
        }
        if (state.social_links.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.social_links.email)) {
            errors.push('Email format is invalid');
        }
        return errors;
    }

    function saveAll() {
        const errors = validate();
        if (errors.length) {
            errors.forEach((e) => showToast(e, 'error'));
            return;
        }
        persistState();
        showToast('All data saved in this browser', 'success');
    }

    /* ---------- Reset ---------- */
    function resetAll() {
        Object.keys(state).forEach((k) => {
            if (k === 'hero_banner') {
                /* Restored to its default shape; renderAllFromState() then
                   auto-picks a banner again, exactly like the profile
                   picture does after a Reset. */
                state.hero_banner = { id: '', url: '', category: '', filter: 'all', variant: '' };
            } else if (k === 'widget_themes') {
                /* Kept: it is presentation, not data. Each component still
                   has its own Reset button in the GitHub section. */
            } else if (k === 'profile' || k === 'about' || k === 'social_links' || k === 'github_settings') {
                Object.keys(state[k]).forEach((p) => { state[k][p] = ''; });
            } else {
                state[k] = [];
            }
        });
        state.github_settings.show_stats = true;
        state.github_settings.show_top_languages = true;
        state.github_settings.show_streak = true;
        state.github_settings.show_trophies = false;
        state.github_settings.show_profile_views = false;
        state.github_settings.show_contribution_graph = false;

        /* "Reset all data" clears content but keeps presentation: the app
           theme and the per-widget looks above. */
        clearTimeout(demoTimer);
        setDemoButton('idle');
        clearTimeout(ghLoadTimer);
        setLoadButton('idle');
        setLoadStatus('', '');
        githubAvatar = '';
        renderAllFromState();
        localStorage.removeItem(LS_KEY);
        /* Remember that the demo was dismissed so reloading stays empty
           instead of re-seeding the sample content. */
        try { localStorage.setItem(LS_DEMO, '1'); } catch (e) {}
        markdown = '';
        document.title = 'README Builder';
        showToast('All data reset', 'info');
    }

    /* ---------- Tabs & events ---------- */
    function switchPreviewTab(tab) {
        document.querySelectorAll('.preview-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
        document.getElementById('preview-content').classList.toggle('hidden', tab !== 'preview');
        document.getElementById('markdown-content').classList.toggle('hidden', tab !== 'markdown');
        if (tab === 'markdown' && !markdown && !editMode) {
            generateReadme();
        }
    }

    const EDIT_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
    const CHECK_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>';

    function setEditBtnLabel(label) {
        const btn = document.getElementById('edit-btn');
        if (!btn) return;
        const icon = label === 'Done' ? CHECK_ICON : EDIT_ICON;
        btn.innerHTML = `${icon} ${label}`;
    }

    function initEvents() {
        document.querySelectorAll('.sidebar-item').forEach((btn) => {
            btn.addEventListener('click', () => switchSection(btn.dataset.section));
        });

        document.getElementById('sidebar-toggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        document.getElementById('generate-btn').addEventListener('click', () => {
            switchSection('preview');
        });

        document.getElementById('save-btn').addEventListener('click', saveAll);

        document.getElementById('demo-btn').addEventListener('click', loadDemoData);

        const ghLoadBtn = document.getElementById('gh-load-btn');
        if (ghLoadBtn) ghLoadBtn.addEventListener('click', loadGitHubProfile);

        const ghInputForLoad = document.getElementById('github-username');
        if (ghInputForLoad) {
            ghInputForLoad.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                loadGitHubProfile();
            });
        }

        /* A revoked or renamed avatar URL must not leave a broken glyph in
           the About intro; the default person icon takes the slot back. */
        const avatarImg = document.getElementById('about-avatar-img');
        if (avatarImg) {
            avatarImg.addEventListener('error', () => {
                githubAvatar = '';
                updateAboutHighlights();
            });
        }

        document.getElementById('banner-shuffle').addEventListener('click', () => {
            const next = pickNextBanner();
            if (next) applyBanner(next.banner, next.variant);
            persistState();
            renderAllFromState();
            /* Paint now rather than after the 250ms debounce typing uses. */
            clearTimeout(previewTimer);
            flushPreview();

            const frame = document.getElementById('banner-frame');
            if (frame) {
                frame.classList.remove('is-shuffling');
                void frame.offsetWidth;
                frame.classList.add('is-shuffling');
            }
        });

        /* Chips are re-rendered on every state change, so delegate from the
           container instead of binding each button. */
        const bannerFilterEl = document.getElementById('banner-filter');
        if (bannerFilterEl) {
            bannerFilterEl.addEventListener('click', (e) => {
                const chip = e.target.closest ? e.target.closest('.banner-chip') : null;
                if (!chip) return;
                const next = chip.dataset.bannerCategory;
                if (next === state.hero_banner.filter) return;
                state.hero_banner.filter = next;
                /* A category that no longer holds the banner on screen pulls
                   a new one in; keeping the current one when it already fits
                   avoids a needless flicker. */
                const current = findBanner(state.hero_banner.id);
                if (!bannerMatchesFilter(current, next)) {
                    const picked = pickNextBanner();
                    if (picked) applyBanner(picked.banner, picked.variant);
                }
                persistState();
                renderAllFromState();
                clearTimeout(previewTimer);
                flushPreview();
            });
        }

        /* Colour style of the hero GIF: a real pre-rendered variant, never a
           CSS filter. Changing it keeps the same design and swaps the file. */
        const variantEl = document.getElementById('banner-variant');
        if (variantEl) {
            variantEl.addEventListener('change', () => {
                applyBanner(findBanner(state.hero_banner.id) ||
                    bannerPool('all')[0] || null, variantEl.value);
                persistState();
                renderAllFromState();
                clearTimeout(previewTimer);
                flushPreview();
            });
        }

        document.getElementById('reset-btn').addEventListener('click', () => {
            document.getElementById('confirm-modal').classList.remove('hidden');
        });
        document.getElementById('modal-cancel').addEventListener('click', () => {
            document.getElementById('confirm-modal').classList.add('hidden');
        });
        document.getElementById('modal-confirm').addEventListener('click', () => {
            document.getElementById('confirm-modal').classList.add('hidden');
            resetAll();
        });

        document.querySelectorAll('.preview-tab').forEach((tab) => {
            tab.addEventListener('click', () => switchPreviewTab(tab.dataset.tab));
        });

        document.getElementById('copy-btn').addEventListener('click', copyMarkdown);
        document.getElementById('download-btn').addEventListener('click', downloadMarkdown);

        document.getElementById('edit-btn').addEventListener('click', () => {
            editMode = !editMode;
            const output = document.getElementById('markdown-output');
            output.readOnly = !editMode;
            document.getElementById('edit-btn').classList.toggle('btn-danger', editMode);
            setEditBtnLabel(editMode ? 'Done' : 'Edit');
            if (!editMode) {
                markdown = output.value;
                const mdPreview = document.getElementById('markdown-preview');
                if (mdPreview) mdPreview.innerHTML = MarkdownRenderer.render(markdown);
                showToast('Changes applied to preview', 'success');
            } else {
                output.focus();
            }
        });

        document.getElementById('preview-reset-btn').addEventListener('click', () => {
            document.getElementById('confirm-modal').classList.remove('hidden');
        });

        document.querySelectorAll('.tech-filter .chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                document.querySelectorAll('.tech-filter .chip').forEach((c) => c.classList.remove('active'));
                chip.classList.add('active');
                techFilter = chip.dataset.category;
                renderTechGroups();
            });
        });

        document.getElementById('tech-search').addEventListener('input', (e) => {
            techSearch = e.target.value;
            renderTechGroups();
        });

        document.getElementById('add-education-btn').addEventListener('click', () => addItem('education'));
        document.getElementById('add-experience-btn').addEventListener('click', () => addItem('experience'));
        document.getElementById('add-achievement-btn').addEventListener('click', () => addItem('achievements'));

        window.addEventListener('resize', () => {
            if (window.innerWidth > 1024) {
                document.getElementById('sidebar').classList.remove('open');
            }
        });
    }

    function init() {
        /* The builder is behind the login: a signed-out visitor is sent to
           index.html (the login page) by js/auth-guard.js, so the builder
           must not paint its sample data in the meantime. */
        if (typeof Auth !== 'undefined' && !Auth.isSignedIn()) return;

        const restored = loadState();
        /* A first-time visitor with no saved profile gets the sample data, so
           the live preview is already showing a complete README. */
        seedDemoData(!restored);
        bindBannerFallback();
        bindForm();
        renderMobileTabs();
        initEvents();
        renderAllFromState();

        setEditBtnLabel('Edit');

        window.addEventListener('pageshow', () => {
            document.getElementById('markdown-output').readOnly = true;
            editMode = false;
            setEditBtnLabel('Edit');
            document.getElementById('edit-btn').classList.remove('btn-danger');
        });
    }

    window.addEventListener('load', init);

    return {};
})();