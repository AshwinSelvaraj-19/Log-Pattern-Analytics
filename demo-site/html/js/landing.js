(function () {
    'use strict';

    var ctaBtn = document.getElementById('cta-btn');
    if (!ctaBtn) return;

    /* The builder is behind the login. A signed-out visitor is sent to the
       login page first; a signed-in one goes straight to the builder. */
    var signedIn = typeof Auth !== 'undefined' && Auth.isSignedIn();

    var ctaLabel = document.getElementById('cta-label');
    if (ctaLabel) {
        ctaLabel.textContent = signedIn ? 'Open Builder' : 'Create README';
    }

    ctaBtn.addEventListener('click', function (e) {
        e.preventDefault();
        window.location.href = signedIn ? 'builder.html' : 'index.html';
    });
})();
