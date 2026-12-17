// ==UserScript==
// @name         Google Chat – Tô vàng tin chưa đọc + xem trước + Theme
// @namespace    canh.gchat.layout
// @version      0.5.0
// @description  Giữ giao diện gốc. Tô vàng + nhấp nháy hội thoại chưa đọc; rê chuột để xem trước tin nhắn cuối (không bị tính là đã đọc); nút đổi theme ở thanh bên trái.
// @match        https://chat.google.com/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-chat-plus.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/google-chat-plus.user.js
// ==/UserScript==

(function () {
  'use strict';

  const PREVIEW_LINES = 8;            // Số dòng tối đa của khung xem trước
  const PREVIEW_DELAY = 350;          // Thời gian rê chuột trước khi hiện xem trước (ms)
  const STORE_KEY = 'cgc-enabled';    // Bật/tắt tô vàng + xem trước
  const THEME_KEY = 'cgc-theme-state';// Trạng thái theme: thứ tự, ghim, đã xoá, đang dùng

  // Mục hội thoại trong danh sách Today / Earlier của Home
  const ITEM_SEL = 'section[aria-labelledby] [role="listitem"][data-group-id]';

  // Đọc/ghi localStorage an toàn
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } }
  };
  let enabled = store.get(STORE_KEY) !== '0';

  // ---------- Danh sách theme (màu đã kiểm tra độ tương phản chữ/nền) ----------
  // side = thanh trái (tối nhất), list = danh sách hội thoại, chat = khung chat (sáng hơn)
  const THEMES = [
    {"id":"backlit-amber","name":"Backlit Amber","side":"#24211F","list":"#3A3634","chat":"#4e4b47","text":"#FFE6C9","ctext":"#fff5e9","muted":"#cfbfaf","accent":"#FF8A2A","mine":"#FF8A2A","mineText":"#111111","other":"#5e5b58","otherText":"#ffffff"},
    {"id":"backlit-violet","name":"Backlit Violet","side":"#13111A","list":"#1E1B26","chat":"#3f3b4b","text":"#EBDDFF","ctext":"#EBDDFF","muted":"#b3a8c6","accent":"#B388FF","mine":"#B388FF","mineText":"#111111","other":"#504d5b","otherText":"#f8f3ff"},
    {"id":"backlit-jade","name":"Backlit Jade","side":"#0F1412","list":"#1A211E","chat":"#39433e","text":"#D7F5E3","ctext":"#D7F5E3","muted":"#9cb8aa","accent":"#34D399","mine":"#34D399","mineText":"#111111","other":"#4b544f","otherText":"#f4fcf7"},
    {"id":"backlit-ice","name":"Backlit Ice","side":"#11141A","list":"#1B1F27","chat":"#3b404b","text":"#DCEBFF","ctext":"#DCEBFF","muted":"#a4b2c5","accent":"#4FC3F7","mine":"#4FC3F7","mineText":"#111111","other":"#4d515b","otherText":"#f4f9ff"},
    {"id":"dim","name":"Dim","side":"#151922","list":"#20252e","chat":"#373d49","text":"#b2ccd6","ctext":"#d0e0e6","muted":"#a2afb6","accent":"#9fe88d","mine":"#9fe88d","mineText":"#111111","other":"#494e59","otherText":"#eef4f6"},
    {"id":"dracula","name":"Dracula","side":"#13151e","list":"#1f202a","chat":"#343743","text":"#f8f8f3","ctext":"#f8f8f3","muted":"#a5a6a7","accent":"#ff79c6","mine":"#ff79c6","mineText":"#111111","other":"#464954","otherText":"#f8f8f3"},
    {"id":"luxury","name":"Luxury","side":"#09090b","list":"#171618","chat":"#2c2b2d","text":"#dca54d","ctext":"#e6be7f","muted":"#ac9570","accent":"#dca54d","mine":"#dca54d","mineText":"#111111","other":"#3f3e40","otherText":"#efd6ae"},
    {"id":"business","name":"Business","side":"#0d0d0d","list":"#181818","chat":"#2c2c2c","text":"#cdcdcd","ctext":"#cdcdcd","muted":"#999999","accent":"#6285a7","mine":"#1c4e80","mineText":"#ffffff","other":"#3f3f3f","otherText":"#dadada"},
    {"id":"silk","name":"Silk","side":"#d5d0cc","list":"#e2ddd9","chat":"#fdfbf9","text":"#3b3835","ctext":"#3b3835","muted":"#565453","accent":"#1c1c29","mine":"#1c1c29","mineText":"#ffffff","other":"#ebe9e8","otherText":"#3b3835","light":true},
    {"id":"classic","name":"Classic","side":"#100e19","list":"#181526","chat":"#37324e","text":"#f1eefa","ctext":"#f1eefa","muted":"#a59fc2","accent":"#ffd27a","mine":"#ffd27a","mineText":"#111111","other":"#49445e","otherText":"#f1eefa"},
    {"id":"indigo","name":"Indigo","side":"#1d1c30","list":"#2c2b4a","chat":"#44436f","text":"#eceaf9","ctext":"#efeefa","muted":"#bbb9d7","accent":"#918ddb","mine":"#504bb1","mineText":"#ffffff","other":"#55547c","otherText":"#ffffff"},
    {"id":"neon","name":"Neon","side":"#191a1c","list":"#2a2b2f","chat":"#404147","text":"#e6e6ea","ctext":"#e6e6ea","muted":"#b2b2b9","accent":"#ff527e","mine":"#ff6d92","mineText":"#111111","other":"#515258","otherText":"#fbfbfb"},
    {"id":"glass","name":"Glass","side":"#86aeee","list":"#a4ccf8","chat":"#f3f8ff","text":"#131c32","ctext":"#131c32","muted":"#303d59","accent":"#273b86","mine":"#3550b5","mineText":"#ffffff","other":"#e2e7ed","otherText":"#131c32","light":true,"sideImg":"linear-gradient(160deg,#9cc6fb,#7fa3ec)"},
    {"id":"sky","name":"Sky","side":"#cbd4df","list":"#dde6f2","chat":"#f7f9fc","text":"#2a3b57","ctext":"#2a3b57","muted":"#4b586d","accent":"#245f8f","mine":"#4ea4e8","mineText":"#111111","other":"#e6e8ea","otherText":"#2a3b57","light":true},
    {"id":"dark","name":"Dark","side":"#0a0e13","list":"#15191e","chat":"#292f37","text":"#ecf9ff","ctext":"#ecf9ff","muted":"#99a3aa","accent":"#716fff","mine":"#4947c2","mineText":"#ffffff","other":"#3c4249","otherText":"#ecf9ff"},
    {"id":"night","name":"Night","side":"#030614","list":"#0a1120","chat":"#1a2336","text":"#c9cbd0","ctext":"#c9cbd0","muted":"#8c8f99","accent":"#3abdf7","mine":"#3abdf7","mineText":"#111111","other":"#2f3748","otherText":"#ccced2"}
  ];
  const DEFAULT_ORDER = THEMES.map(t => t.id);
  const DEFAULT_PINNED = ['backlit-amber', 'backlit-violet', 'backlit-jade', 'backlit-ice'];
  const byId = id => THEMES.find(t => t.id === id);

  // ---------- Vùng giao diện của Google Chat (dựa vào jsname, ổn định hơn class) ----------
  const SIDE = '#gb, [jsname="dSgCJc"] > [jsname="yPINCb"], [jsname="dSgCJc"] > [jsname="HWsifc"]';
  const LIST = '[jsname="KGwQV"] > [jsname="yPINCb"], [jsname="KGwQV"] > [jsname="HWsifc"]';
  const CHAT = '[jsname="KGwQV"] > [jsname="SHokee"], [jsname="dSgCJc"] > [jsname="SHokee"]:not(:has([jsname="KGwQV"]))';
  // Phần tử giữ nguyên màu nền của Google (ảnh, avatar màu, công tắc, ô tìm kiếm...)
  const KEEP_BG = ':not(img):not([style*="background"]):not([role="switch"]):not([role="switch"] *)' +
    ':not([data-is-unread="true"]):not([data-is-unread="true"] *):not(.cgc-sel):not([jsname="bgckF"])' +
    ':not([data-is-fab="true"]):not([role="search"]):not(.cgc-themebtn)';
  // Phần tử giữ nguyên màu chữ
  const KEEP_FG = ':not([style*="background"]):not([style*="background"] *)' +
    ':not([data-is-unread="true"]):not([data-is-unread="true"] *):not([jsname="bgckF"]):not([jsname="bgckF"] *)' +
    ':not(.cgc-sel):not(.cgc-sel *)';

  // ---------- CSS ----------
  const T = 'html[data-cgc-theme]';
  const css = `
    /* Hội thoại chưa đọc: nền vàng, chữ tối, nhấp nháy 1 lần mỗi 3 giây.
       Nhấp nháy bằng viền + độ sáng (không dùng background vì nền vàng đặt !important sẽ chặn animation) */
    html.cgc-on ${ITEM_SEL}[data-is-unread="true"] {
      background: #ffd54f !important;
      border-radius: 12px;
      animation: cgc-blink 3s ease-in-out infinite;
    }
    html.cgc-on ${ITEM_SEL}[data-is-unread="true"] * { color: #1b1b1b !important; }
    @keyframes cgc-blink {
      0%, 76%, 100% { box-shadow: inset 0 0 0 0 rgba(255,111,0,0); filter: brightness(1); }
      86%           { box-shadow: inset 0 0 0 3px #ff6f00, 0 0 12px 2px rgba(255,179,0,.85); filter: brightness(1.15); }
    }

    /* ===== Theme ===== */
    ${T} body, ${T} [jsname="dSgCJc"], ${T} [jsname="dSgCJc"] > [jsname="SHokee"]:has([jsname="KGwQV"]) {
      background: var(--t-side) !important;
    }
    ${T} :is(${SIDE}) { background: var(--t-side-img, var(--t-side)) !important; color: var(--t-text) !important; }
    ${T} :is(${LIST}) { background: var(--t-list) !important; color: var(--t-text) !important; }
    ${T} :is(${CHAT}) { background: var(--t-chat) !important; color: var(--t-ctext) !important; }
    ${T} :is(${SIDE}, ${LIST}, ${CHAT}) *${KEEP_BG} { background-color: transparent !important; }
    ${T} :is(${SIDE}, ${LIST}) *${KEEP_FG} { color: var(--t-text) !important; }
    ${T} :is(${CHAT}) *${KEEP_FG} { color: var(--t-ctext) !important; }
    ${T} :is(${LIST}) [jsname="exilE"] { color: var(--t-muted) !important; }
    ${T} #gb #aso_search_form_anchor[role="search"] { background: var(--t-list) !important; border-radius: 24px; }
    ${T} :is(${SIDE}) [data-is-fab="true"] { background: var(--t-list) !important; color: var(--t-text) !important; }
    /* Hội thoại đang mở: nền sáng, nổi bật hẳn so với các dòng khác (có theme hay không đều áp dụng) */
    html body [role="listitem"][data-group-id].cgc-sel {
      background: #c2e7ff !important; border-radius: 12px;
      box-shadow: inset 4px 0 0 #0b57d0, 0 0 0 2px #8ab4f8 !important;
    }
    html body [role="listitem"][data-group-id].cgc-sel * { color: #001d35 !important; }
    /* Tin nhắn: chữ đậm hơn, bong bóng theo theme */
    ${T} [jsname="Ne3sFf"] [jsname="bgckF"] {
      background: var(--t-other) !important; color: var(--t-other-text) !important;
      font-weight: 600 !important; padding: 6px 12px; border-radius: 16px;
      width: fit-content; max-width: 100%; box-sizing: border-box;
    }
    ${T} [jsname="Ne3sFf"].Pxe3Yd [jsname="bgckF"] {
      background: var(--t-mine) !important; color: var(--t-mine-text) !important; margin-left: auto;
    }
    ${T} [jsname="bgckF"] * { color: inherit !important; }

    /* Nút đổi theme ở thanh bên trái */
    .cgc-themebtn {
      display: flex; align-items: center; gap: 12px; margin: 8px 0 4px 8px; padding: 10px 16px;
      border: 0; border-radius: 16px; cursor: pointer; background: rgba(128,128,128,.18); color: inherit;
      font: 500 14px/20px "Google Sans", Roboto, sans-serif;
    }
    .cgc-themebtn:hover { background: rgba(128,128,128,.3); }
    .cgc-themebtn.cgc-inhead { margin: 0 0 0 8px; padding: 6px 12px; gap: 6px; border-radius: 18px; white-space: nowrap; }
    .cgc-headbox { display: flex !important; align-items: center; }
    .cgc-themebtn.cgc-float { position: fixed; left: 12px; bottom: 12px; z-index: 99990; background: #303134; color: #fff; }

    /* Bảng chọn theme */
    .cgc-panel {
      position: fixed; z-index: 99995; width: 330px; max-height: 70vh; display: flex; flex-direction: column;
      background: #202124; color: #e8eaed; border-radius: 16px; box-shadow: 0 8px 28px rgba(0,0,0,.55);
      font: 400 14px/20px "Google Sans", Roboto, sans-serif; overflow: hidden;
    }
    .cgc-panel header { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; font-weight: 500; font-size: 15px; }
    .cgc-panel .cgc-list { overflow-y: auto; padding: 0 8px 8px; }
    .cgc-panel .cgc-group { margin: 8px 6px 4px; font-size: 12px; opacity: .7; }
    .cgc-row { display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 10px; cursor: pointer; }
    .cgc-row:hover { background: rgba(255,255,255,.08); }
    .cgc-row.cgc-cur { background: rgba(138,180,248,.22); }
    .cgc-row.cgc-drop { box-shadow: inset 0 2px 0 #8ab4f8; }
    .cgc-row .cgc-sw { display: flex; width: 42px; height: 22px; border-radius: 6px; overflow: hidden; flex: none; border: 1px solid rgba(255,255,255,.2); }
    .cgc-row .cgc-sw i { flex: 1; }
    .cgc-row .cgc-nm { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .cgc-row button, .cgc-panel footer button, .cgc-panel header button {
      border: 0; background: transparent; color: inherit; cursor: pointer; border-radius: 8px;
      padding: 2px 6px; font: inherit; opacity: .75;
    }
    .cgc-row button:hover, .cgc-panel footer button:hover, .cgc-panel header button:hover { background: rgba(255,255,255,.12); opacity: 1; }
    .cgc-row button.cgc-on-pin { opacity: 1; }
    .cgc-row button.cgc-confirm, .cgc-panel footer button.cgc-confirm { background: #d93025; color: #fff; opacity: 1; }
    .cgc-panel footer { display: flex; justify-content: space-between; padding: 8px 12px 12px; border-top: 1px solid rgba(255,255,255,.1); }

    /* Khung xem trước: nền xanh dương, chữ trắng */
    .cgc-preview {
      position: fixed; z-index: 99998; width: 340px; max-width: 40vw;
      background: #1565c0; color: #ffffff; border-radius: 12px; padding: 10px 14px;
      box-shadow: 0 4px 16px rgba(0,0,0,.45); pointer-events: none;
      font: 400 14px/20px "Google Sans", Roboto, sans-serif;
    }
    .cgc-preview .cgc-pv-head { display: flex; justify-content: space-between; gap: 8px; font-weight: 500; margin-bottom: 4px; }
    .cgc-preview .cgc-pv-time { opacity: .8; font-weight: 400; flex: none; }
    .cgc-preview .cgc-pv-label { opacity: .8; font-size: 12px; margin-top: 6px; }
    .cgc-preview .cgc-pv-body {
      white-space: pre-wrap; word-break: break-word;
      display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: ${PREVIEW_LINES}; overflow: hidden;
    }

    .cgc-toast {
      position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 99999;
      background: #303134; color: #fff; padding: 8px 16px; border-radius: 8px;
      font: 14px Roboto, sans-serif; box-shadow: 0 2px 8px rgba(0,0,0,.4);
    }
  `;
  if (typeof GM_addStyle === 'function') GM_addStyle(css);
  else { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }

  // ---------- Âm thanh báo đã lưu ----------
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.2);
      o.onended = () => ctx.close();
    } catch (e) { /* trình duyệt không cho phát âm thanh */ }
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'cgc-toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  // ---------- Trạng thái theme ----------
  function loadState() {
    let s = null;
    try { s = JSON.parse(store.get(THEME_KEY) || 'null'); } catch (e) { s = null; }
    s = s || { order: DEFAULT_ORDER.slice(), pinned: DEFAULT_PINNED.slice(), deleted: [], current: '' };
    // Giữ hợp lệ: bỏ id lạ, thêm theme mới (nếu bản sau có thêm)
    s.order = s.order.filter(byId);
    DEFAULT_ORDER.forEach(id => { if (!s.order.includes(id)) s.order.push(id); });
    s.pinned = (s.pinned || []).filter(byId);
    s.deleted = (s.deleted || []).filter(byId);
    if (s.current && (!byId(s.current) || s.deleted.includes(s.current))) s.current = '';
    return s;
  }
  let state = loadState();
  function saveState(msg) {
    store.set(THEME_KEY, JSON.stringify(state));
    beep();
    if (msg) toast(msg);
  }
  // Danh sách hiển thị: theme đã ghim lên trên, bỏ theme đã xoá
  function visibleThemes() {
    const ids = state.order.filter(id => !state.deleted.includes(id));
    return { pinned: ids.filter(id => state.pinned.includes(id)), others: ids.filter(id => !state.pinned.includes(id)) };
  }

  function applyTheme() {
    const root = document.documentElement;
    const t = state.current && byId(state.current);
    if (!t) { root.removeAttribute('data-cgc-theme'); return; }
    root.setAttribute('data-cgc-theme', t.id);
    const v = {
      '--t-side': t.side, '--t-list': t.list, '--t-chat': t.chat, '--t-text': t.text, '--t-ctext': t.ctext,
      '--t-muted': t.muted, '--t-accent': t.accent, '--t-mine': t.mine, '--t-mine-text': t.mineText,
      '--t-other': t.other, '--t-other-text': t.otherText
    };
    Object.entries(v).forEach(([k, val]) => root.style.setProperty(k, val));
    if (t.sideImg) root.style.setProperty('--t-side-img', t.sideImg); else root.style.removeProperty('--t-side-img');
    root.style.colorScheme = t.light ? 'light' : 'dark';
  }

  // ---------- Bảng chọn theme ----------
  let panel = null, dragId = null;

  function closePanel() { if (panel) { panel.remove(); panel = null; } }

  function openPanel(anchor) {
    closePanel();
    panel = document.createElement('div');
    panel.className = 'cgc-panel';
    document.body.appendChild(panel);
    renderPanel();
    const r = anchor.getBoundingClientRect();
    const top = Math.max(8, Math.min(r.top, window.innerHeight - panel.offsetHeight - 8));
    panel.style.left = Math.min(r.right + 8, window.innerWidth - panel.offsetWidth - 8) + 'px';
    panel.style.top = top + 'px';
  }

  // Nút cần bấm 2 lần mới thực hiện (dùng cho xoá / khôi phục)
  function confirmButton(label, title, onConfirm) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title;
    let armed = false, timer = 0;
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (!armed) {
        armed = true; b.classList.add('cgc-confirm'); b.textContent = 'Xác nhận?';
        timer = setTimeout(() => { armed = false; b.classList.remove('cgc-confirm'); b.textContent = label; }, 3000);
        return;
      }
      clearTimeout(timer);
      onConfirm();
    });
    return b;
  }

  function moveTheme(id, dir) {
    // Đổi chỗ với theme liền kề trong cùng nhóm (ghim / không ghim)
    const { pinned, others } = visibleThemes();
    const group = state.pinned.includes(id) ? pinned : others;
    const i = group.indexOf(id), j = i + dir;
    if (j < 0 || j >= group.length) return;
    const a = state.order.indexOf(id), b = state.order.indexOf(group[j]);
    [state.order[a], state.order[b]] = [state.order[b], state.order[a]];
    saveState(); renderPanel();
  }

  function dropTheme(srcId, targetId, targetPinned) {
    if (!srcId || srcId === targetId) return;
    // Kéo sang nhóm khác thì đổi trạng thái ghim
    if (targetPinned && !state.pinned.includes(srcId)) state.pinned.push(srcId);
    if (!targetPinned) state.pinned = state.pinned.filter(x => x !== srcId);
    state.order.splice(state.order.indexOf(srcId), 1);
    const at = targetId ? state.order.indexOf(targetId) : state.order.length;
    state.order.splice(at, 0, srcId);
    saveState(); renderPanel();
  }

  function themeRow(id, isPinned) {
    const t = byId(id);
    const row = document.createElement('div');
    row.className = 'cgc-row' + (state.current === id ? ' cgc-cur' : '');
    row.draggable = true;
    row.title = 'Bấm để dùng · kéo để đổi thứ tự';

    const sw = document.createElement('span'); sw.className = 'cgc-sw';
    [t.side, t.list, t.chat, t.mine].forEach(c => { const i = document.createElement('i'); i.style.background = c; sw.appendChild(i); });
    const nm = document.createElement('span'); nm.className = 'cgc-nm'; nm.textContent = t.name;

    const pin = document.createElement('button');
    pin.type = 'button'; pin.textContent = '📌'; pin.title = isPinned ? 'Bỏ ghim' : 'Ghim lên đầu';
    if (isPinned) pin.classList.add('cgc-on-pin'); else pin.style.filter = 'grayscale(1)';
    pin.addEventListener('click', e => {
      e.stopPropagation();
      state.pinned = isPinned ? state.pinned.filter(x => x !== id) : state.pinned.concat(id);
      saveState(isPinned ? 'Đã bỏ ghim ' + t.name : '📌 Đã ghim ' + t.name); renderPanel();
    });
    const up = document.createElement('button'); up.type = 'button'; up.textContent = '▲'; up.title = 'Lên';
    up.addEventListener('click', e => { e.stopPropagation(); moveTheme(id, -1); });
    const down = document.createElement('button'); down.type = 'button'; down.textContent = '▼'; down.title = 'Xuống';
    down.addEventListener('click', e => { e.stopPropagation(); moveTheme(id, 1); });
    const del = confirmButton('🗑', 'Xoá theme (bấm 2 lần)', () => {
      state.deleted.push(id);
      state.pinned = state.pinned.filter(x => x !== id);
      if (state.current === id) { state.current = ''; applyTheme(); }
      saveState('🗑 Đã xoá ' + t.name); renderPanel();
    });

    row.append(sw, nm, pin, up, down, del);
    row.addEventListener('click', () => {
      state.current = id; applyTheme(); saveState('🎨 ' + t.name); renderPanel();
    });
    row.addEventListener('dragstart', e => { dragId = id; e.dataTransfer.effectAllowed = 'move'; });
    row.addEventListener('dragover', e => { e.preventDefault(); row.classList.add('cgc-drop'); });
    row.addEventListener('dragleave', () => row.classList.remove('cgc-drop'));
    row.addEventListener('drop', e => { e.preventDefault(); row.classList.remove('cgc-drop'); dropTheme(dragId, id, isPinned); dragId = null; });
    return row;
  }

  function renderPanel() {
    if (!panel) return;
    panel.textContent = '';
    const head = document.createElement('header');
    head.append(Object.assign(document.createElement('span'), { textContent: '🎨 Theme' }));
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.title = 'Đóng';
    x.addEventListener('click', closePanel);
    head.appendChild(x);

    const list = document.createElement('div'); list.className = 'cgc-list';
    const orig = document.createElement('div');
    orig.className = 'cgc-row' + (!state.current ? ' cgc-cur' : '');
    orig.append(Object.assign(document.createElement('span'), { className: 'cgc-nm', textContent: '↩️ Giao diện gốc của Google' }));
    orig.addEventListener('click', () => { state.current = ''; applyTheme(); saveState('↩️ Giao diện gốc'); renderPanel(); });
    list.appendChild(orig);

    const { pinned, others } = visibleThemes();
    const group = (label, ids, isPinned) => {
      const g = document.createElement('div'); g.className = 'cgc-group'; g.textContent = label;
      // Thả vào tiêu đề nhóm = đưa xuống cuối nhóm đó
      g.addEventListener('dragover', e => e.preventDefault());
      g.addEventListener('drop', e => {
        e.preventDefault();
        const last = ids[ids.length - 1];
        const after = last ? state.order[state.order.indexOf(last) + 1] : null;
        dropTheme(dragId, after || null, isPinned); dragId = null;
      });
      list.appendChild(g);
      ids.forEach(id => list.appendChild(themeRow(id, isPinned)));
    };
    group('📌 Đã ghim', pinned, true);
    group('Tất cả theme', others, false);

    const foot = document.createElement('footer');
    foot.appendChild(confirmButton('↺ Khôi phục mặc định', 'Khôi phục danh sách, thứ tự và ghim (bấm 2 lần)', () => {
      const cur = state.current;
      state = { order: DEFAULT_ORDER.slice(), pinned: DEFAULT_PINNED.slice(), deleted: [], current: cur };
      saveState('↺ Đã khôi phục danh sách theme'); renderPanel();
    }));
    foot.append(Object.assign(document.createElement('span'), { textContent: (pinned.length + others.length) + ' theme', style: 'opacity:.6;align-self:center' }));
    panel.append(head, list, foot);
  }

  document.addEventListener('mousedown', e => {
    if (panel && !panel.contains(e.target) && !(e.target.closest && e.target.closest('.cgc-themebtn'))) closePanel();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });

  // ---------- Nút theme ở thanh bên trái ----------
  function makeThemeButton() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cgc-themebtn';
    b.innerHTML = '<span aria-hidden="true">🎨</span><span>Theme</span>';
    b.addEventListener('click', e => { e.stopPropagation(); if (panel) closePanel(); else openPanel(b); });
    return b;
  }

  function ensureThemeButton() {
    let btn = document.querySelector('.cgc-themebtn');
    // 1) Ưu tiên: cạnh logo "Chat" (bấm về home) ở thanh trên cùng
    const logo = [...document.querySelectorAll('#gb a[aria-label="Chat logo"], #gb a[href$="/home"]')]
      .find(a => a.offsetWidth > 0 || a.querySelector('img'));
    if (logo) {
      if (btn && btn.previousElementSibling === logo) return;
      if (!btn) btn = makeThemeButton();
      btn.classList.remove('cgc-float'); btn.classList.add('cgc-inhead');
      logo.parentElement.classList.add('cgc-headbox');
      logo.after(btn);
      return;
    }
    // 2) Dự phòng: dưới nút "New chat"
    const fab = document.querySelector('[jsname="dSgCJc"] > [jsname="yPINCb"] button[data-is-fab="true"]');
    if (fab) {
      const host = (fab.closest('[data-is-tooltip-wrapper]') || fab).parentElement;
      if (btn && btn.previousElementSibling === host) return;
      if (!btn) btn = makeThemeButton();
      btn.classList.remove('cgc-float', 'cgc-inhead');
      host.after(btn);
      return;
    }
    // 3) Không tìm thấy gì: nút nổi góc dưới trái
    if (!btn) btn = makeThemeButton();
    btn.classList.remove('cgc-inhead'); btn.classList.add('cgc-float');
    if (btn.parentElement !== document.body) document.body.appendChild(btn);
  }

  // Đánh dấu hội thoại đang mở trong danh sách (vì theme làm mất nền chọn của Google)
  function markSelected() {
    // ID hội thoại: từ khung chat chính, nếu không có thì lấy từ URL (/app/chat/<id>, /dm/<id>, /room/<id>)
    const main = document.querySelector('[role="main"][data-group-id]');
    const urlId = (location.pathname.match(/\/(?:chat|dm|room|space)\/([^/?#]+)/) || [])[1] || '';
    const gid = main ? main.getAttribute('data-group-id') : '';
    // data-group-id có dạng "dm/xxxx" hoặc "space/xxxx"
    const isCur = e => {
      const g = e.getAttribute('data-group-id') || '';
      return (gid && g === gid) || (urlId && (g === urlId || g.endsWith('/' + urlId)));
    };
    document.querySelectorAll('.cgc-sel').forEach(e => { if (!isCur(e)) e.classList.remove('cgc-sel'); });
    if (gid || urlId) document.querySelectorAll('[role="listitem"][data-group-id]').forEach(e => { if (isCur(e)) e.classList.add('cgc-sel'); });
  }

  // ---------- Xem trước khi rê chuột (chỉ đọc nội dung đã có sẵn, không mở hội thoại) ----------
  let pvTimer = 0, pvEl = null;

  function textOf(el) {
    if (!el) return '';
    // Bỏ các nhãn ẩn dành cho trình đọc màn hình
    const c = el.cloneNode(true);
    c.querySelectorAll('.cPjwNc, [role="tooltip"]').forEach(x => x.remove());
    return c.textContent.replace(/\s+\n/g, '\n').trim();
  }

  function previewData(item) {
    return {
      name: textOf(item.querySelector('[jsname="VYJYmb"]')),
      time: textOf(item.querySelector('[jsname="exilE"]')),
      thread: textOf(item.querySelector('[jsname="yJwwfb"]')),   // Trả lời mới nhất trong thread
      last: textOf(item.querySelector('[jsname="ok3btb"]'))      // Tin nhắn cuối
    };
  }

  function showPreview(item) {
    const d = previewData(item);
    if (!d.last && !d.thread) return;
    hidePreview();
    pvEl = document.createElement('div');
    pvEl.className = 'cgc-preview';

    const head = document.createElement('div'); head.className = 'cgc-pv-head';
    const nm = document.createElement('span'); nm.textContent = d.name;
    const tm = document.createElement('span'); tm.className = 'cgc-pv-time'; tm.textContent = d.time;
    head.append(nm, tm); pvEl.appendChild(head);

    const add = (label, text) => {
      if (!text) return;
      if (label) { const l = document.createElement('div'); l.className = 'cgc-pv-label'; l.textContent = label; pvEl.appendChild(l); }
      const b = document.createElement('div'); b.className = 'cgc-pv-body'; b.textContent = text;
      pvEl.appendChild(b);
    };
    add(d.thread ? 'Tin nhắn' : '', d.last);
    add('Trả lời mới nhất trong thread', d.thread);

    document.body.appendChild(pvEl);
    // Đặt khung bên phải dòng đang rê, không tràn màn hình
    const r = item.getBoundingClientRect();
    const w = pvEl.offsetWidth, h = pvEl.offsetHeight;
    let left = r.right + 8; if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w - 8);
    const top = Math.max(8, Math.min(r.top, window.innerHeight - h - 8));
    pvEl.style.left = left + 'px'; pvEl.style.top = top + 'px';
  }

  function hidePreview() {
    clearTimeout(pvTimer);
    if (pvEl) { pvEl.remove(); pvEl = null; }
  }

  document.addEventListener('mouseover', e => {
    if (!enabled) return;
    const item = e.target.closest && e.target.closest(ITEM_SEL);
    if (!item) return;
    if (e.relatedTarget && item.contains(e.relatedTarget)) return; // Vẫn trong cùng một dòng
    hidePreview();
    pvTimer = setTimeout(() => showPreview(item), PREVIEW_DELAY);
  }, true);

  document.addEventListener('mouseout', e => {
    const item = e.target.closest && e.target.closest(ITEM_SEL);
    if (item && !(e.relatedTarget && item.contains(e.relatedTarget))) hidePreview();
  }, true);
  document.addEventListener('mousedown', hidePreview, true);
  window.addEventListener('scroll', hidePreview, true);

  // ---------- Bật / tắt tô vàng + xem trước (Alt+Shift+G hoặc menu Tampermonkey) ----------
  function applyEnabled() {
    document.documentElement.classList.toggle('cgc-on', enabled);
    if (!enabled) hidePreview();
  }
  function toggle() {
    enabled = !enabled;
    store.set(STORE_KEY, enabled ? '1' : '0');
    applyEnabled();
    beep();
    toast(enabled ? '✅ Đã bật tô vàng + xem trước' : '↩️ Đã tắt tô vàng + xem trước');
  }
  document.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && e.code === 'KeyG') { e.preventDefault(); toggle(); } // Alt+Shift+G
  });
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Bật/tắt tô vàng + xem trước', toggle);
    GM_registerMenuCommand('Mở bảng theme', () => openPanel(document.querySelector('.cgc-themebtn') || document.body));
  }

  // ---------- Theo dõi thay đổi (Google Chat là SPA) ----------
  function refresh() {
    try { ensureThemeButton(); markSelected(); } catch (err) { console.warn('[cgc]', err); }
  }
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; observer.disconnect(); refresh(); observe(); }, 300);
  });
  const observe = () => observer.observe(document.body, { childList: true, subtree: true });

  applyEnabled();
  applyTheme();
  refresh();
  observe();
})();