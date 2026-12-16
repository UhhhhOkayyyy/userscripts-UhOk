// ==UserScript==
// @name         Google Search: gọn tab (All, Images, AI Mode, Tools)
// @namespace    GoogleSearchTabs
// @version      1.3.0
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
    const SAVES_RE = /^(saves|saved|đã lưu|mục đã lưu)$/i;
    // Tên mọi tab của Google (để nhận ra hàng tab trên mọi trang con: Tất cả, Hình ảnh, Video…)
    const TAB_NAME_RE = /^(all|tất cả|images|hình ảnh|ai mode|chế độ ai|videos?|shopping|mua sắm|short videos|video ngắn|news|tin tức|web|books|sách|forums|diễn đàn|flights|chuyến bay|finance|tài chính|maps|bản đồ|more|thêm)$/i;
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

    // Ẩn sẵn bằng CSS ngay từ lúc tải trang (trước khi JS chạy) -> không còn chớp tab thừa.
    // Dựa theo link của từng tab trong hàng tab (div[role=list] > div[role=listitem] > a[href]).
    const PRE_HIDE = [
        'a[href*="udm=7&"]', 'a[href$="udm=7"]', 'a[href*="udm=28"]', 'a[href*="udm=39"]',
        'a[href*="udm=18"]', 'a[href*="udm=14"]', 'a[href*="udm=36"]', 'a[href*="udm=41"]',
        'a[href*="tbm="]', 'a[href*="/travel/"]', 'a[href*="/maps"]', 'a[href*="/finance"]',
    ].join(',');
    const css = `
        [role="navigation"] [role="list"] > [role="listitem"]:has(${PRE_HIDE}) { display: none !important; }
        [${MARK}="hide"] { display: none !important; }
        /* Panel tab ẩn: nổi trên trang, căn giữa màn hình, xếp hàng ngang (tự xuống dòng) */
        #${PANEL_ID} {
            display: none; position: absolute; z-index: 2147483000;
            left: 50%; transform: translateX(-50%);
            flex-direction: row; flex-wrap: wrap; justify-content: center; gap: 8px;
            box-sizing: border-box; width: max-content; max-width: min(92vw, 720px);
            padding: 10px 12px; border-radius: 16px;
            background: #fff; box-shadow: 0 4px 16px rgba(0,0,0,.18);
        }
        [${MARK}="row"] { position: relative !important; }
        #${PANEL_ID}.open { display: flex; }
        #${PANEL_ID} a {
            padding: 6px 12px; border-radius: 16px; text-decoration: none; font-size: 14px;
            border: 1px solid #dadce0; color: #1f1f1f; background: #fff; white-space: nowrap;
        }
        @media (prefers-color-scheme: dark) {
            #${PANEL_ID} { background: #202124; box-shadow: 0 4px 16px rgba(0,0,0,.6); }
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
        const tabLinks = [...document.querySelectorAll('a[href*="udm="], a[href*="tbm="], a[href*="/search?"]')]
            .filter(a => !a.closest('#search, #rso, #botstuff, #center_col, #islrg') && TAB_NAME_RE.test(txt(a)));
        for (const link of tabLinks) {
            let row = link;
            while (row && row.parentElement && row !== document.body) {
                const p = row.parentElement;
                const names = [...p.children].filter(c => TAB_NAME_RE.test(txt(c)) || TAB_NAME_RE.test(txt(c.querySelector('a') || c))).length;
                if (p.children.length >= 3 && names >= 2) return p;
                row = p;
            }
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
        // Gắn vào body để không bị khung hẹp/cột dọc của Google bóp méo
        document.body.appendChild(panel);
        // Bấm ra ngoài thì đóng
        document.addEventListener('click', e => {
            if (!panel.classList.contains('open')) return;
            if (panel.contains(e.target) || e.target.closest('[data-gst-tools]')) return;
            panel.classList.remove('open');
        }, true);
        return panel;
    }

    // Đặt panel ngay dưới hàng tab (toạ độ theo trang, căn giữa màn hình bằng CSS)
    function placePanel(panel, row) {
        const r = row.getBoundingClientRect();
        panel.style.top = (r.bottom + window.scrollY + 6) + 'px';
    }

    // ===== [C] CĂN GIỮA HÀNG TAB THEO CHIỀU NGANG CỦA CẢ TRANG =====
    // Google đặt hàng tab theo cột kết quả (lệch trái), nên dời cả hàng bằng `left`
    // sao cho tâm các tab đang hiện trùng tâm màn hình.
    // Dời hàng tab + khối Công cụ CÙNG một khoảng để chúng vẫn nằm cạnh nhau,
    // và cả cụm (tab đầu .. Công cụ) nằm giữa màn hình.
    function centerRow(row, visible, toolsBox) {
        if (!visible.length) return;
        const parts = [row, toolsBox].filter(Boolean);
        parts.forEach(el => el.style.setProperty('left', '0px', 'important'));
        const rects = visible.concat(toolsBox ? [toolsBox] : []).map(e => e.getBoundingClientRect()).filter(r => r.width);
        if (!rects.length) return;
        const left = Math.min(...rects.map(r => r.left));
        const right = Math.max(...rects.map(r => r.right));
        const vw = document.documentElement.clientWidth;
        let dx = Math.round(vw / 2 - (left + right) / 2);
        // Không đẩy tab nào ra khỏi màn hình
        dx = Math.max(dx, 8 - left);
        dx = Math.min(dx, vw - 8 - right);
        parts.forEach(el => {
            el.style.setProperty('position', 'relative', 'important');
            el.style.setProperty('left', dx + 'px', 'important');
        });
    }

    function findTools(row) {
        // Công cụ có thể nằm trong hàng tab hoặc ở khối anh em gần đó (leo tối đa 4 cấp)
        let scope = row;
        for (let i = 0; i < 4 && scope.parentElement; i++) {
            scope = scope.parentElement;
            const el = [...scope.querySelectorAll('div, a, span, button, g-popup')]
                .find(e => TOOLS_RE.test(txt(e)) && e.children.length <= 3 && !e.closest('#' + PANEL_ID));
            if (el) return el;
        }
        return null;
    }

    // Khối ngoài cùng của nút Công cụ mà KHÔNG chứa hàng tab (để dời cùng hàng tab)
    function toolsBoxOf(tools, row) {
        if (!tools || row.contains(tools)) return null;
        let box = tools;
        while (box.parentElement && !box.parentElement.contains(row)) box = box.parentElement;
        return box;
    }

    let busy = false, lastRow = null, lastVisible = [], lastToolsBox = null, lastTools = null;
    function apply() {
        if (busy) return;
        busy = true;
        try {
            // Dùng lại hàng tab đã tìm nếu vẫn còn trên trang (đỡ quét cả DOM mỗi khung hình)
            const row = (lastRow && lastRow.isConnected) ? lastRow : findTabRow();
            if (!row) return;
            row.setAttribute(MARK, 'row');

            const visible = [];
            for (const item of row.children) {
                if (item.id === PANEL_ID) continue;
                const kind = classify(item);
                if (kind === 'hide') item.setAttribute(MARK, 'hide');
                else { if (item.getAttribute(MARK) === 'hide') item.removeAttribute(MARK); visible.push(item); }
            }

            const panel = buildPanel(row);
            let tools = (lastTools && lastTools.isConnected) ? lastTools : findTools(row);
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
                tools.addEventListener('click', () => { placePanel(panel, row); panel.classList.toggle('open'); }, true);
            }

            // Ẩn nút "Saves"/"Đã lưu" (trang Hình ảnh) nằm ngoài hàng tab
            let sc = row;
            for (let i = 0; i < 4 && sc.parentElement; i++) sc = sc.parentElement;
            sc.querySelectorAll('a, div, span').forEach(e => {
                if (e.children.length <= 3 && SAVES_RE.test(txt(e)) && !e.closest('#' + PANEL_ID)) {
                    (e.closest('a') || e).setAttribute(MARK, 'hide');
                }
            });

            const toolsBox = toolsBoxOf(tools, row);
            centerRow(row, visible, toolsBox);
            lastRow = row; lastVisible = visible; lastToolsBox = toolsBox; lastTools = tools;
        } finally {
            busy = false;
        }
    }

    // Chạy ở khung hình kế tiếp (throttle, không debounce): trang Google thay đổi DOM liên tục
    // lúc tải, debounce cũ phải chờ trang "yên" 2-3 giây mới chạy.
    let queued = false;
    const schedule = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; if (document.body) apply(); });
    };
    // Theo dõi từ document-start để bắt hàng tab ngay khi nó vừa xuất hiện
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });

    function start() {
        addStyle();
        apply();
        // Xoay màn hình / đổi cỡ cửa sổ: căn giữa lại
        window.addEventListener('resize', () => {
            if (lastRow) centerRow(lastRow, lastVisible, lastToolsBox);
            const panel = document.getElementById(PANEL_ID);
            if (panel && lastRow) placePanel(panel, lastRow);
        });
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
