# userscripts_Canh — notes for Claude

**Public** repo of Cảnh's Tampermonkey userscripts (Chrome on macOS).
Tampermonkey auto-updates each script from its `@updateURL`, which points to the `main` branch.

## Scripts

| File | Site | What it does |
|---|---|---|
| `scripts/zalo-web-plus.user.js` | chat.zalo.me | Hides banners; orange blinking unread rows; per-person hiding of media/avatar; message translation; hide people from the list; themes |
| `scripts/google-chat-plus.user.js` | chat.google.com | Yellow blinking unread conversations; hover preview of the last message; theme button |
| `scripts/messenger-cleaner.user.js` | facebook.com, messenger.com | Hides payment promo banners (Zalopay etc.), the pinned-message bar and the Communities tab; per-chat blur of images/avatars (🐵/🙈 button in the chat header, list in the Tampermonkey menu); 👁/🙈 button on each image to show/hide it individually |
| `scripts/facebook-emoji-sticker-preloader.user.js` | facebook.com, messenger.com | Opens the emoji/sticker panels once to preload icons |
| `scripts/cashflow-hide-banner.user.js` | script.google.com/macros | Hides the Google Apps Script warning banner on the CashFlow web app |
| `scripts/default-media-volume.user.js` | all sites | Sets the default media volume to 10% |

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
7. New script: add it to the table above and to `README.md`.
8. Defaults for scripts with a UI: a theme list (Dim, Dracula, Luxury, Business, Silk, Classic, Indigo, Neon, Glass, Sky, Dark, Night; reorderable, pinnable, deletable), a confirmation before every delete, and a sound when a save finishes.
9. Workflow: create a branch, commit, push, then ask the user whether to merge into `main`.
