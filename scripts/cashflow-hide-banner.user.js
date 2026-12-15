
// ==UserScript==
// @name         CashFlow - Hide Google Apps Script Banner
// @namespace    CashFlow
// @version      1.0.1
// @description  Automatically hide Google Apps Script warning banner
// @match        https://script.google.com/macros/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/cashflow-hide-banner.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/cashflow-hide-banner.user.js
// ==/UserScript==

(function () {
    'use strict';

    const bannerText =
        'This application was created by a Google Apps Script user';

    function hideBanner() {
        document.querySelectorAll('.warning-bar').forEach(element => {
            if (element.innerText.includes(bannerText)) {
                element.style.setProperty('display', 'none', 'important');
            }
        });
    }

    // Monitor dynamically loaded elements
    const observer = new MutationObserver(hideBanner);

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });

    hideBanner();

})();
