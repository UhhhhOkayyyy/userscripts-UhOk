// ==UserScript==
// @name         Google AI Overview - Thu gọn
// @namespace    https://github.com/UhhhhOkayyyy/userscripts_Canh
// @version      1.1.0
// @description  Thu gọn khung AI Overview trên Google Search thành 1 thanh ngang màu cam, bấm là mở đủ nội dung. Có tuỳ chọn ẩn hẳn.
// @include      /^https:\/\/www\.google\.[a-z.]+\/search.*$/
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-ai-collapse.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-ai-collapse.user.js
// @run-at       document-start
// @noframes
// @sandbox      DOM
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function start() {
    'use strict';

    // Chạy quá sớm, thẻ <html> chưa có -> đợi có rồi chạy lại
    if (!document.documentElement) {
        new MutationObserver((_, ob) => {
            if (document.documentElement) { ob.disconnect(); start(); }
        }).observe(document, { childList: true });
        return;
    }

    // ===== [A] CẤU HÌNH NHẬN DIỆN =====
    // Thuộc tính Google gắn vào khung AI (Google đổi giao diện thì sửa ở đây)
    const AI_SEL = '[data-attnms], [data-dvz-sf="aio"], [data-aioc], [jsname="CS7uPe"]';
    // Dự phòng: dò theo chữ tiêu đề khi thuộc tính ở trên không còn
    const LABEL_RE = /^(AI Overviews?|(Thông tin )?tổng quan (về|do|bằng|từ) AI( tạo( ra)?)?)$/i;
    // Ô "Ask anything" đi kèm khung AI
    const ASK_RE = /^(ask anything|hỏi bất cứ điều gì)/i;
    // Nút "Show more" của khung AI: script tự bấm khi mở
    const MORE_RE = /^(show more|hiện thêm|hiển thị thêm|xem thêm)( |$)/i;
    // AI nằm trong mục "People also ask" thì bỏ qua
    const SKIP = '.related-question-pair, [jsname="yEVEwb"]';
    // Không bao giờ thu gọn các khung lớn này
    const STOP = 'html, body, #main, #cnt, #rcnt, #center_col, #search, #rso, #botstuff, [role="main"]';
    // Dấu hiệu của phần KHÔNG phải AI (kết quả thật, thanh tab, ô tìm kiếm...)
    const FOREIGN = '#rso, #search, #botstuff, #rhs, #searchform, [role="navigation"], .MjjYud, a h3';

    const root = document.documentElement;
    const isAiMode = () => new URLSearchParams(location.search).get('udm') === '50';

    // ===== [B] GIAO DIỆN =====
    // Dùng height:0 thay vì display:none để Google vẫn đo được kích thước nội dung
    GM_addStyle(`
        html:not([data-gac-open]) [data-gac-block] > :not(.gac-bar),
        html:not([data-gac-open]) [data-gac-ask] {
            height: 0 !important; min-height: 0 !important;
            margin: 0 !important; padding: 0 !important; border: 0 !important;
            overflow: hidden !important; visibility: hidden !important;
        }
        html:not([data-gac-open]) [data-gac-block] > :not(.gac-bar) *,
        html:not([data-gac-open]) [data-gac-ask] * { visibility: hidden !important; }
        html:not([data-gac-open]) [data-gac-block] {
            height: auto !important; min-height: 0 !important;
        }
        html[data-gac-hide] [data-gac-block],
        html[data-gac-hide] [data-gac-ask] { display: none !important; }
        /* Thanh ngang: --gac-left / --gac-width do layout() đo theo cột 1 */
        .gac-bar {
            all: unset; box-sizing: border-box; cursor: pointer;
            display: flex; justify-content: space-between; align-items: center;
            width: var(--gac-width, 100%); max-width: 100%; margin: 4px 0 12px var(--gac-left, 0);
            padding: 8px 16px; flex: 0 0 auto; grid-column: 1 / -1;
            font: 600 14px/20px Arial, sans-serif; color: #5c2e00;
            background: #ffd8a8; border: 1px solid #f5b066; border-radius: 10px;
        }
        .gac-bar:hover, .gac-bar:focus-visible, #gac-side:hover, #gac-side:focus-visible { background: #ffc680; }
        /* Nút thu gọn bên phải cột 1, luôn đi theo khi cuộn */
        #gac-side {
            all: unset; box-sizing: border-box; cursor: pointer; position: fixed; z-index: 1000;
            width: 60px; padding: 6px 2px; text-align: center; white-space: pre-line;
            font: 600 12px/16px Arial, sans-serif; color: #5c2e00;
            background: #ffd8a8; border: 1px solid #f5b066; border-radius: 10px;
            box-shadow: 0 1px 5px rgba(0, 0, 0, .3);
        }
        #gac-side[hidden] { display: none; }
    `);

    const isOpen = () => root.hasAttribute('data-gac-open');

    const setBarText = bar => {
        const arrow = isOpen() ? '▴ Thu gọn' : '▾ Mở';
        if (bar.lastChild.textContent !== arrow) bar.lastChild.textContent = arrow;
        bar.setAttribute('aria-expanded', String(isOpen()));
    };

    function setOpen(open) {
        root.toggleAttribute('data-gac-open', open);
        document.querySelectorAll('.gac-bar').forEach(setBarText);
        if (open) clickShowMore();
        else {
            // Đang đọc giữa bài mà thu gọn -> cuộn về lại thanh AI Overview
            const bar = document.querySelector('.gac-bar');
            const top = bar ? bar.getBoundingClientRect().top : 0;
            if (top < 0) window.scrollBy(0, top - HEADER);
        }
        layout();
    }

    function makeBar() {
        const bar = document.createElement('button');
        bar.type = 'button';
        bar.className = 'gac-bar';
        const name = document.createElement('span');
        name.textContent = '✦ AI Overview';
        bar.append(name, document.createElement('span'));
        bar.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(!isOpen());
        });
        setBarText(bar);
        return bar;
    }

    // Tự bấm "Show more" (mỗi nút 1 lần) để hiện đủ nội dung
    const clicked = new WeakSet();
    function clickShowMore() {
        document.querySelectorAll('[data-gac-block] :is(button, [role="button"])').forEach(b => {
            if (clicked.has(b) || b.matches('.gac-bar, a[href]')) return;
            if (b.getAttribute('aria-expanded') === 'true') return;
            const names = [b.getAttribute('aria-label') || '', b.textContent];
            if (!names.some(n => n.length < 60 && MORE_RE.test(n.trim()))) return;
            clicked.add(b);
            b.click();
        });
    }

    // ===== [B2] VỊ TRÍ: bề rộng thanh + nút thu gọn đi theo khi cuộn =====
    const HEADER = 90;      // chừa chỗ cho thanh tìm kiếm dính trên cùng
    const SIDE_W = 60;

    // Mép trái/phải của cột 1 (toạ độ màn hình)
    function columnOf(block) {
        const b = block.getBoundingClientRect();
        const c = document.querySelector('#center_col')?.getBoundingClientRect();
        let left = b.left, right = b.right;
        if (c && c.width > 200 && c.left < b.right && c.right > b.left) {
            left = Math.max(left, c.left);
            right = Math.min(right, c.right);
        }
        // Chữ của AI có thể rộng hơn cột kết quả: lấy mép phải xa nhất của các đoạn chữ
        // bắt đầu sát mép trái (cột nguồn bên phải bắt đầu xa hơn nên không bị tính)
        block.querySelectorAll('p, li, h2, h3, [role="heading"], div').forEach(el => {
            if (el.closest('.gac-bar')) return;
            if (![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) return;
            const r = el.getBoundingClientRect();
            if (r.width && Math.abs(r.left - left) < 60) right = Math.max(right, Math.min(r.right, b.right));
        });
        return { left, right, block: b };
    }

    let side = null;
    function layout() {
        const blocks = [...document.querySelectorAll('[data-gac-block]')];
        let target = null;
        blocks.forEach(block => {
            const col = columnOf(block);
            const bar = block.querySelector(':scope > .gac-bar');
            if (!bar || !col.block.width) return;
            const pad = parseFloat(getComputedStyle(block).paddingLeft) || 0;
            bar.style.setProperty('--gac-left', Math.max(0, Math.round(col.left - col.block.left - pad)) + 'px');
            bar.style.setProperty('--gac-width', Math.round(col.right - col.left) + 'px');
            // Khung AI đang nằm trong màn hình thì hiện nút thu gọn
            const b = block.getBoundingClientRect();
            if (!target && isOpen() && b.bottom > HEADER + 50 && b.top < innerHeight - 50) target = { b, col };
        });

        if (!target) {
            if (side) side.hidden = true;
            return;
        }
        if (!side || !side.isConnected) {
            side = document.createElement('button');
            side.id = 'gac-side';
            side.type = 'button';
            side.textContent = '▴\nThu gọn';
            side.addEventListener('click', () => setOpen(false));
            document.body.append(side);
        }
        side.hidden = false;
        const vw = root.clientWidth;
        const x = Math.min(target.col.right + 8, vw - SIDE_W - 4);
        const y = Math.min(Math.max(target.b.top + 4, HEADER), target.b.bottom - 50);
        side.style.left = Math.round(x) + 'px';
        side.style.top = Math.round(y) + 'px';
    }

    let frame = 0;
    const queueLayout = () => {
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); });
    };
    addEventListener('scroll', queueLayout, { passive: true });
    addEventListener('resize', queueLayout);
    // Nội dung AI dài ra/ngắn lại -> đặt lại vị trí
    const sizeWatch = new ResizeObserver(queueLayout);

    // ===== [C] TÌM KHUNG AI =====
    // Leo từ phần tử AI lên khung ngoài cùng mà chưa dính kết quả tìm kiếm thật
    function climb(el) {
        let cur = el;
        while (cur.parentElement && !cur.parentElement.matches(STOP)) {
            const parent = cur.parentElement;
            const hitsReal = [...parent.querySelectorAll(FOREIGN)]
                .some(x => !cur.contains(x) && !x.closest(AI_SEL));
            if (hitsReal) break;
            cur = parent;
        }
        return cur;
    }

    function findByLabel() {
        const area = document.querySelector('#rcnt, #main');
        if (!area) return [];
        const out = [];
        const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.length > 60 || !LABEL_RE.test(node.nodeValue.trim())) continue;
            const el = node.parentElement;
            // Bỏ qua link, thanh tab, script và nút của chính script này
            if (el && !el.closest('a, script, style, [role="navigation"], .gac-bar')) out.push(el);
        }
        return out;
    }

    // ===== [D] ÁP DỤNG =====
    function sync(attr, wanted) {
        document.querySelectorAll(`[${attr}]`).forEach(el => {
            if (wanted.has(el)) return;
            el.removeAttribute(attr);
            el.querySelectorAll(':scope > .gac-bar').forEach(b => b.remove());
        });
        wanted.forEach(el => { if (!el.hasAttribute(attr)) el.setAttribute(attr, ''); });
    }

    let lastQuery = null;
    function scan(useLabel) {
        // Tìm từ khoá mới (Google không tải lại trang) -> thu gọn lại
        const q = new URLSearchParams(location.search).get('q');
        if (q !== lastQuery) {
            lastQuery = q;
            root.removeAttribute('data-gac-open');
        }
        if (isAiMode()) {
            sync('data-gac-block', new Set());
            sync('data-gac-ask', new Set());
            return;
        }

        let hits = [...document.querySelectorAll(AI_SEL)];
        if (!hits.length) {
            // Dò theo chữ tốn hơn nên chỉ chạy ở lượt quét chậm
            if (!useLabel) return;
            hits = findByLabel();
        }
        let blocks = [...new Set(hits.filter(el => !el.closest(SKIP) && !el.matches(STOP)).map(climb))]
            .filter(b => !b.querySelector('#rso, #search'));
        // Khung lồng nhau thì chỉ giữ khung ngoài cùng
        blocks = blocks.filter(b => !blocks.some(o => o !== b && o.contains(b)));
        sync('data-gac-block', new Set(blocks));
        blocks.forEach(b => {
            let bar = b.querySelector(':scope > .gac-bar');
            if (!bar) b.prepend(bar = makeBar());
            setBarText(bar);
            sizeWatch.observe(b);
        });
        if (isOpen()) clickShowMore();   // nội dung tải trễ
        queueLayout();

        // Ô "Ask anything" nằm ngoài khung AI: đóng/mở cùng nút
        const asks = !blocks.length ? [] : [...document.querySelectorAll('textarea[placeholder]')]
            .filter(t => ASK_RE.test(t.placeholder.trim()) && !t.closest('[data-gac-block], #searchform'))
            .map(climb)
            .filter(a => !a.querySelector('#rso, #search, [data-gac-block]'));
        sync('data-gac-ask', new Set(asks));
    }

    // Quét nhanh ngay khi DOM đổi (trước khi vẽ nên không bị nháy), quét chậm để dò theo chữ
    let timer = null;
    new MutationObserver(() => {
        scan(false);
        if (!timer) timer = setTimeout(() => { timer = null; scan(true); }, 300);
    }).observe(document, { childList: true, subtree: true });
    scan(true);   // trang có thể đã dựng xong trước khi script chạy

    // ===== [E] MENU TAMPERMONKEY: thu gọn <-> ẩn hẳn =====
    root.toggleAttribute('data-gac-hide', GM_getValue('hide', false));
    GM_registerMenuCommand('Đổi chế độ: thu gọn ↔ ẩn hẳn', () => {
        const hide = !GM_getValue('hide', false);
        GM_setValue('hide', hide);
        root.toggleAttribute('data-gac-hide', hide);
        queueLayout();
    });
})();
