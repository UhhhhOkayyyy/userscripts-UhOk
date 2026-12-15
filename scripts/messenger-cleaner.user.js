// ==UserScript==
// @name         Messenger Cleaner – ẩn banner Zalopay & thanh tin nhắn ghim
// @namespace    https://facebook.com/
// @version      1.2.1
// @description  Ẩn banner khuyến mãi thanh toán (Zalopay, Claim now...) và thanh "tin nhắn đã ghim" trên Facebook Messenger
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
   * 4) THEO DÕI THAY ĐỔI (Messenger là SPA, đổi chat không tải lại trang)
   * ============================================================ */
  document.documentElement.classList.toggle('mc-show-pin', !opt.pin);
  let timer = null;
  new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; scan(); }, 300); // gom nhiều thay đổi lại, quét 1 lần
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();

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
  document.documentElement.setAttribute('data-mc-loaded', '1.2.0'); // dấu hiệu script đã chạy
})();