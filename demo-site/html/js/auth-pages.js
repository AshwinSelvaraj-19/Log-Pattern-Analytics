/* ============================================================
   auth-pages.js — wiring for index.html (login) and register.html
   ------------------------------------------------------------
   Both pages share the same file: each one looks for its own form
   id and behaves accordingly. All the account logic lives in
   auth.js; this file only handles the form and the messages.
   ============================================================ */

(function () {
    'use strict';

    var messageBox = document.getElementById('auth-message');
    var messageText = document.getElementById('auth-message-text');

    function showMessage(text, type) {
        if (!messageBox || !messageText) return;
        messageText.textContent = text;
        messageBox.classList.remove('error', 'success');
        messageBox.classList.add('show', type || 'error');
    }

    function clearMessage() {
        if (!messageBox) return;
        messageBox.classList.remove('show', 'error', 'success');
        if (messageText) messageText.textContent = '';
    }

    function markInvalid(input, invalid) {
        if (input) input.classList.toggle('invalid', !!invalid);
    }

    /* Any edit clears the previous error and the red outline. */
    function clearOnInput(form) {
        form.querySelectorAll('input').forEach(function (input) {
            input.addEventListener('input', function () {
                markInvalid(input, false);
                clearMessage();
            });
        });
    }

    /* The login page always stays on index.html, even when a session
       already exists. The user logs in again from here or opens the
       builder from this page. */

    /* ---------- Login ---------- */
    var loginForm = document.getElementById('login-form');
    if (loginForm) {
        clearOnInput(loginForm);

        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            clearMessage();

            var emailInput = document.getElementById('email');
            var passwordInput = document.getElementById('password');
            var email = emailInput ? emailInput.value : '';
            var password = passwordInput ? passwordInput.value : '';

            if (!email || !password) {
                markInvalid(!email ? emailInput : null, true);
                markInvalid(!password ? passwordInput : null, true);
                showMessage('Email and password are required.', 'error');
                return;
            }

            var button = document.getElementById('login-btn');
            if (button) button.disabled = true;

            Auth.login(email, password).then(function (result) {
                if (button) button.disabled = false;

                if (!result.ok) {
                    showMessage(result.error, 'error');
                    markInvalid(passwordInput, true);
                    return;
                }

                showMessage('Logged in. Opening the builder...', 'success');
                window.location.href = 'builder.html';
            }).catch(function (err) {
                if (button) button.disabled = false;
                showMessage('Login failed: ' + (err && err.message ? err.message : 'unknown error'), 'error');
            });
        });
    }

    /* ---------- Registration ---------- */
    var registerForm = document.getElementById('register-form');
    if (registerForm) {
        clearOnInput(registerForm);

        registerForm.addEventListener('submit', function (e) {
            e.preventDefault();
            clearMessage();

            var emailInput = document.getElementById('email');
            var passwordInput = document.getElementById('password');
            var confirmInput = document.getElementById('confirm-password');
            var email = emailInput ? emailInput.value : '';
            var password = passwordInput ? passwordInput.value : '';
            var confirm = confirmInput ? confirmInput.value : '';

            /* The three checks are done here as well so the exact field at
               fault is outlined, and Auth.register repeats them to stay
               correct even if it is called from somewhere else. */
            if (!email || !password || !confirm) {
                markInvalid(!email ? emailInput : null, true);
                markInvalid(!password ? passwordInput : null, true);
                markInvalid(!confirm ? confirmInput : null, true);
                showMessage('All fields are required.', 'error');
                return;
            }

            if (!Auth.isValidEmail(email)) {
                markInvalid(emailInput, true);
                showMessage('Please enter a valid email address.', 'error');
                return;
            }

            if (password !== confirm) {
                markInvalid(confirmInput, true);
                showMessage('Passwords do not match.', 'error');
                return;
            }

            var button = document.getElementById('register-btn');
            if (button) button.disabled = true;

            Auth.register(email, password, confirm).then(function (result) {
                if (button) button.disabled = false;

                if (!result.ok) {
                    showMessage(result.error, 'error');
                    if (/email already exists/i.test(result.error)) markInvalid(emailInput, true);
                    if (/do not match/i.test(result.error)) markInvalid(confirmInput, true);
                    return;
                }

                showMessage('Account created. Redirecting to login...', 'success');
                window.setTimeout(function () {
                    window.location.href = 'index.html';
                }, 900);
            }).catch(function (err) {
                if (button) button.disabled = false;
                showMessage('Registration failed: ' + (err && err.message ? err.message : 'unknown error'), 'error');
            });
        });
    }
})();
