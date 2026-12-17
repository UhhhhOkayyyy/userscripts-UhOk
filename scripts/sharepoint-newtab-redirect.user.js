// ==UserScript==
// @name         SharePoint: tab mới -> trang trắng / Google Dịch
// @namespace    SharePointNewTabRedirect
// @version      1.1.0
// @description  Trang SharePoint công ty do Intune tự mở (khởi động / tab mới / Home) chỉ hiện 1 lần mỗi mốc giờ (mặc định 7h, 12h, 17h); các lần khác chuyển sang trang trắng hoặc Google Dịch. Mở SharePoint từ link vẫn bình thường.
// @match        https://*.sharepoint.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_info
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/sharepoint-newtab-redirect.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/sharepoint-newtab-redirect.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== [A] CẤU HÌNH (đổi qua menu Tampermonkey, không cần sửa code) =====
    const K_URLS = 'startUrls';     // danh sách URL trang mở sẵn do Intune đặt
    const K_TARGET = 'target';      // 'blank' | 'translate'
    const K_ON = 'enabled';
    const K_SLOTS = 'slots';        // mốc giờ được mở 1 lần, vd [7, 12, 17]
    const K_LAST = 'lastShown';     // thời điểm (ms) lần cuối cho SharePoint hiện
    const DEFAULT_SLOTS = [7, 12, 17];
    const TARGETS = {
        blank: 'about:blank',
        translate: 'https://translate.google.com/',
    };

    const norm = u => {
        try { const x = new URL(u); return (x.origin + x.pathname).replace(/\/+$/, '').toLowerCase(); }
        catch (e) { return ''; }
    };
    const getUrls = () => GM_getValue(K_URLS, []);
    const getSlots = () => {
        const v = GM_getValue(K_SLOTS, DEFAULT_SLOTS);
        return Array.isArray(v) && v.length ? v.slice().sort((a, b) => a - b) : DEFAULT_SLOTS;
    };
    const here = norm(location.href);

    // Trang Intune mở: URL đã lưu, hoặc đoán: gốc tenant, /_layouts/15/sharepoint.aspx,
    // gốc 1 site (/sites/Ten, vd SpringProduction) hoặc SitePages/Home.aspx của site đó.
    // (Bản 1.0.0 thiếu trường hợp "/sites/Ten" nên không bắt được trang SpringProduction.)
    function isStartUrl() {
        const home = here.replace(/\/sitepages\/home\.aspx$/, '');   // SharePoint hay tự thêm Home.aspx
        if (getUrls().some(u => u === here || u === home)) return true;
        const p = location.pathname.replace(/\/+$/, '').toLowerCase();
        return p === '' || p === '/_layouts/15/sharepoint.aspx' || /^(\/sites\/[^/]+)?(\/sitepages\/home\.aspx)?$/.test(p);
    }

    // ===== [B] CÓ PHẢI TRÌNH DUYỆT TỰ MỞ KHÔNG? =====
    // Tab mới / khởi động / nút Home: không có trang trước (referrer rỗng hoặc chỉ qua bước đăng nhập
    // Microsoft / trang đăng nhập của chính SharePoint) và lịch sử tab ngắn.
    // Bấm link từ Teams/Outlook/trang khác sẽ có referrer -> không chuyển, không tính lượt.
    const LOGIN_RE = /^https:\/\/(login\.microsoftonline\.com|login\.microsoft\.com|login\.live\.com|[^/]+\.sharepoint\.com\/_(forms|layouts\/15\/authenticate))/i;
    function openedByBrowser() {
        if (window.top !== window.self) return false;           // bỏ qua iframe
        const ref = document.referrer;
        const fromLogin = LOGIN_RE.test(ref);
        if (ref && !fromLogin) return false;
        return history.length <= (fromLogin ? 6 : 2);           // 2: tab mới có thể còn mục NTP
    }

    // ===== [B2] MỐC GIỜ: mỗi mốc chỉ cho hiện 1 lần =====
    // Mốc hiện tại = mốc lớn nhất <= giờ hiện tại hôm nay. Trước mốc đầu tiên: chặn.
    function slotStart(now) {
        let start = null;
        for (const h of getSlots()) {
            const t = new Date(now); t.setHours(h, 0, 0, 0);
            if (t <= now) start = t;
        }
        return start;                                           // null = trước mốc đầu tiên
    }
    function allowNow() {
        const now = new Date();
        const start = slotStart(now);
        if (!start) return false;
        if (GM_getValue(K_LAST, 0) >= start.getTime()) return false;   // mốc này đã hiện rồi
        GM_setValue(K_LAST, now.getTime());                    // dùng lượt của mốc này
        return true;
    }

    // Thêm "#keep" vào cuối URL để mở SharePoint mà không bị chuyển (không tính lượt)
    const auto = GM_getValue(K_ON, true) && !/#keep\b/.test(location.hash) && isStartUrl() && openedByBrowser();
    if (auto && !allowNow()) {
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

    const fmt = t => t ? new Date(t).toLocaleString('vi-VN') : '(chưa có)';

    GM_registerMenuCommand('⏰ Đổi mốc giờ mở (hiện: ' + getSlots().join(', ') + 'h)', () => {
        const v = prompt('Các mốc giờ (0-23), cách nhau dấu phẩy.\nMỗi mốc trang Intune được hiện 1 lần:', getSlots().join(', '));
        if (v === null) return;
        const hs = [...new Set(v.split(/[,\s]+/).filter(Boolean).map(Number))];
        if (!hs.length || hs.some(h => !Number.isInteger(h) || h < 0 || h > 23)) { alert('Giờ không hợp lệ.'); return; }
        GM_setValue(K_SLOTS, hs.sort((a, b) => a - b));
        ding();
        alert('Đã lưu mốc giờ: ' + hs.join(', ') + 'h');
    });

    GM_registerMenuCommand('🔄 Cho hiện lại lượt của mốc này', () => {
        if (!confirm('Xoá lượt đã dùng (lần hiện cuối: ' + fmt(GM_getValue(K_LAST, 0)) + ')?')) return;
        GM_setValue(K_LAST, 0);
        ding();
    });

    GM_registerMenuCommand('🔍 Kiểm tra trang này', () => {
        const start = slotStart(new Date());
        alert([
            'Phiên bản: ' + GM_info.script.version,
            'URL: ' + here,
            'Là trang Intune mở: ' + (isStartUrl() ? 'CÓ' : 'KHÔNG'),
            'Referrer: ' + (document.referrer || '(rỗng)'),
            'history.length: ' + history.length,
            'Trình duyệt tự mở: ' + (openedByBrowser() ? 'CÓ' : 'KHÔNG'),
            'Mốc giờ: ' + getSlots().join(', ') + 'h',
            'Mốc hiện tại bắt đầu: ' + (start ? fmt(start.getTime()) : 'trước mốc đầu -> chặn'),
            'Lần hiện cuối: ' + fmt(GM_getValue(K_LAST, 0)),
            'Chuyển hướng: ' + (GM_getValue(K_ON, true) ? 'BẬT' : 'TẮT'),
        ].join('\n'));
    });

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
