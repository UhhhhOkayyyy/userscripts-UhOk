// ==UserScript==
// @name         Google Docs: zoom mặc định 125%
// @namespace    GoogleDocsDefaultZoom
// @version      1.1.1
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
    const MAX_TRIES = 40;                     // thử tối đa ~40 lần (~20–30 giây) chờ Docs tải xong
    const PRESETS = [50, 75, 90, 100, 125, 150, 200];   // các mức có sẵn trong danh sách zoom của Docs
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
    const wait = ms => new Promise(r => setTimeout(r, ms));

    // Docs dùng thư viện Closure: một click thật = rê chuột vào (hover) rồi mới nhấn.
    // Menu của Docs chỉ nhận click khi mục đã được "tô sáng" bởi hover, nên phải bắn đủ chuỗi pointer + mouse.
    function press(el) {
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const fire = (type, buttons) => {
            // KHÔNG truyền view: window. Trong sandbox Tampermonkey (@grant GM_*), "window" là proxy, không phải Window thật
            // → new MouseEvent(...) báo lỗi TypeError và script dừng im lặng (lỗi của bản 1.0.0 / 1.1.0)
            const init = { bubbles: !/enter$/.test(type), cancelable: true, composed: true,
                           clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons };
            const ev = type.startsWith('pointer') && window.PointerEvent
                ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true })
                : new MouseEvent(type, init);
            el.dispatchEvent(ev);
        };
        ['pointerover', 'pointerenter', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach(t => fire(t, 0));
        ['pointerdown', 'mousedown'].forEach(t => fire(t, 1));
        ['pointerup', 'mouseup', 'click'].forEach(t => fire(t, 0));
    }
    // Enter: Docs cần keydown + keypress có keyCode/charCode 13 (thiếu là bỏ qua)
    function pressEnter(el) {
        const init = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
        el.dispatchEvent(new KeyboardEvent('keydown', init));
        el.dispatchEvent(new KeyboardEvent('keypress', { ...init, charCode: 13 }));
        el.dispatchEvent(new KeyboardEvent('keyup', init));
    }

    const zoomBox = () => [...document.querySelectorAll(ZOOM_SEL)].find(visible);
    // Ô zoom bị mờ (disabled) trong lúc Docs còn đang tải
    const loading = box => box.classList.contains('goog-toolbar-combo-button-disabled') || box.getAttribute('aria-disabled') === 'true';
    // Mức zoom đang hiển thị trên thanh công cụ (vd. "100%")
    function currentZoom(box) {
        const input = box.querySelector('input');
        const m = ((input ? input.value : box.textContent) || '').match(/(\d+)\s*%/);
        return m ? +m[1] : null;
    }

    // ===== [C] ĐẶT ZOOM =====
    // Danh sách zoom: lấy theo aria-owns của ô zoom, dự phòng = menu Closure đang hiện có chứa mục "100%"
    function findMenu(box) {
        const ids = (box.getAttribute('aria-owns') || box.querySelector('[aria-owns]')?.getAttribute('aria-owns') || '').split(/\s+/).filter(Boolean);
        for (const id of ids) { const m = document.getElementById(id); if (m) return m; }
        return [...document.querySelectorAll('.goog-menu')].find(m => visible(m) && /\b100%/.test(m.textContent)) || null;
    }
    // Đóng danh sách + trả con trỏ về tài liệu (nếu không, gõ phím sẽ vào ô zoom)
    function closeMenu(box, focusBefore) {
        box.querySelector('input')?.blur();
        setTimeout(() => {
            press(document.body);
            setTimeout(() => { if (focusBefore && focusBefore.isConnected && !box.contains(focusBefore) && focusBefore !== document.body) focusBefore.focus?.(); }, 0);
        }, 0);
    }
    // Ô nhập chữ thật của tài liệu nằm trong iframe ẩn → nhớ lại để trả focus
    function focusedEl() {
        let el = document.activeElement;
        while (el && el.tagName === 'IFRAME') {
            const inner = el.contentDocument?.activeElement;
            if (!inner || inner === el.contentDocument.body) break;
            el = inner;
        }
        return el;
    }

    // Cách 1: mở danh sách zoom rồi bấm mục "125%" (bấm vào phần nội dung bên trong mục, như extension Default zoom làm)
    async function pickFromMenu(box, want) {
        const focusBefore = focusedEl();
        press(box);
        await wait(150);
        const menu = findMenu(box);
        const rows = menu ? [...menu.querySelectorAll('.goog-menuitem')] : [];
        const row = rows.reverse().find(r => r.textContent.replace(/\s/g, '') === want + '%');
        if (row) press(row.firstElementChild || row);
        closeMenu(box, focusBefore);
        return !!row;
    }
    // Cách 2 (cho mức không có sẵn trong danh sách, vd. 115%): gõ số vào ô zoom rồi Enter
    function typeIntoInput(box, want) {
        const input = box.querySelector('input');
        if (!input) return false;
        const focusBefore = focusedEl();
        press(box);
        input.focus(); input.select();
        input.value = want + '%';
        pressEnter(input);
        closeMenu(box, focusBefore);
        return true;
    }

    // Mỗi lần mở / F5 tài liệu: đặt zoom 1 lần. Sau đó bạn vẫn tự đổi zoom bình thường.
    async function apply() {
        if (document.hidden) {   // tab mở nền: chờ tới khi bạn xem tab mới đặt (Docs chưa vẽ thanh công cụ)
            await new Promise(r => document.addEventListener('visibilitychange', function f() {
                if (!document.hidden) { document.removeEventListener('visibilitychange', f); r(); }
            }));
        }
        const want = zoom();
        for (let i = 0; i < MAX_TRIES; i++) {
            const box = zoomBox();
            if (box && !loading(box)) {
                const cur = currentZoom(box);
                if (cur === want) { console.info('[Docs Zoom] zoom =', want + '%'); return; }
                const preset = PRESETS.includes(want);
                const ok = preset && i % 3 !== 2 ? await pickFromMenu(box, want) : typeIntoInput(box, want);
                await wait(600);
                if (ok && cur === null) return;   // không đọc được mức zoom → làm 1 lần rồi dừng
            } else await wait(500);
        }
        console.info('[Docs Zoom] không đặt được zoom sau', MAX_TRIES, 'lần thử');
    }
    // chờ thanh công cụ vẽ xong; lỗi bất ngờ thì in ra Console để dễ báo lại
    setTimeout(() => apply().catch(e => console.error('[Docs Zoom] lỗi:', e)), 1000);

    // ===== [D] MENU TAMPERMONKEY =====
    GM_registerMenuCommand(`🔍 Đổi mức zoom mặc định (hiện: ${zoom()}%)`, () => {
        const v = parseInt(prompt('Mức zoom mặc định khi mở Google Docs (%):', zoom()), 10);
        if (!v || v < 50 || v > 200) return alert('Nhập số từ 50 đến 200.');
        GM_setValue('zoom', v); ding();
        apply().catch(e => console.error('[Docs Zoom] lỗi:', e));   // áp dụng ngay cho tài liệu đang mở
    });
})();
