// ==UserScript==
// @name         Messenger Cleaner – ẩn banner Zalopay & thanh tin nhắn ghim
// @namespace    https://facebook.com/
// @version      1.3.0
// @description  Ẩn banner khuyến mãi thanh toán (Zalopay, Claim now...), thanh "tin nhắn đã ghim", tab Communities; ẩn ảnh/avatar theo người/nhóm chọn, nút hiện/ẩn từng ảnh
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
    debug: false, // chế độ kiểm tra: viền đỏ thay vì ẩn
  };

  /* ---------- CSS: ẩn hoặc viền đỏ khi debug ---------- */
  GM_addStyle(`
    [data-mc-hide] { display: none !important; }
    /* 📌 Thanh tin ghim: div role="button" aria-label="Pinned messages banner with last pinned message: ..." */
    html:not(.mc-show-pin) [role="button"][aria-label^="Pinned messages banner" i],
    html:not(.mc-show-pin) [role="button"][aria-label*="tin nhắn đã ghim" i] { display: none !important; }
    html.mc-debug:not(.mc-show-pin) [role="button"][aria-label^="Pinned messages banner" i] { display: flex !important; outline: 3px dashed #ff2e6e !important; opacity: .6; }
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
  GM_addStyle(`
    html[data-mp-hide-cur] [data-mp-pane] ${MEDIA},
    html[data-mp-hide-cur] [data-mp-pane] video,
    html[data-mp-hide-cur] [data-mp-pane] svg image,
    [data-mp-row] ${MEDIA}, [data-mp-row] svg image,
    [data-mp-pane] [data-mp-img="hide"] ${MEDIA},
    [data-mp-pane] [data-mp-img="hide"] video { filter: blur(22px) !important; }
    html[data-mp-hide-cur] [data-mp-pane] [data-mp-img="show"] img,
    html[data-mp-hide-cur] [data-mp-pane] [data-mp-img="show"] video { filter: none !important; }
    [data-mp-wrap] { position: relative !important; }
    .mp-eye { position: absolute; top: 6px; left: 6px; z-index: 5; width: 26px; height: 26px; border: 0;
      border-radius: 50%; background: rgba(0,0,0,.55); color: #fff; font-size: 14px; line-height: 26px;
      text-align: center; cursor: pointer; padding: 0; opacity: .75; }
    .mp-eye:hover { opacity: 1; }
    .mp-toggle { width: 36px; height: 36px; border: 0; border-radius: 50%; background: transparent;
      font-size: 18px; cursor: pointer; flex: 0 0 auto; }
    .mp-toggle:hover { background: rgba(127,127,127,.2); }
    #mp-panel { position: fixed; top: 70px; right: 20px; z-index: 99999; width: 320px; max-height: 70vh; overflow: auto;
      background: #242526; color: #e4e6eb; border-radius: 12px; box-shadow: 0 8px 28px rgba(0,0,0,.5);
      font: 14px/1.4 system-ui, sans-serif; padding: 12px; }
    #mp-panel .mp-row { display: flex; align-items: center; gap: 8px; padding: 6px 4px; border-bottom: 1px solid #3a3b3c; }
    #mp-panel .mp-row span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #mp-panel button { border: 0; border-radius: 6px; padding: 4px 8px; cursor: pointer; background: #3a3b3c; color: #e4e6eb; }
    #mp-panel button.mp-del { background: #5c1f2a; }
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

  // Nút 🙈 ở header chat, đặt cạnh nút ⓘ thông tin
  function headerButton(pane) {
    let btn = pane.querySelector('.mp-toggle');
    if (!btn) {
      const info = [...pane.querySelectorAll('[aria-label]')]
        .find(b => /conversation (information|settings)|chat (info|settings)|thông tin/i.test(b.getAttribute('aria-label')) && visible(b));
      if (!info) return;
      let w = info;   // leo lên tới phần tử nằm trong hàng nút (cha có ≥ 2 con)
      while (w.parentElement && w.parentElement.children.length < 2 && pane.contains(w.parentElement)) w = w.parentElement;
      btn = document.createElement('button');
      btn.className = 'mp-toggle';
      btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleChat(); });
      w.parentElement.insertBefore(btn, w);
    }
    const on = !!hiddenChats[curThread()];
    const txt = on ? '🙈' : '🐵';
    if (btn.textContent !== txt) btn.textContent = txt;   // chỉ đổi khi khác, tránh vòng lặp MutationObserver
    btn.title = on ? 'Đang ẩn ảnh/avatar chat này – bấm để hiện' : 'Bấm để ẩn ảnh/avatar chat này';
  }

  // Nút 👁/🙈 trên từng ảnh/video trong chat
  function imageButtons(pane, chatHidden) {
    const items = [
      ...[...pane.querySelectorAll('a[href*="/messenger_media"]')].map(a => ({ el: a, id: (a.href.match(/attachment_id=(\d+)/) || [])[1] })),
      ...[...pane.querySelectorAll('[role="log"] video')].filter(v => !v.closest('a[href*="/messenger_media"]'))
        .map(v => ({ el: v, id: 'v:' + ((v.currentSrc || v.src || '').split('?')[0].split('/').pop()) })),
    ];
    for (const { el, id } of items) {
      const wrap = el.parentElement;
      if (!wrap || !id) continue;
      wrap.setAttribute('data-mp-wrap', '');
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

  // Bảng quản lý danh sách chat đang ẩn ảnh (xoá cần xác nhận)
  function openPanel() {
    document.getElementById('mp-panel')?.remove();
    const p = document.createElement('div');
    p.id = 'mp-panel';
    const ids = Object.keys(hiddenChats);
    p.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <b>🙈 Chat đang ẩn ảnh/avatar (${ids.length})</b><button data-x>✕</button></div>` +
      (ids.length ? '' : '<div style="opacity:.7">Chưa có chat nào. Mở chat rồi bấm 🐵 ở header.</div>');
    for (const id of ids) {
      const row = document.createElement('div');
      row.className = 'mp-row';
      row.innerHTML = `<span></span><button class="mp-del">Bỏ ẩn</button>`;
      row.querySelector('span').textContent = hiddenChats[id];
      row.querySelector('span').title = id;
      row.querySelector('.mp-del').addEventListener('click', () => {
        if (!confirm(`Bỏ "${hiddenChats[id]}" khỏi danh sách ẩn ảnh?`)) return;
        delete hiddenChats[id]; set('hiddenChats', hiddenChats); beep(); applyMedia(); openPanel();
      });
      p.appendChild(row);
    }
    p.querySelector('[data-x]').addEventListener('click', () => p.remove());
    document.body.appendChild(p);
  }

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
   * 4) THEO DÕI THAY ĐỔI (Messenger là SPA, đổi chat không tải lại trang)
   * ============================================================ */
  document.documentElement.classList.toggle('mc-show-pin', !opt.pin);
  const runAll = () => { scan(); hideCommunities(); applyMedia(); };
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
  GM_registerMenuCommand('🙈 Ẩn/hiện ảnh + avatar của chat đang mở', toggleChat);
  GM_registerMenuCommand('📋 Danh sách chat đang ẩn ảnh', openPanel);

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
  document.documentElement.setAttribute('data-mc-loaded', '1.3.0'); // dấu hiệu script đã chạy
})();