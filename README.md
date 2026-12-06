# Nhịp Xưởng

App web (PWA) ghi dừng máy, theo dõi OEE và TPM cho xưởng kéo sợi. Cài được lên điện thoại, dữ liệu công nhân ghi về Google Sheets.

## 1. Đưa lên GitHub Pages
1. Đưa toàn bộ các file trong thư mục này lên nhánh `main` của repo, giữ nguyên cấu trúc thư mục.
2. Vào repo › **Settings › Pages**.
3. Ở mục **Source**, chọn **Deploy from a branch**. Chọn nhánh `main`, thư mục `/ (root)`, rồi bấm **Save**.
4. Đợi 1–2 phút. App chạy ở địa chỉ `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## Dùng hằng ngày
- **Lần đầu mở app:** mỗi công nhân chọn tên mình (Trang đầu › Công nhân). Có thể đổi trong Hồ sơ.
- **Ghi dừng:** chạm vào máy trong danh sách "Máy của tổ", hoặc bấm "Quét mã máy" và quét tem QR dán trên máy. Máy nào đang dừng sẽ hiện màu cam; chạm vào để bấm "Máy đã chạy lại".
- **Quên bấm chạy lại:** lần dừng mở quá 4 giờ thì app hỏi giờ máy chạy lại thực tế.
- **Sản lượng cuối ca:** mục "Sản lượng" ở thanh dưới. Cần số này để tính P và Q của OEE.
- **Quản lý:** Trang đầu › Quản lý mở trang "Số liệu thật": OEE từng máy, Pareto tổn thất, MTBF, MTTR, thẻ đỏ đang mở, checklist. Các màn "trình bày" khác vẫn là số liệu minh họa.
- **In tem QR:** Cài đặt › In tem QR. Danh sách nhân viên và máy sửa được trong Cài đặt.
- **Cài nhanh cho nhiều máy:** sau khi nối Google Sheets, bấm "Tạo link cài đặt nhanh cho công nhân" rồi gửi link qua Zalo.

## 2. Nối Google Sheets
1. Tạo một Google Sheet mới, ví dụ đặt tên "Nhịp Xưởng – dữ liệu".
2. Vào **Tiện ích mở rộng › Apps Script**, xóa code mẫu, dán toàn bộ file `apps-script/Code.gs`, rồi bấm Lưu.
3. Bấm **Triển khai › Tùy chọn triển khai mới**, chọn loại **Ứng dụng web**:
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
   Trước khi triển khai, đổi dòng `var KEY = 'doi-ma-nay';` thành mã riêng của bạn.
4. Bấm **Triển khai** và cấp quyền khi Google hỏi. Sao chép **URL ứng dụng web**, có dạng `https://script.google.com/macros/s/…/exec`.
5. Mở app, vào **Dữ liệu và cài đặt**, dán link vào ô, nhập mã bảo mật, bấm **Lưu**, rồi bấm **Gửi bản ghi thử** và **Thử đọc dữ liệu**. Trong Sheet sẽ xuất hiện trang tính `KiemTra`.

App tự tạo trang tính cho từng loại dữ liệu:

| Trang tính | Ghi khi |
|---|---|
| DungMay | Công nhân xác nhận máy dừng, và khi máy chạy lại (có số phút dừng) |
| Checklist | Công nhân bấm "Hoàn tất checklist" |
| TheBatThuong | Công nhân gửi thẻ đỏ hoặc lưu thẻ trắng |
| GoiBaoTri | Công nhân bấm "Gọi bảo trì" |
| SanLuong | Ghi sản lượng, phế phẩm cuối ca |
| XuLyThe | Quản lý bấm "Đã xử lý" cho thẻ đỏ |

Ảnh chụp được lưu vào thư mục Google Drive "Nhịp Xưởng - Ảnh".

Khi mất mạng, app giữ bản ghi trên máy và tự gửi khi có mạng lại.

## 3. Cài lên điện thoại
- **Android (Chrome):** mở link app, bấm menu ⋮ › **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**).
- **iPhone (Safari):** mở link app, bấm nút **Chia sẻ** › **Thêm vào MH chính**.

## Ghi chú
- Link Apps Script để "Bất kỳ ai" nhưng chỉ nhận và trả dữ liệu khi đúng mã bảo mật. Trước khi dùng tại công ty, nên hỏi bộ phận IT.
- Nếu sửa `Code.gs`, phải tạo **phiên bản triển khai mới** thì thay đổi mới có hiệu lực.
