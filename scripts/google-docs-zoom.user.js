// ==UserScript==
// @name         Google Docs: zoom mặc định 125%
// @namespace    GoogleDocsDefaultZoom
// @version      1.0.0
// @description  Mỗi lần mở một tài liệu Google Docs, tự chọn mức zoom 125% (đổi được qua menu Tampermonkey). Chỉ Google Docs, không áp dụng cho Google Sheets/Slides.
// @match        https://docs.google.com/document/d/*
// @match        https://docs.google.com/document/u/*/d/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-docs-zoom.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-docs-zoom.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== [A] CẤU HÌNH =====
    const DEFAULT_ZOOM = 125;                 // % mặc định
    const zoom = () => GM_getValue('zoom', DEFAULT_ZOOM);
    const MAX_TRIES = 40;                     // thử tối đa 40 lần × 500 ms = 20 giây chờ Docs tải xong
    // Ô zoom trên thanh công cụ: id gốc của Docs, dự phòng theo aria-label (EN + VI)
    const ZOOM_SEL = '#zoomSelect, [aria-label^="Zoom" i][role="combobox"], [aria-label^="Thu phóng" i][role="combobox"]';

    // ===== [B] TIỆN ÍCH =====
    function ding() {   // âm báo khi lưu xong
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.frequency.value = 880; g.gain.value = 0.08;
            o.connect(g); g.connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.15);
        } catch (e) { /* bỏ qua */ }
    }
    const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    // Docs dùng thư viện Closure: nút chỉ phản ứng với chuỗi mousedown → mouseup → click
    function press(el) {
        const r = el.getBoundingClientRect();
        const opt = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
        for (const type of ['mouseover', 'mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(type, opt));
    }
    const zoomBox = () => [...document.querySelectorAll(ZOOM_SEL)].find(visible);
    // Mức zoom đang hiển thị trên thanh công cụ (vd. "100%")
    function currentZoom(box) {
        const input = box.querySelector('input');
        const txt = input ? input.value : box.textContent;
        const m = (txt || '').match(/(\d+)\s*%/);
        return m ? +m[1] : null;
    }

    // ===== [C] ĐẶT ZOOM =====
    // Cách 1: mở danh sách zoom rồi bấm mục "125%"
    function pickFromMenu(box, want) {
        press(box);
        const item = [...document.querySelectorAll('.goog-menuitem, [role="option"], [role="menuitem"]')]
            .find(el => visible(el) && el.textContent.trim().replace(/\s/g, '') === want + '%');
        if (item) { press(item); return true; }
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); // đóng menu nếu không thấy mục
        return false;
    }
    // Cách 2 (dự phòng, dùng được cả mức lẻ như 115%): gõ số vào ô zoom rồi Enter
    function typeIntoInput(box, want) {
        const input = box.querySelector('input');
        if (!input) return false;
        input.focus();
        input.value = want + '%';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        for (const type of ['keydown', 'keypress', 'keyup'])
            input.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        return true;
    }

    // Chỉ đặt 1 lần cho mỗi lần mở tài liệu → sau đó bạn vẫn tự đổi zoom bình thường
    let tries = 0;
    function apply() {
        const want = zoom();
        const box = zoomBox();
        if (box) {
            const cur = currentZoom(box);
            if (cur === want) return;                              // đã đúng → xong
            const ok = tries % 2 === 0 ? pickFromMenu(box, want) : typeIntoInput(box, want);
            if (ok && cur === null) return;                        // không đọc được mức zoom → bấm 1 lần rồi dừng, tránh mở menu liên tục
        }
        if (++tries < MAX_TRIES) setTimeout(apply, 500);           // chưa có ô zoom / chưa ăn → thử lại
        else console.info('[Docs Zoom] không đặt được zoom sau', MAX_TRIES, 'lần thử');
    }
    setTimeout(apply, 800);   // chờ thanh công cụ vẽ xong

    // ===== [D] MENU TAMPERMONKEY =====
    GM_registerMenuCommand(`🔍 Đổi mức zoom mặc định (hiện: ${zoom()}%)`, () => {
        const v = parseInt(prompt('Mức zoom mặc định khi mở Google Docs (%):', zoom()), 10);
        if (!v || v < 50 || v > 200) return alert('Nhập số từ 50 đến 200.');
        GM_setValue('zoom', v); ding();
        tries = 0; apply();   // áp dụng ngay cho tài liệu đang mở
    });
})();
