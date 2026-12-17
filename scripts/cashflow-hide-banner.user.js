// ==UserScript==
// @name         CashFlow - Hide Google Apps Script Banner
// @namespace    CashFlow
// @version      1.1.0
// @description  Ẩn banner cảnh báo của Google Apps Script ở mọi ngôn ngữ (EN, VI, ...)
// @match        https://script.google.com/macros/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/cashflow-hide-banner.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/cashflow-hide-banner.user.js
// ==/UserScript==

(function () {
    'use strict';

    // Banner nằm trong .warning-bar ở trang bọc của Apps Script.
    // Ẩn theo class (không theo chữ) nên chặn được mọi ngôn ngữ, ví dụ:
    //   "This application was created by a Google Apps Script user"
    //   "Ứng dụng này do một người dùng Google Apps Script tạo"
    const css = '.warning-bar { display: none !important; }';

    // Chèn CSS sớm nhất có thể (document-start) để banner không kịp nháy lên
    function addStyle() {
        if (document.getElementById('cf-hide-banner')) return true;
        const root = document.head || document.documentElement;
        if (!root) return false;
        const style = document.createElement('style');
        style.id = 'cf-hide-banner';
        style.textContent = css;
        root.appendChild(style);
        return true;
    }

    // Dự phòng khi Google đổi class: tìm câu cảnh báo theo vài ngôn ngữ, ẩn khối bọc ngắn chứa nó
    const TEXT_RE = /created by a Google Apps Script user|do một người dùng Google Apps Script tạo|Google Apps Script/i;
    function hideByText() {
        document.querySelectorAll('body > div, body > table').forEach(el => {
            const t = (el.innerText || el.textContent || '').trim();
            if (t.length < 300 && TEXT_RE.test(t) && !el.querySelector('iframe')) {
                el.style.setProperty('display', 'none', 'important');
            }
        });
    }

    addStyle();
    // Theo dõi phần tử tải động (trang bọc rất nhẹ, chi phí thấp)
    new MutationObserver(() => { addStyle(); hideByText(); })
        .observe(document.documentElement, { childList: true, subtree: true });
})();
