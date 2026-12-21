// ==UserScript==
// @name         Messenger Cleaner – ẩn banner Zalopay & thanh tin nhắn ghim
// @namespace    https://facebook.com/
// @version      1.7.1
// @description  Ẩn banner khuyến mãi thanh toán (Zalopay, Claim now...), thanh "tin nhắn đã ghim", tab Communities; ẩn ảnh/avatar/sticker theo người/nhóm chọn (nút ⚙️ cạnh chữ Chats), nút hiện/ẩn từng ảnh
// @match        https://www.facebook.com/*
// @match        https://web.facebook.com/*
// @match        https://www.messenger.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/messenger-cleaner.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/messenger-cleaner.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ============================================================
   * 1) CẤU HÌNH – sửa ở đây nếu Facebook đổi chữ
   * ============================================================ */
  // Từ khoá nhận diện banner khuyến mãi thanh toán (không phân biệt hoa/thường)
  const PROMO_REGEX = /zalo\s*pay|shopee\s*pay|\bmomo\b|vnpay|get\s+[\d.,]+\s+coins|nhận\s+[\d.,]+\s+xu/i;


  /* ---------- Bật/tắt từng tính năng, lưu lại ---------- */
  const get = (k, d) => { try { return GM_getValue(k, d); } catch (e) { return d; } };
  const set = (k, v) => { try { GM_setValue(k, v); } catch (e) {} };
  const opt = {
    promo: get('hidePromo', true),
    pin: get('hidePin', true),
    communities: get('hideCommunities', true),
    topnav: get('hideTopNav', true),   // ẩn Home/Video/Friends/Gaming trên thanh trên cùng (giữ Marketplace)
    debug: false, // chế độ kiểm tra: viền đỏ thay vì ẩn
  };

  /* ---------- CSS: ẩn hoặc viền đỏ khi debug ---------- */
  GM_addStyle(`
    [data-mc-hide] { display: none !important; }
    /* 📌 Thanh tin ghim: div role="button" aria-label="Pinned messages banner with last pinned message: ..." */
    html:not(.mc-show-pin) [role="button"][aria-label^="Pinned messages banner" i],
    html:not(.mc-show-pin) [role="button"][aria-label*="tin nhắn đã ghim" i] { display: none !important; }
    html.mc-debug:not(.mc-show-pin) [role="button"][aria-label^="Pinned messages banner" i] { display: flex !important; outline: 3px dashed #ff2e6e !important; opacity: .6; }
    /* Cột 1 kéo rộng/hẹp: các khối con có độ rộng cố định của Facebook giãn theo cột */
    [data-mc-fill] { width: 100% !important; max-width: none !important; min-width: 0 !important; }
    #mc-split { position: fixed; z-index: 2147483000; width: 8px; margin-left: -4px; cursor: col-resize; background: transparent; transition: background .15s; }
    #mc-split:hover, #mc-split.drag { background: rgba(120,140,255,.45); }
    html.mc-dragging, html.mc-dragging * { cursor: col-resize !important; user-select: none !important; }
    html.mc-debug [data-mc-hide] { display: block !important; outline: 3px dashed #ff2e6e !important; opacity: .6; }
  `);

  /* ============================================================
   * 2) TÌM HEADER CỦA KHUNG CHAT
   *    Header = hàng chứa nút gọi thoại / gọi video / ⓘ thông tin.
   *    Mọi "thanh" nằm SÁT NGAY DƯỚI header (banner Zalopay, thanh ghim) sẽ bị ẩn.
   * ============================================================ */
  const CALL_REGEX = /(voice|audio|video)\s*call|gọi\s*(thoại|video|điện)|cuộc gọi|conversation (information|settings)|chat (info|settings)|thông tin (về )?(cuộc )?trò chuyện/i;
  const MAX_BAR_H = 150; // banner Zalopay ~115px, thanh ghim ~50px

  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  // Phần tử trong bong bóng tin nhắn / ô nhập → không bao giờ ẩn
  const insideMessage = el =>
    !!el.closest('[role="row"], [role="gridcell"], [role="textbox"], [contenteditable="true"], [role="article"], [role="log"]');

  function findHeaders() {
    const heads = new Set();
    document.querySelectorAll('[aria-label]').forEach(btn => {
      if (!CALL_REGEX.test(btn.getAttribute('aria-label')) || !visible(btn)) return;
      // Leo lên tới hàng header đầy đủ (cao < 110px)
      let box = btn;
      while (box.parentElement && box.parentElement.getBoundingClientRect().height < 110) box = box.parentElement;
      heads.add(box);
    });
    return [...heads];
  }

  // Phần tử có nằm trong vùng cuộn (danh sách tin nhắn) không? → nếu có thì KHÔNG ẩn
  function inScroller(el, header) {
    let anc = header;
    while (anc && !anc.contains(el)) anc = anc.parentElement; // tổ tiên chung của header và el
    for (let n = el; n && n !== anc; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if (oy === 'auto' || oy === 'scroll') return true;
    }
    return false;
  }

  function mark(box, kind) {
    box.setAttribute('data-mc-hide', kind);
    console.info(`[Messenger Cleaner] 🧹 đã ẩn (${kind})`);
  }

  /* ============================================================
   * 3) QUÉT & ẨN: "chọc" vào điểm ngay dưới header bằng elementsFromPoint
   * ============================================================ */
  function scan() {
    if (!opt.promo) return;
    for (const header of findHeaders()) {
      const hr = header.getBoundingClientRect();
      let y = hr.bottom + 6;
      for (let i = 0; i < 4; i++) {           // tối đa 4 thanh xếp chồng dưới header
        const x = hr.left + Math.min(90, hr.width / 4);
        let bar = null;
        // elementsFromPoint trả về từ trong ra ngoài → giữ phần tử NGOÀI CÙNG còn thoả điều kiện
        for (const el of document.elementsFromPoint(x, y)) {
          if (header.contains(el) || el.contains(header)) continue;
          const r = el.getBoundingClientRect();
          if (r.top < hr.bottom - 3) continue;               // bắt đầu phía trên header → khung lớn
          if (r.height > MAX_BAR_H) continue;                // quá cao → khung tin nhắn
          if (r.width < hr.width * 0.6) continue;            // quá hẹp → chỉ là chi tiết bên trong
          if (insideMessage(el) || inScroller(el, header)) continue;
          if (el.querySelector('[role="textbox"], [contenteditable="true"], [role="grid"], [role="row"]')) continue;
          bar = el;
        }
        if (!bar) break;
        // Chỉ ẩn khi có chữ khuyến mãi (Zalopay, coins...). Thanh khác → bỏ qua, xét thanh tiếp theo
        if (opt.promo && PROMO_REGEX.test(bar.textContent)) mark(bar, 'promo');
        else y = bar.getBoundingClientRect().bottom + 6;
      }
    }
  }

  // Bỏ ẩn tất cả (khi tắt tính năng)
  function unhide(kind) {
    document.querySelectorAll(`[data-mc-hide="${kind}"]`).forEach(e => e.removeAttribute('data-mc-hide'));
  }

  /* ============================================================
   * 3b) ẨN ẢNH / AVATAR THEO NGƯỜI-NHÓM (giống Zalo Web+)
   *     - Chat trong danh sách ẩn → làm mờ mọi ảnh, video, avatar trong khung chat
   *       và avatar + ảnh xem trước của chat đó ở cột trái.
   *     - Mỗi ảnh/video trong chat có nút nhỏ 👁/🙈 để hiện/ẩn riêng ảnh đó (nhớ theo attachment_id).
   * ============================================================ */
  let hiddenChats = get('hiddenChats', {});      // { threadId: tên chat }
  let imgOverride = get('imgOverride', {});      // { attachmentId: 'show' | 'hide' }

  // Âm báo ngắn sau mỗi thao tác đã lưu
  let actx = null;
  function beep() {
    try {
      actx = actx || new AudioContext();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(880, actx.currentTime);
      o.frequency.setValueAtTime(1320, actx.currentTime + 0.08);
      g.gain.setValueAtTime(0.12, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.25);
      o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.26);
    } catch (e) {}
  }

  // :where() giữ độ ưu tiên CSS thấp để luật "hiện riêng ảnh này" thắng được luật làm mờ
  const MEDIA = 'img:where([src*="fbcdn.net"]:not([src*="static.xx"]):not([src*="emoji"]))';
  const STICKER = '[role="img"]:where([style*="background-image"])';   // sticker = div có ảnh nền
  GM_addStyle(`
    html[data-mp-hide-cur] [data-mp-pane] ${MEDIA},
    html[data-mp-hide-cur] [data-mp-pane] video,
    html[data-mp-hide-cur] [data-mp-pane] svg image,
    html[data-mp-hide-cur] [data-mp-pane] ${STICKER},
    html[data-mp-hide-cur] [data-mp-pane] img:where([src*="giphy"], [src*="tenor"], [src*="external"]),
    [data-mp-pane] [data-mp-img="hide"] ${STICKER},
    [data-mp-row] ${MEDIA}, [data-mp-row] svg image,
    [data-mp-pane] [data-mp-img="hide"] ${MEDIA},
    [data-mp-pane] [data-mp-img="hide"] video { filter: blur(22px) !important; }
    html[data-mp-hide-cur] [data-mp-pane] [data-mp-img="show"] img,
    html[data-mp-hide-cur] [data-mp-pane] [data-mp-img="show"] video,
    html[data-mp-hide-cur] [data-mp-pane] [data-mp-img="show"] [role="img"] { filter: none !important; }
    .mp-eye { position: absolute; top: 6px; left: 6px; z-index: 5; width: 26px; height: 26px; border: 0;
      border-radius: 50%; background: rgba(0,0,0,.55); color: #fff; font-size: 14px; line-height: 26px;
      text-align: center; cursor: pointer; padding: 0; opacity: .75; }
    .mp-eye:hover { opacity: 1; }
    .mp-toggle { width: 36px; height: 36px; border: 0; border-radius: 50%; background: transparent;
      font-size: 18px; cursor: pointer; flex: 0 0 auto; margin-left: 6px; }
    [data-mp-title] { display: flex !important; align-items: center; }
    [data-mp-head] { display: flex !important; align-items: center; gap: 4px; }
    .mp-headbtn { width: 30px; height: 30px; border: 0; border-radius: 50%; background: transparent;
      font-size: 16px; cursor: pointer; flex: 0 0 auto; padding: 0; }
    .mp-headbtn:hover { background: rgba(127,127,127,.2); }
    .mp-toggle:hover { background: rgba(127,127,127,.2); }
    #mp-panel { position: fixed; top: 70px; left: 20px; z-index: 99999; width: 320px; max-height: 70vh; overflow: auto;
      background: #242526; color: #e4e6eb; border-radius: 12px; box-shadow: 0 8px 28px rgba(0,0,0,.5);
      font: 14px/1.4 system-ui, sans-serif; padding: 12px; }
    #mp-panel .mp-row { display: flex; align-items: center; gap: 8px; padding: 6px 4px; border-bottom: 1px solid #3a3b3c; }
    #mp-panel .mp-row span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #mp-panel button { border: 0; border-radius: 6px; padding: 4px 8px; cursor: pointer; background: #3a3b3c; color: #e4e6eb; }
    #mp-panel button.mp-del { background: #5c1f2a; }
    #mp-panel button.mp-on { background: #2d5a3a; }
    #mp-panel h4 { margin: 12px 0 4px; font-size: 13px; opacity: .7; font-weight: 600; }
  `);

  // ID chat hiện tại từ URL: /messages/t/ID, /messages/e2ee/t/ID, messenger.com/t/ID
  const curThread = () => (location.pathname.match(/\/(?:e2ee\/)?t\/([^/?#]+)/) || [])[1] || '';
  const threadOfHref = href => ((href || '').match(/\/(?:e2ee\/)?t\/([^/?#]+)/) || [])[1] || '';

  // Tên chat hiện tại (dùng cho danh sách quản lý)
  function curName() {
    const log = document.querySelector('[role="log"][aria-label]');
    const m = log && log.getAttribute('aria-label').match(/(?:conversation with|cuộc trò chuyện với)\s+(.+)$/i);
    return m ? m[1].trim() : curThread();
  }

  // Khung chat = tổ tiên của role="log" có chứa header (nút gọi / thông tin)
  function findPane() {
    const log = document.querySelector('[role="log"]');
    if (!log) return null;
    for (let n = log.parentElement; n && n !== document.body; n = n.parentElement) {
      const lbl = [...n.querySelectorAll('[aria-label]')].some(b => CALL_REGEX.test(b.getAttribute('aria-label')));
      if (lbl) return n;
    }
    return log;
  }

  function toggleChat() {
    const id = curThread();
    if (!id) return alert('Hãy mở một cuộc trò chuyện trước.');
    if (hiddenChats[id]) delete hiddenChats[id]; else hiddenChats[id] = curName();
    set('hiddenChats', hiddenChats); beep(); applyMedia();
  }

  // Nút ⚙️ cài đặt đặt cạnh tiêu đề "Chats" ở góc trái trên cùng
  function settingsButton() {
    if (document.querySelector('.mp-toggle')) return;
    const h1 = [...document.querySelectorAll('h1')].find(h => /^(chats|đoạn chat)$/i.test(h.textContent.trim()) && visible(h));
    if (!h1) return;
    const box = h1.parentElement && h1.parentElement.parentElement;   // div bọc <span><h1>
    if (!box) return;
    box.setAttribute('data-mp-title', '');
    const btn = document.createElement('button');
    btn.className = 'mp-toggle';
    btn.textContent = '⚙️';
    btn.title = 'Messenger Cleaner – cài đặt';
    btn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      document.getElementById('mp-panel') ? document.getElementById('mp-panel').remove() : openPanel();
    });
    box.appendChild(btn);
  }

  // Nút 🐵/🙈 cạnh tên người/nhóm ở header chat (ngoài nút trong bảng ⚙️)
  const SR_HEAD = /^(conversation with|messages|tin nhắn|cuộc trò chuyện với)/i;   // h3 ẩn cho trình đọc màn hình
  function headerButton(pane) {
    let btn = pane.querySelector('.mp-headbtn');
    if (!btn) {
      const h3 = [...pane.querySelectorAll('h3')].find(h => !SR_HEAD.test(h.textContent.trim()) && !h.closest('[role="log"]') && visible(h));
      if (!h3 || !h3.parentElement) return;
      h3.parentElement.setAttribute('data-mp-head', '');
      btn = document.createElement('button');
      btn.className = 'mp-headbtn';
      btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleChat(); });
      h3.after(btn);
    }
    const on = !!hiddenChats[curThread()];
    const txt = on ? '🙈' : '🐵';
    if (btn.textContent !== txt) btn.textContent = txt;   // chỉ đổi khi khác, tránh vòng lặp MutationObserver
    btn.title = on ? 'Đang ẩn ảnh/sticker/avatar chat này – bấm để hiện' : 'Ẩn ảnh/sticker/avatar chat này';
  }

  // Nút 👁/🙈 trên từng ảnh/video trong chat
  function imageButtons(pane, chatHidden) {
    const items = [
      ...[...pane.querySelectorAll('a[href*="/messenger_media"]')].map(a => ({ el: a, id: (a.href.match(/attachment_id=(\d+)/) || [])[1] })),
      ...[...pane.querySelectorAll('[role="log"] video')].filter(v => !v.closest('a[href*="/messenger_media"]'))
        .map(v => ({ el: v, id: 'v:' + ((v.currentSrc || v.src || '').split('?')[0].split('/').pop()) })),
      ...[...pane.querySelectorAll(`[role="log"] ${STICKER}`)].filter(d => !d.closest('a[href*="/messenger_media"]'))
        .map(d => ({ el: d, id: 's:' + ((d.style.backgroundImage.match(/\/([^/?"]+)\?/) || [])[1] || '') })),
    ];
    for (const { el, id } of items) {
      const wrap = el.parentElement;
      if (!wrap || !id || /:$/.test(id)) continue;
      wrap.setAttribute('data-mp-wrap', '');
      // Chỉ thêm relative khi khối đang static; KHÔNG đè absolute/fixed của Facebook (đè sẽ làm khối ảnh cao 0 → ảnh biến mất)
      if (!wrap.style.position && getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
      const state = imgOverride[id] || (chatHidden ? 'hide' : 'show');
      if (imgOverride[id]) wrap.setAttribute('data-mp-img', imgOverride[id]); else wrap.removeAttribute('data-mp-img');
      let eye = wrap.querySelector(':scope > .mp-eye');
      if (!eye) {
        eye = document.createElement('button');
        eye.className = 'mp-eye';
        eye.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation();
          const now = imgOverride[id] || (hiddenChats[curThread()] ? 'hide' : 'show');
          const next = now === 'hide' ? 'show' : 'hide';
          // Về đúng mặc định của chat thì xoá override cho gọn
          if (next === (hiddenChats[curThread()] ? 'hide' : 'show')) delete imgOverride[id]; else imgOverride[id] = next;
          set('imgOverride', imgOverride); beep(); applyMedia();
        });
        wrap.appendChild(eye);
      }
      const txt = state === 'hide' ? '👁' : '🙈';
      if (eye.textContent !== txt) eye.textContent = txt;   // chỉ đổi khi khác, tránh vòng lặp MutationObserver
      eye.title = state === 'hide' ? 'Hiện ảnh này' : 'Ẩn ảnh này';
    }
  }

  function applyMedia() {
    settingsButton();
    const id = curThread();
    const chatHidden = !!(id && hiddenChats[id]);
    if (chatHidden && hiddenChats[id] === id) { hiddenChats[id] = curName(); set('hiddenChats', hiddenChats); } // bổ sung tên
    document.documentElement.toggleAttribute('data-mp-hide-cur', chatHidden);
    // Cột trái: avatar + ảnh xem trước của chat bị ẩn
    document.querySelectorAll('a[href*="/t/"]').forEach(a => {
      a.toggleAttribute('data-mp-row', !!hiddenChats[threadOfHref(a.getAttribute('href'))]);
    });
    const pane = findPane();
    if (!pane) return;
    document.querySelectorAll('[data-mp-pane]').forEach(p => p !== pane && p.removeAttribute('data-mp-pane'));
    pane.setAttribute('data-mp-pane', '');
    headerButton(pane);
    imageButtons(pane, chatHidden);
  }

  // Bảng cài đặt (mở bằng nút ⚙️ cạnh "Chats"): chat đang mở, công tắc, danh sách chat ẩn (xoá cần xác nhận)
  function openPanel() {
    document.getElementById('mp-panel')?.remove();
    const p = document.createElement('div');
    p.id = 'mp-panel';
    const btn = document.querySelector('.mp-toggle');
    if (btn) { const r = btn.getBoundingClientRect(); p.style.top = (r.bottom + 8) + 'px'; p.style.left = Math.max(8, r.left - 20) + 'px'; }
    p.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center">
        <b>⚙️ Messenger Cleaner</b><button data-x>✕</button></div>`;
    const add = (html, fn) => {
      const row = document.createElement('div'); row.className = 'mp-row'; row.innerHTML = html;
      if (fn) row.querySelector('button').addEventListener('click', fn);
      p.appendChild(row); return row;
    };
    const head = t => { const h = document.createElement('h4'); h.textContent = t; p.appendChild(h); };

    head('Chat đang mở');
    const id = curThread();
    if (id) {
      const on = !!hiddenChats[id];
      const r = add(`<span></span><button class="${on ? 'mp-on' : ''}">${on ? '🙈 Đang ẩn ảnh' : '🐵 Ẩn ảnh/sticker'}</button>`,
        () => { toggleChat(); openPanel(); });
      r.querySelector('span').textContent = curName();
    } else add('<span style="opacity:.7">Chưa mở cuộc trò chuyện nào</span>');

    head('Tuỳ chọn');
    const sw = (label, key, store, after) => add(`<span>${label}</span><button class="${opt[key] ? 'mp-on' : ''}">${opt[key] ? 'BẬT' : 'TẮT'}</button>`,
      () => { opt[key] = !opt[key]; set(store, opt[key]); after(); beep(); openPanel(); });
    sw('💳 Ẩn banner Zalopay', 'promo', 'hidePromo', () => opt.promo ? scan() : unhide('promo'));
    sw('📌 Ẩn thanh tin ghim', 'pin', 'hidePin', () => document.documentElement.classList.toggle('mc-show-pin', !opt.pin));
    sw('👥 Ẩn tab Communities', 'communities', 'hideCommunities', () => opt.communities ? hideCommunities() : unhide('communities'));
    sw('🧭 Ẩn Home/Video/Friends/Gaming (giữ Marketplace)', 'topnav', 'hideTopNav', () => opt.topnav ? hideTopNav() : unhide('topnav'));

    const ids = Object.keys(hiddenChats);
    head(`Chat đang ẩn ảnh/avatar/sticker (${ids.length})`);
    if (!ids.length) add('<span style="opacity:.7">Chưa có chat nào</span>');
    for (const cid of ids) {
      const row = add(`<span></span><button class="mp-del">Bỏ ẩn</button>`, () => {
        if (!confirm(`Bỏ "${hiddenChats[cid]}" khỏi danh sách ẩn ảnh?`)) return;
        delete hiddenChats[cid]; set('hiddenChats', hiddenChats); beep(); applyMedia(); openPanel();
      });
      row.querySelector('span').textContent = hiddenChats[cid];
      row.querySelector('span').title = cid;
    }
    p.querySelector('[data-x]').addEventListener('click', () => p.remove());
    document.body.appendChild(p);
  }
  // Bấm ra ngoài bảng thì đóng
  document.addEventListener('click', e => {
    const p = document.getElementById('mp-panel');
    if (p && !p.contains(e.target) && !e.target.closest('.mp-toggle')) p.remove();
  }, true);

  /* ============================================================
   * 3c) ẨN TAB "Communities" Ở CỘT TRÁI (All / Unread / Groups / Communities)
   * ============================================================ */
  const COMMUNITY_REGEX = /^(communities|cộng đồng)$/i;
  function hideCommunities() {
    if (!opt.communities) return;
    document.querySelectorAll('[role="tab"]').forEach(tab => {
      if (!COMMUNITY_REGEX.test(tab.textContent.trim())) return;
      let box = tab;   // ẩn cả khối bọc (con trực tiếp của tablist) để không để lại khoảng trống
      while (box.parentElement && box.parentElement.getAttribute('role') !== 'tablist') box = box.parentElement;
      if (!box.hasAttribute('data-mc-hide')) mark(box.parentElement ? box : tab, 'communities');
    });
  }


  /* ============================================================
   * 3d) THANH KÉO GIỮA CỘT 1 (danh sách chat) VÀ CỘT 2 (khung chat)
   *     Cố định: cột 1 = COL1_W px, cột 2 = CHAT_W px (tổng TOTAL_W). Phần trống bên phải = nền tối.
   *     Kéo thanh = dời ranh giới (cột 1 rộng ra thì cột 2 hẹp lại, tổng không đổi).
   *     Độ rộng kéo được LƯU (GM_setValue 'col1W'), F5 vẫn giữ. Double-click thanh = về 400/800.
   * ============================================================ */
  const COL1_W = 400;      // độ rộng mặc định cột 1 (danh sách chat)
  const CHAT_W = 800;      // độ rộng mặc định cột 2 (khung chat)
  const TOTAL_W = COL1_W + CHAT_W;
  const COL1_MIN = 260;    // cột 1 không hẹp hơn
  const COL2_MIN = 360;    // cột 2 không hẹp hơn
  const DARK_BG = '#18191a'; // nền tối cho phần trống (màu nền dark mode của Facebook)
  let col1 = null, col2 = null, fbW = 0;
  let savedW = get('col1W', null);   // độ rộng cột 1 người dùng đã kéo (null = mặc định)

  GM_addStyle(`[data-mc-cols] { background: ${DARK_BG} !important; justify-content: center !important; }`); // nền tối + căn giữa các cột

  // Cột 1 = tổ tiên của tiêu đề "Chats" cao gần hết màn hình, có cha rộng hơn hẳn
  function findCol1() {
    const h1 = [...document.querySelectorAll('h1')].find(h => /^(chats|đoạn chat)$/i.test(h.textContent.trim()) && visible(h));
    if (!h1) return null;
    for (let n = h1; n.parentElement && n.parentElement !== document.body; n = n.parentElement) {
      const r = n.getBoundingClientRect(), pr = n.parentElement.getBoundingClientRect();
      if (r.height >= innerHeight * 0.6 && pr.width > r.width + 300) return n;
    }
    return null;
  }

  // Cột 2 = cột anh em rộng nhất của cột 1 (đánh dấu lần đầu, sau đó dùng lại vì khi đã cố định có thể không còn rộng nhất)
  function findCol2() {
    const parent = col1.parentElement;
    const marked = parent.querySelector(':scope > [data-mc-col2]');
    if (marked) return marked;
    const kids = [...parent.children].filter(k => k !== col1 && k.getBoundingClientRect().width > 0);
    kids.sort((x, y) => y.getBoundingClientRect().width - x.getBoundingClientRect().width);
    if (kids[0]) kids[0].setAttribute('data-mc-col2', '');
    return kids[0] || null;
  }

  function fix(el, w, shrink) {
    for (const k of ['width', 'max-width', 'flex-basis']) el.style.setProperty(k, w + 'px', 'important');
    el.style.setProperty('flex-grow', '0', 'important');
    el.style.setProperty('flex-shrink', shrink ? '1' : '0', 'important');
  }

  // w = độ rộng cột 1; cột 2 = TOTAL_W - w
  function setCols(w) {
    w = Math.round(Math.max(COL1_MIN, Math.min(w, TOTAL_W - COL2_MIN)));
    fix(col1, w, false);
    col1.style.setProperty('min-width', w + 'px', 'important');
    // Khối con mang độ rộng cố định cũ của Facebook (fbW) → cho giãn 100% theo cột
    col1.querySelectorAll(':scope > *, :scope > * > *, :scope > * > * > *, :scope > * > * > * > *').forEach(el => {
      if (!el.hasAttribute('data-mc-fill') && Math.abs(el.getBoundingClientRect().width - fbW) < 2) el.setAttribute('data-mc-fill', '');
    });
    col2 = findCol2();
    if (col2) {
      fix(col2, TOTAL_W - w, true);   // màn hình hẹp thì cột 2 được co lại
      col2.style.setProperty('min-width', COL2_MIN + 'px', 'important');
    }
    col1.parentElement.setAttribute('data-mc-cols', '');   // nền tối cho phần trống bên phải
    return w;
  }

  function splitter() {
    const c = findCol1();
    if (!c) { document.getElementById('mc-split')?.remove(); return; }
    if (c !== col1) { col1 = c; fbW = c.getBoundingClientRect().width; }
    setCols(savedW ?? COL1_W);
    let bar = document.getElementById('mc-split');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mc-split';
      bar.title = 'Kéo để đổi độ rộng (tự lưu) · Double-click: về 400px / 800px';
      bar.addEventListener('pointerdown', e => {
        e.preventDefault(); bar.setPointerCapture(e.pointerId);
        bar.classList.add('drag'); document.documentElement.classList.add('mc-dragging');
      });
      bar.addEventListener('pointermove', e => {
        if (!bar.classList.contains('drag') || !col1) return;
        savedW = setCols(e.clientX - col1.getBoundingClientRect().left);
        placeSplit();
      });
      bar.addEventListener('pointerup', () => {
        if (!bar.classList.contains('drag')) return;
        bar.classList.remove('drag'); document.documentElement.classList.remove('mc-dragging');
        set('col1W', savedW); beep();   // lưu lại, F5 vẫn giữ
      });
      bar.addEventListener('dblclick', resetCols);
      document.body.appendChild(bar);
    }
    placeSplit();
  }
  // Về mặc định 400 / 800 và xoá độ rộng đã lưu
  function resetCols() { savedW = null; set('col1W', null); beep(); splitter(); }

  // Đặt thanh kéo ngay mép phải cột 1
  function placeSplit() {
    const bar = document.getElementById('mc-split');
    if (!bar || !col1) return;
    const r = col1.getBoundingClientRect();
    Object.assign(bar.style, { left: r.right + 'px', top: r.top + 'px', height: r.height + 'px' });
  }
  addEventListener('resize', () => { if (col1) { setCols(savedW ?? COL1_W); placeSplit(); } });

  /* ============================================================
   * 3e) ẨN NÚT Home / Video / Friends / Gaming TRÊN THANH TRÊN CÙNG (giữ Marketplace)
   *     Chỉ trên trang tin nhắn (/messages). Không dựa vào chữ: tìm link Marketplace,
   *     leo lên tới danh sách nút, ẩn mọi nút anh em khác có link.
   * ============================================================ */
  function hideTopNav() {
    if (!opt.topnav || !/^\/messages/.test(location.pathname)) return;
    const banner = document.querySelector('[role="banner"]');
    const mkt = banner && banner.querySelector('a[href*="/marketplace"]');
    if (!mkt) return;
    let box = mkt;
    while (box.parentElement && box.parentElement !== banner && box.parentElement.querySelectorAll('a[href]').length < 3) box = box.parentElement;
    const list = box.parentElement;
    if (!list || list === banner) return;
    [...list.children].forEach(k => {
      if (k !== box && k.querySelector('a[href]') && !k.hasAttribute('data-mc-hide')) mark(k, 'topnav');
    });
  }

  /* ============================================================
   * 4) THEO DÕI THAY ĐỔI (Messenger là SPA, đổi chat không tải lại trang)
   * ============================================================ */
  document.documentElement.classList.toggle('mc-show-pin', !opt.pin);
  const runAll = () => { scan(); hideCommunities(); applyMedia(); hideTopNav(); splitter(); };
  let timer = null;
  new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; runAll(); }, 300); // gom nhiều thay đổi lại, quét 1 lần
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  runAll();

  /* ============================================================
   * 5) MENU TAMPERMONKEY + PHÍM TẮT
   * ============================================================ */
  GM_registerMenuCommand(`💳 Ẩn banner Zalopay: ${opt.promo ? 'BẬT' : 'TẮT'} (bấm để đổi)`, () => {
    opt.promo = !opt.promo; set('hidePromo', opt.promo);
    opt.promo ? scan() : unhide('promo');
    alert(`Ẩn banner khuyến mãi: ${opt.promo ? 'BẬT' : 'TẮT'}`);
  });
  GM_registerMenuCommand(`📌 Ẩn thanh tin ghim: ${opt.pin ? 'BẬT' : 'TẮT'} (bấm để đổi)`, () => {
    opt.pin = !opt.pin; set('hidePin', opt.pin);
    document.documentElement.classList.toggle('mc-show-pin', !opt.pin);
    alert(`Ẩn thanh tin ghim: ${opt.pin ? 'BẬT' : 'TẮT'}`);
  });

  GM_registerMenuCommand(`👥 Ẩn tab Communities: ${opt.communities ? 'BẬT' : 'TẮT'} (bấm để đổi)`, () => {
    opt.communities = !opt.communities; set('hideCommunities', opt.communities);
    opt.communities ? hideCommunities() : unhide('communities');
    beep();
    alert(`Ẩn tab Communities: ${opt.communities ? 'BẬT' : 'TẮT'}`);
  });
  GM_registerMenuCommand(`🧭 Ẩn Home/Video/Friends/Gaming: ${opt.topnav ? 'BẬT' : 'TẮT'} (bấm để đổi)`, () => {
    opt.topnav = !opt.topnav; set('hideTopNav', opt.topnav);
    opt.topnav ? hideTopNav() : unhide('topnav');
    beep();
    alert(`Ẩn Home/Video/Friends/Gaming: ${opt.topnav ? 'BẬT' : 'TẮT'}`);
  });
  GM_registerMenuCommand('↔️ Cột về mặc định (400px / 800px)', resetCols);
  GM_registerMenuCommand('🙈 Ẩn/hiện ảnh + avatar của chat đang mở', toggleChat);
  GM_registerMenuCommand('⚙️ Mở bảng cài đặt', openPanel);

  // 🔎 Xuất thông tin để gửi Claude (chỉ tên nhãn nút & kích thước, KHÔNG có nội dung tin nhắn)
  GM_registerMenuCommand('🔎 Xuất thông tin để gửi Claude (xem Console)', () => {
    const heads = findHeaders();
    const labels = [...document.querySelectorAll('[aria-label]')]
      .filter(el => visible(el) && el.getBoundingClientRect().top < 260 && !insideMessage(el))
      .map(el => ({ tag: el.tagName, role: el.getAttribute('role') || '', ariaLabel: el.getAttribute('aria-label'),
                    top: Math.round(el.getBoundingClientRect().top), h: Math.round(el.getBoundingClientRect().height) }));
    console.info('[Messenger Cleaner] số header tìm thấy:', heads.length);
    console.table(labels.slice(0, 60));
    alert(`Tìm thấy ${heads.length} header. Đã in bảng vào Console (F12) – chụp gửi Claude nhé.`);
  });

  // Alt+Shift+H: bật/tắt chế độ kiểm tra (hiện lại phần bị ẩn với viền đỏ)
  document.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && e.code === 'KeyH') {
      opt.debug = !opt.debug;
      document.documentElement.classList.toggle('mc-debug', opt.debug);
      console.log('[Messenger Cleaner] chế độ kiểm tra:', opt.debug ? 'BẬT' : 'TẮT');
    }
  });

  console.info('[Messenger Cleaner] đã chạy ✅', opt);
  document.documentElement.setAttribute('data-mc-loaded', '1.7.1'); // dấu hiệu script đã chạy
})();