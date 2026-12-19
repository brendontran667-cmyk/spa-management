# SpaFlow · Spa Management

Ứng dụng quản lý spa bằng tiếng Việt, tối ưu cho máy tính và điện thoại. Mỗi tiệm có không gian dữ liệu riêng.

## Tính năng

- Tổng quan lịch hẹn, khách hàng, nhân sự và doanh thu.
- Thêm, sửa, xóa khách hàng, dịch vụ, nhân sự và lịch hẹn.
- Kiểm tra trùng lịch nhân viên và bảo vệ dữ liệu đang được lịch hẹn tham chiếu.
- Doanh thu tính theo giá lưu tại thời điểm đặt lịch và trạng thái hoàn thành.
- Tìm kiếm, lọc lịch theo ngày, thông báo lịch chờ xác nhận.
- Đăng nhập bằng phiên bảo mật, mật khẩu băm scrypt, phân quyền quản trị và nhân viên.
- SQLite lưu dữ liệu lâu dài, API giới hạn theo tiệm của tài khoản.

## Chạy thử

Cần Node.js 24 trở lên. Không cần cài thư viện bên ngoài.

```bash
npm start
```

Mở http://localhost:3000. Chế độ phát triển tự tạo tiệm Lotus Spa và dữ liệu mẫu. Chọn **Mở không gian trải nghiệm** để vào dữ liệu mẫu khi đã đăng xuất. Không dùng chế độ phát triển cho dữ liệu thật.

```bash
npm test
```

## Triển khai

GitHub lưu mã nguồn và chạy kiểm thử qua GitHub Actions. Ứng dụng cần máy chủ Node.js hoặc container có ổ đĩa lưu trữ lâu dài. GitHub Pages chỉ phục vụ trang tĩnh và không chạy API hay SQLite.

1. Dùng Node.js 24 hoặc dựng image bằng `docker build -t spaflow .`.
2. Đặt `NODE_ENV=production`, `DATABASE_PATH` trỏ đến ổ đĩa bền vững và `PUBLIC_ORIGIN` bằng origin HTTPS công khai chính xác, ví dụ `https://spa.example.com`. Đặt ứng dụng sau reverse proxy HTTPS.
3. Tạo tiệm và tài khoản quản trị bằng lệnh bên dưới trên cùng cơ sở dữ liệu của máy chủ. Cấp mật khẩu riêng tối thiểu 12 ký tự qua biến môi trường an toàn.
4. Khởi động bằng `npm start`. Với Docker, gắn volume vào `/app/data` và truyền `PUBLIC_ORIGIN` cho container. Chỉ công khai qua HTTPS.

```bash
TENANT_NAME='Tên tiệm' ADMIN_NAME='Quản trị viên' \
ADMIN_EMAIL='admin@example.com' ADMIN_PASSWORD="$SPA_ADMIN_PASSWORD" \
npm run tenant:create
```

Chạy lại lệnh với tên và email khác để tạo tiệm tiếp theo. Các tài khoản hiện được tạo qua công cụ quản trị dòng lệnh. Vai trò nhân viên có quyền xem, quản trị viên có quyền chỉnh sửa. Chưa có giao diện cấp tài khoản nhân viên.

## Vận hành

Sao lưu SQLite bằng cơ chế backup của SQLite hoặc dừng ứng dụng trước khi sao chép toàn bộ thư mục dữ liệu, bao gồm các tệp WAL nếu có. Hạn chế quyền truy cập ổ đĩa và bảo vệ bản sao lưu chứa thông tin khách hàng. Đặt giới hạn truy cập và giám sát tại reverse proxy. Bản đầu sử dụng SQLite cho một tiến trình ứng dụng. Trước khi mở rộng nhiều máy chủ, cần chuyển sang cơ sở dữ liệu dùng chung và bổ sung quản lý tài khoản, khôi phục mật khẩu, nhật ký kiểm toán và chính sách lưu dữ liệu.

## Cấu trúc

- `server.js` — HTTP API và phục vụ giao diện.
- `database.js` — cơ sở dữ liệu và dữ liệu mẫu.
- `public/` — giao diện, biểu tượng và hình minh họa.
- `scripts/create-tenant.js` — tạo tiệm và quản trị viên.
- `test/` — kiểm thử API và cách ly dữ liệu.
