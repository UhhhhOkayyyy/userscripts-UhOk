// ==UserScript==
// @name         Facebook Emoji + Sticker Preloader
// @namespace    http://tampermonkey.net/
// @version      1.1.1
// @description  Auto open emoji & sticker panels once to preload icons on Facebook Web
// @author       Nathan
// @match        https://www.facebook.com/*
// @match        https://www.messenger.com/*
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/facebook-emoji-sticker-preloader.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/facebook-emoji-sticker-preloader.user.js
// ==/UserScript==

(function() {
    'use strict';

    function clickIfExists(selector, delay = 1500) {
        const el = document.querySelector(selector);
        if (el) {
            el.click();
            console.log("Clicked:", selector);
            return new Promise(resolve => setTimeout(resolve, delay));
        }
        return Promise.resolve();
    }

    window.addEventListener("load", () => {
        setTimeout(async () => {
            // Emoji button (Facebook có thể hiện "Insert an emoji" hoặc "Chèn biểu tượng cảm xúc")
            await clickIfExists('[aria-label="Insert an emoji"], [aria-label="Chèn biểu tượng cảm xúc"]');

            // Sticker button (Facebook có thể hiện "Choose a sticker" hoặc "Chọn nhãn dán")
            await clickIfExists('[aria-label="Choose a sticker"], [aria-label="Chọn nhãn dán"]');

            // Đóng lại (click ra ngoài)
            document.body.click();
            console.log("Preload done!");
        }, 3000); // chạy sau 3s để chắc chắn DOM đã render
    });
})();
