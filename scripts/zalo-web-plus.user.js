// ==UserScript==
// @name         Zalo Web+ (Cảnh)
// @namespace    canh.zalo.plus
// @version      2.1.4
// @description  Ẩn banner, tin chưa đọc tô cam + nhấp nháy + số đỏ, ẩn ảnh/video/avatar theo người (chat 1-1), dịch tin nhắn, ẩn người khỏi danh sách, theme, trang chủ
// @match        https://chat.zalo.me/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @connect      translate.googleapis.com
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/zalo-web-plus.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/zalo-web-plus.user.js
// ==/UserScript==
(function () {
  'use strict';

  /* ---------- lưu trữ (localStorage của chat.zalo.me) ---------- */
  const K = { people: 'zp:people', known: 'zp:known', themes: 'zp:themes', cur: 'zp:theme', hoverTr: 'zp:hoverTr', trFrom: 'zp:trFrom', trTo: 'zp:trTo', sideW: 'zp:sideW', img1: 'zp:img1' };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  // people[id] = { n: tên, blur: bool, ava: bool (ẩn avatar), hide: bool (ẩn khỏi danh sách) }
  let people = load(K.people, {});
  let known = load(K.known, {});          // id -> { n, a } : các hội thoại đã từng thấy trong danh sách
  const DEBUG = load('zp:debug', 0) === 1;          // bật log: localStorage['zp:debug']='1'

  /* ---------- âm báo sau mỗi thao tác đã lưu ---------- */
  let actx;
  function ding() {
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
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'zp-toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const savePeople = () => { save(K.people, people); ding(); };

  /* ---------- theme: 4 Backlit (màu lấy từ Vikey) + daisyUI + CashFlow ---------- */
  // bg: nền khung chat · s1: danh sách/khung · s2: hover/chọn · nav: thanh icon trái · tx: chữ · mu: chữ phụ · ac: nhấn · glow: chữ phát sáng
  const DEFAULT_THEMES = [
    { id: 'backlit_amber', n: 'Backlit Amber', bg: '#2A2725', s1: '#353130', s2: '#46413D', nav: '#1C1A18', tx: '#FFF4E8', mu: '#E0CBB4', ac: '#FF9A40', glow: '#FF7A1A' },
    { id: 'backlit_violet', n: 'Backlit Violet', bg: '#17151D', s1: '#221F2B', s2: '#302B3C', nav: '#100E15', tx: '#F6F0FF', mu: '#C7BADC', ac: '#C3A3FF', glow: '#9C6BFF' },
    { id: 'backlit_jade', n: 'Backlit Jade', bg: '#141A17', s1: '#1E2622', s2: '#2A3530', nav: '#0B0F0D', tx: '#F0FFF6', mu: '#B5D3C2', ac: '#4ADEA8', glow: '#10B981' },
    { id: 'backlit_ice', n: 'Backlit Ice', bg: '#141820', s1: '#1E232C', s2: '#2B323F', nav: '#0D1015', tx: '#F2F8FF', mu: '#B4C5DA', ac: '#6CCFF9', glow: '#29B6F6' },
    { id: 'dim', n: 'Dim', bg: 'oklch(30.857% 0.023 264.149)', s1: 'oklch(28.036% 0.019 264.182)', s2: 'oklch(34% 0.023 264.149)', nav: 'oklch(26.346% 0.018 262.177)', tx: 'oklch(82.901% 0.031 222.959)', mu: 'oklch(65% 0.031 222.959)', ac: 'oklch(86.133% 0.141 139.549)' },
    { id: 'dracula', n: 'Dracula', bg: 'oklch(28.822% 0.022 277.508)', s1: 'oklch(26.805% 0.02 277.508)', s2: 'oklch(33% 0.022 277.508)', nav: 'oklch(24.787% 0.019 277.508)', tx: 'oklch(97.747% 0.007 106.545)', mu: 'oklch(75% 0.02 277.508)', ac: 'oklch(75.461% 0.183 346.812)' },
    { id: 'luxury', n: 'Luxury', bg: 'oklch(14.076% 0.004 285.822)', s1: 'oklch(20.219% 0.004 308.229)', s2: 'oklch(26% 0.004 308.229)', nav: 'oklch(10% 0.004 285.822)', tx: 'oklch(75.687% 0.123 76.89)', mu: 'oklch(60% 0.08 76.89)', ac: 'oklch(75.687% 0.123 76.89)' },
    { id: 'business', n: 'Business', bg: 'oklch(24.353% 0 0)', s1: 'oklch(22.648% 0 0)', s2: 'oklch(29% 0 0)', nav: 'oklch(20.944% 0 0)', tx: 'oklch(84.87% 0 0)', mu: 'oklch(65% 0 0)', ac: 'oklch(41.703% 0.099 251.473)' },
    { id: 'silk', n: 'Silk', bg: 'oklch(97% 0.0035 67.78)', s1: 'oklch(95% 0.0081 61.42)', s2: 'oklch(90% 0.0081 61.42)', nav: 'oklch(23.27% 0.0249 284.3)', navTx: 'oklch(94.22% 0.2505 117.44)', tx: 'oklch(40% 0.0081 61.42)', mu: 'oklch(55% 0.0081 61.42)', ac: 'oklch(23.27% 0.0249 284.3)' },
    { id: 'classic', n: 'Classic (CashFlow)', bg: '#181526', s1: '#221e36', s2: '#2c2745', nav: '#130f20', tx: '#f1eefa', mu: '#a29cc0', ac: '#ffd27a' },
    { id: 'indigo', n: 'Indigo', bg: '#2c2b4a', s1: '#2f2e50', s2: '#383766', nav: '#29284a', tx: '#eceaf9', mu: '#a09ec8', ac: '#6a63e0' },
    { id: 'neon', n: 'Neon', bg: '#2a2b2f', s1: '#2d2e33', s2: '#34353b', nav: '#27282c', tx: '#e6e6ea', mu: '#8f909a', ac: '#ff2e63', glow: '#ff2e63' },
    { id: 'glass', n: 'Glass', bg: 'linear-gradient(160deg,#b4dcfd 0%,#86aeee 45%,#5d80e0 100%)', s1: 'rgba(255,255,255,.55)', s2: 'rgba(255,255,255,.75)', nav: '#3f5fd8', navTx: '#ffffff', tx: '#1d2a4b', mu: '#45577f', ac: '#3f5fd8' },
    { id: 'sky', n: 'Sky', bg: '#e6edf6', s1: '#edf2f9', s2: '#dde6f2', nav: '#3a9ae6', navTx: '#ffffff', tx: '#2c3e5c', mu: '#7286a5', ac: '#3a9ae6' },
    { id: 'dark', n: 'Dark', bg: 'oklch(25.33% 0.016 252.42)', s1: 'oklch(23.26% 0.014 253.1)', s2: 'oklch(30% 0.016 252.42)', nav: 'oklch(21.15% 0.012 254.09)', tx: 'oklch(97.807% 0.029 256.847)', mu: 'oklch(72% 0.02 256.847)', ac: 'oklch(58% 0.233 277.117)' },
    { id: 'night', n: 'Night', bg: 'oklch(20.768% 0.039 265.754)', s1: 'oklch(19.314% 0.037 265.754)', s2: 'oklch(26% 0.039 265.754)', nav: 'oklch(17.86% 0.034 265.754)', tx: 'oklch(84.153% 0.007 265.754)', mu: 'oklch(65% 0.007 265.754)', ac: 'oklch(75.351% 0.138 232.661)' },
  ];
  // danh sách theme của anh: thứ tự + ghim + đã xoá (lưu riêng để sửa được)
  let themeList = load(K.themes, null);
  if (!themeList) themeList = DEFAULT_THEMES.map((t, i) => ({ id: t.id, pin: i < 4 }));  // 4 Backlit ghim sẵn trên đầu
  const themeById = id => DEFAULT_THEMES.find(t => t.id === id);
  const orderedThemes = () => [...themeList.filter(x => x.pin), ...themeList.filter(x => !x.pin)];

  function themeCSS(t) {
    if (!t) return '';
    const navTx = t.navTx || t.tx;
    const list = `color-mix(in srgb,${t.s1} 82%,#000)`;               // v2.0: danh sách trái tối hơn …
    const chat = /gradient/.test(t.bg) ? t.bg : `color-mix(in srgb,${t.s2} 90%,${t.tx})`;   // … khung chat sáng hơn để nổi bật
    const glow = '';   // v1.1: bỏ chữ phát sáng ở tên/tin nhắn vì gây lóa
    const navGlow = t.glow ? `filter:drop-shadow(0 0 3px ${t.glow})` : '';
    return `
#main-tab{background:${t.nav}!important}
#main-tab .leftbar-tab i,#main-tab .lb-tab-title{color:${navTx}!important}
#main-tab .leftbar-tab i{${navGlow}}
#main-tab .leftbar-tab.selected,#main-tab .leftbar-tab:hover{background:color-mix(in srgb,${t.ac} 30%,transparent)!important}
#sidebarNav>.flx-cell,#conversationListId,#conversationList,#contact-search,#contact-search .group-search,
.msg-item .conv-item{background:${list}!important}
#contact-search input,#contact-search .fake-textholder,#sidebarNav .tab-item,#sidebarNav .label-filter-preview{color:${t.tx}!important}
.msg-item .conv-item:hover{background:${t.s1}!important}
:root{--zp-ac:${t.ac}}
.conv-item-title__name,.conv-item-title__name *,.header-title{color:${t.tx}!important;${glow}}
.z-conv-message,.z-conv-message *,.preview-time,.header-subtitle,.header-subtitle *{color:${t.mu}!important}
#chatViewContainer,#messageView,#messageViewContainer,#messageViewScroll{background:${chat}!important}
#header{background:${t.s1}!important;border-color:${t.s2}!important}
#chatViewContainer footer,#chatViewContainer [class*="chat-input"]{background:${t.s1}!important;color:${t.tx}!important}
.card.message-frame:not(.me){background:${t.bg.includes('gradient') ? t.s1 : t.bg}!important;color:${t.tx}!important;font-weight:500}
.me.card.message-frame{background:color-mix(in srgb,${t.ac} 22%,${t.s1})!important;color:${t.tx}!important;font-weight:500;box-shadow:inset 3px 0 ${t.ac}!important}
.card.message-frame span:not([class*="emoji"]){color:inherit}
.card-send-time__sendTime,.chat-date{color:${t.mu}!important}
.zp-panel{--zp-bg:${t.s1};--zp-bg2:${t.s2};--zp-tx:${t.tx};--zp-mu:${t.mu};--zp-ac:${t.ac}}`;
  }
  const themeStyle = document.createElement('style'); themeStyle.id = 'zp-theme';
  function applyTheme(id) {
    const t = themeById(id);
    themeStyle.textContent = t ? themeCSS(t) : '';
    save(K.cur, id || '');
  }

  /* ---------- CSS cố định ---------- */
  const css = document.createElement('style'); css.id = 'zp-base';
  css.textContent = `
/* 1. ẩn dòng nhắc tải Zalo PC + banner Business */
.system-banner__container,.conversation-list__banner__full-mode{display:none!important}
/* 2. tin chưa đọc: nền cam, chữ tối để luôn đọc rõ */
.msg-item.zp-unread .conv-item{background:#FF9A3C!important;border-radius:8px}
.msg-item.zp-unread .conv-item *{color:#1A1206!important;text-shadow:none!important}
.msg-item.zp-unread.zp-blink .conv-item{animation:zpBlink 1.6s ease-in-out 1}
@keyframes zpBlink{0%,100%{background:#FF9A3C}25%,75%{background:#FFE0B8}50%{background:#FF7A1A}}
/* 4. người bị ẩn khỏi danh sách */
.msg-item.zp-hidden{visibility:hidden!important;pointer-events:none!important}
.msg-item .zp-mini{position:absolute;right:42px;top:8px;z-index:3;display:none;border:0;border-radius:6px;padding:2px 6px;
  font:12px system-ui;background:rgba(0,0,0,.55);color:#fff;cursor:pointer}
.msg-item:hover .zp-mini{display:block}
/* hội thoại đang mở: nổi bật hơn các hội thoại khác */
.msg-item .conv-item.selected{background:color-mix(in srgb,var(--zp-ac,#3A9AE6) 32%,transparent)!important;box-shadow:inset 5px 0 var(--zp-ac,#3A9AE6)!important;border-radius:8px}
.msg-item .conv-item.selected .conv-item-title__name{font-weight:800!important}
/* số đỏ: bao nhiêu người đang có tin chưa đọc */
.zp-badge{position:absolute;top:-4px;right:-8px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#E53935;color:#fff;font:700 11px/18px system-ui;text-align:center;box-shadow:0 0 0 2px rgba(0,0,0,.25);pointer-events:none}
/* thanh tìm kiếm (cột trái) và thanh tên người đang chat (cột phải) xuống dưới cùng */
#contact-search{order:99}
#chatViewContainer{display:flex!important;flex-direction:column}
#chatViewContainer>#header{order:99;border-top:1px solid rgba(127,127,127,.25)}
/* ép flex làm ô soạn tin (footer) bị co lại khi header/banner cao hơn (tên dài, nút 👁/🌐 xuống dòng, thanh kết bạn…)
   → mất nút Gửi, Enter không gửi. Chỉ cho vùng tin nhắn co giãn, các thanh khác giữ nguyên chiều cao. */
#chatViewContainer>*{flex-shrink:0!important}
#chatViewContainer>:is(#messageView,:has(#messageView)){flex:1 1 0!important;min-height:0!important}
/* tin nhắc hẹn (reminder): nổi bật, hiện đủ chữ */
.message-info:has(.reminder-msg-info-text){background:#FFE9C7!important;border:1px solid #FFB547;border-radius:12px;padding:8px 12px!important;max-width:92%;margin-left:auto;margin-right:auto}
.message-info:has(.reminder-msg-info-text) *{color:#2B1A00!important}
.message-info:has(.reminder-msg-info-text) .message-info_content{white-space:normal!important;overflow:visible!important;max-width:none!important}
.reminder-msg-info-text,.reminder-msg-info-text *{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;display:inline!important;font-size:14px!important;line-height:1.5!important}
.reminder-msg-info-text .message-info_highlight{font-weight:800!important}
.message-info:has(.reminder-msg-info-text) .group-poll-info-msg-info-link{color:#B45309!important;font-weight:700}
/* thanh kéo đổi độ rộng cột trái */
#zp-split{position:fixed;z-index:60;width:7px;cursor:col-resize;background:transparent;transition:background .15s}
#zp-split:hover,#zp-split.on{background:color-mix(in srgb,var(--zp-ac,#3A9AE6) 60%,transparent)}
/* nút 👁/🙈 trên từng ảnh + ẩn/hiện riêng 1 ảnh (mạnh hơn luật ẩn theo người) */
.zp-eye{position:absolute;top:6px;left:6px;z-index:5;width:28px;height:28px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:15px;line-height:28px;cursor:pointer;opacity:.75;filter:none!important}
.zp-eye:hover{opacity:1}
#messageViewScroll#messageViewScroll#messageViewScroll#messageViewScroll .zp-show1,#messageViewScroll#messageViewScroll#messageViewScroll#messageViewScroll .zp-show1 :not(.zp-eye){filter:none!important}
#messageViewScroll#messageViewScroll#messageViewScroll#messageViewScroll .zp-hide1 :is(img,video,canvas,[style*="background-image"]){filter:blur(22px)!important}
/* nút Hide/Show photos */
#zp-hbtns{display:inline-flex;gap:6px;align-items:center;margin-left:10px;flex-wrap:nowrap}
#zp-hbtns select{border:0;border-radius:8px;padding:2px 4px;font:600 12px system-ui;background:rgba(127,127,127,.2);color:inherit}
#zp-photos{margin-left:0;border:0;border-radius:8px;padding:3px 10px;font:600 12px system-ui;cursor:pointer;background:#FF9A3C;color:#1A1206;white-space:nowrap}
#zp-trall{margin-left:0;border:0;border-radius:8px;padding:3px 10px;font:600 12px system-ui;cursor:pointer;background:#3A9AE6;color:#fff;white-space:nowrap}
/* bản dịch dưới tin nhắn */
.zp-tr{margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(58,154,230,.14);border-left:3px solid #3A9AE6;font-size:13.5px;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.zp-tr small{display:block;opacity:.65;font-size:11px;margin-bottom:2px}
/* trang chủ: khung tin chưa đọc che khung chat */
#zp-home{position:fixed;z-index:9000;box-shadow:0 0 0 1px rgba(127,127,127,.25);overflow:auto;padding:24px;background:var(--zp-home-bg,#f4f6f9);font:14px system-ui}
#zp-home h2{margin:0 0 14px;font-size:18px;color:inherit}
#zp-home .zp-hc{background:#FFE4EC;color:#2A0F1A;border:1px solid #F7B6C9;border-radius:12px;padding:12px 14px;margin-bottom:10px;cursor:pointer;max-width:640px}
#zp-home .zp-hc:hover{outline:2px solid #FF9A3C}
#zp-home .zp-hc b{color:#B0154A;font-size:15px}
#zp-home .zp-hc div{white-space:pre-wrap;word-break:break-word;margin-top:4px;font-weight:500}
#zp-home .zp-empty{opacity:.6;margin-top:40px;text-align:center}
/* nút thêm ở thanh trái */
.zp-tab .zp-ico{font-size:22px;line-height:28px;font-style:normal}
/* bảng cài đặt / theme */
.zp-panel{--zp-bg:#1f2230;--zp-bg2:#2a2e40;--zp-tx:#eef;--zp-mu:#99a;--zp-ac:#FF8A2A;
  position:fixed;left:72px;top:60px;z-index:99999;width:440px;max-height:78vh;display:flex;flex-direction:column;
  background:var(--zp-bg);color:var(--zp-tx);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.45);font:14px system-ui;overflow:hidden}
.zp-panel h3{margin:0;padding:12px 14px;font-size:15px;display:flex;justify-content:space-between;align-items:center;background:var(--zp-bg2)}
.zp-panel .zp-x{cursor:pointer;border:0;background:none;color:var(--zp-tx);font-size:18px}
.zp-panel .zp-body{overflow:auto;padding:8px 10px}
.zp-panel input[type=search]{width:100%;box-sizing:border-box;padding:7px 10px;border-radius:8px;border:1px solid var(--zp-bg2);background:var(--zp-bg2);color:var(--zp-tx);margin-bottom:6px}
.zp-row{display:flex;align-items:center;gap:8px;padding:6px 4px;border-radius:8px}
.zp-row:hover{background:var(--zp-bg2)}
.zp-row img{width:28px;height:28px;border-radius:50%;object-fit:cover}
.zp-row .zp-name{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.zp-row label{font-size:12px;color:var(--zp-mu);display:flex;align-items:center;gap:3px;cursor:pointer;white-space:nowrap}
.zp-row button,.zp-foot button{border:0;border-radius:6px;padding:4px 8px;cursor:pointer;background:var(--zp-bg2);color:var(--zp-tx)}
.zp-row.zp-on{outline:2px solid var(--zp-ac)}
.zp-row .zp-drag{cursor:grab;color:var(--zp-mu)}
.zp-row.zp-over{border-top:2px solid var(--zp-ac)}
.zp-foot{display:flex;gap:6px;justify-content:space-between;padding:8px 10px;background:var(--zp-bg2)}
.zp-danger{background:#c0392b!important;color:#fff!important}
.zp-sw{width:26px;height:16px;border-radius:5px;display:inline-block;border:1px solid rgba(255,255,255,.3)}
.zp-hint{font-size:12px;color:var(--zp-mu);padding:4px}
/* preview khi hover */
.zp-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:100000;background:#222;color:#fff;padding:8px 14px;border-radius:10px;font:13px system-ui}`;

  /* ---------- tiện ích DOM ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const itemId = it => it.getAttribute('anim-data-id');
  const itemName = it => ($('.conv-item-title__name', it)?.textContent || '').replace(/ /g, ' ').trim();
  const currentId = () => $('#header #ava_chat_box_view img[data-ava-uid]')?.getAttribute('data-ava-uid') || null;

  // tin chưa đọc: Zalo không có class cố định trong bản HTML mẫu → dò nhiều dấu hiệu
  function isUnread(it) {
    const conv = $('.conv-item', it); if (!conv) return false;
    if (zaloUnread(itemId(it))) return true;              // số tin chưa đọc Zalo lưu trong máy
    if (/unread/i.test(conv.className) || $('[class*="unread"]', it)) return true;
    for (const b of $$('[class*="badge"]', it)) {
      if (/ttl-badge|-invisible|badge-container/.test(b.className)) continue;
      if (/^(\d+\+?|N)$/i.test(b.textContent.trim()) && b.offsetParent) return true;
    }
    const p = $('.z-conv-message__preview-message', it) || $('.z-conv-message', it);
    if (p && (parseInt(getComputedStyle(p).fontWeight) || 400) >= 600) return true;  // Zalo in đậm tin chưa đọc
    return false;
  }

  /* ---------- quét danh sách: chưa đọc, ẩn người, ghi nhớ tên ---------- */
  let knownDirty = false;
  function scan() {
    killBanners();
    addNavButtons();
    const cur = currentId();
    const items = $$('.msg-item[data-id="div_TabMsg_ThrdChItem"]');
    for (const it of items) {
      const id = itemId(it); if (!id) continue;
      const name = itemName(it);
      const ava = $('.conv-item__avatar img', it)?.src || '';
      if (name && (!known[id] || known[id].n !== name || known[id].a !== ava)) { known[id] = { n: name, a: ava }; knownDirty = true; }

      const unread = id !== cur && isUnread(it);
      it.classList.toggle('zp-unread', unread);
      if (DEBUG && unread) console.log('[Zalo+] chưa đọc:', name);

      const p = people[id];
      // người bị ẩn có tin mới → hiện lại và giữ nguyên hiện (anh tự ẩn lại)
      if (p && p.hide && unread) { p.hide = false; save(K.people, people); toast(`${name} có tin mới → đã hiện lại`); ding(); }
      it.classList.toggle('zp-hidden', !!(p && p.hide));

      // nút "Ẩn" nhỏ khi hover để ẩn nhanh
      if (!$('.zp-mini', it)) {
        const b = document.createElement('button'); b.className = 'zp-mini'; b.textContent = '🙈 Ẩn'; b.title = 'Ẩn người này khỏi danh sách';
        b.addEventListener('click', e => {
          e.stopPropagation(); e.preventDefault();
          const iid = itemId(it);
          people[iid] = { ...(people[iid] || {}), n: itemName(it), hide: true }; savePeople(); scan();
        }, true);
        it.appendChild(b);
      }
    }
    closeGaps(items);
    if (knownDirty) { save(K.known, known); knownDirty = false; }

    // hội thoại đang mở: làm mờ / ẩn avatar
    const cp = cur && people[cur];
    const shown = cur && revealed.has(cur);                 // đã bấm "Show photos" cho người này
    headerButtons(cur, cp, shown);
    badge();
    fillReminders();
    imageButtons();
    if (!dragging) placeSplitter();
    if (trAll.has(cur)) translateAll();
    homeRender();
  }

  // danh sách của Zalo đặt từng ô bằng top tuyệt đối → dồn các ô bên dưới lên để không chừa khoảng trống
  function closeGaps(items) {
    const list = items.map(it => ({ it, top: parseFloat(it.style.top) || 0, h: it.offsetHeight || 78 })).sort((a, b) => a.top - b.top);
    let off = 0;
    for (const x of list) {
      x.it.style.transform = off ? `translateY(-${off}px)` : '';
      if (x.it.classList.contains('zp-hidden')) off += x.h;
    }
  }

  // nhóm nút trên header (cạnh tên người đang chat): [👁 Show / 🙈 Hide photos] [🌐 Dịch cả hội thoại] [từ ▾] → [sang ▾]
  const revealed = new Set();                               // người đang được hiện tạm (đến khi bấm Hide hoặc tải lại trang)
  const LANGS = [['auto', 'Tự nhận'], ['vi', 'Việt'], ['en', 'Anh'], ['zh-CN', 'Trung'], ['ja', 'Nhật'], ['ko', 'Hàn'], ['th', 'Thái'], ['fr', 'Pháp'], ['de', 'Đức'], ['ru', 'Nga'], ['es', 'Tây Ban Nha']];
  function headerButtons(cur, cp, shown) {
    const title = $('#header .main-title-container');
    let box = $('#zp-hbtns');
    if (!title || !cur) { box?.remove(); return; }
    if (!box || box.parentNode !== title) {
      box?.remove();
      box = document.createElement('span'); box.id = 'zp-hbtns';
      box.innerHTML = `<button id="zp-photos"></button><button id="zp-trall"></button><select id="zp-trf" title="Dịch từ"></select><span>→</span><select id="zp-trt" title="Dịch sang"></select>`;
      $('#zp-trf', box).innerHTML = LANGS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
      $('#zp-trt', box).innerHTML = LANGS.slice(1).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
      $('#zp-trf', box).value = load(K.trFrom, 'auto'); $('#zp-trt', box).value = load(K.trTo, 'vi');
      box.addEventListener('click', e => e.stopPropagation());   // không mở hồ sơ khi bấm vào nhóm nút (sau khi nút đã nhận click)
      $('#zp-photos', box).addEventListener('click', () => {
        const id = currentId(); if (!id) return;
        revealed.has(id) ? revealed.delete(id) : revealed.add(id);
        refreshMediaCSS(); scan(); ding();
      });
      $('#zp-trall', box).addEventListener('click', () => {
        const id = currentId(); if (!id) return;
        if (trAll.has(id)) { trAll.delete(id); clearTr(); } else { trAll.add(id); translateAll(); }
        scan(); ding();
      });
      const langChange = () => {                             // đổi ngôn ngữ → dịch lại theo cặp mới
        save(K.trFrom, $('#zp-trf').value); save(K.trTo, $('#zp-trt').value); clearTr();
        const id = currentId(); if (id && trAll.has(id)) translateAll(); ding();
      };
      $('#zp-trf', box).onchange = langChange; $('#zp-trt', box).onchange = langChange;
      title.appendChild(box);
    }
    const pb = $('#zp-photos', box), has = !!(cp && (cp.blur || cp.ava));
    pb.hidden = !has;
    const pl = shown ? '🙈 Hide photos' : '👁 Show photos'; if (pb.textContent !== pl) pb.textContent = pl;
    const tl = trAll.has(cur) ? '🌐 Tắt bản dịch' : '🌐 Dịch cả hội thoại'; if ($('#zp-trall', box).textContent !== tl) $('#zp-trall', box).textContent = tl;
  }
  // ẩn avatar trong danh sách cho người đã chọn (theo id, không phụ thuộc hội thoại đang mở)
  const avaStyle = document.createElement('style'); avaStyle.id = 'zp-ava';
  // ảnh / video / GIF trong tin nhắn (không gồm sticker: sticker nằm trong [data-component="photo-sticker"])
  const MEDIA = '[id^="image-mCntr_"],[id^="video-mCntr_"],[id^="gif-mCntr_"],.img-msg-v2,.photo-message-v2,[data-id*="_Photo"],[data-id*="_Video"],[data-id*="_Gif"],[class*="video-message"],[class*="album"],video';
  function refreshMediaCSS() {
    const ids = Object.keys(people).filter(id => (people[id].blur || people[id].ava) && !revealed.has(id));   // Hide photos = ảnh + avatar cùng lúc
    avaStyle.textContent = ids.map(id => {
      const u = CSS.escape(id), open = `body:has(#ava_chat_box_view .zavatar-single img[data-ava-uid="${u}"])`;   // chỉ khi đang mở chat 1-1 với người đó (nhóm: không ẩn)
      return `${open} #messageViewScroll :is(${MEDIA}):not([data-component="photo-sticker"] *) :is(img,video,canvas,[style*="background-image"]),${open} #messageViewScroll video{filter:blur(22px)!important}
${open} #messageViewScroll .zavatar img,${open} #header .zavatar img{visibility:hidden!important}
${open} #messageViewScroll .zavatar,${open} #header .zavatar{background:#888!important}
.msg-item[anim-data-id="${u}"] .conv-item__avatar img{visibility:hidden!important}`;
    }).join('\n');
  }
  const refreshAvaCSS = refreshMediaCSS;

  // bấm nút đóng của 2 banner (để Zalo tự dồn danh sách lên)
  function killBanners() {
    $('.system-banner__container .z-banner__close')?.click();
    $('.conversation-list__banner__close')?.click();
  }

  /* ---------- 2 nút mới dưới "Danh bạ" ---------- */
  function makeTab(cls, icon, title, onClick) {
    const d = document.createElement('div');
    d.className = `clickable leftbar-tab flx flx-col flx-al-c flx-center rel zp-tab ${cls}`;
    d.title = title;
    d.innerHTML = `<div class="mmi-icon-wr"><i class="zp-ico">${icon}</i></div><div class="lb-tab-title truncate">${title}</div>`;
    d.addEventListener('click', e => { e.stopPropagation(); onClick(); });
    return d;
  }
  function addNavButtons() {
    if ($('.zp-tab-set')) return;
    const contact = $('#main-tab [data-translate-title="STR_TAB_CONTACT"]'); if (!contact) return;
    const set = makeTab('zp-tab-set', '⚙️', 'Zalo+', openSettings);
    const thm = makeTab('zp-tab-thm', '🎨', 'Theme', openThemes);
    const home = makeTab('zp-tab-home', '🏠', 'Trang chủ', goHome);
    contact.after(set, thm, home);
  }

  /* ---------- bảng chung ---------- */
  function panel(title) {
    $('.zp-panel')?.remove();
    const p = document.createElement('div'); p.className = 'zp-panel';
    p.innerHTML = `<h3><span>${title}</span><button class="zp-x" title="Đóng">✕</button></h3><div class="zp-body"></div><div class="zp-foot"></div>`;
    $('.zp-x', p).onclick = () => p.remove();
    document.body.appendChild(p);
    return p;
  }
  // xoá phải bấm 2 lần: lần 1 đổi thành "Chắc chưa?" trong 3 giây
  function confirmBtn(btn, label, action) {
    let armed = false, timer;
    btn.textContent = label;
    btn.onclick = e => {
      e.stopPropagation();
      if (!armed) { armed = true; btn.textContent = 'Chắc chưa?'; btn.classList.add('zp-danger'); timer = setTimeout(() => { armed = false; btn.textContent = label; btn.classList.remove('zp-danger'); }, 3000); return; }
      clearTimeout(timer); action();
    };
  }

  /* ---------- Cài đặt Zalo+: làm mờ, ẩn avatar, ẩn khỏi danh sách ---------- */
  function openSettings() {
    const p = panel('⚙️ Zalo+ — chọn người');
    const body = $('.zp-body', p);
    body.innerHTML = `<input type="search" placeholder="Tìm tên…"><div class="zp-hint">Danh sách gồm các hội thoại đã hiện trong cột trái (cuộn xuống để Zalo+ biết thêm người).</div><div class="zp-list"></div>`;
    const listEl = $('.zp-list', body), q = $('input', body);
    function render() {
      const s = q.value.trim().toLowerCase();
      const ids = [...new Set([...Object.keys(people), ...Object.keys(known)])]
        .filter(id => (known[id]?.n || people[id]?.n || id).toLowerCase().includes(s))
        .sort((a, b) => (+!!anyOn(b) - +!!anyOn(a)) || (known[a]?.n || '').localeCompare(known[b]?.n || ''));
      listEl.innerHTML = '';
      for (const id of ids) {
        const k = known[id] || {}, pp = people[id] || {};
        const r = document.createElement('div'); r.className = 'zp-row';
        r.innerHTML = `<img src="${k.a || ''}" alt=""><span class="zp-name"></span>
          <label><input type="checkbox" data-k="blur">Mờ ảnh</label>
          <label><input type="checkbox" data-k="ava">Ẩn avatar</label>
          <label><input type="checkbox" data-k="hide">Ẩn</label>`;
        $('.zp-name', r).textContent = k.n || pp.n || id;
        for (const cb of $$('input', r)) {
          cb.checked = !!pp[cb.dataset.k];
          cb.onchange = () => {
            people[id] = { ...(people[id] || {}), n: k.n || pp.n, [cb.dataset.k]: cb.checked };
            if (!anyOn(id)) delete people[id];
            savePeople(); refreshAvaCSS(); scan();
          };
        }
        listEl.appendChild(r);
      }
    }
    const anyOn = id => people[id] && (people[id].blur || people[id].ava || people[id].hide);
    q.oninput = render; render();
    const foot = $('.zp-foot', p);
    const reset = document.createElement('button');
    confirmBtn(reset, '🗑 Bỏ hết lựa chọn', () => { people = {}; savePeople(); refreshAvaCSS(); scan(); render(); });
    // bật/tắt dịch khi rê chuột
    const trLbl = document.createElement('label'); trLbl.style.cssText = 'display:flex;align-items:center;gap:4px;font-size:12px';
    const trCb = document.createElement('input'); trCb.type = 'checkbox'; trCb.checked = load(K.hoverTr, true);
    trCb.onchange = () => { save(K.hoverTr, trCb.checked); ding(); };
    trLbl.append(trCb, '🌐 Dịch khi rê chuột');
    // dung lượng + dọn cache ảnh/file
    const st = document.createElement('span'); st.style.cssText = 'font-size:12px;opacity:.8;align-self:center';
    const showSt = () => storageInfo().then(i => { st.textContent = `💾 ${mb(i.usage)} / 300 MB (ảnh-file ${mb(i.caches)})`; });
    showSt();
    const clean = document.createElement('button');
    confirmBtn(clean, '🧹 Dọn ảnh cũ', async () => {
      const f = await trimCache(true); ding(); toast('Đã dọn ' + mb(f)); showSt(); clean.textContent = '🧹 Dọn ảnh cũ'; clean.classList.remove('zp-danger');
    });
    foot.style.flexWrap = 'wrap';
    foot.append(reset, trLbl, st, clean);
  }

  /* ---------- Theme: chọn, kéo đổi thứ tự, ghim, xoá ---------- */
  function openThemes() {
    const p = panel('🎨 Theme');
    const body = $('.zp-body', p);
    const saveThemes = () => { save(K.themes, themeList); ding(); };
    function render() {
      body.innerHTML = '';
      const cur = load(K.cur, '');
      const orig = document.createElement('div'); orig.className = 'zp-row' + (!cur ? ' zp-on' : '');
      orig.innerHTML = `<span class="zp-sw" style="background:#0068ff"></span><span class="zp-name">Zalo gốc</span>`;
      orig.onclick = () => { applyTheme(''); ding(); render(); };
      body.appendChild(orig);
      for (const x of orderedThemes()) {
        const t = themeById(x.id); if (!t) continue;
        const r = document.createElement('div'); r.className = 'zp-row' + (cur === x.id ? ' zp-on' : ''); r.draggable = true;
        r.innerHTML = `<span class="zp-drag" title="Kéo để đổi thứ tự">⠿</span><span class="zp-sw" style="background:${t.bg}"></span>
          <span class="zp-name">${x.pin ? '📌 ' : ''}${t.n}</span>
          <button data-a="up" title="Lên">▲</button><button data-a="down" title="Xuống">▼</button>
          <button data-a="pin" title="Ghim / bỏ ghim">${x.pin ? 'Bỏ ghim' : 'Ghim'}</button><button data-a="del"></button>`;
        r.onclick = () => { applyTheme(x.id); ding(); render(); };
        const move = d => {
          const ord = orderedThemes(), i = ord.indexOf(x), j = i + d;
          if (j < 0 || j >= ord.length || ord[j].pin !== x.pin) return;   // chỉ đổi chỗ trong cùng nhóm (ghim / thường)
          [ord[i], ord[j]] = [ord[j], ord[i]]; themeList = ord; saveThemes(); render();
        };
        $('[data-a=up]', r).onclick = e => { e.stopPropagation(); move(-1); };
        $('[data-a=down]', r).onclick = e => { e.stopPropagation(); move(1); };
        $('[data-a=pin]', r).onclick = e => { e.stopPropagation(); x.pin = !x.pin; themeList = orderedThemes(); saveThemes(); render(); };
        confirmBtn($('[data-a=del]', r), '🗑', () => {
          themeList = themeList.filter(y => y !== x);
          if (cur === x.id) applyTheme('');
          saveThemes(); render();
        });
        // kéo thả
        r.ondragstart = e => { e.dataTransfer.setData('text/plain', x.id); };
        r.ondragover = e => { e.preventDefault(); r.classList.add('zp-over'); };
        r.ondragleave = () => r.classList.remove('zp-over');
        r.ondrop = e => {
          e.preventDefault(); r.classList.remove('zp-over');
          const from = themeList.find(y => y.id === e.dataTransfer.getData('text/plain')); if (!from || from === x) return;
          const ord = orderedThemes().filter(y => y !== from);
          from.pin = x.pin;                                   // thả vào nhóm nào thì theo nhóm đó
          ord.splice(ord.indexOf(x), 0, from); themeList = ord; saveThemes(); render();
        };
        body.appendChild(r);
      }
    }
    render();
    const foot = $('.zp-foot', p);
    const restore = document.createElement('button');
    confirmBtn(restore, '↺ Khôi phục danh sách mặc định', () => {
      themeList = DEFAULT_THEMES.map((t, i) => ({ id: t.id, pin: i < 4 })); saveThemes(); render();
    });
    foot.append(restore);
  }

  /* ---------- Đọc dữ liệu Zalo đã lưu trong trình duyệt (CHỈ ĐỌC) ----------
     zdb_<uid>: message (tin nhắn), preview_message (tin cuối đầy đủ), unread_conv (số tin chưa đọc).
     Chỉ đọc IndexedDB trên máy → không gửi gì lên Zalo, người kia không thấy "đã xem". */
  let zdb, myUid = '';
  async function openZdb() {
    if (zdb) return zdb;
    const info = (await indexedDB.databases()).find(d => /^zdb_\d+$/.test(d.name || ''));
    if (!info) return null;
    myUid = info.name.slice(4);
    zdb = await new Promise(ok => { const r = indexedDB.open(info.name); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
    if (zdb) zdb.onversionchange = () => { zdb.close(); zdb = null; };   // không chặn Zalo nâng cấp DB
    return zdb;
  }
  async function getAll(store) {
    const db = await openZdb(); if (!db || !db.objectStoreNames.contains(store)) return [];
    return new Promise(ok => {
      try { const q = db.transaction(store, 'readonly').objectStore(store).getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }
      catch (e) { zdb = null; ok([]); }
    });
  }
  // id trong danh sách: người = uid, nhóm = "g" + groupId
  const sameConv = (a, id) => a != null && (String(a) === id || 'g' + a === id || String(a) === id.replace(/^g/, ''));

  // tin chưa đọc theo dữ liệu của Zalo (làm mới mỗi 2 giây)
  let unreadIds = new Set();
  async function refreshUnread() {
    const rows = await getAll('unread_conv');
    unreadIds = new Set(rows.filter(r => (r.smsUnreadCount || 0) + (r.mentionUnreadCount || 0) + (r.strangerUnreadCount || 0) > 0 || r.unreadMark).map(r => String(r.convId)));
  }
  setInterval(refreshUnread, 2000); refreshUnread();
  const zaloUnread = id => [...unreadIds].some(c => sameConv(c, id));

  const isMe = u => u === myUid || u === '0';
  async function fullLast(id) {
    const r = (await getAll('preview_message')).find(x => sameConv(x.convId, id));
    return r && !isCipher(r.message) ? textOf({ message: r.message }) : null;
  }
  // tin mã hoá đầu cuối: Zalo lưu dạng base64 (không có khoảng trắng) → không hiện được
  const isCipher = t => typeof t === 'string' && t.length >= 24 && !/\s/.test(t) && /^[A-Za-z0-9+/=:]+$/.test(t) && /[+/=]|[A-Z].*[a-z].*\d/.test(t);
  const isLocked = m => (m.e2eeStatus || 0) > 0 || isCipher(m.message);
  function textOf(m) {
    const c = m.message;
    if (typeof c !== 'string' || !c) return '[Ảnh / file / sticker]';
    if (c[0] === '{') {                                      // tin đặc biệt lưu dạng JSON
      try { const o = JSON.parse(c); return o.title || o.description || o.msg || o.text || (o.href ? '[Link] ' + o.href : '[Ảnh / file / sticker]'); } catch (e) {}
    }
    return c;
  }
  /* ---------- số đỏ trên icon Tin nhắn: số người đang có tin chưa đọc ---------- */
  function unreadList() {                                    // [{ id, n, it }] — từ danh sách + dữ liệu Zalo (cả người chưa cuộn tới)
    const out = new Map();
    $$('.msg-item.zp-unread').forEach(it => out.set(itemId(it), { id: itemId(it), n: itemName(it), it }));
    unreadIds.forEach(c => { const id = [...out.keys()].find(k => sameConv(c, k)) || (known['g' + c] ? 'g' + c : c);
      if (!out.has(id) && id !== currentId()) out.set(id, { id, n: known[id]?.n || 'Hội thoại ' + id, it: null }); });
    return [...out.values()];
  }
  function badge() {
    const host = $('#main-tab [data-id="div_Main_TabMsg"] .mmi-icon-wr'); if (!host) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const n = unreadList().length; let b = $('.zp-badge', host);
    if (!n) { b?.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'zp-badge'; host.appendChild(b); }
    const t = n > 99 ? '99+' : String(n); if (b.textContent !== t) b.textContent = t;
  }
  // tin nhắc hẹn: Zalo cắt tên nhắc hẹn bằng "..." → lấy tên đầy đủ từ dữ liệu Zalo trên máy (topic_v2, chỉ đọc)
  let topics = null, topicsAt = 0;
  const allStrings = (o, out = []) => { if (typeof o === 'string') { out.push(o); if (o[0] === '{' || o[0] === '[') { try { allStrings(JSON.parse(o), out); } catch (e) {} } }
    else if (o && typeof o === 'object') Object.values(o).forEach(v => allStrings(v, out)); return out; };
  async function fillReminders() {
    const cut = $$('.reminder-msg-info-text .message-info_highlight').filter(h => !h.dataset.zpFull && /(\.\.\.|…)\s*$/.test(h.textContent));
    if (!cut.length) return;
    if (!topics || Date.now() - topicsAt > 30000) { topicsAt = Date.now(); topics = (await getAll('topic_v2')).map(r => allStrings(r)); }
    for (const h of cut) {
      const pre = h.textContent.replace(/(\.\.\.|…)\s*$/, '').trim(); h.dataset.zpFull = '1';
      if (pre.length < 3) continue;
      const hit = topics.flat().filter(x => x.length > pre.length && x.startsWith(pre)).sort((a, b) => b.length - a.length)[0];
      if (hit) h.textContent = hit;
    }
  }

  /* ---------- nhấp nháy ô chưa đọc mỗi 10 giây ---------- */
  setInterval(() => {
    const u = $$('.msg-item.zp-unread');
    u.forEach(it => it.classList.remove('zp-blink'));
    requestAnimationFrame(() => u.forEach(it => it.classList.add('zp-blink')));
  }, 10000);

  /* ---------- Dịch sang tiếng Việt (Google Translate) ----------
     Rê chuột vào tin → bản dịch hiện dưới tin. Nút "🌐 Dịch cả hội thoại" trên header → dịch mọi tin đang tải.
     Tin đã là tiếng Việt thì bỏ qua. Nội dung tin được gửi tới translate.googleapis.com. */
  const trCache = new Map();                                // text → Promise<{ t: bản dịch, sl: ngôn ngữ gốc }>
  const trAll = new Set();                                  // các hội thoại đang bật dịch cả hội thoại
  let trRunning = 0; const trQueue = [];
  function gtranslate(text) {
    if (!trCache.has(text)) trCache.set(text, new Promise(ok => { trQueue.push({ text, ok }); pumpTr(); }));   // lưu cả lời hứa → không gửi trùng
    return trCache.get(text);
  }
  function pumpTr() {                                       // tối đa 4 yêu cầu cùng lúc
    while (trRunning < 4 && trQueue.length) {
      const { text, ok } = trQueue.shift(); trRunning++;
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + encodeURIComponent(text.split('\u0001')[0]) + '&tl=' + encodeURIComponent(text.split('\u0001')[1]) + '&dt=t&q=' + encodeURIComponent(text.split('\u0001')[2]),
        onload: r => {
          let res = null;
          try { const d = JSON.parse(r.responseText); res = { t: d[0].map(x => x[0]).join(''), sl: d[2] }; } catch (e) { trCache.delete(text); }
          trRunning--; ok(res); pumpTr();
        },
        onerror: () => { trCache.delete(text); trRunning--; ok(null); pumpTr(); }
      });
    }
  }
  const msgText = el => (el.querySelector('[data-component="text-container"]') || el).innerText.replace(/\n?🌐[\s\S]*$/, '').trim();
  const clearTr = () => { $$('#messageViewScroll .zp-tr').forEach(x => x.remove()); $$('#messageViewScroll [data-zp-tr]').forEach(x => delete x.dataset.zpTr); };
  async function translateMsg(el) {
    const sl = load(K.trFrom, 'auto'), tl = load(K.trTo, 'vi'), pair = sl + '>' + tl;
    if (el.querySelector(':scope > .zp-tr') || el.dataset.zpTr === pair) return;
    const text = msgText(el); if (!text || text.length < 2) return;
    const r = await gtranslate(sl + '\u0001' + tl + '\u0001' + text);   // khoá gồm cặp ngôn ngữ + nội dung
    if (!r || r.sl === tl || r.t.trim() === text) { el.dataset.zpTr = pair; return; }   // đã là ngôn ngữ đích → bỏ qua
    if (el.querySelector(':scope > .zp-tr')) return;
    const d = document.createElement('div'); d.className = 'zp-tr';
    const nm = c => (LANGS.find(x => x[0] === c) || [c, c])[1];
    const sm = document.createElement('small'); sm.textContent = `🌐 Dịch từ ${nm(r.sl)} → ${nm(tl)}`;
    d.append(sm, r.t); el.appendChild(d);
  }
  const allMsgs = () => $$('#messageViewScroll [id^="text-mCntr_"]');
  function translateAll() { allMsgs().forEach(translateMsg); }
  // rê chuột 0,4 giây vào 1 tin → dịch tin đó (bật/tắt trong ⚙️ Zalo+)
  let trHoverTimer;
  document.addEventListener('mouseover', e => {
    if (!load(K.hoverTr, true)) return;
    const el = e.target.closest?.('#messageViewScroll [id^="text-mCntr_"]');
    clearTimeout(trHoverTimer);
    if (el) trHoverTimer = setTimeout(() => translateMsg(el), 400);
  }, true);

  /* ---------- Giới hạn bộ nhớ đệm 300MB: chỉ xoá ảnh/file cache cũ nhất, không đụng tin nhắn ---------- */
  const LIMIT = 300 * 1024 * 1024;
  const mb = n => (n / 1048576).toFixed(1) + ' MB';
  async function storageInfo() {
    const e = await navigator.storage.estimate();
    const det = e.usageDetails || {};
    return { usage: e.usage || 0, caches: det.caches || 0, idb: det.indexedDB || 0 };
  }
  async function trimCache(force) {
    if (!('caches' in window)) return 0;
    let { usage } = await storageInfo();
    if (!force && usage <= LIMIT) return 0;
    const target = force ? Math.min(usage, LIMIT) * 0.7 : LIMIT * 0.9;   // dọn xuống thấp hơn giới hạn một chút để không dọn liên tục
    const list = [];                                        // mọi file trong Cache Storage kèm ngày + dung lượng
    for (const name of await caches.keys()) {
      const c = await caches.open(name);
      for (const req of await c.keys()) {
        const res = await c.match(req); if (!res) continue;
        const type = res.headers.get('content-type') || '';
        if (!/^(image|video|audio)\/|octet-stream|pdf|zip|officedocument|msword|excel/.test(type)) continue;   // chỉ ảnh/video/file, bỏ qua code của Zalo
        const date = Date.parse(res.headers.get('date') || '') || 0;
        const size = +res.headers.get('content-length') || (await res.clone().blob()).size;
        list.push({ c, req, date, size });
      }
    }
    list.sort((a, b) => a.date - b.date);                   // cũ nhất trước
    let freed = 0;
    for (const x of list) {
      if (usage - freed <= target) break;
      await x.c.delete(x.req); freed += x.size;
    }
    if (DEBUG || freed) console.log('[Zalo+] đã dọn cache', mb(freed));
    return freed;
  }
  setTimeout(() => trimCache(false), 20000);
  setInterval(() => trimCache(false), 10 * 60 * 1000);       // kiểm tra mỗi 10 phút

  /* ---------- Nút 🏠 Trang chủ: tải lại trang gốc → không hội thoại nào mở; khung phải hiện tin chưa đọc ---------- */
  function goHome() {
    try { sessionStorage.setItem('zp:home', '1'); } catch (e) {}
    location.href = 'https://chat.zalo.me/';
  }
  let homeOn = false;
  try { homeOn = sessionStorage.getItem('zp:home') === '1'; sessionStorage.removeItem('zp:home'); } catch (e) {}
  let homeStart = Date.now();
  addEventListener('resize', () => { const b = $('#zp-home'); if (b) b.dataset.sig = ''; });
  function homeRender() {
    if (!homeOn) { $('#zp-home')?.remove(); return; }
    const side = $('#sidebarNav'); if (!side) return;      // khung phủ cố định bên phải cột danh sách (trang chào của Zalo không có #chatViewContainer)
    let box = $('#zp-home');
    if (!box) { box = document.createElement('div'); box.id = 'zp-home'; document.body.appendChild(box); }
    const r = side.getBoundingClientRect();
    Object.assign(box.style, { left: Math.min(r.right, innerWidth * 0.5) + 'px', top: '0px', right: '0px', bottom: '0px' });
    box.style.background = getComputedStyle($('#chatViewContainer') || $('#messageView') || side).backgroundColor || '#1f1f1f';
    box.style.color = getComputedStyle(side).color;
    const unread = unreadList().map(u => ({ ...u, m: u.it ? ($('.z-conv-message', u.it)?.textContent || '').trim() : '' }));
    const sig = unread.map(u => u.id + u.m).join('|') + (Date.now() - homeStart > 3000);
    if (box.dataset.sig === sig) return;                    // không vẽ lại khi không đổi
    box.dataset.sig = sig; box.innerHTML = '';
    const h = document.createElement('h2'); h.textContent = unread.length ? `📬 ${unread.length} hội thoại chưa đọc` : ''; box.appendChild(h);
    for (const u of unread) {
      const c = document.createElement('div'); c.className = 'zp-hc';
      const b = document.createElement('b'); b.textContent = u.n;
      const d = document.createElement('div'); d.textContent = u.m;
      fullLast(u.id).then(t => { if (t) d.textContent = t; });
      c.append(b, d);
      c.onclick = () => {                                     // mở hội thoại: tìm lại ô trong danh sách (có thể đã vẽ lại)
        const it = $(`.msg-item[anim-data-id="${CSS.escape(u.id)}"] .conv-item`);
        if (!it) { toast('Cuộn danh sách bên trái tới ' + u.n + ' rồi bấm vào'); return; }
        homeOn = false; $('#zp-home')?.remove();
        ['mousedown', 'mouseup', 'click'].forEach(t => it.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })));
      };
      box.appendChild(c);
    }
    if (!unread.length && Date.now() - homeStart > 3000) {
      const e = document.createElement('div'); e.className = 'zp-empty'; e.textContent = '✨ Không có tin chưa đọc'; box.appendChild(e);
    }
  }
  // bấm vào bất kỳ hội thoại nào ở cột trái → tắt khung trang chủ
  document.addEventListener('click', e => {
    if (homeOn && e.target.closest?.('.msg-item')) { homeOn = false; $('#zp-home')?.remove(); }
  }, true);

  // bấm 1 lần ra ngoài bảng ⚙️ / 🎨 → đóng bảng (nút mở bảng vẫn mở được bảng khác)
  document.addEventListener('click', e => { const p = $('.zp-panel'); if (p && !p.contains(e.target) && !e.target.closest?.('.zp-tab')) p.remove(); }, true);

  /* ---------- link trong tin nhắn / reminder: Zalo không mở → tự mở tab mới ----------
     Zalo để link ở data-content (không có href) và chặn click; ta mở bằng window.open → tab mới của trình duyệt đang dùng. */
  const linkOf = el => {
    const a = el.closest?.('a.text-is-link,[data-z-element-type="link"],a[href^="http"],.link-message,.reminder-msg-info-text a,.message-info a');
    if (!a || !a.closest('#messageViewScroll,.message-info,#chatViewContainer')) return null;
    const u = a.getAttribute('data-content') || a.getAttribute('href') || a.querySelector?.('[data-content^="http"]')?.getAttribute('data-content') || '';
    return /^(https?:|mailto:|tel:)/i.test(u) ? u : null;
  };
  document.addEventListener('click', e => {
    if (e.button !== 0) return;
    const u = linkOf(e.target); if (!u) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (/^https?:/i.test(u)) window.open(u, '_blank', 'noopener,noreferrer'); else location.href = u;   // mailto/tel → ứng dụng mặc định của máy
  }, true);

  /* ---------- dán chữ vào ô soạn tin: luôn dán dạng chữ thường ----------
     Dán từ Google Keep / web (clipboard có HTML) → bộ soạn tin của Zalo không nhận là có chữ: không hiện nút Gửi, Enter không gửi.
     Chặn lần dán đó và chèn lại bằng insertText (giống gõ phím) để Zalo cập nhật trạng thái. Dán ảnh / file: để Zalo tự xử lý. */
  let zpRepaste = false;                                     // lần dán do script tự gửi lại → không xử lý lần nữa
  document.addEventListener('paste', e => {
    if (zpRepaste) return;
    const box = e.target.closest?.('#richInput,#chatViewContainer [contenteditable="true"],#chat-box-input-container-id');
    const cd = e.clipboardData;
    if (!box || !cd || box.closest('#zp-hbtns,.zp-panel')) return;
    const types = [...cd.types];
    console.log('[Zalo+] paste types:', types.join(', ') || '(trống)', '| files:', cd.files?.length || 0);   // để chẩn đoán khi dán lỗi
    // chỉ can thiệp khi clipboard CHỈ có chữ + HTML (Keep, trang web…); có ảnh / file / kiểu lạ nào khác → để Zalo tự xử lý
    if (cd.files?.length || [...(cd.items || [])].some(i => i.kind === 'file')) return;
    if (!types.length || types.some(t => t !== 'text/plain' && t !== 'text/html')) return;
    if (!types.includes('text/html')) return;                // chữ thường sẵn → Zalo dán như bình thường
    if (/<img[\s>]/i.test(cd.getData('text/html'))) return;   // HTML có ảnh ("Sao chép ảnh" từ web/Keep) → để Zalo tự lấy ảnh
    const text = cd.getData('text/plain').replace(/\r\n?/g, '\n').replace(/[\u200B-\u200D\uFEFF]/g, '');   // bỏ ký tự vô hình
    if (!text) return;
    e.preventDefault(); e.stopImmediatePropagation();
    // gửi lại lần dán chỉ còn chữ thường cho bộ soạn tin của Zalo; nếu Zalo không nhận thì chèn như gõ phím
    const dt = new DataTransfer(); dt.setData('text/plain', text);
    let ev; try { ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); } catch (err) { ev = null; }
    zpRepaste = true;
    const handled = !!ev && ev.clipboardData?.getData('text/plain') === text && !e.target.dispatchEvent(ev);   // Zalo gọi preventDefault = đã nhận
    zpRepaste = false;
    if (!handled) document.execCommand('insertText', false, text);
  }, true);

  /* ---------- thanh ngăn giữa danh sách và khung chat: kéo để rộng / hẹp ---------- */
  const splitStyle = document.createElement('style'); splitStyle.id = 'zp-split-css';
  const sideW = () => Math.max(220, Math.min(innerWidth * 0.7, +load(K.sideW, 0) || 0));
  function applySideW() {
    const w = +load(K.sideW, 0);
    splitStyle.textContent = w ? `#sidebarNav{width:auto!important;max-width:none!important;flex:0 0 auto!important}
#sidebarNav>.flx-cell{width:${sideW()}px!important;min-width:${sideW()}px!important;max-width:${sideW()}px!important;flex:0 0 ${sideW()}px!important}` : '';
  }
  let splitter, dragging = false;
  function placeSplitter() {
    const cell = $('#sidebarNav > .flx-cell'); if (!cell) return;
    if (!splitter) {
      splitter = document.createElement('div'); splitter.id = 'zp-split'; splitter.title = 'Kéo để đổi độ rộng danh sách · bấm đúp để về mặc định';
      splitter.addEventListener('mousedown', e => {
        e.preventDefault(); dragging = true; splitter.classList.add('on'); document.body.style.cursor = 'col-resize';
        const left = $('#sidebarNav > .flx-cell').getBoundingClientRect().left;
        const move = ev => { save(K.sideW, Math.round(ev.clientX - left)); applySideW(); placeSplitter(); };
        const up = () => { dragging = false; splitter.classList.remove('on'); document.body.style.cursor = ''; removeEventListener('mousemove', move); removeEventListener('mouseup', up); ding(); };
        addEventListener('mousemove', move); addEventListener('mouseup', up);
      });
      splitter.addEventListener('dblclick', () => { save(K.sideW, 0); applySideW(); setTimeout(placeSplitter, 50); ding(); });
      document.body.appendChild(splitter);
    }
    const r = cell.getBoundingClientRect();
    splitter.style.left = (r.right - 3) + 'px'; splitter.style.top = r.top + 'px'; splitter.style.height = r.height + 'px';
  }
  addEventListener('resize', () => { applySideW(); placeSplitter(); });

  /* ---------- nút 👁/🙈 trên từng ảnh: hiện / ẩn riêng ảnh đó (nhớ theo tin nhắn) ---------- */
  let img1 = load(K.img1, {});                               // data-qid → 'show' | 'hide'
  const ONE = '[id^="image-mCntr_"],[id^="video-mCntr_"],[id^="gif-mCntr_"]';
  function imageButtons() {
    for (const m of $$('#messageViewScroll ' + ONE)) {
      const key = m.getAttribute('data-qid') || m.id, st = img1[key];
      const media = $('img,video,canvas', m), blurredByPerson = !m.classList.contains('zp-show1') && !!media && getComputedStyle(media).filter.includes('blur');   // đang bị ẩn theo người
      m.classList.toggle('zp-show1', st === 'show');
      m.classList.toggle('zp-hide1', st === 'hide');
      let b = $(':scope > .zp-eye', m);
      if (!b) {
        if (getComputedStyle(m).position === 'static') m.style.position = 'relative';
        b = document.createElement('button'); b.className = 'zp-eye';
        b.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
          const k = m.getAttribute('data-qid') || m.id;
          const md = $('img,video,canvas', m), hiddenNow = !!md && getComputedStyle(md).filter.includes('blur');
          img1[k] = hiddenNow ? 'show' : 'hide';
          const ks = Object.keys(img1); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(x => delete img1[x]);   // giữ 3000 ảnh gần nhất
          save(K.img1, img1); imageButtons(); ding();
        }, true);
        m.appendChild(b);
      }
      const hidden = st === 'hide' || (st !== 'show' && blurredByPerson);   // trạng thái hiện tại của ảnh
      const t = hidden ? '👁' : '🙈'; if (b.textContent !== t) { b.textContent = t; b.title = hidden ? 'Hiện ảnh này' : 'Ẩn ảnh này'; }
    }
  }

  /* ---------- khởi động + theo dõi thay đổi ---------- */
  (document.head || document.documentElement).append(css, themeStyle, avaStyle, splitStyle);
  applySideW();   // ngay từ đầu → ảnh của người đã chọn không kịp hiện
  applyTheme(load(K.cur, ''));
  refreshMediaCSS();
  function start() {
    if (!document.body) return setTimeout(start, 50);
    let q;
    new MutationObserver(() => { clearTimeout(q); q = setTimeout(scan, 150); })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(scan, 1500);
    scan();
  }
  start();
})();