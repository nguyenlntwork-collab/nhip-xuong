# Nhịp Xưởng

App web (PWA) ghi dừng máy, theo dõi OEE và TPM cho xưởng kéo sợi. Cài được lên điện thoại, dữ liệu công nhân ghi về Google Sheets.

## 1. Đưa lên GitHub Pages
1. Đưa toàn bộ các file trong thư mục này lên nhánh `main` của repo, giữ nguyên cấu trúc thư mục.
2. Vào repo › **Settings › Pages**.
3. Ở mục **Source**, chọn **Deploy from a branch**. Chọn nhánh `main`, thư mục `/ (root)`, rồi bấm **Save**.
4. Đợi 1–2 phút. App chạy ở địa chỉ `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## Tài khoản và đăng nhập
- Mỗi nhân viên đăng nhập bằng **mã nhân viên và mật khẩu riêng**. Không đăng nhập thì không ghi hay xem được gì.
- **Công nhân** chỉ ghi dữ liệu của mình; người ghi luôn được máy chủ lấy theo tài khoản đăng nhập, không sửa được.
- **Quản lý** xem Số liệu thật, thêm nhân viên, cấp mật khẩu tạm, khóa người nghỉ việc, sửa danh sách máy.
- Nhân viên mới nhận mật khẩu tạm và phải đổi ở lần đăng nhập đầu. Mật khẩu chỉ lưu dạng băm trong Sheet.
- Sai mật khẩu 5 lần thì khóa 15 phút. Mọi lần đăng nhập được ghi vào trang tính NhatKyDangNhap.

## 2. Cài máy chủ Google Sheets (một lần)
1. Tạo Google Sheet, vào **Tiện ích mở rộng › Apps Script**, dán file `apps-script/Code.gs`.
2. Đổi dòng `var SETUP_KEY = 'doi-ma-nay';` thành một mã bí mật chỉ bạn biết.
3. **Triển khai › Tùy chọn triển khai mới › Ứng dụng web**: thực thi với tư cách "Tôi", quyền truy cập "Bất kỳ ai" (link chỉ là địa chỉ máy chủ, mọi yêu cầu vẫn cần đăng nhập). Cấp quyền khi Google hỏi.
4. Mở app › **Dữ liệu và cài đặt**, dán link `…/exec`, bấm **Lưu và kiểm tra**.
5. Vào **Tạo tài khoản quản lý đầu tiên**, nhập SETUP_KEY, mã đăng nhập, họ tên, mật khẩu. Chức năng này tự khóa khi đã có quản lý.
6. Quản lý vào **Tài khoản nhân viên và máy** để thêm từng công nhân với mật khẩu tạm.
7. Gửi công nhân "link cài đặt nhanh" (chỉ chứa địa chỉ máy chủ, không chứa mật khẩu).

Sửa `Code.gs` xong phải vào **Quản lý triển khai › Chỉnh sửa › Phiên bản mới** để giữ nguyên link.

## Phiếu bảo trì, lịch PM và cảnh báo
- **Phiếu công việc bảo trì** tự tạo khi công nhân gửi thẻ đỏ, bấm "Gọi bảo trì", hoặc khi một hạng mục PM đến hạn. Tổ bảo trì bấm **Nhận việc** rồi **Hoàn thành**; app tính thời gian chờ nhận và thời gian sửa.
- **Lịch PM** (trang tính LichPM): chu kỳ, lần làm gần nhất, hạn. Hạng mục đánh dấu "ghép lúc đổi màu" sẽ hiện gợi ý trên màn "Máy đang dừng" khi máy dừng để đổi màu.
- **Cảnh báo email**: thẻ đỏ, gọi bảo trì, checklist bất thường, máy dừng quá 30 phút, và báo cáo 7 giờ sáng (OEE hôm qua, top 3 lý do dừng, phiếu đang mở, PM đến hạn).
- Bật một lần: trong Apps Script chọn hàm `caiDatTuDong` › **Chạy** › cấp quyền gửi email và chạy hẹn giờ. Sau đó **Quản lý triển khai › Chỉnh sửa › Phiên bản mới**.

## 3. Cài lên điện thoại
- **Android (Chrome):** mở link app, bấm menu ⋮ › **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**).
- **iPhone (Safari):** mở link app, bấm nút **Chia sẻ** › **Thêm vào MH chính**.

## Ghi chú
- Link Apps Script để "Bất kỳ ai" nhưng chỉ nhận và trả dữ liệu khi đúng mã bảo mật. Trước khi dùng tại công ty, nên hỏi bộ phận IT.
- Nếu sửa `Code.gs`, phải tạo **phiên bản triển khai mới** thì thay đổi mới có hiệu lực.
