/* ============================================================
   auth-guard.js — protects the builder and wires the logout button
   ------------------------------------------------------------
   Loaded on the pages that need an account. It does three small
   things:
     1. sends a signed-out visitor to the login page (index.html)
     2. shows who is signed in (optional, #auth-user)
     3. logs out and returns to the login page (optional, #logout-btn)
   ============================================================ */

(function () {
    'use strict';

    /* 1. Guard: no session, no builder. */
    if (!Auth.requireAuth()) return;

    /* 2. Show the signed-in email next to the logout button. */
    var userLabel = document.getElementById('auth-user');
    var user = Auth.currentUser();
    if (userLabel && user) {
        userLabel.textContent = user.email;
        userLabel.hidden = false;
    }

    /* 3. Logout. */
    var logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function () {
            Auth.logout();
            window.location.href = 'index.html';
        });
    }
})();
