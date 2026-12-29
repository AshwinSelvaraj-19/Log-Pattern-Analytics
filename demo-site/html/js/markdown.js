const MarkdownRenderer = (function () {
    function escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;',
        };
        return text.replace(/[&<>"']/g, (m) => map[m]);
    }

    /* An <img> lifted out of the source Markdown still carries the entity
       escaping it needs inside an HTML attribute (readme-render escapes `&`
       in image URLs). Decode it here, because renderInline() escapes the
       whole line again: without this the preview requested
       `?a=1&amp;amp;b=2` while the exported file requested `?a=1&amp;b=2`. */
    function decodeEntities(s) {
        const map = { amp: '&', lt: '<', gt: '>', quot: '"', '#039': "'" };
        return s.replace(/&(amp|lt|gt|quot|#039);/g, (m, key) => map[key]);
    }

    function preprocess(markdown) {
        return markdown
            .replace(/<p align="center">\s*<img src="([^"]+)" alt="([^"]*)"[^>]*\/?>\s*<\/p>/gi,
                (m, src, alt) => '![' + decodeEntities(alt) + '](' + decodeEntities(src) + ')')
            .replace(/<img src="([^"]+)"[^>]*>/gi,
                (m, src) => '![image](' + decodeEntities(src) + ')');
    }

    /* --------------------------------------------------------
       Sanitised HTML passthrough.

       GitHub parses Markdown and raw HTML in the same document, and the
       generator leans on that: <table> cards, <div align="center">
       wrappers, <h2 align="center"> headings and the <sub> footer are all
       raw HTML in the exported file. Rendering them as escaped text showed
       literal angle brackets - a wall of "&lt;table&gt;" instead of the
       layout the user is about to download.

       Blocks are lifted out of the source line-by-line (so HTML inside a
       ``` fence is left alone), rebuilt from an allowlist of tags and
       attributes, then re-injected verbatim. Anything not on the list is
       dropped or escaped, so pasted markup can still inject layout
       without gaining script, event handlers or javascript: URLs.
       -------------------------------------------------------- */

    const BLOCK_TOKEN = (i) => '\uE002' + i + '\uE003';
    const BLOCK_TOKEN_ANY = /\uE002\d+\uE003/;
    const BLOCK_TOKEN_ONLY = /^\uE002\d+\uE003$/;
    const BLOCK_OPEN = /^<\s*(p|div|table|h[1-6])\b/i;

    const HTML_TAGS = {
        p: 1, div: 1, table: 1, thead: 1, tbody: 1, tr: 1, td: 1, th: 1,
        h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1,
        img: 1, a: 1, br: 1, hr: 1, b: 1, i: 1, em: 1, strong: 1,
        sub: 1, sup: 1, span: 1, center: 1, code: 1, kbd: 1, small: 1,
        del: 1, ins: 1, details: 1, summary: 1, blockquote: 1,
        ul: 1, ol: 1, li: 1,
    };
    const HTML_ATTRS = {
        align: 1, width: 1, height: 1, src: 1, alt: 1, title: 1, href: 1,
        target: 1, rel: 1, colspan: 1, rowspan: 1, valign: 1, border: 1,
        cellpadding: 1, cellspacing: 1, bgcolor: 1,
    };
    const HTML_VOID = { img: 1, br: 1, hr: 1 };
    const DROP_CONTENT = new RegExp(
        '<\\s*(script|style|iframe|object|embed|form|input|textarea|select|link|meta|base|svg|math|template)\\b' +
        '[\\s\\S]*?<\\s*\\/\\s*\\1\\s*>', 'gi');
    const DROP_TAG = new RegExp(
        '<\\s*\\/?\\s*(script|style|iframe|object|embed|form|input|textarea|select|link|meta|base|svg|math|template)\\b[^>]*>', 'gi');
    const UNSAFE_URL = /^\s*(javascript|vbscript|data|file)\s*:/i;

    /* Entity decode used only to classify a URL - never to write output,
       otherwise an already-escaped attribute would gain a second &amp;. */
    function decodeUrl(value) {
        let out = String(value);
        for (let n = 0; n < 3; n++) {
            const next = out
                .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16) || 0))
                .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(parseInt(d, 10) || 0))
                .replace(/&(amp|lt|gt|quot|#039);/g, (m, k) =>
                    ({ amp: '&', lt: '<', gt: '>', quot: '"', '#039': "'" }[k]));
            if (next === out) break;
            out = next;
        }
        return out;
    }

    function attrText(value) {
        /* Quote delimiters only: & and the entity forms are copied through
           untouched so `?x=1&amp;y=2` does not become `&amp;amp;y=2`. */
        return String(value).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function sanitizeAttrs(raw) {
        const kept = [];
        let alt = '';
        const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/g;
        let m;
        while ((m = re.exec(raw || ''))) {
            const key = m[1].toLowerCase();
            if (!HTML_ATTRS[key]) continue;
            const val = m[2] !== undefined ? m[2]
                : m[3] !== undefined ? m[3]
                    : m[4] !== undefined ? m[4] : '';
            if ((key === 'src' || key === 'href') && (!val || UNSAFE_URL.test(decodeUrl(val)))) {
                continue;
            }
            if (key === 'alt') alt = val;
            kept.push(key + '="' + attrText(val) + '"');
        }
        return { kept: kept, alt: alt };
    }

    function sanitizeHtml(html) {
        /* Remove elements that execute or fetch, content included. */
        let out = String(html)
            .replace(DROP_CONTENT, '')
            .replace(DROP_TAG, '');

        /* Rebuild every surviving tag from the allowlists. */
        out = out.replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g,
            (all, slash, tagName, rawAttrs) => {
                const name = tagName.toLowerCase();
                if (!HTML_TAGS[name]) return '';
                if (slash) return '</' + name + '>';
                const a = sanitizeAttrs(rawAttrs);
                if (name === 'img') {
                    if (!a.kept.some((s) => s.slice(0, 4) === 'src=')) return '';
                    if (!a.kept.some((s) => s.slice(0, 8) === 'loading=')) a.kept.push('loading="lazy"');
                    if (a.alt && !a.kept.some((s) => s.slice(0, 14) === 'data-fallback=')) {
                        a.kept.push('data-fallback="' + attrText(a.alt) + '"');
                    }
                    a.kept.push('onerror="window.MarkdownRenderer&amp;&amp;window.MarkdownRenderer.imageFallback(this)"');
                    /* Same wrapper renderInline() builds, so the skeleton
                       shimmer and the broken-image card work here too. */
                    const hero = a.alt === 'Animated Developer Banner';
                    return '<span class="md-img' + (hero ? ' md-hero' : '') +
                        '"><img ' + a.kept.join(' ') + '/></span>';
                }
                const head = '<' + name + (a.kept.length ? ' ' + a.kept.join(' ') : '');
                return HTML_VOID[name] ? head + '/>' : head + '>';
            });
        return out;
    }

    function findBlockEnd(lines, start, tag) {
        let depth = 0;
        for (let j = start; j < lines.length; j++) {
            /* A blank line terminates a GFM HTML block, so anything we could
               not finish on one pass is left escaped as before. */
            if (lines[j].trim() === '') return -1;
            const re = new RegExp('<\\s*(/?)\\s*' + tag + '\\b[^>]*>', 'gi');
            let m;
            while ((m = re.exec(lines[j]))) {
                if (m[1]) {
                    depth--;
                    if (depth <= 0) return j;
                } else {
                    depth++;
                }
            }
        }
        return -1;
    }

    function extractBlocks(src) {
        const blocks = [];
        const out = [];
        const lines = String(src).split('\n');
        let fenced = false;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/^\s*```/.test(line)) {
                fenced = !fenced;
                out.push(line);
                continue;
            }
            if (!fenced) {
                const open = BLOCK_OPEN.exec(line);
                if (open) {
                    const end = findBlockEnd(lines, i, open[1].toLowerCase());
                    if (end >= 0) {
                        out.push(BLOCK_TOKEN(blocks.length));
                        blocks.push(lines.slice(i, end + 1).join('\n'));
                        i = end;
                        continue;
                    }
                }
            }
            out.push(line);
        }
        return { text: out.join('\n'), blocks: blocks };
    }

    function renderInline(text) {
        let out = escapeHtml(text);
        const stash = [];

        /* Generated HTML (code, images, links) is parked in placeholders so
           the emphasis/bold passes below cannot rewrite attributes. Without
           this, `*_blank*` inside target="_blank" turned into <em>, yielding
           target="<em>blank" and breaking every link.
           The sentinel uses private-use characters, which escapeHtml() never
           produces and no markdown pattern can match. */
        const keep = (html) => {
            stash.push(html);
            return `\uE000${stash.length - 1}\uE001`;
        };

        out = out.replace(/`([^`]+)`/g, (m, code) => keep('<code>' + code + '</code>'));

        // Images MUST be processed before links.
        // Otherwise `![GitHub Stats](url)` becomes `!<a>GitHub Stats</a>` and
        // renders as raw text like "!GitHub Stats".
        //
        // The alt text is only used as the accessible label. It is never
        // rendered as visible text next to the image, which previously made
        // badges read as "Python Python" / "GitHub GitHub".
        out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g, (m, alt, src) => {
            let safeSrc = src.trim();
            if (safeSrc.startsWith('javascript:')) safeSrc = '#';
            // The hero banner is 4:1 - GitHub renders it at the full content
            // width, so the preview must too, instead of capping it like a
            // thumbnail badge. Matched on the exact alt text the generator
            // emits, so user-typed images never get the treatment.
            const isHero = alt === 'Animated Developer Banner' ||
                /^assets\/banners\/[a-z0-9-]+\/[a-z0-9-]+\.gif$/i.test(safeSrc);
            return keep('<span class="md-img' + (isHero ? ' md-hero' : '') + '">' +
                `<img src="${safeSrc}" alt="${alt}" loading="lazy" ` +
                `data-fallback="${alt || 'Image'}" ` +
                `onerror="window.MarkdownRenderer&amp;&amp;window.MarkdownRenderer.imageFallback(this)">` +
                '</span>');
        });

        // Links are processed after images so that linked badges
        // `[![GitHub](badge)](https://github.com/user)` wrap the rendered <img>.
        out = out.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g, (m, label, url) => {
            let safeUrl = decodeEntities(url.trim());
            if (safeUrl.startsWith('javascript:')) safeUrl = '#';
            return keep(`<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`);
        });

        out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
        out = out.replace(/(\*|_)([^*_]+)\1/g, '<em>$2</em>');
        out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
        out = out.replace(/<br\s*\/?>/gi, '<br/>');

        // Restore the generated HTML. Placeholders can nest (a link wraps an
        // image placeholder), so expand until no sentinel remains.
        const SENTINEL = /\uE000(\d+)\uE001/g;
        const HAS_SENTINEL = /\uE000\d+\uE001/;
        let prev;
        do {
            prev = out;
            out = out.replace(SENTINEL, (m, idx) => {
                const v = stash[Number(idx)];
                return v === undefined ? '' : v;
            });
        } while (out !== prev && HAS_SENTINEL.test(out));
        return out;
    }

    function renderTable(lines) {
        const isSeparator = (line) => /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes('-');
        const html = ['<table>'];

        let i = 0;
        let allRows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
            allRows.push(lines[i]);
            i++;
        }

        if (allRows.length < 2) return null;
        if (!isSeparator(allRows[1])) return null;

        const parseCells = (row) => row.trim().split('|').filter((c) => c.trim() !== '').map((c) => c.trim());

        const headerCells = parseCells(allRows[0]);
        html.push('<thead><tr>');
        headerCells.forEach((cell) => {
            html.push(`<th>${renderInline(cell)}</th>`);
        });
        html.push('</tr></thead>');

        html.push('<tbody>');
        allRows.slice(2).forEach((row) => {
            const cells = parseCells(row);
            html.push('<tr>');
            cells.forEach((cell) => {
                html.push(`<td>${renderInline(cell)}</td>`);
            });
            html.push('</tr>');
        });
        html.push('</tbody></table>');

        return { html: html.join(''), consumed: i };
    }

    function render(markdown) {
        if (!markdown) return '';
        const extracted = extractBlocks(markdown);
        const blocks = extracted.blocks;
        markdown = preprocess(extracted.text);
        const lines = markdown.split('\n');
        const html = [];
        let i = 0;

        const pushBlock = (token) => {
            const idx = Number(token.slice(1, -1));
            if (blocks[idx] !== undefined) html.push(sanitizeHtml(blocks[idx]));
        };

        while (i < lines.length) {
            let line = lines[i];

            if (line.trim() === '') {
                i++;
                continue;
            }

            if (BLOCK_TOKEN_ONLY.test(line.trim())) {
                pushBlock(line.trim());
                i++;
                continue;
            }

            if (line.trim().startsWith('```')) {
                const lang = line.trim().slice(3).trim();
                let code = [];
                i++;
                while (i < lines.length && !lines[i].trim().startsWith('```')) {
                    code.push(lines[i]);
                    i++;
                }
                i++;
                html.push(`<pre><code${lang ? ` class="language-${lang}"` : ''}>${escapeHtml(code.join('\n'))}</code></pre>`);
                continue;
            }

            if (line.trim().startsWith('|')) {
                const table = renderTable(lines.slice(i));
                if (table) {
                    html.push(table.html);
                    i += table.consumed;
                    continue;
                }
            }

            if (/^\s{0,3}#{1,6}\s/.test(line)) {
                const match = line.match(/^(#{1,6})\s+(.*)/);
                const level = match[1].length;
                html.push(`<h${level}>${renderInline(match[2])}</h${level}>`);
                i++;
                continue;
            }

            if (/^\s*[-*+]\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
                    items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
                    i++;
                }
                html.push(`<ul>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ul>`);
                continue;
            }

            if (/^\s*\d+\.\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
                    items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
                    i++;
                }
                html.push(`<ol>${items.map((it) => `<li>${renderInline(it)}</li>`).join('')}</ol>`);
                continue;
            }

            if (/^\s*>\s?/.test(line)) {
                const quoteLines = [];
                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
                    i++;
                }
                html.push(`<blockquote>${renderInline(quoteLines.join(' '))}</blockquote>`);
                continue;
            }

            if (/^\s*---+\s*$/.test(line) || /^\s*\*\*\*+\s*$/.test(line)) {
                html.push('<hr/>');
                i++;
                continue;
            }

            const paragraph = [];
            while (i < lines.length && lines[i].trim() !== '' && !/^\s{0,3}#/.test(lines[i]) &&
                   !/^\s*```/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i]) &&
                   !/^\s*\d+\.\s+/.test(lines[i]) && !/^\s*>\s?/.test(lines[i]) && !/^\s*\|/.test(lines[i]) &&
                   !BLOCK_TOKEN_ONLY.test(lines[i].trim())) {
                paragraph.push(lines[i]);
                i++;
            }
            html.push(`<p>${renderInline(paragraph.join('\n'))}</p>`);
        }

        let out = html.join('\n');
        /* Safety net for a token that ended up inline: re-inject it sanitised
           rather than leaking a private-use character into the preview. */
        if (BLOCK_TOKEN_ANY.test(out)) {
            out = out.replace(/\uE002(\d+)\uE003/g, (m, idx) =>
                blocks[Number(idx)] !== undefined ? sanitizeHtml(blocks[Number(idx)]) : '');
        }
        return out;
    }

    /* --------------------------------------------------------
       Load-balancing mirrors.
       The trophy and activity-graph hosts are free-tier Vercel
       deployments that periodically return 402 and blank the image.
       The stats and top-languages host is the maintained successor of
       github-readme-stats, and the original host is paused (503).
       The generated Markdown stays pinned to the canonical host; the
       preview walks these mirrors before declaring the widget broken.
       -------------------------------------------------------- */
    const IMAGE_MIRRORS = {
        'github-stats-extended.vercel.app': [
            'https://github-readme-stats-fast.vercel.app',
            'https://gitshine.com',
        ],
        'github-profile-trophy-dun.vercel.app': [
            'https://github-profile-trophy-orcin-eta.vercel.app',
            'https://github-profile-trophy-unserori.vercel.app',
        ],
        'gh-readme-activity-graph.vercel.app': [
            'https://fabianocouto-activity-graph.vercel.app',
            'https://github-activity-chart.vercel.app',
            'https://jeskei-readme-activity-graph.vercel.app',
        ],
    };

    /* Returns the next mirror URL for a widget image, or null when the
       host has no mirrors or they are exhausted. The canonical host and
       path are remembered on the first failure so later retries still
       compare against the original URL rather than the mirror. */
    function nextMirror(img) {
        if (!img || !img.dataset || typeof URL === 'undefined') return null;
        const base = (typeof location !== 'undefined' && location.href) || undefined;
        let parsed;
        try {
            parsed = new URL(img.src, base);
        } catch (e) {
            return null;
        }
        if (!img.dataset.mirrorHost) {
            if (!IMAGE_MIRRORS[parsed.hostname]) return null;
            img.dataset.mirrorHost = parsed.hostname;
            img.dataset.mirrorPath = parsed.pathname + parsed.search + parsed.hash;
        }
        const list = IMAGE_MIRRORS[img.dataset.mirrorHost] || [];
        const step = Number(img.dataset.mirrorStep || 0);
        if (step >= list.length) return null;
        img.dataset.mirrorStep = String(step + 1);
        return list[step] + img.dataset.mirrorPath;
    }

    /* --------------------------------------------------------
       Broken-image fallback.
       Dynamic services (github-readme-stats, streak stats, activity
       graph) are frequently rate-limited or blocked offline. Instead
       of a browser broken-image glyph, first retry any published
       mirror for that host; only once they are exhausted swap in a
       tidy card that keeps the preview readable and professional.
       -------------------------------------------------------- */
    function imageFallback(img) {
        const wrap = img && img.closest ? img.closest('.md-img') : null;
        if (!wrap || wrap.dataset.failed === '1') return;

        const mirror = nextMirror(img);
        if (mirror) {
            wrap.dataset.retrying = '1';
            wrap.classList.remove('is-fallback');
            wrap.classList.add('is-loading');
            img.addEventListener('load', () => {
                wrap.classList.remove('is-loading');
                wrap.classList.add('is-ready');
            }, { once: true });
            img.src = mirror;
            return;
        }

        wrap.dataset.failed = '1';
        delete wrap.dataset.retrying;
        wrap.classList.add('is-fallback');

        const label = img.getAttribute('data-fallback') || img.getAttribute('alt') || 'Image';
        wrap.innerHTML =
            '<span class="md-img-fallback-card" role="status">' +
                '<span class="md-img-fallback-icon" aria-hidden="true">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
                    'stroke-linecap="round" stroke-linejoin="round">' +
                    '<rect x="3" y="3" width="18" height="18" rx="3"/>' +
                    '<path d="M3 15l5-5 4 4 3-3 6 6"/>' +
                    '<circle cx="8.5" cy="8.5" r="1.4"/>' +
                    '</svg>' +
                '</span>' +
                `<span class="md-img-fallback-text"><strong>${escapeHtml(label)}</strong>` +
                '<span>Could not be loaded. Check the username or widget service.</span>' +
            '</span>';
    }

    return { render, imageFallback };
})();

/* Exposed on window so the inline onerror handler of a preview image can
   reach the fallback routine (inline handlers resolve against window). */
if (typeof window !== 'undefined') {
    window.MarkdownRenderer = MarkdownRenderer;
}