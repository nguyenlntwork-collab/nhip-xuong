# Nhịp Xưởng

App web (PWA) ghi dừng máy, theo dõi OEE và TPM cho xưởng kéo sợi. Cài được lên điện thoại, dữ liệu công nhân ghi về Google Sheets.

## 1. Đưa lên GitHub Pages
1. Đưa toàn bộ các file trong thư mục này lên nhánh `main` của repo, giữ nguyên cấu trúc thư mục.
2. Vào repo › **Settings › Pages**.
3. Ở mục **Source**, chọn **Deploy from a branch**. Chọn nhánh `main`, thư mục `/ (root)`, rồi bấm **Save**.
4. Đợi 1–2 phút. App chạy ở địa chỉ `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## 2. Nối Google Sheets
1. Tạo một Google Sheet mới, ví dụ đặt tên "Nhịp Xưởng – dữ liệu".
2. Vào **Tiện ích mở rộng › Apps Script**, xóa code mẫu, dán toàn bộ file `apps-script/Code.gs`, rồi bấm Lưu.
3. Bấm **Triển khai › Tùy chọn triển khai mới**, chọn loại **Ứng dụng web**:
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
4. Bấm **Triển khai** và cấp quyền khi Google hỏi. Sao chép **URL ứng dụng web**, có dạng `https://script.google.com/macros/s/…/exec`.
5. Mở app, vào **Dữ liệu và cài đặt**, dán link vào ô, bấm **Lưu**, rồi bấm **Gửi bản ghi thử**. Trong Sheet sẽ xuất hiện trang tính `KiemTra`.

App tự tạo trang tính cho từng loại dữ liệu:

| Trang tính | Ghi khi |
|---|---|
| DungMay | Công nhân xác nhận máy dừng, và khi máy chạy lại (có số phút dừng) |
| Checklist | Công nhân bấm "Hoàn tất checklist" |
| TheBatThuong | Công nhân gửi thẻ đỏ hoặc lưu thẻ trắng |
| GoiBaoTri | Công nhân bấm "Gọi bảo trì" |

Khi mất mạng, app giữ bản ghi trên máy và tự gửi khi có mạng lại.

## 3. Cài lên điện thoại
- **Android (Chrome):** mở link app, bấm menu ⋮ › **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**).
- **iPhone (Safari):** mở link app, bấm nút **Chia sẻ** › **Thêm vào MH chính**.

## Ghi chú
- Các màn quản lý (OEE, phân tích tổn thất, đánh giá thí điểm…) hiện dùng **số liệu minh họa**.
- Nếu sửa `Code.gs`, phải tạo **phiên bản triển khai mới** thì thay đổi mới có hiệu lực.
