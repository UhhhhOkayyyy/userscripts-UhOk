# userscripts_Canh — ghi chú cho Claude

Repo **public** chứa các userscript Tampermonkey (Chrome trên macOS) của Cảnh.
Tampermonkey tự cập nhật từ `@updateURL` trỏ về nhánh `main`.

## Danh sách script

| File | Tên trong Tampermonkey | Site | Ghi chú |
|---|---|---|---|
| `scripts/zalo-web-plus.user.js` | Zalo Web+ (Cảnh) | chat.zalo.me | Banner, tin chưa đọc cam nhấp nháy, ẩn media/avatar theo người, dịch, ẩn người, theme |
| `scripts/google-chat-plus.user.js` | Google Chat – Tô vàng tin chưa đọc + xem trước + Theme | chat.google.com | Tô vàng chưa đọc, hover xem trước, nút theme |
| `scripts/messenger-cleaner.user.js` | Messenger Cleaner – ẩn banner Zalopay & thanh tin nhắn ghim | facebook.com, messenger.com | Ẩn banner thanh toán + thanh tin ghim |
| `scripts/facebook-emoji-sticker-preloader.user.js` | Facebook Emoji + Sticker Preloader | facebook.com, messenger.com | Mở panel emoji/sticker 1 lần để tải sẵn |
| `scripts/cashflow-hide-banner.user.js` | CashFlow - Hide Google Apps Script Banner | script.google.com/macros | Ẩn banner cảnh báo Apps Script của CashFlow |
| `scripts/default-media-volume.user.js` | Default media volume 10% | mọi site | Đặt âm lượng media mặc định 10% |

## Quy tắc khi sửa

1. Mỗi thay đổi một script: **luôn tăng `@version`** (không tăng thì Tampermonkey không nhận update).
2. Giữ nguyên `@name` và `@namespace` (đổi là Tampermonkey coi như script mới).
3. Mọi script phải có `@updateURL` và `@downloadURL` =
   `https://raw.githubusercontent.com/UhhhhOkayyyy/userscripts_Canh/main/scripts/<file>`.
4. **Không đưa secret vào code** (repo public). Secret đọc bằng `GM_getValue`, người dùng nhập qua `GM_registerMenuCommand`.
5. Trước khi push: `node --check scripts/*.user.js`.
6. Script mới: thêm vào bảng trên và vào `README.md`.
7. Mặc định cho script có giao diện: danh sách theme (Dim, Dracula, Luxury, Business, Silk, Classic, Indigo, Neon, Glass, Sky, Dark, Night; sắp xếp/ghim/xoá được), mọi thao tác xoá cần xác nhận, phát âm báo khi thao tác lưu xong.
8. Quy trình: tạo nhánh, commit, push, rồi hỏi người dùng có merge vào `main` không.
