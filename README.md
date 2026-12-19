# SpaFlow · Spa Management

Ứng dụng quản lý spa bằng tiếng Việt, tối ưu cho máy tính và điện thoại. Mỗi tiệm có không gian dữ liệu riêng.

## Tính năng

- Hoạt động của tiệm dành cho chủ và nhân viên, tiếp nhận đơn trực tiếp và theo dõi đơn website.
- Tự tạo hồ sơ từ tên khách khi nhập đơn. Số điện thoại và ngày sinh có thể bổ sung sau.
- Các mục khách hàng, dịch vụ, nhân sự, lịch hẹn, doanh thu và cài đặt chỉ dành cho chủ tiệm, mở bằng PIN 6 số.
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

Chạy lại lệnh với tên và email khác để tạo tiệm tiếp theo. Các tài khoản hiện được tạo qua công cụ quản trị dòng lệnh. Nhân viên có thể tiếp nhận đơn và bổ sung thông tin còn thiếu trong Hoạt động của tiệm. Chủ tiệm sử dụng PIN để mở các mục quản lý.

## Vận hành

Sao lưu SQLite bằng cơ chế backup của SQLite hoặc dừng ứng dụng trước khi sao chép toàn bộ thư mục dữ liệu, bao gồm các tệp WAL nếu có. Hạn chế quyền truy cập ổ đĩa và bảo vệ bản sao lưu chứa thông tin khách hàng. Đặt giới hạn truy cập và giám sát tại reverse proxy. Bản đầu sử dụng SQLite cho một tiến trình ứng dụng. Trước khi mở rộng nhiều máy chủ, cần chuyển sang cơ sở dữ liệu dùng chung và bổ sung quản lý tài khoản, khôi phục mật khẩu, nhật ký kiểm toán và chính sách lưu dữ liệu.

## Cấu trúc

- `server.js` — HTTP API và phục vụ giao diện.
- `database.js` — cơ sở dữ liệu và dữ liệu mẫu.
- `public/` — giao diện, biểu tượng và hình minh họa.
- `scripts/create-tenant.js` — tạo tiệm và quản trị viên.
- `test/` — kiểm thử API và cách ly dữ liệu.

## Firebase — triển khai SpaFlow

SpaFlow dùng chung dự án Firebase `tn-spa-bmt-667` của Family Box, với Hosting site riêng
`spaflow-tn-spa-bmt-667`, Cloud Function `spaflowApi` và codebase `spaflow`.
Dữ liệu nằm trong `spaflowTenants`, `spaflowMembers` và các bộ sưu tập bảo mật riêng của SpaFlow ở Firestore mặc định.
API xác minh Firebase ID token và quyền thành viên. Trình duyệt không truy cập trực tiếp
Firestore. Không triển khai hoặc thay đổi Firestore Rules, Auth hay Hosting mặc định của Family Box.

Người dùng đăng ký email, xác minh thư rồi tạo không gian tiệm. Một tài khoản hiện có thể
sở hữu một không gian SpaFlow. Tài khoản Firebase của Family Box có thể dùng cùng email,
với quyền SpaFlow được cấp riêng khi tạo không gian.

### Phát hành thủ công

Cần quyền triển khai vào dự án Firebase hiện có và gói hỗ trợ Cloud Functions.
Sau khi đăng nhập Firebase CLI, chạy trong thư mục dự án:

```bash
npx -y firebase-tools@latest hosting:sites:create spaflow-tn-spa-bmt-667 --project tn-spa-bmt-667
npx -y firebase-tools@latest deploy --project tn-spa-bmt-667 --only functions:spaflow:spaflowApi,hosting
```

Chỉ chạy lệnh tạo site một lần. Khi site đã tồn tại trong dự án, bỏ qua bước tạo.
Địa chỉ dự kiến là https://spaflow-tn-spa-bmt-667.web.app .
Firebase Authentication cần bật phương thức email/mật khẩu trong dự án.

### Lưu ý vận hành

Chức năng hiện tải toàn bộ bản ghi của từng tiệm và tuần tự hóa các lần ghi bằng revision.
Khi số lượng lịch lớn, cần phân trang, truy vấn theo ngày và tách các giao dịch theo tài nguyên.
Sử dụng sao lưu Firestore và giới hạn ngân sách cho dự án trước khi tiếp nhận dữ liệu thật.

## Nhắc sinh nhật

Hồ sơ khách hàng có trường ngày sinh đầy đủ và có thể bỏ trống. Bảng tổng quan
và biểu tượng thông báo hiển thị khách có sinh nhật hôm nay hoặc trong 7 ngày tới,
theo múi giờ Việt Nam. Ngày 29/02 được nhắc vào 28/02 trong năm không nhuận.
Thông báo chỉ hiển thị trong ứng dụng. Hệ thống chưa tự gửi email hoặc tin nhắn chúc mừng.

## Tiếp nhận đơn và quyền chủ tiệm

- Chủ tiệm thiết lập PIN 6 số khi mở một mục quản lý lần đầu, bằng cách xác thực lại mật khẩu. Mỗi lần chuyển sang mục quản lý khác đều cần nhập PIN. PIN được băm trên máy chủ, có giới hạn thử sai và phiên mở khóa hết hạn sau 10 phút.
- Tại Hoạt động của tiệm, chọn Nhập đơn mới, chọn nguồn trực tiếp hoặc website, dịch vụ và thời gian. Chọn khách có sẵn hoặc nhập tên để tạo hồ sơ. Có thể bổ sung số điện thoại và ngày sinh sau.
- Trong Cài đặt, bật đặt lịch online và sao chép liên kết gửi cho khách. Đơn website ở trạng thái chờ xác nhận. Tiệm cần có dịch vụ và nhân viên đang làm việc.
- Để cấp quyền nhân viên trên Firebase, nhân viên đăng ký và xác minh email trước. Chủ tiệm nhập email đó trong Cài đặt. Nhân viên chỉ sử dụng Hoạt động của tiệm.
- Khi chạy SQLite cục bộ, có thể tạo nhân viên bằng `node scripts/create-staff.js` với các biến `OWNER_EMAIL`, `STAFF_EMAIL`, `STAFF_NAME` và `STAFF_PASSWORD` (tối thiểu 12 ký tự).
