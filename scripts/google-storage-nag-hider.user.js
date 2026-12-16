// ==UserScript==
// @name         Google Drive + Gmail: ẩn cảnh báo dung lượng & nâng cấp
// @namespace    GoogleStorageNagHider
// @version      1.0.0
// @description  Ẩn banner cảnh báo dung lượng và nút/thông báo mời nâng cấp trên Google Drive và Gmail (VI + EN). Dung lượng >= 94% thì vẫn hiện như bình thường. Drive mở thẳng "Drive của tôi" thay vì Trang chủ.
// @match        https://drive.google.com/*
// @match        https://mail.google.com/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-storage-nag-hider.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-storage-nag-hider.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== CẤU HÌNH =====
    const SHOW_FROM_PERCENT = 94;   // >= mức này thì KHÔNG ẩn gì cả
    const HIDE_ATTR = 'data-snh-hidden';
    const IS_DRIVE = location.hostname === 'drive.google.com';

    // ===== [A] DRIVE: mở thẳng "Drive của tôi" thay vì Trang chủ =====
    // Chỉ chạy lúc tải trang lần đầu; bấm "Trang chủ" sau đó vẫn vào được.
    // Khớp: /, /drive, /drive/, /drive/home, /drive/u/1, /drive/u/1/home
    if (IS_DRIVE) {
        const m = location.pathname.match(/^\/(?:drive\/?)?(?:(u\/\d+)\/?)?(?:home\/?)?$/);
        if (m && !/[?&](usp|id)=/.test(location.search)) {
            const userPart = m[1] ? m[1] + '/' : '';
            location.replace(`/drive/${userPart}my-drive${location.hash}`);
            return;
        }
    }

    // ===== [B] ĐỌC % DUNG LƯỢNG ĐANG DÙNG =====
    // Nguồn: "Bộ nhớ (đã dùng 93%)", "Storage (93% full)", "Đã dùng 93% bộ nhớ",
    // "Your Gmail storage is 81% full", "Đã sử dụng 14,01 GB trong tổng số 15 GB",
    // "14.01 GB of 15 GB used". "storage is full" / "đã đầy" => 100%.
    const RE_PERCENT = [
        /(?:đã dùng|used|using)\s*(\d{1,3})\s*%/i,
        /(\d{1,3})\s*%\s*(?:full|đầy|đã dùng|used|of storage|bộ nhớ)/i,
        /(?:storage|bộ nhớ)[^%\d]{0,40}(\d{1,3})\s*%/i,
    ];
    const RE_GB = /([\d.,]+)\s*(GB|TB|MB)\s*(?:of|\/|trong tổng số|trên tổng số|trên)\s*([\d.,]+)\s*(GB|TB|MB)/i;
    const RE_FULL = /(storage is full|out of storage|hết bộ nhớ rồi|bộ nhớ (?:tài khoản )?(?:đã|của bạn đã) đầy|đã hết dung lượng)/i;

    const toNum = s => parseFloat(s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
    const toGB = (n, u) => u.toUpperCase() === 'TB' ? n * 1024 : u.toUpperCase() === 'MB' ? n / 1024 : n;

    function percentFromText(t) {
        if (!t) return null;
        if (RE_FULL.test(t)) return 100;
        for (const re of RE_PERCENT) {
            const m = t.match(re);
            if (m) return Math.min(100, +m[1]);
        }
        const g = t.match(RE_GB);
        if (g) {
            const used = toGB(toNum(g[1]), g[2]), total = toGB(toNum(g[3]), g[4]);
            if (total > 0) return Math.round((used / total) * 1000) / 10;
        }
        return null;
    }

    // % toàn trang: chỉ số ở sidebar Drive / footer Gmail
    function pagePercent() {
        let best = null;
        const nodes = document.querySelectorAll(
            '[aria-label*="Bộ nhớ"], [aria-label*="Storage"], [aria-label*="storage"], ' +
            'a[href*="/storage"], .a-s-T'
        );
        for (const n of nodes) {
            const p = percentFromText((n.textContent || '') + ' ' + (n.getAttribute('aria-label') || ''));
            if (p != null) best = Math.max(best ?? 0, p);
        }
        return best;
    }

    // ===== [C] NHẬN DIỆN THÔNG BÁO CẦN ẨN (VI + EN) =====
    // Tổng hợp từ banner Drive/Gmail và các mẫu người dùng report.
    const NAG_RE = new RegExp([
        // EN
        'account storage is (?:almost )?full', 'storage is (?:almost )?full', 'storage is low',
        'your gmail storage is', 'you.?(?:ve|re) (?:almost )?out of storage', 'running out of storage',
        "you won.?t be able to send and receive emails", "can.?t save to drive",
        'clean up space or get more storage', 'get more storage', 'storage (?:low|full)',
        'if you run out of storage', '\\d{1,3}% of storage used', 'used \\d{1,3}% of (?:your )?storage',
        // VI
        'bộ nhớ (?:tài khoản )?(?:sắp|gần|đã) (?:đầy|hết)', 'bộ nhớ gmail của bạn', 'dung lượng (?:sắp|gần|đã) (?:đầy|hết)',
        'nếu hết bộ nhớ', 'đã dùng \\d{1,3}% bộ nhớ', 'sắp hết (?:bộ nhớ|dung lượng)',
        'giải phóng (?:bộ nhớ|dung lượng)', 'mua (?:thêm )?bộ nhớ', 'mua gói dịch vụ',
        'không thể gửi và nhận email', 'không thể lưu vào drive',
    ].join('|'), 'i');

    function hide(el) {
        if (!el || el.hasAttribute(HIDE_ATTR)) return;
        el.setAttribute(HIDE_ATTR, '1');
        el.style.setProperty('display', 'none', 'important');
    }
    function unhideAll() {
        document.querySelectorAll(`[${HIDE_ATTR}]`).forEach(el => {
            el.removeAttribute(HIDE_ATTR);
            el.style.removeProperty('display');
        });
    }

    // Leo lên tìm khung banner gần nhất (không leo quá to)
    function bannerBox(el) {
        const known = el.closest('[jsname="XO0b7c"], [role="alert"], [role="alertdialog"], [role="region"][data-role-region], [role="dialog"]');
        if (known && (known.textContent || '').length < 800) {
            // Drive: wrapper ngoài có block-size cố định -> ẩn wrapper để khỏi chừa khoảng trắng
            return known.closest('[jsname="XO0b7c"]') || known;
        }
        let box = el;
        while (box.parentElement && box.parentElement !== document.body &&
               (box.parentElement.textContent || '').length < 400) {
            box = box.parentElement;
        }
        return box;
    }

    let lastScan = 0, pending = false;
    function scan() {
        pending = false;
        lastScan = Date.now();
        const pct = pagePercent();
        if (pct != null && pct >= SHOW_FROM_PERCENT) { unhideAll(); return; }

        // 1) Banner Drive (đã biết cấu trúc): region có aria-label về bộ nhớ
        document.querySelectorAll('[role="region"][aria-label]').forEach(r => {
            const label = r.getAttribute('aria-label');
            if (NAG_RE.test(label) || /bộ nhớ|storage/i.test(label)) {
                const p = percentFromText(label + ' ' + r.textContent);
                if (p == null || p < SHOW_FROM_PERCENT) hide(bannerBox(r));
            }
        });

        // 2) Nút "Nâng cấp"/"Upgrade" (Google One) trên thanh trên cùng
        document.querySelectorAll('[data-rp-onramp-container]').forEach(hide);
        document.querySelectorAll('a[href*="one.google.com/dynamic-plans"], a[href*="one.google.com/plans"], a[href*="one.google.com/offer"]').forEach(a => {
            if ((a.textContent || '').length < 60) hide(a.closest('[data-rp-onramp-container]') || a);
        });

        // 3) Nút "Mua thêm bộ nhớ"/"Get more storage" ở sidebar Drive
        document.querySelectorAll('[data-target="upgrade-storage"]').forEach(b => hide(b.closest('[data-is-touch-wrapper]') || b));

        // 4) Còn lại (Gmail + biến thể khác): dò theo chữ
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
            const t = node.nodeValue;
            if (!t || t.length < 8 || t.length > 400 || !NAG_RE.test(t)) continue;
            const host = node.parentElement;
            if (!host || host.closest(`[${HIDE_ATTR}], script, style, [role="main"] [role="row"], [role="listitem"]`)) continue;
            const box = bannerBox(host);
            const p = percentFromText(box.textContent);
            if (p == null || p < SHOW_FROM_PERCENT) hide(box);
        }
    }

    // Gom nhiều thay đổi DOM -> quét tối đa ~3 lần/giây
    function schedule() {
        if (pending) return;
        pending = true;
        setTimeout(scan, Math.max(0, 300 - (Date.now() - lastScan)));
    }

    function start() {
        scan();
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
