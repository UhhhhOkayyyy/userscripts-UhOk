// ==UserScript==
// @name         Google Search: gọn tab (All, Images, AI Mode, Tools)
// @namespace    GoogleSearchTabs
// @version      1.0.0
// @description  Chỉ giữ tab Tất cả, Hình ảnh, Chế độ AI, Công cụ; các tab khác (Mua sắm, Video, Video ngắn, Tin tức…) chuyển vào nút trong Công cụ. Gom các tab lại và căn giữa. Chạy được trên Tampermonkey Firefox Android.
// @match        https://www.google.com/search*
// @match        https://www.google.com.vn/search*
// @match        https://google.com/search*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-search-tabs.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-search-tabs.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== [A] NHẬN DIỆN TAB =====
    // Tab được giữ lại (so theo chữ, VI + EN). Không dịch các chuỗi này — dùng để khớp chữ trên trang.
    const KEEP_RE = /^(all|tất cả|images|hình ảnh|ai mode|chế độ ai|tools|công cụ)$/i;
    const TOOLS_RE = /^(tools|công cụ)$/i;
    // Tham số udm của tab giữ lại: 2 = Hình ảnh, 50 = AI Mode
    const KEEP_UDM = new Set(['2', '50']);

    // ===== [B] DANH SÁCH TAB ẨN (hiện trong Công cụ) =====
    // Dựng link từ từ khóa hiện tại nên luôn đủ, kể cả khi Google đổi giao diện.
    const HIDDEN_TABS = [
        { label: '🛍️ Mua sắm',    udm: '28' },
        { label: '🎬 Video',       udm: '7' },
        { label: '📱 Video ngắn',  udm: '39' },
        { label: '📰 Tin tức',     tbm: 'nws' },
        { label: '💬 Diễn đàn',    udm: '18' },
        { label: '🌐 Web',         udm: '14' },
        { label: '📚 Sách',        tbm: 'bks' },
        { label: '✈️ Chuyến bay',  tbm: 'flm' },
        { label: '💹 Tài chính',   udm: '41' },
        { label: '🗺️ Maps',        maps: true },
    ];

    const PANEL_ID = 'gst-hidden-tabs';
    const MARK = 'data-gst';

    const css = `
        [${MARK}="hide"] { display: none !important; }
        [${MARK}="row"] { justify-content: center !important; }
        [${MARK}="row"] > [${MARK}="first"] { margin-inline-start: auto !important; }
        [${MARK}="row"] > [${MARK}="last"]  { margin-inline-end: auto !important; }
        #${PANEL_ID} {
            display: none; flex-wrap: wrap; justify-content: center; gap: 8px;
            padding: 8px 12px; margin: 4px auto 8px; max-width: 700px;
        }
        #${PANEL_ID}.open { display: flex; }
        #${PANEL_ID} a {
            padding: 6px 12px; border-radius: 16px; text-decoration: none; font-size: 14px;
            border: 1px solid #dadce0; color: #1f1f1f; background: #fff; white-space: nowrap;
        }
        @media (prefers-color-scheme: dark) {
            #${PANEL_ID} a { border-color: #5f6368; color: #e8eaed; background: #303134; }
        }
    `;
    function addStyle() {
        if (document.getElementById('gst-style')) return;
        const st = document.createElement('style');
        st.id = 'gst-style';
        st.textContent = css;
        (document.head || document.documentElement).appendChild(st);
    }
    addStyle();

    const txt = el => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    function paramsOf(a) {
        try { return new URL(a.href, location.href).searchParams; } catch (e) { return null; }
    }

    // Tìm hàng tab: cha chung của link "Hình ảnh" (udm=2) chứa >= 3 mục
    function findTabRow() {
        const imgLink = [...document.querySelectorAll('a[href*="udm=2"]')]
            .find(a => !a.closest('#search, #rso, #botstuff') && KEEP_RE.test(txt(a)));
        let row = imgLink;
        while (row && row.parentElement && row !== document.body) {
            const p = row.parentElement;
            if (p.children.length >= 3 && p.querySelectorAll('a[href*="/search"]').length >= 2) return p;
            row = p;
        }
        return null;
    }

    // Phân loại 1 mục trong hàng: 'keep' | 'hide'
    function classify(item) {
        const label = txt(item);
        if (KEEP_RE.test(label)) return 'keep';
        const a = item.matches('a') ? item : item.querySelector('a[href]');
        if (a) {
            const p = paramsOf(a);
            if (p && p.get('udm') && KEEP_UDM.has(p.get('udm'))) return 'keep';
            if (p && (p.get('udm') || p.get('tbm'))) return 'hide';
            if (/\/maps|google\.[^/]+\/travel|\/flights|\/finance/.test(a.href)) return 'hide';
        }
        // Mục không có link: tab đang chọn hoặc nút "Thêm"/"More"/"Tất cả bộ lọc"
        if (/^(more|thêm|all filters|tất cả bộ lọc)\b/i.test(label)) return 'hide';
        return label ? 'hide' : 'keep';
    }

    function buildPanel(row) {
        let panel = document.getElementById(PANEL_ID);
        if (panel) return panel;
        const q = new URLSearchParams(location.search).get('q') || '';
        panel = document.createElement('div');
        panel.id = PANEL_ID;
        for (const t of HIDDEN_TABS) {
            const a = document.createElement('a');
            a.textContent = t.label;
            if (t.maps) a.href = 'https://www.google.com/maps/search/' + encodeURIComponent(q);
            else {
                const u = new URL('/search', location.origin);
                u.searchParams.set('q', q);
                if (t.udm) u.searchParams.set('udm', t.udm);
                if (t.tbm) u.searchParams.set('tbm', t.tbm);
                a.href = u.toString();
            }
            panel.appendChild(a);
        }
        // Đặt ngay dưới khối chứa hàng tab
        const anchor = row.closest('[role="navigation"]') || row.parentElement || row;
        anchor.insertAdjacentElement('afterend', panel);
        return panel;
    }

    function findTools(row) {
        // Công cụ có thể nằm trong hàng tab hoặc ngay cạnh
        const scope = row.closest('[role="navigation"]') || row.parentElement || document;
        return [...scope.querySelectorAll('div, a, span, button, g-popup')]
            .find(el => TOOLS_RE.test(txt(el)) && el.children.length <= 3) || null;
    }

    let busy = false;
    function apply() {
        if (busy) return;
        busy = true;
        try {
            const row = findTabRow();
            if (!row) return;
            row.setAttribute(MARK, 'row');

            const visible = [];
            for (const item of row.children) {
                if (item.id === PANEL_ID) continue;
                const kind = classify(item);
                if (kind === 'hide') item.setAttribute(MARK, 'hide');
                else { if (item.getAttribute(MARK) === 'hide') item.removeAttribute(MARK); visible.push(item); }
            }
            // Căn giữa an toàn cả khi hàng tràn (cuộn ngang trên điện thoại)
            row.querySelectorAll(`:scope > [${MARK}="first"], :scope > [${MARK}="last"]`).forEach(e => e.removeAttribute(MARK));
            if (visible.length) {
                visible[0].setAttribute(MARK, 'first');
                if (visible.length > 1) visible[visible.length - 1].setAttribute(MARK, 'last');
            }

            const panel = buildPanel(row);
            let tools = findTools(row);
            if (!tools) {
                // Không thấy nút Công cụ -> tự thêm 1 nút
                tools = document.createElement('a');
                tools.textContent = 'Công cụ';
                tools.href = 'javascript:void(0)';
                tools.style.cssText = 'padding:0 12px;align-self:center;cursor:pointer;color:inherit;text-decoration:none';
                row.appendChild(tools);
            }
            if (!tools.hasAttribute('data-gst-tools')) {
                tools.setAttribute('data-gst-tools', '1');
                // Bấm Công cụ: vẫn mở bộ lọc của Google + bật/tắt hàng nút tab ẩn
                tools.addEventListener('click', () => panel.classList.toggle('open'), true);
            }
        } finally {
            busy = false;
        }
    }

    let t = null;
    const schedule = () => { clearTimeout(t); t = setTimeout(apply, 120); };
    function start() {
        addStyle();
        apply();
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
