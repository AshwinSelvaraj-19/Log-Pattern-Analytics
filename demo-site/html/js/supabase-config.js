/* ============================================================
   supabase-config.js - connection details for the Supabase project
   ------------------------------------------------------------
   The URL and the "anon" key below are meant to be visible: the
   anon key only has the permissions you grant it in the database
   (here: calling the two functions in supabase/sql/setup.sql),
   so it is safe to ship in the browser - that is how Supabase is
   meant to be used. Never put the service_role key in frontend code.

   No SDK and no npm packages: we talk to Supabase's REST API with
   the fetch() that every modern browser already has.
   ============================================================ */

const SupabaseConfig = (function () {
    'use strict';

    const url = 'https://bdaanksmwabqvbpoxmwr.supabase.co';
    const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJkYWFua3Ntd2FicXZicG94bXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1OTgyNzUsImV4cCI6MjEwODE3NDI3NX0.quCdsWDNcvtjkeqLjN_MhyThNs3k1u7PjiK6YcoTuww';

    function headers() {
        return {
            apikey: anonKey,
            Authorization: 'Bearer ' + anonKey,
            'Content-Type': 'application/json',
        };
    }

    /* Calls one of the database functions.
       Returns { ok, status, body, raw } - it never throws, so the
       page can show a friendly message instead of a stack trace. */
    async function rpc(name, params) {
        let response;
        try {
            response = await fetch(api.url + '/rest/v1/rpc/' + name, {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify(params || {}),
            });
        } catch (e) {
            return {
                ok: false,
                status: 0,
                body: null,
                raw: '',
                networkError: true,
                message: 'Could not reach the database. Check your internet connection.',
            };
        }

        const raw = await response.text();
        let body = null;
        if (raw) {
            try {
                body = JSON.parse(raw);
            } catch (e) {
                body = null;
            }
        }

        return {
            ok: response.ok,
            status: response.status,
            body: body,
            raw: raw,
            message: body && body.message ? body.message : '',
        };
    }

    const api = {
        url: url,
        anonKey: anonKey,
        headers: headers,
        rpc: rpc,
    };

    return api;
})();
