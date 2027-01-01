/* =========================================================================
   GitHub profile loader

   One username in, one patch out. Nothing in here touches the DOM or the
   builder's `state` - it only talks to GitHub's public API and returns a
   plain object describing which existing builder fields should hold which
   real value. builder.js applies that patch through the normal render
   pipeline, so an auto-filled field is indistinguishable from a typed one.

   Ground rules:
   - Only real `api.github.com` data. A field GitHub reports as null/empty
     becomes an empty string, never a guess.
   - A field GitHub has no source for is left exactly as the user wrote it.
   - Repositories are fetched separately and are allowed to fail without
     taking the profile down with them.
   ========================================================================= */
const GitHubProfile = (function () {
    'use strict';

    const API_ROOT = 'https://api.github.com';
    const REQUEST_TIMEOUT = 15000;
    /* GitHub allows 39 characters, alphanumeric and inner hyphens only. */
    const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

    const MESSAGE = {
        loading: 'Loading GitHub profile...',
        success: 'GitHub profile loaded successfully.',
        empty: 'Enter a GitHub username first.',
        invalid: 'That is not a valid GitHub username.',
        not_found: 'GitHub user not found.',
        rate_limited: 'GitHub API rate limit reached. Please try again in a few minutes.',
        api: 'Unable to load GitHub profile. Please try again.',
        network: 'Unable to load GitHub profile. Please try again.',
        repos: 'Profile loaded, but repository data could not be fetched.',
    };

    function fail(code, message) {
        const err = new Error(message || MESSAGE[code] || MESSAGE.api);
        err.code = code;
        return err;
    }

    /* Same normalisation the README renderer applies, so the loader and the
       widget URLs can never disagree about whose profile this is. */
    function cleanUsername(value) {
        let v = String(value === null || value === undefined ? '' : value).trim();
        if (!v) return '';
        const m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)/i.exec(v);
        if (m) v = m[1];
        v = v.replace(/^@+/, '').trim();
        return v;
    }

    function validate(value) {
        const username = cleanUsername(value);
        if (!username) return { ok: false, code: 'empty', username: '' };
        if (!USERNAME_RE.test(username)) return { ok: false, code: 'invalid', username };
        return { ok: true, code: '', username };
    }

    function text(value) {
        return typeof value === 'string' ? value.trim() : '';
    }

    /* `blog` arrives as either a bare domain or a full URL. The Portfolio
       input is type=url and validate() demands http(s), so normalise here
       rather than letting "example.com" fail validation after the load. */
    function normalizeUrl(value) {
        const v = text(value);
        if (!v) return '';
        if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return v;
        return 'https://' + v.replace(/^\/+/, '');
    }

    function parseJson(res) {
        if (!res || typeof res.json !== 'function') {
            return Promise.resolve(res && typeof res === 'object' ? res : null);
        }
        try {
            return Promise.resolve(res.json()).catch(() => null);
        } catch (e) {
            return Promise.resolve(null);
        }
    }

    async function request(url) {
        const doFetch = typeof fetch === 'function' ? fetch
            : (typeof window !== 'undefined' && typeof window.fetch === 'function')
                ? window.fetch.bind(window) : null;
        if (!doFetch) throw fail('network');

        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller
            ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
            : null;

        let res;
        try {
            res = await doFetch(url, {
                headers: { Accept: 'application/vnd.github+json' },
                signal: controller ? controller.signal : undefined,
            });
        } catch (e) {
            throw fail('network');
        } finally {
            if (timer) clearTimeout(timer);
        }

        if (!res || typeof res.status !== 'number') throw fail('network');
        if (res.status === 404) throw fail('not_found');
        if (res.status === 403 || res.status === 429) throw fail('rate_limited');
        if (res.ok === false || res.status >= 400) throw fail('api');

        const data = await parseJson(res);
        if (!data || typeof data !== 'object') throw fail('api');
        return data;
    }

    function fetchProfile(username) {
        return request(API_ROOT + '/users/' + encodeURIComponent(username));
    }

    function fetchRepos(username) {
        return request(API_ROOT + '/users/' + encodeURIComponent(username) +
            '/repos?per_page=100&sort=updated');
    }

    /* Languages actually present in the user's repositories, most used
       first. builder.js intersects this with its tech catalog, so a
       language the builder cannot chip stays out instead of half-rendering. */
    function reposToLanguages(repos) {
        const counts = new Map();
        repos.forEach((r) => {
            const lang = r && text(r.language);
            if (!lang) return;
            counts.set(lang, (counts.get(lang) || 0) + 1);
        });
        return [...counts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map((entry) => entry[0]);
    }

    /* The single mapping from GitHub's payload onto existing builder fields.
       Fields with no GitHub source (title, about highlights, education,
       experience, achievements, themes) are deliberately
       absent so an auto-load never wipes what the user wrote. */
    function buildPatch(profile, repos) {
        const p = profile && typeof profile === 'object' ? profile : {};
        const hasRepos = Array.isArray(repos);

        return {
            profile: {
                github_username: text(p.login),
                name: text(p.name),
                location: text(p.location),
                current_work: text(p.company),
                portfolio: normalizeUrl(p.blog),
            },
            about: {
                bio: text(p.bio),
            },
            social_links: {
                github: normalizeUrl(p.html_url),
                twitter: p.twitter_username
                    ? 'https://twitter.com/' + text(p.twitter_username)
                    : '',
                portfolio: normalizeUrl(p.blog),
                email: text(p.email),
                /* GitHub has no source for these. Cleared rather than left
                   behind, so the README cannot end up advertising a link
                   that was never this user's. */
                linkedin: '',
                instagram: '',
                discord: '',
                leetcode: '',
                youtube: '',
            },
            github_settings: {
                show_stats: true,
                show_top_languages: true,
                show_streak: true,
                show_trophies: true,
                show_profile_views: true,
                show_contribution_graph: true,
            },
            avatar: text(p.avatar_url),
            languages: hasRepos ? reposToLanguages(repos) : [],
        };
    }

    async function load(value) {
        const check = validate(value);
        if (!check.ok) throw fail(check.code);

        const profile = await fetchProfile(check.username);

        let repos = null;
        let reposError = '';
        try {
            repos = await fetchRepos(check.username);
        } catch (e) {
            reposError = (e && e.message) || MESSAGE.repos;
        }

        return {
            username: check.username,
            profile,
            repos,
            reposError,
            patch: buildPatch(profile, repos),
        };
    }

    return {
        MESSAGE,
        cleanUsername,
        validate,
        buildPatch,
        reposToLanguages,
        fetchProfile,
        fetchRepos,
        load,
    };
})();

if (typeof window !== 'undefined') {
    window.GitHubProfile = GitHubProfile;
}
