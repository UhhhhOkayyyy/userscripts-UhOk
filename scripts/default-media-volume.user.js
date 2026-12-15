// ==UserScript==
// @name         Default media volume 10%
// @namespace    canh.userscripts
// @version      1.0.0
// @match        *://*/*
// @run-at       document-start
// @grant        none
// @updateURL    https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/default-media-volume.user.js
// @downloadURL  https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/default-media-volume.user.js
// ==/UserScript==
(() => {
  const VOLUME = 0.1;       // 0.1 = 10%
  const ENFORCE_MS = 3000;  // thời gian giữ volume sau khi video xuất hiện / bắt đầu phát
  const state = new WeakMap();

  const setVol = (el) => {
    try { if (Math.abs(el.volume - VOLUME) > 0.001) el.volume = VOLUME; } catch (e) {}
  };

  const apply = (el) => {
    if (!(el instanceof HTMLMediaElement)) return;
    let s = state.get(el);
    if (!s) {
      s = { until: Date.now() + ENFORCE_MS, playing: false };
      state.set(el, s);
      // Nếu player ghi đè volume trong khoảng thời gian đầu thì đặt lại
      el.addEventListener('volumechange', () => {
        if (Date.now() < s.until) setVol(el);
      });
      el.addEventListener('playing', () => {
        if (!s.playing) {
          s.playing = true;
          s.until = Date.now() + ENFORCE_MS; // gia hạn 1 lần khi bắt đầu phát
        }
        if (Date.now() < s.until) setVol(el);
      });
    }
    if (Date.now() < s.until) setVol(el);
  };

  ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'play', 'playing'].forEach((evt) =>
    document.addEventListener(evt, (e) => apply(e.target), true)
  );

  // Bắt các video/audio được thêm vào trang sau này
  const scan = (root) => {
    if (root instanceof HTMLMediaElement) apply(root);
    else if (root.querySelectorAll) root.querySelectorAll('video, audio').forEach(apply);
  };
  new MutationObserver((muts) => {
    muts.forEach((m) => m.addedNodes.forEach(scan));
  }).observe(document, { childList: true, subtree: true });
})();