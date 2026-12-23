// ==UserScript==
// @name         Google Search: gọn tab (All, Images, AI Mode, Tools)
// @namespace    GoogleSearchTabs
// @version      1.5.0
// @description  Chỉ giữ tab Tất cả, Hình ảnh, Chế độ AI, Công cụ; các tab khác (Mua sắm, Video, Video ngắn, Tin tức…) chuyển vào nút trong Công cụ. Gom các tab lại và căn giữa. Chạy được trên Tampermonkey Firefox Android.
// @match        https://www.google.com/search*
// @match        https://www.google.com.vn/search*
// @match        https://google.com/search*
// @include      /^https:\/\/(www\.)?google\.[a-z.]{2,7}\/search/
// @run-at       document-start
// @sandbox      DOM
// @grant        GM_addStyle
// @grant        GM_info
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-search-tabs.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-search-tabs.user.js
// ==/UserScript==

(function () {
    'use strict';

    // ===== [A] NHẬN DIỆN TAB =====
    // Tab được giữ lại (so theo chữ, VI + EN). Không dịch các chuỗi này — dùng để khớp chữ trên trang.
    const KEEP_RE = /^(all|tất cả|images|hình ảnh|ai mode|chế độ ai|(search )?tools|công cụ( tìm kiếm)?)$/i;
    const TOOLS_RE = /^((search )?tools|công cụ( tìm kiếm)?)$/i;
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
        // Bản điện thoại dùng tên thay cho số
        'a[href*="udm=vids"]', 'a[href*="udm=short_vids"]', 'a[href*="udm=web"]', 'a[href*="udm=books"]',
        'a[href*="tbm="]', 'a[href*="/travel/"]', 'a[href*="/maps"]', 'a[href*="/finance"]',
    ].join(',');
    const css = `
        [role="navigation"] [role="list"] > :has(${PRE_HIDE}) { display: none !important; }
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
    // Firefox: Google có CSP nghiêm ngặt. Với `@grant none`, Tampermonkey trên Firefox phải chèn
    // script vào trang và bị CSP chặn -> script không chạy. Dùng GM_addStyle + @sandbox DOM để chạy
    // trong vùng riêng của extension (không bị CSP chặn).
    let styleDone = false;
    function addStyle() {
        if (styleDone || document.getElementById('gst-style')) return;
        if (typeof GM_addStyle === 'function') {
            const el = GM_addStyle(css);
            if (el && el.id !== undefined) el.id = 'gst-style';
            styleDone = true;
            return;
        }
        const st = document.createElement('style');
        st.id = 'gst-style';
        st.textContent = css;
        (document.head || document.documentElement).appendChild(st);
    }
    addStyle();

    // Lấy dòng chữ đầu tiên của phần tử (trên điện thoại tab có thể kèm dòng phụ/biểu tượng)
    const txt = el => {
        if (!el) return '';
        const raw = (el.innerText || el.textContent || '').replace(/\u00a0/g, ' ');
        const first = raw.split('\n').map(t => t.trim()).find(Boolean) || '';
        return first.replace(/\s+/g, ' ').replace(/\s*[▾▼⏷]$/, '');
    };
    function paramsOf(a) {
        try { return new URL(a.href, location.href).searchParams; } catch (e) { return null; }
    }

    // Bản điện thoại có 1 hàng tab giả (khung chờ lúc tải, nằm trong header, sau đó bị display:none)
    // đứng TRƯỚC hàng thật -> chỉ nhận hàng đang thật sự hiện trên trang.
    const isShown = el => el.isConnected && el.getClientRects().length > 0;

    // Tìm hàng tab: cha chung của link "Hình ảnh" (udm=2) chứa >= 3 mục
    function findTabRow() {
        const tabLinks = [...document.querySelectorAll('a[href*="udm="], a[href*="tbm="], a[href*="/search?"]')]
            .filter(a => !a.closest('#rso, #botstuff, #islrg, #' + PANEL_ID) && TAB_NAME_RE.test(txt(a)));
        for (const link of tabLinks) {
            let row = link;
            while (row && row.parentElement && row !== document.body) {
                const p = row.parentElement;
                const names = [...p.children].filter(c => TAB_NAME_RE.test(txt(c)) || TAB_NAME_RE.test(txt(c.querySelector('a') || c))).length;
                if (p.children.length >= 3 && names >= 2) {
                    if (isShown(p)) return p;
                    break;      // hàng giả/đang ẩn -> thử link tiếp theo
                }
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
        let bottom = row.getBoundingClientRect().bottom;
        // Màn hình hẹp: bộ lọc của Google mở ngay dưới hàng tab -> đặt panel dưới bộ lọc
        const menus = document.getElementById('hdtbMenus');
        if (document.documentElement.clientWidth < 600 && menus && isShown(menus)) {
            const m = menus.getBoundingClientRect();
            if (m.height && m.bottom > bottom && m.top < bottom + 80) bottom = m.bottom;
        }
        panel.style.top = (bottom + window.scrollY + 6) + 'px';
    }

    // ===== [C] BỐ CỤC: All + Images Ở GIỮA, AI Mode + Công cụ SÁT MÉP PHẢI =====
    // Dời từng mục bằng `position: relative; left` (không đổi thứ tự DOM của Google).
    // Màn hình hẹp (điện thoại) không đủ chỗ -> gom tất cả lại và căn giữa như cũ.
    const RIGHT_RE = /^(ai mode|chế độ ai|(search )?tools|công cụ( tìm kiếm)?)$/i;
    const shift = (el, dx) => {
        el.style.setProperty('position', 'relative', 'important');
        el.style.setProperty('left', dx + 'px', 'important');
    };
    const span = els => {
        const rs = els.map(e => e.getBoundingClientRect()).filter(r => r.width);
        return rs.length ? { left: Math.min(...rs.map(r => r.left)), right: Math.max(...rs.map(r => r.right)) } : null;
    };
    function isRightItem(el) {
        if (RIGHT_RE.test(txt(el))) return true;
        const a = el.matches('a') ? el : el.querySelector('a[href]');
        const p = a && paramsOf(a);
        return !!(p && p.get('udm') === '50');
    }
    function layoutRow(row, visible, toolsBox) {
        if (!visible.length) return;
        const all = [row, toolsBox, ...visible].filter(Boolean);
        all.forEach(el => el.style.setProperty('left', '0px', 'important'));   // đo ở vị trí gốc

        const rightEls = visible.filter(isRightItem).concat(toolsBox ? [toolsBox] : []);
        const midEls = visible.filter(el => !isRightItem(el));
        const vw = document.documentElement.clientWidth;
        const nav = row.closest('[role="navigation"]');
        const barRight = Math.min(vw, nav ? nav.getBoundingClientRect().right : vw) - 24;

        const mid = span(midEls), right = span(rightEls);
        if (mid && right) {
            const dxMid = Math.round(vw / 2 - (mid.left + mid.right) / 2);
            // Cụm phải: AI Mode và Công cụ không nằm cạnh nhau trong DOM (All/Images ở giữa),
            // nên tính đích riêng cho từng mục, xếp sát nhau từ mép phải sang trái.
            const GAP = 24;
            const ordered = rightEls.map(el => ({ el, r: el.getBoundingClientRect() }))
                .filter(o => o.r.width).sort((a, b) => a.r.left - b.r.left);
            const moves = [];
            let x = barRight;
            for (let i = ordered.length - 1; i >= 0; i--) {
                const { el, r } = ordered[i];
                moves.push([el, Math.round(x - r.right)]);
                x = x - r.width - GAP;
            }
            const rightGroupLeft = x + GAP;
            // Đủ chỗ (cách nhau >= 32px) thì chia 2 cụm; không thì rơi xuống kiểu gom giữa
            if (mid.right + dxMid + 32 <= rightGroupLeft && mid.left + dxMid >= 8) {
                midEls.forEach(el => shift(el, dxMid));
                moves.forEach(([el, dx]) => shift(el, dx));
                return;
            }
        }
        // Gom tất cả và căn giữa
        const g = span(visible.concat(toolsBox ? [toolsBox] : []));
        if (!g) return;
        let dx = Math.round(vw / 2 - (g.left + g.right) / 2);
        dx = Math.min(dx, vw - 8 - g.right);
        dx = Math.max(dx, 8 - g.left);      // không đủ chỗ thì ưu tiên thấy mép trái (phần dư vuốt ngang được)
        [row, toolsBox].filter(Boolean).forEach(el => shift(el, dx));
    }

    function findTools(row) {
        // 1) Nút Công cụ thật của Google có id cố định
        //    (bản điện thoại không có id, nhận ra qua aria-controls="hdtbMenus")
        const byId = document.getElementById('hdtb-tls') ||
            [...document.querySelectorAll('[role="button"][aria-controls="hdtbMenus"]')].find(isShown);
        if (byId) return byId;
        // 2) Dò theo chữ, leo dần lên tối đa 10 cấp (Công cụ thường nằm ở nhánh khác, khá xa hàng tab)
        let scope = row;
        for (let i = 0; i < 10 && scope.parentElement && scope !== document.body; i++) {
            scope = scope.parentElement;
            const el = [...scope.querySelectorAll('div, a, span, button, g-popup')]
                .find(e => TOOLS_RE.test(txt(e)) && e.children.length <= 3 &&
                           !e.closest('#' + PANEL_ID + ', [data-gst-fallback], #search, #rso'));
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
            const row = (lastRow && isShown(lastRow)) ? lastRow : findTabRow();
            if (!row) return;
            if (lastRow && lastRow !== row) lastRow.removeAttribute(MARK);
            row.setAttribute(MARK, 'row');

            const visible = [];
            for (const item of row.children) {
                if (item.id === PANEL_ID) continue;
                const kind = classify(item);
                if (kind === 'hide') item.setAttribute(MARK, 'hide');
                else { if (item.getAttribute(MARK) === 'hide') item.removeAttribute(MARK); visible.push(item); }
            }

            const panel = buildPanel(row);
            // Chỉ dùng lại nút đã lưu nếu là nút thật; nút tự tạo thì luôn tìm lại nút thật
            let tools = (lastTools && lastTools.isConnected && !lastTools.hasAttribute('data-gst-fallback'))
                ? lastTools : findTools(row);
            const fallback = row.querySelector('[data-gst-fallback]');
            if (tools && fallback) fallback.remove();          // đã thấy nút thật -> bỏ nút tự tạo
            if (!tools && fallback) tools = fallback;
            // Trang đang tải thì nút Công cụ có thể chưa xuất hiện -> chờ, KHÔNG tự tạo.
            // Tải xong vẫn không thấy -> tự thêm 1 nút.
            if (!tools && document.readyState === 'complete') {
                tools = document.createElement('a');
                tools.setAttribute('data-gst-fallback', '1');
                tools.textContent = 'Công cụ';
                tools.href = 'javascript:void(0)';
                tools.style.cssText = 'padding:0 12px;align-self:center;cursor:pointer;color:inherit;text-decoration:none';
                row.appendChild(tools);
            }
            if (tools && !tools.hasAttribute('data-gst-tools')) {
                tools.setAttribute('data-gst-tools', '1');
                // Bấm Công cụ: vẫn mở bộ lọc của Google + bật/tắt hàng nút tab ẩn
                tools.addEventListener('click', () => {
                    const cur = lastRow || row;
                    placePanel(panel, cur);
                    panel.classList.toggle('open');
                    // Chờ Google mở bộ lọc rồi đặt lại panel để không che bộ lọc (điện thoại)
                    setTimeout(() => placePanel(panel, cur), 350);
                }, true);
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
            // Điện thoại: khối Công cụ có thêm vạch ngăn + "Feedback" phía sau -> ẩn cho gọn
            if (toolsBox && tools.parentElement === toolsBox && tools.matches('[aria-controls="hdtbMenus"]:not(#hdtb-tls)')) {
                for (let n = tools.nextElementSibling; n; n = n.nextElementSibling) n.setAttribute(MARK, 'hide');
            }
            layoutRow(row, visible, toolsBox);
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
    // Tải xong hẳn (font, ảnh) -> bố cục lại; tạo nút Công cụ dự phòng nếu vẫn chưa có
    window.addEventListener('load', schedule);

    // ===== [D] CHẨN ĐOÁN: thêm &gstdebug=1 vào URL tìm kiếm để hiện khung trạng thái =====
    const DEBUG = /[?&#]gstdebug=1/.test(location.href);
    function debugBox() {
        if (!DEBUG || !document.body) return;
        let box = document.getElementById('gst-debug');
        if (!box) {
            box = document.createElement('pre');
            box.id = 'gst-debug';
            box.style.cssText = 'position:fixed;left:4px;right:4px;bottom:4px;z-index:2147483647;max-height:45vh;overflow:auto;' +
                'margin:0;padding:8px;font:11px/1.35 monospace;white-space:pre-wrap;background:#111;color:#0f0;border-radius:8px;opacity:.92';
            document.body.appendChild(box);
        }
        const links = [...document.querySelectorAll('a[href*="udm="], a[href*="tbm="], a[href*="/search?"]')]
            .filter(a => !a.closest('#rso, #botstuff, #islrg, #gst-debug, #' + PANEL_ID))
            .slice(0, 25).map(a => `"${txt(a)}" ${(a.getAttribute('href') || '').match(/(udm|tbm)=\w+/)?.[0] || ''}`);
        box.textContent = [
            `GST ${typeof GM_info !== 'undefined' ? GM_info.script.version : '?'} | ${navigator.userAgent.slice(0, 80)}`,
            `readyState=${document.readyState} vw=${document.documentElement.clientWidth}`,
            `row=${lastRow ? lastRow.tagName + '.' + lastRow.className + ' children=' + lastRow.children.length : 'KHÔNG THẤY'}`,
            `visible=${lastVisible.map(e => '"' + txt(e) + '"').join(', ')}`,
            `tools=${lastTools ? (lastTools.id || lastTools.className || lastTools.tagName) : 'KHÔNG THẤY'}`,
            'links:', ...links,
        ].join('\n');
    }
    if (DEBUG) setInterval(debugBox, 1000);

    function start() {
        addStyle();
        apply();
        // Xoay màn hình / đổi cỡ cửa sổ: căn giữa lại
        window.addEventListener('resize', () => {
            if (lastRow) layoutRow(lastRow, lastVisible, lastToolsBox);
            const panel = document.getElementById(PANEL_ID);
            if (panel && lastRow) placePanel(panel, lastRow);
        });
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
})();
