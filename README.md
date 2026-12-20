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
npx -y firebase-tools@latest deploy --project tn-spa-bmt-667 --only functions:spaflow,hosting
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

## Nhân sự, chấm công và chứng từ

- Trong Nhân sự, chủ tiệm phân loại KTV toàn thời gian hoặc thời vụ. Với toàn thời gian, nhập lương cố định tháng và giờ vào/ra cùng ngày. Liên kết email tài khoản đã được chủ tiệm cấp quyền trong Cài đặt để KTV tự chấm công.
- Đơn hoàn thành ghi một khoản hoa hồng bằng 50% giá đã lưu. KTV thời vụ được ghi khoản cần chi theo từng đơn. Chủ tiệm xác nhận đã trả trong Bảng lương sau khi thực tế chi tiền. Hệ thống không chuyển tiền.
- KTV toàn thời gian được chốt lương tháng đã kết thúc, gồm lương cố định hiện cấu hình và hoa hồng theo ngày hoàn thành. Không tự tính lương theo ngày công. Phiếu lương và hóa đơn dịch vụ nội bộ có thể in hoặc lưu PDF từ hộp thoại in. Hóa đơn này chưa tích hợp hệ thống hóa đơn điện tử thuế.
- Đơn cũ đã hoàn thành chưa có sổ thu nhập cần đối soát trong Bảng lương sau khi phân loại KTV. Đối soát dùng loại KTV hiện tại và giá trên đơn. Kiểm tra các khoản đã chi ngoài hệ thống trước khi xác nhận thanh toán. Dữ liệu thiếu liên kết cần chủ tiệm kiểm tra thủ công.
- Giao diện tự làm mới mỗi 30 giây khi đang mở và không có biểu mẫu đang nhập. Dữ liệu Firebase được ghi qua giao dịch có kiểm tra trùng.

## Cấu hình mạng chấm công

Trình duyệt không cung cấp tên Wi-Fi đáng tin cậy. SpaFlow đối chiếu IP công khai của mạng tiệm ở máy chủ. Chế độ Firebase chỉ bật khi xác minh được địa chỉ proxy tin cậy qua Hosting và các endpoint trực tiếp. Quy trình triển khai thử hai chuỗi chuyển tiếp giả và đối chiếu IP công khai của runner. Nếu không xác minh được, chấm công mạng bị khóa. Khi được xác minh, chủ tiệm kết nối Wi-Fi tiệm và lưu IP trong Cài đặt. IP thay đổi cần cập nhật lại. Mạng dùng chung, VPN hoặc chuyển tiếp qua máy trong tiệm có thể làm giảm độ tin cậy của phương pháp này. Môi trường yêu cầu kiểm soát cao cần thiết bị chấm công tại chỗ.

Kiểm tra Firestore chỉ đọc bằng `node functions/audit-firestore.js` với Application Default Credentials có quyền đọc dự án. Kết quả chỉ gồm số lượng tổng hợp.

## Thiết bị chấm công

KTV toàn thời gian liên kết email tài khoản trong hồ sơ Nhân sự, đăng nhập và mở
Hoạt động của tiệm → Chấm công của tôi → Đăng ký thiết bị. Chủ tiệm mở
Chấm công bằng PIN để duyệt hoặc thu hồi. Sau khi duyệt, KTV cần kết nối mạng
tiệm đã cấu hình IP công khai để chấm vào và ra. Biểu tượng thông báo của chủ tiệm
hiển thị số thiết bị chờ duyệt và số lần bị từ chối trong 24 giờ qua.

Nhật ký lưu thời gian máy chủ, tài khoản, mã thiết bị và IP đã xác minh nếu có.
Mục Chấm công hiển thị 200 sự kiện gần nhất. Mã ngẫu nhiên được lưu trong trình
duyệt và chỉ lưu hàm băm trên máy chủ. Xóa dữ liệu trình duyệt sẽ cần đăng ký
lại. Mã có thể bị sao chép nếu trình duyệt bị xâm nhập. IP công khai có thể thay
đổi hoặc dùng chung qua CGNAT, và không xác minh được người đang cầm thiết bị.
Nếu máy chủ chưa xác minh được IP qua proxy, chấm công qua mạng sẽ bị từ chối.
Chủ tiệm cần thông báo cho nhân viên về việc lưu nhật ký và quản lý thời hạn lưu.

## Cập nhật phiên bản và đồng bộ

Chạy `npm run build:release` sau khi sửa mã và đưa các tệp được tạo vào Git.
Firebase predeploy cũng tạo mã phiên bản từ nội dung. Phát hành cùng lúc
Hosting và Function bằng lệnh triển khai ở trên. Mọi trang, kể cả liên kết đặt
lịch, kiểm tra bản mới mỗi 5 giây và tự tải lại khi không có nội dung đang nhập.
Phiên đang nhập hiển thị nhắc cập nhật để tránh mất dữ liệu.

Trang quản lý nhận thay đổi dữ liệu qua kết nối chờ tối đa 20 giây và kết nối lại.
Trang đặt lịch kiểm tra dịch vụ mỗi 10 giây. Khi mất mạng hoặc tab nền, dữ liệu
được kiểm tra lại lúc quay lại. Kết nối chờ có phát sinh lượt đọc và lượt gọi
Cloud Functions, cần theo dõi chi phí khi có nhiều tiệm.

### Kiểm tra Wi-Fi

Chủ tiệm mở Cài đặt → Wi-Fi chấm công khi đang ở mạng tiệm, lưu IP máy chủ
nhận diện. Nếu dùng IPv6 và các máy trong cùng mạng có chung tiền tố /64, có thể
bật tùy chọn IPv6 /64. Tiền tố này có thể bao phủ nhiều thiết bị hơn một tiệm.
Nhân viên mở Chấm công của tôi → Đăng ký thiết bị, chờ chủ duyệt rồi chọn
Kiểm tra mạng. IP động, VPN, mạng khách và IPv4/IPv6 khác nhau có thể làm kết quả
không khớp. Nếu máy chủ chưa xác minh được IP, kiểm tra cấu hình ingress
SPAFLOW_TRUSTED_PROXY_IPS trước khi sử dụng chấm công mạng. Không điền IP proxy
phỏng đoán và không tắt kiểm tra mạng để xử lý lỗi.

## Family Box và SpaFlow

Hai ứng dụng dùng chung Firebase `tn-spa-bmt-667`. SpaFlow đọc quyền đối tác
từ `system/access` và danh mục tiệm từ `system/business`. Chủ SpaFlow cần dùng
email đã được Family Box cấp vai trò đối tác cho đúng mã tiệm. Vào Cài đặt →
Liên kết Family Box, nhập mã tiệm. Mỗi mã chỉ liên kết với một không gian SpaFlow.

Đơn tại spa lấy mã tiệm từ phân bổ của Family Box. Đơn tại nhà chỉ được chuyển
khi chủ nền tảng phân bổ rõ ràng trong Family Box. Cần phát hành thay đổi
Family Box tương ứng để có thao tác này. Đơn chưa phân bổ sẽ không xuất hiện
trong SpaFlow. Chủ tiệm có thể đồng bộ lịch sử theo từng trang trong Cài đặt.

Tác vụ đồng bộ mỗi phút cập nhật bản sao theo mã đơn. Biên nhận Family Box là nguồn
xác nhận tiền đã thu. Giá trị đơn và phần tiệm được hiển thị riêng. Đơn tại nhà
có thể có phần tiệm bằng 0 theo quy tắc chia tiền hiện hành của Family Box.
SpaFlow chưa chuyển tiền, tự phân chia lại hoặc tạo bảng lương từ đơn Family Box.
Cần thống nhất quy tắc chia tiền và người nhận trước khi bật nghiệp vụ đó.
Đơn đã thu bị thay đổi phân bổ được giữ lại và đánh dấu để đối soát.

## Kiểm thử và vận hành

Sau khi cài `npm ci --prefix functions`, chạy `npm test` và
`npm run build:release`. Kiểm thử tích hợp dùng dự án giả và không kết nối dữ liệu thật.

```bash
npx --yes firebase-tools@14 emulators:exec --config firebase.emulator.json --project demo-spaflow-review --only auth,firestore 'bash scripts/test-emulators.sh'
```

Trước phát hành, tạo bản sao lưu Firestore, kiểm tra quyền đọc và thử phục hồi
trên dự án riêng. Sao lưu toàn bộ dự án dùng chung cần được quản trị viên Family Box
phê duyệt. Không triển khai Firestore Rules hoặc xóa dữ liệu dùng chung từ repo này.
Triển khai SpaFlow bằng codebase riêng và Hosting riêng. Hai repo cần phát hành
phối hợp. Theo dõi lỗi hàm syncFamilyOrders sau phát hành.
Có thể chạy lại đồng bộ lịch sử từ Cài đặt nếu sự kiện bị gián đoạn.

## Giới hạn mở rộng

API vẫn đọc nhiều bản ghi trong giao dịch ghi để kiểm tra trùng lịch và quan hệ.
Đọc hoạt động đã loại dữ liệu lương và thu nhập khỏi truy vấn. Với tiệm có nhiều
lịch sử, cần đo chi phí, độ trễ và giới hạn giao dịch trước khi tăng tải.
Bước tiếp theo là khóa lịch theo tài nguyên và ngày, phân trang sổ tài chính,
lưu tổng hợp theo tháng và chuyển tác vụ đối soát sang hàng đợi. Chưa có kiểm thử
tải chứng minh giới hạn số tiệm. Kiểm tra định kỳ quyền đối tác, nhật ký,
chính sách lưu dữ liệu cá nhân và ngân sách Firebase.

Bảng lương đã chốt và khoản đã chi được bảo vệ khỏi xóa dây chuyền.
Thay đổi lương cố định được lưu theo tháng. Với hồ sơ cũ chưa có lịch sử lương,
chủ tiệm cần xác nhận mức lương lịch sử khi chốt. Các thao tác tài chính mới
có nhật ký riêng. Điều chỉnh khoản đã chi cần đối soát thủ công trước khi mở
chức năng bút toán điều chỉnh.

## Vận hành và đối soát SpaFlow

### Dữ liệu và quyền truy cập

- Mỗi tiệm có dữ liệu riêng theo mã tiệm. Chủ tiệm mở từng mục quản trị bằng PIN 6 số. Tài khoản nhân viên được cấp riêng quyền nhập đơn, đổi trạng thái, hoàn thành và bổ sung liên hệ.
- Đơn Family Box được đồng bộ theo thay đổi lịch và phiếu thu qua hai con trỏ độc lập. Sau khi liên kết một tiệm cũ, mở **Cài đặt → Liên kết Family Box → Đồng bộ lịch sử** để bổ sung dữ liệu cũ vào báo cáo.
- Báo cáo tháng phân biệt giá trị đơn, số tiền thực thu, hoàn tiền và phần tiệm được hưởng. Đơn cũ đã hoàn thành chưa có phiếu thu sẽ không được tự ghi nhận là tiền đã thu. Chủ tiệm nhập phiếu thu và hoàn tiền tại **Doanh thu**. Giao dịch có mã chứng từ và mã yêu cầu chống ghi trùng.
- Điều chỉnh lương có lý do và nhật ký, chỉ ghi vào tháng chưa chốt. Phiếu đã chi được bảo vệ khỏi sửa hoặc xóa dây chuyền. Tỷ lệ chia và lương cố định giữ theo cấu hình hiện hành.
- Chủ tiệm cấu hình phòng và ca của KTV. Khi chưa cấu hình, tiệm có một phòng mặc định. Lịch mới kiểm tra ca, phòng và trùng KTV trong giao dịch Firestore.
- Chấm công tự động cần thiết bị đã duyệt và mạng đã cấu hình. Khi triển khai, kiểm tra IP từ hai điểm vào trực tiếp của Cloud Functions bằng yêu cầu có tiêu đề giả. Nếu không xác minh được, hệ thống khóa chấm công tự động. Chủ tiệm có thể ghi công thủ công kèm lý do. IPv6 /64 là tùy chọn có phạm vi rộng hơn Wi-Fi, không chứng minh thiết bị ở trong tiệm. VPN, chuyển tiếp mạng hoặc việc chia sẻ phiên vẫn là rủi ro cần theo dõi.

### Sao lưu và khôi phục

Workflow `Sao lưu SpaFlow` chạy hằng ngày lúc 02:17 giờ Việt Nam và có thể chạy thủ công. Trước khi triển khai, workflow tạo bản sao lưu mã hóa AES-256-GCM, tải lại và xác minh tính toàn vẹn. Bucket riêng `tn-spa-bmt-667-spaflow-backups` phải bật uniform access và chặn truy cập công khai. Khóa nằm trong Secret Manager ở secret `SPAFLOW_BACKUP_KEY`. Tài khoản triển khai cần quyền Firestore, tạo và đọc bucket/đối tượng, đọc/tạo secret, triển khai Firebase. Sao lưu chỉ bao gồm các collection do SpaFlow quản lý, chưa bao gồm Firebase Authentication hay dữ liệu gốc Family Box. Bản sao lưu ứng dụng giới hạn 100.000 tài liệu hoặc 64 MiB dữ liệu rõ. Khi vượt giới hạn cần chuyển sang managed export và lập phương án phục hồi tương ứng.

Thử khôi phục chạy trên Firestore Emulator với mã dự án `demo-*`. Lệnh `node scripts/backup.mjs restore PROJECT FILE` yêu cầu biến `FIRESTORE_EMULATOR_HOST` trỏ về máy cục bộ và khóa `SPAFLOW_BACKUP_KEY`. Khôi phục chỉ tạo tài liệu mới, không ghi đè. Luôn giữ khóa ở nơi được kiểm soát truy cập và thử khôi phục định kỳ. Chưa có chính sách xóa bản sao lưu tự động.

### Kiểm thử và theo dõi

- `npm ci && npm ci --prefix functions && npm test` chạy kiểm thử đơn vị.
- Chạy `SPAFLOW_LOAD_TEST=1 SPAFLOW_UI_TEST=1 CHROME_BIN=/path/to/chrome npx firebase-tools@14 emulators:exec --config firebase.emulator.json --project demo-spaflow-review --only auth,firestore 'bash scripts/test-emulators.sh'` để kiểm thử tích hợp, tải và giao diện. Cần Java 21 và Chrome tương thích.
- `node scripts/estimate-usage.mjs` ước tính số lượt đọc/ghi theo mô hình tải. Đơn giá có thể cấu hình trong script. Đối chiếu hóa đơn thực tế theo vùng và gói Firebase trước khi định giá.
- Workflow triển khai tạo chính sách cảnh báo Cloud Monitoring nếu tài khoản có quyền. Đặt biến GitHub Actions `SPAFLOW_NOTIFICATION_CHANNELS` bằng danh sách tên tài nguyên kênh thông báo, phân cách bởi dấu phẩy, trước lần tạo chính sách. Nếu chính sách đã tồn tại, quản lý kênh trực tiếp trong Cloud Monitoring. Nếu chưa có kênh, sự cố chỉ xuất hiện trong Monitoring. Cần quyền Monitoring Alert Policy Editor để tạo chính sách.

### Phát hành cùng Family Box

Kho SpaFlow chạy kiểm thử khi đẩy mã. Khi kho chưa có secret triển khai riêng, cập nhật tệp `.github/spaflow-release` trong kho Family Box bằng SHA đầy đủ của bản SpaFlow đã qua kiểm thử. Workflow Family Box dùng tài khoản dịch vụ Firebase của dự án chung để sao lưu và phát hành SpaFlow. Chỉ bật `SPAFLOW_DEPLOY_ENABLED=true` tại kho SpaFlow khi kho này đã có secret `FIREBASE_SERVICE_ACCOUNT_TN_SPA_BMT_667` hợp lệ. Tránh chạy đồng thời hai quy trình phát hành.

### Sao lưu riêng SpaFlow

Quy trình dùng hàm `spaflowBackup` ở `asia-southeast1`. Cloud Run IAM giới hạn
quyền gọi cho tài khoản triển khai, và yêu cầu còn phải có chữ ký HMAC bằng
`SPAFLOW_BACKUP_KEY`. Hàm chỉ đọc các collection SpaFlow được liệt kê trong
`functions/backup.js`, mã hóa trước khi trả dữ liệu qua HTTPS. GitHub Actions
xác minh, lưu vào bucket riêng và tải lại để kiểm tra. Tài khoản GitHub không
cần quyền đọc Firestore.

Giới hạn bản sao tải qua hàm là 24 MiB. Khi vượt giới hạn, quy trình báo lỗi
và cần chuyển sang cơ chế xuất theo phần. Khôi phục bằng công cụ hiện tại chỉ
được phép trên Firestore Emulator cục bộ với project `demo-*`. Khi xoay khóa
sao lưu, cần triển khai lại hàm và giữ phiên bản khóa cũ để đọc các bản cũ.

Cảnh báo theo nhật ký cần quản trị viên tạo chính sách một lần bằng
`scripts/setup-monitoring.sh`. Để nhận thông báo ngoài Cloud Monitoring, cấu
hình `SPAFLOW_NOTIFICATION_CHANNELS` với tên tài nguyên kênh hiện có trước khi
tạo chính sách. Script giữ nguyên chính sách đã tồn tại.
