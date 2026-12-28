# userscripts_Canh — notes for Claude

**Public** repo of Cảnh's Tampermonkey userscripts (Chrome on macOS; `google-search-tabs` also runs on Firefox Android).
Tampermonkey auto-updates each script from its `@updateURL`, which points to the `main` branch.

## Scripts

| File | Site | What it does |
|---|---|---|
| `scripts/google-ai-collapse.user.js` | google.com/search | Collapses the AI Overview into a full-width orange bar; opening it also presses Google's "Show more"; a floating collapse button stays at the right of the column while scrolling; Tampermonkey menu switches between collapse and hide completely |
| `scripts/google-docs-zoom.user.js` | docs.google.com/document | Sets the zoom to 125% once each time a document opens (level saved in GM key `zoom`, changeable from the Tampermonkey menu); Docs only, not Sheets/Slides |
| `scripts/sharepoint-newtab-redirect.user.js` | *.sharepoint.com | Company SharePoint page auto-opened by the browser (Intune startup/new tab/Home) is shown once per time slot (default 7, 12, 17h); other auto-opens redirect to about:blank or Google Translate |
| `scripts/google-storage-nag-hider.user.js` | drive.google.com, mail.google.com | Hides storage warnings and Google One upgrade prompts (VI + EN) unless usage is >= 94%; Drive opens "My Drive" instead of Home |
| `scripts/google-search-tabs.user.js` | google.com/search (also Tampermonkey on Firefox Android) | Keeps only All, Images, AI Mode, Tools tabs; All + Images centered, AI Mode + Tools at the right end (one centered group on narrow screens); tapping Tools also toggles a row of links to the hidden tabs (Shopping, Videos, Short videos, News, …) |
| `scripts/default-media-volume.user.js` | all sites | Sets the default media volume to 10% |
| `scripts/cashflow-hide-banner.user.js` | script.google.com/macros | Hides the Google Apps Script warning banner on the CashFlow web app, in any language (hidden by the `.warning-bar` class, not by text) |
| `scripts/facebook-emoji-sticker-preloader.user.js` | facebook.com, messenger.com | Opens the emoji/sticker panels once to preload icons |
| `scripts/messenger-cleaner.user.js` | facebook.com, messenger.com | Hides payment promo banners (Zalopay etc.), the pinned-message bar, the Communities tab and the top-bar Home/Video/Friends/Gaming buttons (Marketplace stays, `/messages` only); fixed columns (chat list 400px, chat pane 800px, dark background in the empty space, columns centered) with a draggable splitter between them (saved across reloads); per-chat blur of images/avatars/stickers/GIFs (only text stays readable); 🐵/🙈 button next to the chat name in the chat header; ⚙️ settings button next to the "Chats" title opens a panel (current chat on/off, option switches, list of hidden chats); 👁/🙈 button on each image/sticker to show/hide it individually |
| `scripts/google-chat-plus.user.js` | chat.google.com | Yellow blinking unread conversations; hover preview of the last message; bright highlight of the open conversation; 🎨 Theme button next to the "Chat" logo (top left) |
| `scripts/zalo-web-plus.user.js` | chat.zalo.me | Hides banners; orange blinking unread rows + red unread count; per-person (1-1 chat) and per-image hiding of media/avatar; message translation with language pickers; links open in a new tab; resizable list; hide people from the list; themes; home view |

## Rules for changes

1. **Language:** README, CLAUDE.md and any other docs, commit messages and PR text are written in **English only**.
   Code comments, `@name`/`@description` and on-screen UI text in the scripts may stay in Vietnamese.
   Never translate strings the scripts use to match page text (for example Facebook's Vietnamese labels).
2. On every change to a script, **always bump `@version`**; otherwise Tampermonkey will not pick up the update.
3. Never change `@name` or `@namespace`; Tampermonkey would treat the script as a new one.
4. Every script must have `@updateURL` and `@downloadURL` set to
   `https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/<file>`.
5. **No secrets in code** (the repo is public). Read secrets with `GM_getValue`; the user enters them once via `GM_registerMenuCommand`.
6. Before pushing, run `node --check scripts/*.user.js`.
7. New script: always add it to `README.md` and to the table above, as the **first row** of each table (newest script first).
8. Defaults for scripts with a UI: a theme list (Dim, Dracula, Luxury, Business, Silk, Classic, Indigo, Neon, Glass, Sky, Dark, Night; reorderable, pinnable, deletable), a confirmation before every delete, and a sound when a save finishes.
9. Workflow: create a branch, commit, push, then ask the user whether to merge into `main`.

## Code map

Jump straight to the function you need instead of reading whole files. Search by name (`grep -n "function scan" scripts/<file>`); line numbers drift.
New scripts mark sections with `// ===== [A] ... =====` comments.

### `google-search-tabs.user.js`
- **Firefox Android:** header uses `@sandbox DOM` + `@grant GM_addStyle`/`GM_info` (never `@grant none`). With `@grant none`, Tampermonkey on Firefox injects into the page and Google's CSP blocks it, so nothing runs. `addStyle()` prefers `GM_addStyle`. `@include` regex covers every Google ccTLD.
- `[A]` `TAB_NAME_RE` (all Google tab names, used to locate the row on every vertical: All, Images, Videos…), `SAVES_RE` (Images page "Saves" button, hidden), `KEEP_RE`, `TOOLS_RE`, `KEEP_UDM`: which tabs stay (matched by visible text VI/EN, or `udm` 2 = Images, 50 = AI Mode).
- `[B]` `HIDDEN_TABS`: links shown under Tools (built from the current `q`; add/remove tabs here).
- `PRE_HIDE`: CSS-only pre-hide at document-start (`[role=list] > [role=listitem]:has(a[href*="udm=28"]…)`), so unwanted tabs never flash. Add a tab's `udm`/path here to hide it before JS runs.
- `css`: hiding, panel style (absolute, appended to `body`, centered on screen with `left: 50%` + `translateX(-50%)`).
- `[C]` `layoutRow(row, visible, toolsBox)`: All + Images centered on the page, AI Mode + Tools pushed to the right end of the bar (`[role=navigation]` right edge - 24px). Each item is moved with `position: relative; left`. If the two groups would overlap (narrow/mobile screens), falls back to one centered group. `isRightItem()` / `RIGHT_RE` decide which items go right. Right items are not DOM neighbours (All/Images sit between AI Mode and Tools), so each gets its own offset and they are packed right-to-left with `GAP` (24px). `toolsBoxOf()`: outer Tools block that does not contain the row. Re-run on `resize`. `placePanel()`: puts the panel just below the row.
- `buildPanel()`: creates the panel once and closes it on outside click.
- `findTabRow()`: finds the tab row as the first ancestor of a tab link (`udm`/`tbm`) holding >= 2 tab names; works when Images or another tab is the selected one. Fix here if Google changes its markup.
- **Mobile decoy row:** the mobile page has a skeleton tab row (`.M8z8re`, inside `.LJefwf`, `display:none` after load) in the header, before the real row, holding only AI Mode + All. `isShown(el)` (has client rects) rejects it in `findTabRow()` and when reusing `lastRow`. Mobile also uses named `udm` values (`vids`, `short_vids`, `web`, `books`) and labels the button "Search tools": `[role=button][aria-controls="hdtbMenus"]`, no id. The Feedback link after it is hidden in `apply()`; `placePanel()` puts the panel below Google's open filter bar on narrow screens.
- `classify(item)`: keep/hide decision per tab. `findTools(row)`: returns Google's Tools button `#hdtb-tls` (lives in a separate branch `.yeKjxb`, far from the row), else searches by text up to 10 levels up. A fallback button (`data-gst-fallback`) is added only after `readyState === 'complete'` and is removed once the real one appears.
- `txt(el)`: first non-empty text line (mobile tabs may carry an extra line/icon), used for every name match.
- `[D]` Debug overlay: add `&gstdebug=1` to a search URL to show a status box (version, row, visible tabs, Tools, tab links found). Use it to diagnose mobile (Firefox Android) without DevTools.
- `apply()`: main pass. `schedule()` runs it on the next animation frame (throttle, not debounce: Google mutates the DOM constantly while loading). The observer watches `document.documentElement` from document-start. `lastRow`/`lastTools` are reused while still connected.

### `google-ai-collapse.user.js`
- `[A]` `AI_SEL` (Google's attributes on the AI block), `LABEL_RE` (fallback by heading text, VI/EN), `ASK_RE` ("Ask anything" box), `MORE_RE` ("Show more" button), `SKIP`/`STOP`/`FOREIGN` (limits for `climb()`). Fix here if Google changes its markup.
- `[B]` CSS and colors. State lives on `<html>`: `data-gac-open`, `data-gac-hide`. Collapsed content uses `height: 0` + `visibility: hidden`, not `display: none`, so Google can still measure it. `setOpen()`, `makeBar()`, `clickShowMore()` (presses each button once).
- `[B2]` `columnOf()` measures column 1 (`#center_col`, widened to the AI text); `layout()` sets the bar width and places the fixed `#gac-side` button.
- `[C]` `climb()` finds the outermost block without real results; `findByLabel()` is the text fallback.
- `[D]` `scan()` runs on every DOM change (before paint, so no flash) and again after 300 ms with the text fallback. AI Mode (`udm=50`) is left alone.
- `[E]` Tampermonkey menu: collapse or hide completely (GM key `hide`).

### `google-storage-nag-hider.user.js`
- `SHOW_FROM_PERCENT` (94): at or above it nothing is hidden.
- `[A]` Drive redirect from Home (`/drive/home`, `/drive/u/N/`) to `my-drive`, only on first load.
- `[B]` `percentFromText()`, `pagePercent()`: read usage from "Bộ nhớ (đã dùng 93%)", "Storage (93% full)", "X GB of Y GB", "storage is full" (= 100%).
- `[C]` `NAG_RE`: warning/upgrade phrases (VI + EN). Add new reported phrases here.
- `bannerBox()`: climbs to the banner container (Drive: `[jsname="XO0b7c"]` wrapper around `[role="region"][aria-label="Đã dùng 93% bộ nhớ"]`).
- `scan()` steps: 1) Drive banner region, 2) Upgrade button `[data-rp-onramp-container]` / one.google.com links, 3) sidebar "Get more storage" `[data-target="upgrade-storage"]`, 4) text walk for Gmail and other variants (skips email rows).

### `sharepoint-newtab-redirect.user.js`
- `[A]` settings in `GM_getValue`: `startUrls` (saved start pages), `target` (`blank` / `translate`), `enabled`, `slots` (hours, default `DEFAULT_SLOTS` = [7, 12, 17]), `lastShown` (ms of the last allowed show).
- `isStartUrl()`: saved URLs (also matches with `/SitePages/Home.aspx` stripped), or a guess: tenant root, `/_layouts/15/sharepoint.aspx`, a site root `/sites/<name>` (Intune uses `/sites/SpringProduction`), or its `SitePages/Home.aspx`.
- `[B]` `openedByBrowser()`: empty referrer, or only a login hop (`LOGIN_RE`: Microsoft login, SharePoint `/_forms`, `/_layouts/15/Authenticate`), and a short tab history (<= 2, or <= 6 after login). `#keep` in the URL skips the redirect and uses no slot.
- `[B2]` `slotStart(now)`: start of the current slot (latest slot hour <= now today; `null` before the first slot = always redirect). `allowNow()`: allows once per slot by comparing `lastShown` with the slot start, then stores `now`.
- `[C]` Tampermonkey menu: change slot hours, reset the current slot (confirm), 🔍 check this page (diagnostic alert: start URL?, referrer, history length, slot state), save this page, clear the list (confirm), switch target, on/off; `ding()` plays the save sound.

### `zalo-web-plus.user.js`
- Runs at `document-start`: `css`, `themeStyle`, `avaStyle`, `splitStyle` are added before Zalo draws (no photo flash). `start()` waits for `body`, then `scan()` on a MutationObserver (150 ms) + every 1.5 s.
- Storage keys `K` (localStorage of chat.zalo.me): `people` (per-person blur/ava/hide), `known`, `themes`, `theme`, `trFrom`/`trTo`, `sideW` (list width), `img1` (per-image show/hide by `data-qid`).
- Utilities: `ding()`, `toast()`, `$`/`$$`, `itemId()`, `itemName()`, `currentId()` (header avatar `data-ava-uid`).
- Themes: `DEFAULT_THEMES`, `themeCSS()` (list darker, chat pane lighter), `applyTheme()`, `openThemes()`.
- Unread: `isUnread()` (Zalo's `unread_conv` via `zaloUnread()` first, then bold/badge hints), `scan()`, `closeGaps()` (hidden people), `unreadList()`, `badge()` (red count on the Messages tab).
- Zalo local data (read-only IndexedDB `zdb_<uid>`): `openZdb()`, `getAll(store)`, `refreshUnread()`, `fullLast()`, `isCipher()` (e2ee text), `textOf()`.
- Per-person media/avatar hiding (1-1 chat only): `MEDIA`, `refreshMediaCSS()` (CSS `body:has(#ava_chat_box_view .zavatar-single img[data-ava-uid])`), `revealed`, `headerButtons()` (👁/🙈 photos + 🌐 translate + language pickers, next to the chat name).
- Per-image 👁/🙈: `ONE` (image/video/gif containers), `imageButtons()`; CSS `.zp-eye`, `.zp-show1` / `.zp-hide1` (4× `#messageViewScroll` to beat the per-person rule).
- Links in messages/reminders: `linkOf()` + capture click listener → `window.open` (Zalo keeps the URL in `data-content`, no `href`).
- List/chat splitter: `applySideW()`, `placeSplitter()` (`#zp-split`, drag to resize, double-click = default).
- Reminders: CSS `.message-info:has(.reminder-msg-info-text)`; `fillReminders()` restores titles cut with "..." from `topic_v2`.
- Layout: CSS `#contact-search{order:99}`, `#chatViewContainer>#header{order:99}` (bars at the bottom). `#chatViewContainer>*{flex-shrink:0}` + only the child holding `#messageView` flexes: otherwise the composer shrinks in some chats (no Send button, Enter does nothing).
- Paste: capture `paste` listener on `#richInput` (Zalo's own editor, `contenteditable="false"` at rest) / `#chatViewContainer [contenteditable]`. Acts only when the clipboard types are exactly `text/plain` + `text/html` with no `<img` (e.g. Google Keep): it cancels the paste and re-dispatches a synthetic `ClipboardEvent('paste')` holding plain text only (`zpRepaste` guard); if Zalo does not call `preventDefault` on it, falls back to `execCommand('insertText')`. Any file, image or other type is left to Zalo. Logs `[Zalo+] paste types:` to the console for diagnosis.
- Banners: `killBanners()`. Nav/settings UI: `makeTab()`, `addNavButtons()`, `panel()` (closes on one click outside), `confirmBtn()`, `openSettings()`.
- Translation: `LANGS`, `gtranslate()` (key `from\u0001to\u0001text`), `pumpTr()`, `translateMsg()`, `translateAll()`, `clearTr()`. Home view: `goHome()`, `homeRender()` (fixed panel right of `#sidebarNav`).

### `google-chat-plus.user.js`
- Settings: `PREVIEW_LINES`, `PREVIEW_DELAY`, `STORE_KEY`, `THEME_KEY`; selectors `ITEM_SEL`, `SIDE`, `LIST`, `CHAT`.
- Themes: `THEMES`, `loadState()`, `saveState()`, `applyTheme()`, `renderPanel()`, `themeRow()`, `moveTheme()`, `dropTheme()`, `ensureThemeButton()` (placed after the visible `#gb a[aria-label="Chat logo"]`; fallbacks: under the New chat FAB, then a floating button).
- Open conversation: `markSelected()` adds `.cgc-sel` to list items whose `data-group-id` (`dm/<id>` or `space/<id>`) matches `[role=main][data-group-id]` or the id in the URL; CSS gives it a bright blue background in every theme.
- Unread highlight: `applyEnabled()`, `toggle()`, `refresh()`. Hover preview: `previewData()`, `showPreview()`, `hidePreview()`.

### `messenger-cleaner.user.js`
- Promo banners and pinned bar: `PROMO_REGEX`, `CALL_REGEX`, `MAX_BAR_H`, `findHeaders()`, `scan()`, `mark()`, `unhide()`.
- Per-chat blur: `MEDIA`, `STICKER` (stickers are `div[role=img]` with a background image), `curName()`, `findPane()`, `toggleChat()`, `headerButton()` (🐵/🙈 after the visible name `h3` in the chat header; `SR_HEAD` skips screen-reader-only h3s), `imageButtons()` (sets `position: relative` on the image wrapper only when it is `static`; never override Facebook's `absolute` wrappers, that collapses new images to 0 height), `applyMedia()`.
- Settings: `settingsButton()` (⚙️ next to the `h1` "Chats"), `openPanel()` (current chat, switches, hidden-chat list).
- Communities tab: `COMMUNITY_REGEX`, `hideCommunities()`.
- Column splitter `[3d]`: `COL1_W` (400), `CHAT_W` (800), `TOTAL_W`, `COL1_MIN`, `COL2_MIN`, `DARK_BG`; `findCol1()` (ancestor of the "Chats" `h1` that is >= 60% of the viewport tall and whose parent is 300px+ wider), `findCol2()` (widest sibling, marked `data-mc-col2` once), `fix()`, `setCols(w)` (list = w, chat pane = `TOTAL_W - w`, both inline `!important`; parent gets `data-mc-cols` = dark background + `justify-content: center`; list children with Facebook's old fixed width `fbW` get `data-mc-fill`), `splitter()` (`#mc-split` fixed bar; drag moves the boundary, saved to GM key `col1W` on release with `beep()`), `resetCols()` (double-click / menu: back to 400/800), `placeSplit()`.
- Top-bar buttons `[3e]`: `hideTopNav()` finds `[role=banner] a[href*="/marketplace"]`, climbs to the list holding >= 3 links and hides every other sibling with a link (`data-mc-hide="topnav"`); option `topnav` / key `hideTopNav`.

### `google-docs-zoom.user.js`
- `@match` only `/document/d/*` and `/document/u/*/d/*` (Sheets/Slides never run it).
- `[A]` `DEFAULT_ZOOM` (125), GM key `zoom`, `MAX_TRIES` (40 × 500 ms), `ZOOM_SEL` (`#zoomSelect`, fallback combobox with aria-label "Zoom"/"Thu phóng").
- `[A]` also `PRESETS` (levels in Docs' zoom list; other levels are typed).
- `[B]` `press()` fires the full hover + press sequence (pointerover/enter, mouseover/enter, pointermove/mousemove, pointerdown/mousedown, pointerup/mouseup/click): Closure menus act only on a hovered item, plain `click()` or a single event does nothing. Never pass `view: window` in the event init: in the Tampermonkey sandbox `window` is a proxy and the constructor throws TypeError (why 1.0.0/1.1.0 silently did nothing). `pressEnter()` = keydown + keypress with `keyCode`/`charCode` 13. `loading()` = `goog-toolbar-combo-button-disabled` while Docs loads. `currentZoom()` reads the combo's `input` value.
- `[C]` `findMenu()` (combo `aria-owns`, fallback visible `.goog-menu` containing 100%), `pickFromMenu()` (press `#zoomSelect`, then press the last `.goog-menuitem` whose text is `125%`, on its first child `.goog-menuitem-content`), `typeIntoInput()` (non-preset levels), `closeMenu()` (blur, outside press on `body` one task later, then focus back to the editor element from `focusedEl()`, which looks into Docs' hidden iframe). `apply()` waits for a visible tab and an enabled zoom box, retries until the toolbar shows the wanted level; runs once per page load so manual changes stay. Technique follows the open-source "Default zoom for Google Workspace" extension (vernak2539).
- `[D]` menu: change the default level (50–200), `ding()` on save.

### Small scripts
`cashflow-hide-banner`, `default-media-volume`, `facebook-emoji-sticker-preloader`: under 60 lines each; read them whole.
- `cashflow-hide-banner`: CSS hides `.warning-bar` at document-start (any language); `hideByText()` + `TEXT_RE` is a fallback for short `body` children without an iframe that mention Google Apps Script (add new language phrases to `TEXT_RE`).
