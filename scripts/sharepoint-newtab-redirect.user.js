// ==UserScript==
// @name         SharePoint: tab mới -> trang trắng / Google Dịch
// @namespace    SharePointNewTabRedirect
// @version      1.0.0
// @description  Khi trình duyệt tự mở trang SharePoint công ty (trang khởi động / tab mới do Intune đặt), chuyển ngay sang trang trắng hoặc Google Dịch. Mở SharePoint từ link vẫn bình thường.
// @match        https://*.sharepoint.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/sharepoint-newtab-redirect.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/sharepoint-newtab-redirect.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== [A] CẤU HÌNH (đổi qua menu Tampermonkey, không cần sửa code) =====
    const K_URLS = 'startUrls';     // danh sách URL trang mở sẵn do Intune đặt
    const K_TARGET = 'target';      // 'blank' | 'translate'
    const K_ON = 'enabled';
    const TARGETS = {
        blank: 'about:blank',
        translate: 'https://translate.google.com/',
    };

    const norm = u => {
        try { const x = new URL(u); return (x.origin + x.pathname).replace(/\/+$/, '').toLowerCase(); }
        catch (e) { return ''; }
    };
    const getUrls = () => GM_getValue(K_URLS, []);
    const here = norm(location.href);

    // Chưa lưu URL nào: đoán trang chủ SharePoint (gốc tenant / trang chủ SharePoint / Home.aspx)
    function isStartUrl() {
        const saved = getUrls();
        if (saved.length) return saved.includes(here);
        const p = location.pathname.replace(/\/+$/, '').toLowerCase();
        return p === '' || p === '/_layouts/15/sharepoint.aspx' || /^(\/sites\/[^/]+)?\/sitepages\/home\.aspx$/.test(p);
    }

    // ===== [B] CÓ PHẢI TRÌNH DUYỆT TỰ MỞ KHÔNG? =====
    // Tab mới / khởi động: không có trang trước (referrer rỗng hoặc chỉ qua bước đăng nhập Microsoft)
    // và lịch sử tab rất ngắn. Bấm link từ Teams/Outlook/trang khác sẽ có referrer -> không chuyển.
    function openedByBrowser() {
        if (window.top !== window.self) return false;           // bỏ qua iframe
        const ref = document.referrer;
        const fromLogin = /^https:\/\/(login\.microsoftonline\.com|login\.microsoft\.com|login\.live\.com)\//.test(ref);
        if (ref && !fromLogin) return false;
        return history.length <= (fromLogin ? 4 : 1);
    }

    // Thêm "#keep" vào cuối URL để mở SharePoint mà không bị chuyển
    if (GM_getValue(K_ON, true) && !/#keep\b/.test(location.hash) && isStartUrl() && openedByBrowser()) {
        location.replace(TARGETS[GM_getValue(K_TARGET, 'blank')] || TARGETS.blank);
        return;
    }

    // ===== [C] MENU TAMPERMONKEY =====
    function ding() {   // âm báo khi lưu xong
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.frequency.value = 880; g.gain.value = 0.08;
            o.connect(g); g.connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.15);
        } catch (e) { /* bỏ qua */ }
    }

    GM_registerMenuCommand('📌 Lưu trang này là trang Intune mở sẵn', () => {
        const urls = getUrls();
        if (!urls.includes(here)) { urls.push(here); GM_setValue(K_URLS, urls); }
        ding();
        alert('Đã lưu:\n' + here);
    });

    GM_registerMenuCommand('🗑️ Xoá danh sách trang đã lưu', () => {
        const urls = getUrls();
        if (!urls.length) { alert('Danh sách đang trống.'); return; }
        if (!confirm('Xoá ' + urls.length + ' URL đã lưu?\n\n' + urls.join('\n'))) return;
        GM_setValue(K_URLS, []);
        ding();
    });

    GM_registerMenuCommand('🔀 Đổi đích: trang trắng ⇄ Google Dịch', () => {
        const next = GM_getValue(K_TARGET, 'blank') === 'blank' ? 'translate' : 'blank';
        GM_setValue(K_TARGET, next);
        ding();
        alert('Tab mới sẽ mở: ' + (next === 'blank' ? 'Trang trắng' : 'Google Dịch'));
    });

    GM_registerMenuCommand('⏯️ Bật/tắt chuyển hướng', () => {
        const on = !GM_getValue(K_ON, true);
        GM_setValue(K_ON, on);
        ding();
        alert('Chuyển hướng: ' + (on ? 'BẬT' : 'TẮT'));
    });
})();
