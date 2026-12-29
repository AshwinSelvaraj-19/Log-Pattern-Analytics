/* ============================================================
   ReadmeRenderer
   Builds README Markdown in the browser for the instant live
   preview and for the exported file.

   This is the only generator: there is no server and no database,
   so the Markdown the preview shows is exactly the Markdown the
   Copy and Download buttons hand back.

   There is no colour theme and no layout customization: every
   badge and every "inherit"-mode widget uses the fixed PALETTE
   below, and every README renders in the one fixed single-column
   order declared by SECTION_ORDER.
   ============================================================ */

const ReadmeRenderer = (function () {

    const TECH_MAP = {
        python: 'Python-3776AB', javascript: 'JavaScript-F7DF1E',
        typescript: 'TypeScript-3178C6', java: 'Java-ED8B00',
        'c++': 'C%2B%2B-00599C', 'c': 'C-A8B9CC', 'c#': 'C%23-239120',
        go: 'Go-00ADD8', rust: 'Rust-DEA584', php: 'PHP-777BB4',
        ruby: 'Ruby-CC342D', swift: 'Swift-FA7343', kotlin: 'Kotlin-7F52FF',
        html: 'HTML-E34F26', css: 'CSS-1572B6',
        react: 'React-61DAFB', 'vue.js': 'Vue.js-4FC08D', vue: 'Vue.js-4FC08D',
        angular: 'Angular-DD0031', svelte: 'Svelte-FF3E00',
        'next.js': 'Next.js-000000', nextjs: 'Next.js-000000',
        'node.js': 'Node.js-339933', nodejs: 'Node.js-339933',
        fastapi: 'FastAPI-009688', django: 'Django-092E20',
        flask: 'Flask-000000', express: 'Express-000000',
        spring: 'Spring-6DB33F', rails: 'Rails-CC0000',
        postgresql: 'PostgreSQL-4169E1', mysql: 'MySQL-4479A1',
        mongodb: 'MongoDB-47A248', redis: 'Redis-DC382D', sqlite: 'SQLite-003B57',
        aws: 'AWS-FF9900', 'google cloud': 'Google%20Cloud-4285F4',
        azure: 'Azure-0089D6', docker: 'Docker-2496ED',
        kubernetes: 'Kubernetes-326CE5', k8s: 'Kubernetes-326CE5',
        git: 'Git-F05032', github: 'GitHub-181717', gitlab: 'GitLab-FC26D2',
        figma: 'Figma-F24E1E', photoshop: 'Photoshop-31A8FF', linux: 'Linux-FCC624',
        nginx: 'Nginx-009639', graphql: 'GraphQL-E10098',
        'tailwind css': 'Tailwind%20CSS-06B6D4', tailwindcss: 'Tailwind%20CSS-06B6D4',
        bootstrap: 'Bootstrap-7952B3', sass: 'SASS-CC6699',
        tensorflow: 'TensorFlow-FF6F00', pytorch: 'PyTorch-EE4C2C',
        dart: 'Dart-0175C2', flutter: 'Flutter-02569B', selenium: 'Selenium-43B02A',
        pytest: 'pytest-0A9EDC', jest: 'Jest-C21325', webpack: 'Webpack-8DD6F9',
        vite: 'Vite-646CFF', babel: 'Babel-F5DB53', npm: 'npm-CB3837',
        yarn: 'Yarn-2C8EBB', jenkins: 'Jenkins-D24939', terraform: 'Terraform-7B42BC',
        ansible: 'Ansible-EE0000', vscode: 'VS%20Code-007ACC', vim: 'Vim-019833',
    };

    const SOCIAL_MAP = {
        github: ['GitHub', 'https://github.com/{}', '181717'],
        linkedin: ['LinkedIn', 'https://linkedin.com/in/{}', '0A66C2'],
        twitter: ['Twitter', 'https://twitter.com/{}', '1DA1F2'],
        instagram: ['Instagram', 'https://instagram.com/{}', 'E4405F'],
        discord: ['Discord', 'https://discord.com/users/{}', '5865F2'],
        leetcode: ['LeetCode', 'https://leetcode.com/{}', 'FFA116'],
        youtube: ['YouTube', 'https://youtube.com/@{}', 'FF0000'],
    };

    /* The fixed README palette. GitHub READMEs cannot carry arbitrary CSS,
       so colour here means shields.io badge hexes and the "inherit" mode of
       the per-widget system. These are the values the generator shipped
       with, so existing READMEs keep their look. */
    const PALETTE = {
        primary: '8B5CF6', secondary: '22D3EE', link: 'C084FC',
        background: '0B0B0E', text: 'E4E4E7', heading: 'E9D5FF',
        border: '3F3F46', card: '16161A', statsTheme: 'radical',
    };

    const SAFE_URL_RE = /^(https?:\/\/|\/|\.{1,2}\/|#|mailto:)/i;

    /* Either a local repo asset (assets/banners/<category>/<name>.gif) or a
       strictly canonical, query-free https .gif. Both branches are built only
       from characters that are safe inside a Markdown link: the pattern
       deliberately excludes whitespace, ")", "&", "?" and "#" so the URL can
       never terminate the image early or need escaping - the emitted line is
       always exactly  ![Animated Developer Banner](URL)  */
    const BANNER_URL_RE =
        /^(?:assets\/banners\/[a-z0-9-]{1,40}\/[a-z0-9-]{1,60}\.gif$|https:\/\/[A-Za-z0-9.-]+(?:\/[A-Za-z0-9._~%-]+)*\/[A-Za-z0-9._~-]+\.gif$)/i;

    /* ---------- helpers ---------- */

    /* Widget and badge URLs need the bare GitHub handle. The field accepts a
       pasted "@handle", " handle ", or a github.com profile URL, so the value
       is cleaned once here rather than at every call site. The display name is
       never substituted - only the username identifies the account. */
    function cleanUsername(value) {
        let u = String(value == null ? '' : value).trim();
        if (!u) return '';
        u = u.replace(/^@+\s*/, '').trim();
        if (/^(https?:\/\/|www\.|github\.com\/)/i.test(u)) {
            const parts = u.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/);
            /* Only a github.com URL can be turned into a handle; anything
               else is left alone so validate() can report it as invalid
               instead of silently emptying the field. */
            if (/^github\.com$/i.test(parts[0])) u = parts[1] || '';
        }
        return u.replace(/^@+\s*/, '').trim();
    }

    function escapeMd(text) {
        if (!text) return '';
        return String(text)
            .replace(/\\/g, '\\\\')
            .replace(/\[/g, '\\[').replace(/\]/g, '\\]')
            .replace(/\*/g, '\\*').replace(/_/g, '\\_');
    }

    function escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /* Drops anything that is not a safe absolute/relative URL, then escapes
       quotes so a crafted value cannot break out of an HTML attribute. */
    function safeUrl(url) {
        if (!url) return '';
        const u = String(url).trim();
        if (!u || !SAFE_URL_RE.test(u)) return '';
        return escapeHtml(u);
    }

    /* One shared centred-block rule. A <div> is required whenever the inner
       markup is block-level: HTML parsers close a paragraph at the first
       <h1>/<h2>/<table>, so a <p align="center"> holding the name would lose
       its alignment exactly where it is needed most. Purely inline content
       (badges, a lone image, the footer) stays a <p>, because GitHub gives
       paragraphs a 10px bottom margin - that is what spaces stacked rows
       apart, where a run of divs renders flush. */
    const BLOCK_INNER_RE = /<(?:h[1-6]|p|div|table|ul|ol|blockquote|pre|hr)\b/i;
    function centered(inner) {
        const tag = BLOCK_INNER_RE.test(inner) ? 'div' : 'p';
        return '<' + tag + ' align="center">\n' + inner + '\n</' + tag + '>';
    }

    function shieldText(text) {
        return String(text == null ? '' : text)
            .replace(/ /g, '%20').replace(/-/g, '--').replace(/_/g, '__');
    }

    /* ---------- badges ---------- */

    /* One shield segment per badge. Passing the same text as label and
       message (`badge/GitHub-GitHub-181717`) draws the word twice, so
       every badge here uses a single segment. */
    function simpleBadge(label, color) {
        return 'https://img.shields.io/badge/' + shieldText(label) + '-' +
            (color || PALETTE.primary) + '?style=flat';
    }

    /* `asHtml` is for badges that land inside a centred HTML wrapper or a
       wrapper table cell: GitHub does not run Markdown through an HTML
       block, so [![GitHub](badge)](url) would print as literal text there.
       Outside a wrapper the Markdown form is kept, because it is shorter
       and has always been what the exported file looks like. */
    function socialBadges(social, asHtml) {
        const badges = [];
        const add = (label, badgeUrl, link) => {
            badges.push(asHtml
                ? '<a href="' + link + '"><img src="' + badgeUrl +
                    '" alt="' + escapeHtml(label) + '" /></a>'
                : '[![' + label + '](' + badgeUrl + ')](' + link + ')');
        };
        Object.keys(SOCIAL_MAP).forEach((field) => {
            const value = (social && social[field]) || '';
            if (!value.trim()) return;
            const def = SOCIAL_MAP[field];
            const link = safeUrl(
                /^https?/i.test(value) ? value : def[1].replace('{}', value)
            );
            if (!link) return;
            /* GitHub keeps its brand colour; the rest are tinted with the
               fixed palette so the row keeps one visual identity. */
            const color = field === 'github' ? PALETTE.link : PALETTE.primary;
            add(def[0], simpleBadge(def[0], color), link);
        });

        const email = (social && social.email) || '';
        if (email.trim()) {
            const mail = safeUrl('mailto:' + email.trim());
            if (mail) add('Email', simpleBadge('Email', PALETTE.secondary), mail);
        }
        const portfolio = (social && social.portfolio) || '';
        if (portfolio.trim()) {
            const raw = portfolio.trim();
            const link = safeUrl(/^https?/i.test(raw) ? raw : 'https://' + raw);
            if (link) add('Portfolio', simpleBadge('Portfolio', PALETTE.secondary), link);
        }
        return badges.join('\n');
    }

    /* A skill outside `TECH_MAP` still gets its brand colour from the
       central technology library; only skills the library has never heard of
       (hand-typed custom ones) fall back to the fixed palette. */
    function libraryColor(name) {
        if (typeof TechLibrary === 'undefined' || !TechLibrary) return null;
        return TechLibrary.colorOf(name);
    }

    function techBadges(techStacks, asHtml) {
        const badges = [];
        const seen = {};
        (techStacks || []).forEach((tech) => {
            const name = String(tech.technology || '').trim().toLowerCase();
            if (!name || seen[name]) return;
            seen[name] = true;
            let badge;
            if (TECH_MAP[name]) {
                const parts = TECH_MAP[name].split('-');
                const color = parts.pop();
                const label = parts.join('-');
                badge = simpleBadge(label, color);
            } else {
                const color = libraryColor(tech.technology) || PALETTE.primary;
                badge = simpleBadge(tech.technology, color);
            }
            badges.push(asHtml
                ? '<img src="' + badge + '" alt="' + escapeHtml(tech.technology) + '" />'
                : '![' + tech.technology + '](' + badge + ')');
        });
        return badges.join(' ');
    }

    /* ---------- skill logo grid ----------
       The Tech Stack section renders every selected skill as an actual
       technology logo, never a bare text row:

       - skills the central library maps to a skillicons id become ONE
         https://skillicons.dev/icons image (square, uniform, neatly wrapped
         by `perline`), which is exactly the "grid of logos" look;
       - every other skill becomes a shields.io badge that embeds the
         technology's Simple Icons logo (`?logo=<slug>`);
       - a skill with no logo mapping at all still renders as the plain
         shields badge, so the grid never shows a broken image.

       Both the preview and the exporter call this, so the emitted URLs are
       identical on GitHub. `size` is the icon grid width in px. */

    /* The skillicons slug for a skill, or '' when it has none. */
    function skillIconId(name) {
        if (typeof TechLibrary === 'undefined' || !TechLibrary) return '';
        const logo = TechLibrary.logoOf(name);
        return (logo && logo.i) ? logo.i : '';
    }

    /* The Simple Icons slug for a skill, or '' when it has none. */
    function skillSimpleIcon(name) {
        if (typeof TechLibrary === 'undefined' || !TechLibrary) return '';
        const logo = TechLibrary.logoOf(name);
        return (logo && logo.si) ? logo.si : '';
    }

    function skillIconRow(ids, perline) {
        const query = 'i=' + ids.join(',') +
            '&theme=dark&perline=' + perline;
        return 'https://skillicons.dev/icons?' + query;
    }

    /* A shields badge carrying the technology's logo; falls back to the
       plain brand-colour badge when the skill has no logo slug. */
    function skillBadge(name, slug) {
        const color = (libraryColor(name) || PALETTE.primary).replace('#', '');
        let url = 'https://img.shields.io/badge/' + shieldText(name) + '-' + color +
            '?style=flat';
        if (slug) url += '&logo=' + slug + '&logoColor=white';
        return url;
    }

    function skillLogoGrid(techStacks, asHtml) {
        const seen = {};
        const icons = [];
        const badges = [];
        (techStacks || []).forEach((tech) => {
            const raw = String(tech.technology || '').trim();
            const key = raw.toLowerCase();
            if (!raw || seen[key]) return;
            seen[key] = true;
            const iconId = skillIconId(raw);
            if (iconId) {
                icons.push({ id: iconId, name: raw });
            } else {
                badges.push({ name: raw, slug: skillSimpleIcon(raw) });
            }
        });

        const lines = [];

        if (icons.length) {
            const perline = icons.length <= 6 ? icons.length
                : (icons.length <= 12 ? 6 : 8);
            const url = skillIconRow(icons.map((x) => x.id), perline);
            const alt = icons.map((x) => x.name).join(', ');
            lines.push(asHtml
                ? '<img src="' + url + '" alt="' + escapeHtml(alt) + '" />'
                : '![' + alt + '](' + url + ')');
        }

        if (badges.length) {
            badges.forEach((b) => {
                const url = skillBadge(b.name, b.slug);
                lines.push(asHtml
                    ? '<img src="' + url + '" alt="' + escapeHtml(b.name) + '" />'
                    : '![' + b.name + '](' + url + ')');
            });
        }

        return lines.join(asHtml ? '\n' : ' ');
    }

    /* ---------- blocks ---------- */

    function sectionHeading(title, center) {
        const safe = escapeMd(title);
        return center ? '<h2 align="center">' + safe + '</h2>' : '## ' + safe;
    }

    /* The same heading as GitHub-legal HTML, for the wrapper-cell view of
       a section: Markdown is never parsed inside a <td>, so a left-aligned
       "## Title" would print as literal asterisk-free text. */
    function htmlHeading(title, center) {
        const safe = escapeHtml(title);
        return center ? '<h2 align="center">' + safe + '</h2>' : '<h2>' + safe + '</h2>';
    }

    function cardTable(rows, center) {
        const cells = rows.map((row) =>
            '<tr>' + row.map((c) => '<td align="left">' + c + '</td>').join('') + '</tr>');
        return '<table' + (center ? ' align="center"' : '') + '>' +
            cells.join('\n') + '</table>';
    }

    /* ---------- widget arrangement ---------- */

    function widgetImg(url, alt, width) {
        let tag = '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(alt) + '"';
        if (width) tag += ' width="' + width + '"';
        return tag + ' />';
    }

    function imageRow(imgs, center) {
        return '<p' + (center ? ' align="center"' : '') + '>\n' +
            imgs.join('\n') + '\n</p>';
    }

    /* ---------- per-section content ----------
       Every section builds two views of itself:
       - md:   the standalone Markdown for a full-width block;
       - html: the same section as GitHub-legal HTML (used by widgets
               and by card tables, where GitHub parses no Markdown).
       A section with nothing to show returns null and is skipped
       entirely - the fixed layout never ships an empty gap. */

    function profileSection(profile, center) {
        const name = profile.name || profile.github_username || '';
        if (!name) return null;
        const user = profile.github_username || '';
        const title = profile.title ? escapeMd(profile.title) : '';
        const taglineParts = [];
        if (profile.current_work) taglineParts.push(escapeMd(profile.current_work));
        if (profile.location) taglineParts.push('📍 ' + escapeMd(profile.location));
        const tagline = taglineParts.join(' · ');

        if (center) {
            const inner = ['<h1>' + escapeMd(name) + '</h1>'];
            if (title) inner.push('<h3>' + title + '</h3>');
            if (tagline) inner.push('<p>' + tagline + '</p>');
            const block = centered(inner.join('\n'));
            return { md: block, html: block };
        }

        const md = ['# Hi, I\'m ' + escapeMd(name) + ' 👋'];
        const desc = [];
        if (title) desc.push('**' + title + '**');
        if (profile.current_work) desc.push('Currently working on ' + escapeMd(profile.current_work));
        if (profile.location) desc.push('📍 ' + escapeMd(profile.location));
        if (desc.length) md.push('\n' + desc.join('\n\n'));

        const html = ['<h1>Hi, I\'m ' + escapeHtml(name) + ' 👋</h1>'];
        if (profile.title) html.push('<p><strong>' + escapeHtml(profile.title) + '</strong></p>');
        if (profile.current_work) {
            html.push('<p>Currently working on ' + escapeHtml(profile.current_work) + '</p>');
        }
        if (profile.location) html.push('<p>📍 ' + escapeHtml(profile.location) + '</p>');
        return { md: md.join('\n\n'), html: html.join('\n') };
    }

    function socialSection(social, center) {
        const has = Object.keys(social).some((k) => social[k] && String(social[k]).trim());
        if (!has) return null;
        const htmlBadges = socialBadges(social, true);
        if (center) {
            const block = centered(htmlBadges);
            return { md: block, html: block };
        }
        return { md: '\n' + socialBadges(social, false) + '\n', html: htmlBadges };
    }

    function aboutSection(about, center) {
        const parts = [];
        const htmlParts = [];
        if (about.bio) {
            parts.push(sectionHeading('About Me', center), '', escapeMd(about.bio));
            htmlParts.push(htmlHeading('About Me', center), '<p>' + escapeHtml(about.bio) + '</p>');
        }
        const items = [];
        if (about.currently_learning) {
            items.push({
                md: "- 🔭 I'm currently learning **" + escapeMd(about.currently_learning) + '**',
                html: "<li>🔭 I'm currently learning <strong>" + escapeHtml(about.currently_learning) + '</strong></li>',
            });
        }
        if (about.currently_working_on) {
            items.push({
                md: "- 🌱 I'm currently working on **" + escapeMd(about.currently_working_on) + '**',
                html: "<li>🌱 I'm currently working on <strong>" + escapeHtml(about.currently_working_on) + '</strong></li>',
            });
        }
        if (about.looking_for) {
            items.push({
                md: "- 👯 I'm looking to collaborate on **" + escapeMd(about.looking_for) + '**',
                html: "<li>👯 I'm looking to collaborate on <strong>" + escapeHtml(about.looking_for) + '</strong></li>',
            });
        }
        if (about.interests) {
            items.push({
                md: '- 💡 Interests: ' + escapeMd(about.interests),
                html: '<li>💡 Interests: ' + escapeHtml(about.interests) + '</li>',
            });
        }
        if (items.length) {
            parts.push(items.map((i) => i.md).join('\n'));
            htmlParts.push('<ul>' + items.map((i) => i.html).join('') + '</ul>');
        }
        if (!parts.length) return null;
        return { md: parts.join('\n'), html: htmlParts.join('\n') };
    }

    function skillsSection(techStacks, center) {
        if (!(techStacks || []).length) return null;
        const grid = skillLogoGrid(techStacks, true);
        if (!grid) return null;
        return {
            md: sectionHeading('Tech Stack', center) + '\n\n' +
                centered(grid) + '\n',
            html: htmlHeading('Tech Stack', center) + '\n' + centered(grid),
        };
    }

    function experienceSection(state, center) {
        const rows = [];
        (state.experience || []).forEach((exp) => {
            if (!exp.company && !exp.role) return;
            const title = exp.role && exp.company ? exp.role + ' at ' + exp.company
                : (exp.role || exp.company);
            let head = '<b>' + escapeMd(title) + '</b>';
            if (exp.duration) head += '<br>📅 ' + escapeMd(exp.duration);
            const detail = [];
            if (exp.description) detail.push(escapeMd(exp.description));
            if (exp.technologies) detail.push('<b>Technologies:</b> ' + escapeMd(exp.technologies));
            rows.push([head, detail.join('<br>')]);
        });
        if (!rows.length) return null;
        const table = cardTable(rows, center);
        return {
            md: sectionHeading('Experience', center) + '\n\n' + table + '\n',
            html: htmlHeading('Experience', center) + '\n' + cardTable(rows, null),
        };
    }

    function educationSection(state, center) {
        const rows = [];
        (state.education || []).forEach((edu) => {
            if (!edu.institution && !edu.degree) return;
            const titleParts = [];
            if (edu.degree) titleParts.push(edu.degree);
            if (edu.field) titleParts.push('in ' + edu.field);
            const eduTitle = titleParts.length ? titleParts.join(' ') : edu.institution;
            let head = '<b>' + escapeMd(eduTitle) + '</b>';
            if (edu.institution) head += '<br>' + escapeMd(edu.institution);
            const detail = [];
            if (edu.year) detail.push('📅 ' + escapeMd(edu.year));
            if (edu.description) detail.push(escapeMd(edu.description));
            rows.push([head, detail.join('<br>')]);
        });
        if (!rows.length) return null;
        const table = cardTable(rows, center);
        return {
            md: sectionHeading('Education', center) + '\n\n' + table + '\n',
            html: htmlHeading('Education', center) + '\n' + cardTable(rows, null),
        };
    }

    function achievementsSection(state, center) {
        const rows = [];
        (state.achievements || []).forEach((ach) => {
            if (!ach.title) return;
            const link = safeUrl(ach.link);
            const title = link
                ? '<a href="' + link + '">' + escapeMd(ach.title) + '</a>'
                : '<b>' + escapeMd(ach.title) + '</b>';
            rows.push([title, ach.description ? escapeMd(ach.description) : '']);
        });
        if (!rows.length) return null;
        const table = cardTable(rows, center);
        return {
            md: sectionHeading('Achievements', center) + '\n\n' + table + '\n',
            html: htmlHeading('Achievements', center) + '\n' + cardTable(rows, null),
        };
    }

    /* ---------- widgets ----------
       Each widget is its own section: its heading and its image. The
       visitor count badge stays headingless - it is conventionally a
       bare counter. */

    function widgetSections(state, username, center) {
        const out = {};
        if (!username || typeof WidgetThemes === 'undefined' || !WidgetThemes) return out;
        const gh = state.github_settings || {};
        const urls = WidgetThemes.build(username, gh, state.widget_themes, PALETTE);
        if (!Object.keys(urls).length) return out;

        const cfgs = WidgetThemes.normalize(state.widget_themes);
        const extra = WidgetThemes.resolve('extra', cfgs.extra, PALETTE);
        const trophies = WidgetThemes.resolve('trophies', cfgs.trophies, PALETTE);

        /* The extra/trophy Icon dropdowns decorate the section heading,
           exactly like the activity graph heading. Widgets carry both
           forms: `heading` for the standalone Markdown, `headingHtml`
           for the wrapper-cell view, where Markdown is never parsed. */
        const iconHeading = (emoji, title) => {
            const md = sectionHeading(title, center);
            const html = htmlHeading(title, center);
            if (!emoji) return { md: md, html: html };
            return {
                md: md.replace(title, emoji + ' ' + title),
                html: html.replace(title, emoji + ' ' + title),
            };
        };

        if (urls.stats) {
            const h = iconHeading(extra.icon.emoji, 'GitHub Stats');
            out['github-stats'] = {
                widget: true,
                url: urls.stats, alt: extra.icon.emoji ? extra.icon.emoji + ' GitHub Stats' : 'GitHub Stats',
                heading: h.md, headingHtml: h.html,
            };
        }
        if (urls.languages) {
            out['top-languages'] = {
                widget: true,
                url: urls.languages, alt: 'Top Languages',
                heading: sectionHeading('Top Languages', center),
                headingHtml: htmlHeading('Top Languages', center),
            };
        }
        if (urls.streak) {
            out['contribution-streak'] = {
                widget: true,
                url: urls.streak, alt: 'GitHub Streak',
                heading: sectionHeading('Contribution Stats', center),
                headingHtml: htmlHeading('Contribution Stats', center),
            };
        }
        if (urls.trophies) {
            const h = iconHeading(trophies.icon.emoji, 'GitHub Trophies');
            out['github-trophies'] = {
                widget: true,
                url: urls.trophies, alt: trophies.icon.emoji ? trophies.icon.emoji + ' GitHub Trophies' : 'GitHub Trophies',
                heading: h.md, headingHtml: h.html,
            };
        }
        if (urls.visitors) {
            out['profile-views'] = {
                widget: true, url: urls.visitors, alt: 'Profile Views',
                heading: null, headingHtml: null,
            };
        }
        if (urls.graph) {
            out['contribution-graph'] = {
                widget: true,
                url: urls.graph,
                alt: escapeHtml(username) + "'s github activity graph",
                heading: sectionHeading('Contribution Graph', center),
                headingHtml: htmlHeading('Contribution Graph', center),
            };
        }
        return out;
    }

    /* ---------- fixed default layout ---------- */

    /* Every README uses one permanent, single-column arrangement: these
       sections always appear in this order and are always centred. The
       hero banner and the footer are pinned outside the layout. */
    const SECTION_ORDER = [
        'profile',
        'about',
        'social-links',
        'skills',
        'github-stats',
        'top-languages',
        'contribution-streak',
        'contribution-graph',
        'github-trophies',
        'profile-views',
        'education',
        'experience',
        'achievements',
    ];

    /* One section of the fixed layout:
       - a widget is a heading plus a paragraph holding its image at its
         natural size (never a one-cell table);
       - a block is its standalone Markdown. */
    function renderSection(entry, center) {
        if (!entry) return '';
        if (entry.widget) {
            const img = widgetImg(entry.url, entry.alt, null);
            return (entry.heading ? entry.heading + '\n\n' : '') + imageRow([img], center);
        }
        return entry.md;
    }

    /* ---------- main ---------- */

    function render(state) {
        if (typeof window === 'undefined') return '';
        const center = true;
        const s = state || {};
        const sections = [];

        const profile = s.profile || {};

        /* One cleaned handle feeds the greeting, the social badges and every
           widget URL, so "@octocat" and " octocat " both emit
           username=octocat. Applied to the state object so the input, the
           preview and the exported file stay in step. */
        if (profile.github_username) {
            const cleaned = cleanUsername(profile.github_username);
            if (cleaned !== profile.github_username) profile.github_username = cleaned;
        }
        const username = profile.github_username || '';

        /* The hero banner is the very first thing in the file, above the
           name, so it reads as a header image on GitHub. It is pinned
           outside the layout. Emitted as plain Markdown - GitHub animates a
           looping GIF with no CSS or JS. */
        const bannerUrl = String((s.hero_banner || {}).url || '').trim();
        if (BANNER_URL_RE.test(bannerUrl)) {
            sections.push('![Animated Developer Banner](' + bannerUrl + ')');
        }

        const widgets = widgetSections(s, username, center);
        const built = {
            'profile': profileSection(profile, center),
            'social-links': socialSection(s.social_links || {}, center),
            'about': aboutSection(s.about || {}, center),
            'skills': skillsSection(s.tech_stacks, center),
            'github-stats': widgets['github-stats'] || null,
            'top-languages': widgets['top-languages'] || null,
            'contribution-streak': widgets['contribution-streak'] || null,
            'contribution-graph': widgets['contribution-graph'] || null,
            'github-trophies': widgets['github-trophies'] || null,
            'profile-views': widgets['profile-views'] || null,
            'experience': experienceSection(s, center),
            'education': educationSection(s, center),
            'achievements': achievementsSection(s, center),
        };

        SECTION_ORDER.forEach((id) => {
            const entry = built[id];
            if (!entry) return;
            const body = renderSection(entry, center);
            if (body) sections.push(body);
        });

        sections.push(centered(
            '<img src="' + simpleBadge('README Generator', PALETTE.primary) +
            '" alt="Generated with README Generator" />\n' +
            '<sub>Generated with <a href="https://github.com">README Generator</a></sub>'));

        return sections.join('\n\n');
    }

    return {
        render: render,
        cleanUsername: cleanUsername,
        TECH_MAP: TECH_MAP,
        PALETTE: PALETTE,
        SECTION_ORDER: SECTION_ORDER,
    };
})();

window.ReadmeRenderer = ReadmeRenderer;
