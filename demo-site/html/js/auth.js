/* ============================================================
   auth.js - login / registration backed by Supabase
   ------------------------------------------------------------
   The account list lives in the Supabase `public.users` table.
   The browser talks to two small database functions:

     register_user(email, password)  -> creates the account
     login_user(email, password)     -> checks the password, returns the id

   The password is hashed with bcrypt inside the database, so a
   readable password is never stored and never sent back to the
   browser. The functions live in supabase/sql/setup.sql.

   Only the signed-in session is kept in localStorage, because the
   browser needs it to know who is signed in on each page load.
   ============================================================ */

const Auth = (function () {
    'use strict';

    const SESSION_KEY = 'readme_generator_session';
    /* Older build stored a whole account list in the browser.
       It is not used any more, so clear it out once. */
    const LEGACY_USERS_KEY = 'readme_generator_users';

    /* ---------- session storage ---------- */

    function readSession() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return null;
            const session = JSON.parse(raw);
            return session && session.email ? session : null;
        } catch (e) {
            return null;
        }
    }

    function writeSession(session) {
        try {
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
            return true;
        } catch (e) {
            return false;
        }
    }

    function clearLegacyAccounts() {
        try {
            localStorage.removeItem(LEGACY_USERS_KEY);
        } catch (e) { /* nothing stored */ }
    }

    /* ---------- helpers ---------- */

    function normalizeEmail(email) {
        return String(email || '').trim().toLowerCase();
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
    }

    /* Turns a database response into a sentence we can show the user. */
    function describeError(result) {
        /* The functions are missing: setup.sql has not been run yet. */
        if (result.status === 404 || (result.body && result.body.code === 'PGRST202')) {
            return 'The database is not set up yet. Open your Supabase project, go to SQL Editor, run the SQL in supabase/sql/setup.sql, then try again.';
        }
        /* The email is already taken (unique constraint). */
        if (result.body && (result.body.code === '23505' || /already exists/i.test(result.message || ''))) {
            return 'An account with this email already exists.';
        }
        if (result.networkError) {
            return result.message || 'Could not reach the database. Please try again.';
        }
        if (result.message) return result.message;
        return 'Something went wrong. Please try again.';
    }

    /* ---------- public API ---------- */

    /* Creates an account in the database. Returns { ok, error }. */
    async function register(email, password, confirmPassword) {
        const mail = String(email || '').trim();
        const pass = String(password || '');

        if (!mail || !pass) {
            return { ok: false, error: 'All fields are required.' };
        }
        if (!isValidEmail(mail)) {
            return { ok: false, error: 'Please enter a valid email address.' };
        }
        if (pass.length < 6) {
            return { ok: false, error: 'Password must be at least 6 characters long.' };
        }
        if (pass !== String(confirmPassword || '')) {
            return { ok: false, error: 'Passwords do not match.' };
        }

        const result = await SupabaseConfig.rpc('register_user', {
            p_email: mail,
            p_password: pass,
        });

        if (!result.ok) {
            return { ok: false, error: describeError(result) };
        }

        const rows = Array.isArray(result.body) ? result.body : [];
        if (!rows.length) {
            return { ok: false, error: 'Could not create the account. Please try again.' };
        }

        return { ok: true, id: rows[0].user_id, email: rows[0].user_email };
    }

    /* Checks the email/password pair. Returns { ok, error, email }. */
    async function login(email, password) {
        const mail = normalizeEmail(email);
        const pass = String(password || '');

        if (!mail || !pass) {
            return { ok: false, error: 'Email and password are required.' };
        }

        const result = await SupabaseConfig.rpc('login_user', {
            p_email: mail,
            p_password: pass,
        });

        if (!result.ok) {
            return { ok: false, error: describeError(result) };
        }

        /* No row back means the email and password do not go together.
           The same message is used either way so the page does not reveal
           which emails have an account. */
        const rows = Array.isArray(result.body) ? result.body : [];
        if (!rows.length) {
            return { ok: false, error: 'Incorrect email or password. Please try again.' };
        }

        const session = {
            id: rows[0].user_id,
            email: rows[0].user_email,
            signedInAt: Date.now(),
        };
        if (!writeSession(session)) {
            return { ok: false, error: 'Could not start the session in this browser.' };
        }

        return { ok: true, email: session.email };
    }

    function currentUser() {
        return readSession();
    }

    function isSignedIn() {
        return !!readSession();
    }

    function logout() {
        try {
            localStorage.removeItem(SESSION_KEY);
        } catch (e) { /* nothing to clear */ }
    }

    /* Sends a signed-out visitor to the login page. Called by every
       page that needs an account. The login page is index.html, so
       it is the first screen of the application. */
    function requireAuth() {
        if (isSignedIn()) return true;
        window.location.replace('index.html');
        return false;
    }

    clearLegacyAccounts();

    return {
        register: register,
        login: login,
        logout: logout,
        currentUser: currentUser,
        isSignedIn: isSignedIn,
        requireAuth: requireAuth,
        isValidEmail: isValidEmail,
    };
})();
