/* ============================================================
   ReadmeLayout — layout customization system
   ------------------------------------------------------------
   One config drives every consumer:

     1. the Layout Customization editor (this file)
     2. the live preview (readme-render.js)
     3. the exported README.md (backend/services/readme_generator.py)

   The layout lives in the builder's save blob as `state.layout`,
   rides along in the generate payload as `readme_layout`, and is
   the ONLY thing this system controls - no colours, no fonts,
   no badge or card styling.

   Shape:
     {
       alignment: 'centered' | 'left',
       preset:    'single' | 'two' | 'stats' | 'portfolio' | 'custom' | '',
       rows: [ [ { id: 'github-stats', width: 'half' }, ... ], ... ]
     }

   Rows are explicit so the editor can move a section between them;
   the renderer skips rows whose sections have no content, so an
   arrangement never leaves an empty gap in the README.
   ============================================================ */

/* Every README section the renderer can produce, in the default
   reading order. `type` drives the editor copy: widgets are single
   service images (GitHub Stats, Top Languages...), blocks are
   headings plus card tables (Projects, Experience...). The hero
   banner and the footer are pinned outside the layout. */
const README_LAYOUT_SECTIONS = [
    { id: 'profile', label: 'Profile / Header', type: 'block' },
    { id: 'social-links', label: 'Social Links', type: 'block' },
    { id: 'about', label: 'About Me', type: 'block' },
    { id: 'skills', label: 'Skills', type: 'block' },
    { id: 'github-stats', label: 'GitHub Stats', type: 'widget' },
    { id: 'top-languages', label: 'Top Languages', type: 'widget' },
    { id: 'contribution-streak', label: 'Contribution Stats', type: 'widget' },
    { id: 'contribution-graph', label: 'Contribution Graph', type: 'widget' },
    { id: 'github-trophies', label: 'GitHub Trophies', type: 'widget' },
    { id: 'profile-views', label: 'Profile Views', type: 'widget' },
    { id: 'projects', label: 'Projects', type: 'block' },
    { id: 'experience', label: 'Experience', type: 'block' },
    { id: 'education', label: 'Education', type: 'block' },
    { id: 'achievements', label: 'Achievements', type: 'block' },
];

/* Width of one section inside its row.
   - auto:  the card's natural size (no width attribute) - what
            GitHub shows for a bare service image.
   - full:  the whole row (width="100%").
   - half:  49% of the row - two halves are the classic
            [ Stats ][ Languages ] pair, 98% plus the whitespace
            between them never overflows.
   - third: ~32.6% of the row - three thirds share one row.
   A row whose widths add up to more than the row scales its
   members down proportionally instead of overflowing. Widths
   always apply to widget images; heading/card sections are sized
   by their content on GitHub (that is the platform's nature), so
   their width attribute only constrains narrow content. */
const README_LAYOUT_WIDTHS = [
    { id: 'auto', label: 'Auto' },
    { id: 'full', label: 'Full' },
    { id: 'half', label: 'Half' },
    { id: 'third', label: 'Third' },
];

/* The arrangement the generator ships with, matching the reading
   order the builder has always produced: the stats pair together,
   the other widgets keep their own rows. */
const README_LAYOUT_DEFAULT_ROWS = [
    [{ id: 'profile', width: 'full' }],
    [{ id: 'social-links', width: 'full' }],
    [{ id: 'about', width: 'full' }],
    [{ id: 'skills', width: 'full' }],
    [{ id: 'github-stats', width: 'half' }, { id: 'top-languages', width: 'half' }],
    [{ id: 'contribution-streak', width: 'auto' }],
    [{ id: 'github-trophies', width: 'auto' }],
    [{ id: 'profile-views', width: 'auto' }],
    [{ id: 'contribution-graph', width: 'full' }],
    [{ id: 'projects', width: 'full' }],
    [{ id: 'education', width: 'full' }],
    [{ id: 'experience', width: 'full' }],
    [{ id: 'achievements', width: 'full' }],
];

/* Presets only ever change `rows` (and the label) - never colours,
   fonts or content. `custom` is the editor itself: any manual drag
   or width change marks the layout custom. */
const README_LAYOUT_PRESETS = {
    single: {
        label: 'Single Column',
        rows: README_LAYOUT_DEFAULT_ROWS.map((row) =>
            row.map((it) => ({ id: it.id, width: 'full' }))),
    },
    two: {
        label: 'Two Column',
        rows: [
            [{ id: 'profile', width: 'full' }],
            [{ id: 'social-links', width: 'full' }],
            [{ id: 'about', width: 'half' }, { id: 'skills', width: 'half' }],
            [{ id: 'github-stats', width: 'half' }, { id: 'top-languages', width: 'half' }],
            [{ id: 'contribution-streak', width: 'half' }, { id: 'contribution-graph', width: 'half' }],
            [{ id: 'github-trophies', width: 'half' }, { id: 'profile-views', width: 'half' }],
            [{ id: 'projects', width: 'half' }, { id: 'experience', width: 'half' }],
            [{ id: 'education', width: 'half' }, { id: 'achievements', width: 'half' }],
        ],
    },
    stats: {
        label: 'Stats Focused',
        rows: [
            [{ id: 'profile', width: 'full' }],
            [{ id: 'github-stats', width: 'half' }, { id: 'top-languages', width: 'half' }],
            [{ id: 'contribution-graph', width: 'full' }],
            [{ id: 'github-trophies', width: 'auto' }],
            [{ id: 'social-links', width: 'full' }],
            [{ id: 'about', width: 'full' }],
            [{ id: 'skills', width: 'full' }],
            [{ id: 'contribution-streak', width: 'auto' }],
            [{ id: 'projects', width: 'full' }],
            [{ id: 'experience', width: 'full' }],
            [{ id: 'education', width: 'full' }],
            [{ id: 'achievements', width: 'full' }],
            [{ id: 'profile-views', width: 'auto' }],
        ],
    },
    portfolio: {
        label: 'Portfolio',
        rows: [
            [{ id: 'profile', width: 'full' }],
            [{ id: 'skills', width: 'full' }],
            [{ id: 'projects', width: 'full' }],
            [{ id: 'github-stats', width: 'half' }, { id: 'top-languages', width: 'half' }],
            [{ id: 'contribution-graph', width: 'full' }],
            [{ id: 'contribution-streak', width: 'auto' }],
            [{ id: 'social-links', width: 'full' }],
            [{ id: 'about', width: 'full' }],
            [{ id: 'github-trophies', width: 'auto' }],
            [{ id: 'experience', width: 'full' }],
            [{ id: 'education', width: 'full' }],
            [{ id: 'achievements', width: 'full' }],
            [{ id: 'profile-views', width: 'auto' }],
        ],
    },
};

const ReadmeLayout = (function () {

    const SECTION_MAP = {};
    README_LAYOUT_SECTIONS.forEach((s) => { SECTION_MAP[s.id] = s; });

    const WIDTH_MAP = {};
    README_LAYOUT_WIDTHS.forEach((w) => { WIDTH_MAP[w.id] = w; });

    /* Validate a stored or incoming spec. Unknown section ids, duplicate
       sections and unknown widths are dropped rather than rejected, and
       sections missing from an older save are appended so every section
       stays reachable. Never throws. */
    function normalize(spec) {
        const alignment = spec && spec.alignment === 'left' ? 'left' : 'centered';
        const preset = spec && typeof spec.preset === 'string' ? spec.preset : '';
        let rows = spec && Array.isArray(spec.rows) ? spec.rows : README_LAYOUT_DEFAULT_ROWS;
        const seen = {};
        const out = [];
        rows.forEach((row) => {
            if (!Array.isArray(row)) return;
            const items = [];
            row.forEach((it) => {
                const id = it && typeof it === 'object' ? it.id : null;
                if (!id || !SECTION_MAP[id] || seen[id]) return;
                seen[id] = true;
                items.push({ id: id, width: WIDTH_MAP[it.width] ? it.width : 'full' });
            });
            if (items.length) out.push(items);
        });
        README_LAYOUT_SECTIONS.forEach((s) => {
            if (!seen[s.id]) out.push([{ id: s.id, width: 'full' }]);
        });
        return { alignment: alignment, preset: preset, rows: out };
    }

    /* Deep copy of a preset's rows, so editing a preset-built layout never
       mutates the shared preset definition. */
    function presetRows(id) {
        const preset = README_LAYOUT_PRESETS[id];
        if (!preset) return normalize(null).rows;
        return preset.rows.map((row) => row.map((it) => ({ id: it.id, width: it.width })));
    }

    function defaults() {
        return { alignment: 'centered', preset: '', rows: presetRows('default') };
    }

    return {
        SECTIONS: README_LAYOUT_SECTIONS,
        WIDTHS: README_LAYOUT_WIDTHS,
        PRESETS: README_LAYOUT_PRESETS,
        DEFAULT_ROWS: README_LAYOUT_DEFAULT_ROWS,
        SECTION_MAP: SECTION_MAP,
        WIDTH_MAP: WIDTH_MAP,
        normalize: normalize,
        presetRows: presetRows,
        defaults: defaults,
    };
})();

if (typeof window !== 'undefined') {
    window.ReadmeLayout = ReadmeLayout;
}

/* ============================================================
   ReadmeLayoutEditor — the drag-and-drop UI
   ------------------------------------------------------------
   Mounted by builder.js into #layout-editor-mount with:

     ReadmeLayoutEditor.mount(el, {
         get:  () => state.layout,        // current spec (or null)
         set:  (spec) => { ... }          // called after every edit
     })

   `set` receives a complete spec; the host normalizes, persists
   and flushes the live preview synchronously, so every drag or
   width change is visible immediately. The editor re-renders
   itself from `get()` after each edit, so the host stays the
   single source of truth for the layout.
   ============================================================ */

const ReadmeLayoutEditor = (function () {

    function escapeHtml(text) {
        if (!text) return '';
        return String(text)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    const GRIP_SVG =
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
        '<circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/>' +
        '<circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/>' +
        '<circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>';

    let root = null;
    let api = null;
    /* Live drag state. `src` is the chip being dragged; `target` is
       where it would land (a chip before/after position, a row's
       append zone, or a gap that opens a brand-new row). */
    let dragSrc = null;
    let dropTarget = null;

    function current() {
        return ReadmeLayout.normalize(api.get());
    }

    function commit(spec) {
        api.set(spec);
        render();
    }

    /* One manual edit marks the whole layout custom; the preset row
       is only highlighted while the rows still match it. A no-op
       edit (arrows at the edge of the layout, a lone chip dropped
       on its own row) never flips the preset or re-renders. */
    function edit(fn) {
        const spec = current();
        const before = JSON.stringify(spec.rows);
        fn(spec.rows);
        if (JSON.stringify(spec.rows) === before) return;
        spec.preset = 'custom';
        commit(spec);
    }

    /* ---------- row/chip mutations ---------- */

    /* Removes a chip and, when it was the row's last chip, the row
       itself. Returns the chip object so callers can reinsert it by
       reference (row objects stay valid across the splice). */
    function extract(rows, r, i) {
        const chip = rows[r].splice(i, 1)[0];
        if (!rows[r].length) rows.splice(r, 1);
        return chip;
    }

    /* ---------- markup ---------- */

    function chipHtml(it, r, i, section) {
        const widths = ReadmeLayout.WIDTHS.map((w) =>
            '<option value="' + w.id + '"' + (w.id === it.width ? ' selected' : '') +
            '>' + escapeHtml(w.label) + '</option>').join('');
        const btn = (act, label) =>
            '<button type="button" class="rl-btn" data-act="' + act + '" ' +
            'data-r="' + r + '" data-i="' + i + '" title="' + label + '" ' +
            'aria-label="' + label + '">' + actChar(act) + '</button>';
        return '<div class="rl-chip' + (section.type === 'widget' ? ' is-widget' : '') +
            '" draggable="true" data-r="' + r + '" data-i="' + i + '">' +
            '<span class="rl-grip">' + GRIP_SVG + '</span>' +
            '<span class="rl-chip-name">' + escapeHtml(section.label) + '</span>' +
            '<select class="rl-width" data-r="' + r + '" data-i="' + i + '" ' +
            'aria-label="Width for ' + escapeHtml(section.label) + '">' + widths + '</select>' +
            '<span class="rl-btns">' +
            btn('left', 'Move left') + btn('right', 'Move right') +
            btn('up', 'Move up') + btn('down', 'Move down') +
            '</span></div>';
    }

    function actChar(act) {
        return { left: '\u2190', right: '\u2192', up: '\u2191', down: '\u2193' }[act] || '';
    }

    function rowHtml(row, r, total) {
        const chips = row.map((it, i) => {
            const section = ReadmeLayout.SECTION_MAP[it.id];
            return section ? chipHtml(it, r, i, section) : '';
        }).join('');
        const merge = total > 1 && r > 0
            ? '<button type="button" class="rl-merge" data-act="merge" data-r="' + r +
                '" title="Merge this row into the previous one" aria-label="Merge row">' +
                '\u00d7</button>'
            : '';
        return '<div class="rl-row" data-row="' + r + '">' +
            '<div class="rl-row-head"><span>Row ' + (r + 1) + '</span>' + merge + '</div>' +
            '<div class="rl-chips" data-row="' + r + '">' + chips + '</div></div>';
    }

    function toolbarHtml(spec) {
        const presets = Object.keys(ReadmeLayout.PRESETS).map((id) =>
            '<button type="button" class="rl-preset' +
            (spec.preset === id ? ' is-active' : '') + '" data-preset="' + id + '">' +
            escapeHtml(ReadmeLayout.PRESETS[id].label) + '</button>').join('') +
            '<button type="button" class="rl-preset' +
            (spec.preset === 'custom' || spec.preset === '' ? ' is-active' : '') +
            '" data-preset="custom">Custom Layout</button>';
        const align = ['centered', 'left'].map((a) =>
            '<button type="button" class="rl-align' +
            (spec.alignment === a ? ' is-active' : '') + '" data-align="' + a + '">' +
            (a === 'centered' ? 'Centered' : 'Left') + '</button>').join('');
        return '<div class="rl-toolbar">' +
            '<div class="rl-group"><span class="rl-label">Presets</span>' +
            '<div class="rl-buttons">' + presets + '</div></div>' +
            '<div class="rl-group"><span class="rl-label">Alignment</span>' +
            '<div class="rl-buttons">' + align + '</div></div>' +
            '</div>';
    }

    function render() {
        if (!root) return;
        const spec = current();
        root.innerHTML =
            '<div class="rl-editor">' + toolbarHtml(spec) +
            '<div class="rl-hint">Drag a section to rearrange, use the arrows to move it, ' +
            'and pick a width to build rows.</div>' +
            '<div class="rl-rows">' +
            spec.rows.map((row, r) => rowHtml(row, r, spec.rows.length)).join('') +
            '<div class="rl-gap" hidden></div>' +
            '</div></div>';
    }

    /* ---------- drag and drop ---------- */

    function clearDropMarks() {
        if (!root) return;
        root.querySelectorAll('.is-drop-before, .is-drop-after, .is-dragging')
            .forEach((el) => el.classList.remove('is-drop-before', 'is-drop-after', 'is-dragging'));
        const gap = root.querySelector('.rl-gap');
        if (gap) gap.hidden = true;
        dropTarget = null;
    }

    function showGap(index) {
        const rowsEl = root.querySelector('.rl-rows');
        const gap = root.querySelector('.rl-gap');
        const rowEls = rowsEl.querySelectorAll('.rl-row');
        if (!gap) return;
        let top;
        if (index < rowEls.length) top = rowEls[index].offsetTop - 6;
        else top = rowEls[rowEls.length - 1].offsetTop + rowEls[rowEls.length - 1].offsetHeight - 6;
        gap.style.top = top + 'px';
        gap.hidden = false;
    }

    function onDragStart(e) {
        const chip = e.target.closest ? e.target.closest('.rl-chip') : null;
        if (!chip) return;
        dragSrc = { r: Number(chip.dataset.r), i: Number(chip.dataset.i) };
        chip.classList.add('is-dragging');
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', dragSrc.r + ':' + dragSrc.i);
        }
    }

    function onDragOver(e) {
        if (!dragSrc) return;
        const rowsEl = root.querySelector('.rl-rows');
        if (!rowsEl) return;
        const chip = e.target.closest ? e.target.closest('.rl-chip') : null;
        if (chip) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            root.querySelectorAll('.is-drop-before, .is-drop-after')
                .forEach((el) => el.classList.remove('is-drop-before', 'is-drop-after'));
            const gap = root.querySelector('.rl-gap');
            if (gap) gap.hidden = true;
            const rect = chip.getBoundingClientRect();
            const before = e.clientX < rect.left + rect.width / 2;
            chip.classList.add(before ? 'is-drop-before' : 'is-drop-after');
            dropTarget = {
                type: 'chip',
                r: Number(chip.dataset.r),
                i: Number(chip.dataset.i),
                before: before,
            };
            return;
        }
        if (!rowsEl.contains(e.target)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        root.querySelectorAll('.is-drop-before, .is-drop-after')
            .forEach((el) => el.classList.remove('is-drop-before', 'is-drop-after'));
        const rowEls = Array.prototype.slice.call(rowsEl.querySelectorAll('.rl-row'));
        if (!rowEls.length) { dropTarget = null; return; }
        const y = e.clientY;
        for (let k = 0; k < rowEls.length; k += 1) {
            const rr = rowEls[k].getBoundingClientRect();
            if (y < rr.top + 8) {
                dropTarget = { type: 'gap', index: k };
                showGap(k);
                return;
            }
            if (y > rr.bottom - 8) {
                dropTarget = { type: 'gap', index: k + 1 };
                showGap(k + 1);
                return;
            }
            dropTarget = { type: 'row', row: Number(rowEls[k].dataset.row) };
            const gap = root.querySelector('.rl-gap');
            if (gap) gap.hidden = true;
            return;
        }
    }

    function onDrop(e) {
        if (!dragSrc) return;
        e.preventDefault();
        const target = dropTarget;
        const src = dragSrc;
        clearDropMarks();
        dragSrc = null;
        if (!target) return;
        if (target.type === 'chip' &&
            target.r === src.r && target.i === src.i) return;

        edit((rows) => {
            if (!rows[src.r] || !rows[src.r][src.i]) return;
            if (target.type === 'chip') {
                const targetRow = rows[target.r];
                if (!targetRow || !targetRow[target.i]) return;
                const targetChip = targetRow[target.i];
                const chip = extract(rows, src.r, src.i);
                const at = targetRow.indexOf(targetChip);
                if (at === -1) return;
                targetRow.splice(target.before ? at : at + 1, 0, chip);
                return;
            }
            if (target.type === 'row') {
                /* Dropping a lone chip back onto its own row is a no-op;
                   extracting it would detach the row object. */
                if (target.row === src.r && rows[src.r].length === 1) return;
                const targetRow = rows[target.row];
                if (!targetRow) return;
                const chip = extract(rows, src.r, src.i);
                targetRow.push(chip);
                return;
            }
            /* Gap: the chip opens a brand-new row at that position.
               The row AFTER the gap is captured by reference so the
               index survives the source row's removal. A gap directly
               above a lone source row is also a no-op. */
            const after = rows[target.index] || null;
            if (after && after === rows[src.r] && rows[src.r].length === 1) return;
            const chip = extract(rows, src.r, src.i);
            if (after) {
                const at = rows.indexOf(after);
                rows.splice(at === -1 ? rows.length : at, 0, [chip]);
            } else {
                rows.push([chip]);
            }
        });
    }

    function onDragEnd() {
        dragSrc = null;
        clearDropMarks();
    }

    /* ---------- button / select edits ---------- */

    function applyMove(act, r, i) {
        edit((rows) => {
            if (!rows[r] || !rows[r][i]) return;
            if (act === 'left' || act === 'right') {
                const row = rows[r];
                const j = i + (act === 'left' ? -1 : 1);
                if (j < 0 || j >= row.length) return;
                const chip = row.splice(i, 1)[0];
                row.splice(j, 0, chip);
                return;
            }
            if (act === 'up') {
                if (r === 0) return;
                const chip = extract(rows, r, i);
                rows[r - 1].push(chip);
                return;
            }
            if (act === 'down') {
                const wasAlone = rows[r].length === 1;
                const chip = extract(rows, r, i);
                const at = wasAlone ? r : r + 1;
                if (at >= rows.length) rows.push([chip]);
                else rows[at].unshift(chip);
            }
        });
    }

    function bindEvents() {
        root.addEventListener('click', (e) => {
            const presetBtn = e.target.closest('.rl-preset');
            if (presetBtn) {
                const id = presetBtn.dataset.preset;
                const spec = current();
                if (id === 'custom') {
                    spec.preset = 'custom';
                } else {
                    spec.rows = ReadmeLayout.presetRows(id);
                    spec.preset = id;
                }
                commit(spec);
                return;
            }
            const alignBtn = e.target.closest('.rl-align');
            if (alignBtn) {
                const spec = current();
                spec.alignment = alignBtn.dataset.align;
                commit(spec);
                return;
            }
            const btn = e.target.closest('.rl-btn, .rl-merge');
            if (!btn) return;
            const r = Number(btn.dataset.r);
            if (btn.dataset.act === 'merge') {
                edit((rows) => {
                    if (r <= 0 || !rows[r]) return;
                    const merged = rows[r - 1].concat(rows[r]);
                    rows.splice(r - 1, 2, merged);
                });
                return;
            }
            applyMove(btn.dataset.act, r, Number(btn.dataset.i));
        });

        root.addEventListener('change', (e) => {
            const sel = e.target.closest('.rl-width');
            if (!sel) return;
            const r = Number(sel.dataset.r);
            const i = Number(sel.dataset.i);
            edit((rows) => {
                if (!rows[r] || !rows[r][i]) return;
                rows[r][i].width = ReadmeLayout.WIDTH_MAP[sel.value] ? sel.value : 'full';
            });
        });

        root.addEventListener('dragstart', onDragStart);
        root.addEventListener('dragover', onDragOver);
        root.addEventListener('drop', onDrop);
        root.addEventListener('dragend', onDragEnd);
    }

    function mount(el, hostApi) {
        if (!el || !hostApi) return;
        root = el;
        api = hostApi;
        bindEvents();
        render();
    }

    return { mount: mount, render: render };
})();

if (typeof window !== 'undefined') {
    window.ReadmeLayoutEditor = ReadmeLayoutEditor;
}
