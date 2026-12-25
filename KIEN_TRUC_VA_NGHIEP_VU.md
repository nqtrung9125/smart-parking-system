# Smart Parking · Kiến trúc hệ thống và nghiệp vụ đã triển khai

Smart Parking hỗ trợ tìm bãi, giữ chỗ bằng tiền cọc, nhận và trả xe, thanh toán và theo dõi vận hành bãi đỗ tại Đà Nẵng. Tài liệu này giải thích dữ liệu đi qua **frontend React**, **backend ASP.NET Core Web API** và **PostgreSQL** như thế nào. Xem [CODE_GUIDE.md](CODE_GUIDE.md) để tra hàm theo từng vai trò và [DEMO.md](DEMO.md) để chạy thử trên hai máy.

## 1. Ba thành phần kết nối với nhau như thế nào?

```mermaid
flowchart LR
    U["Khách hàng, nhân viên, quản trị viên"] --> F["Frontend React trong trình duyệt"]
    F -->|"HTTP /api · JSON · Bearer token"| API["Backend ASP.NET Core Web API"]
    API -->|"JSON và mã trạng thái HTTP"| F
    API -->|"EF Core và Npgsql chuyển truy vấn thành SQL"| DB[("PostgreSQL 17 trong Docker")]
    DB -->|"Bản ghi và kết quả giao dịch"| API
    API -->|"Phân tích ý định hội thoại"| AI["Gemini API"]
    CSV["CSV mẫu công suất bãi"] -->|"Nguồn dự báo khi thiếu lịch sử vận hành"| API
```

| Thành phần | Nhận gì và trả gì | Code chính |
| --- | --- | --- |
| **Frontend** | Nhận thao tác của người dùng, hiển thị sơ đồ và biểu mẫu, chuyển dữ liệu thành JSON. Sau khi API trả kết quả, React cập nhật giao diện hoặc tải lại danh sách. | [Router.jsx](frontend/src/Router.jsx), [api.js](frontend/src/lib/api.js), [useResource.js](frontend/src/lib/useResource.js) |
| **Backend** | Nhận yêu cầu HTTP, xác thực token, kiểm tra quyền và áp dụng nghiệp vụ. Controller gọi dịch vụ tính phí, dự báo hoặc truy vấn EF Core rồi trả kết quả cho React. | [Program.cs](backend/Parking.Api/Program.cs), [Features/](backend/Parking.Api/Controllers/) |
| **Database** | Lưu người dùng, bãi, ô, xe, lịch đặt, lượt gửi, các khoản thu và dữ liệu quan sát. Khóa ngoại, chỉ mục duy nhất và giao dịch giúp bảo toàn các quan hệ và tính nhất quán. | [ParkingDbContext.cs](backend/Parking.Api/Data/ParkingDbContext.cs), [Migrations/](backend/Parking.Api/Migrations/), [compose.yaml](smart-parking-db/compose.yaml) |

Trình duyệt chỉ trao đổi với API. Chuỗi kết nối `ConnectionStrings:ParkingDb` và khóa Gemini thuộc cấu hình backend. EF Core dùng Npgsql để kết nối PostgreSQL. Khi backend đọc một danh sách, truy vấn LINQ được chuyển thành SQL rồi kết quả được chọn lọc thành JSON. Khi backend thay đổi dữ liệu, `SaveChangesAsync()` hoặc `ExecuteUpdateAsync()` ghi các thay đổi xuống PostgreSQL.

### Kết nối lúc phát triển và khi trình bày trên hai máy

- **Phát triển:** React chạy bằng Vite, thường ở cổng 5173. `VITE_API_BASE_URL` trỏ đến địa chỉ ASP.NET Core đang chạy. Backend có cấu hình CORS cho những địa chỉ phát triển đã khai báo. PostgreSQL ở cổng 5432 trong container và cấu hình Docker của dự án ánh xạ cổng 5433 trên máy chủ.
- **Trình bày:** Frontend được build bằng `--mode demo`. ASP.NET Core phục vụ cả `index.html`, tài nguyên React và các đường dẫn `/api` trên cùng địa chỉ. `Demo:WebRoot` trỏ vào `frontend/dist`. Máy **trung** chạy web, API và database. Máy **msi** dùng trình duyệt mở cùng URL qua Tailscale Serve.
- Hai máy thấy cùng dữ liệu vì mọi thao tác đi vào cùng backend và database. Sau khi một máy ghi thành công, máy kia đọc trạng thái mới ở lần tải lại hoặc lần tự cập nhật của trang. Chu kỳ tự cập nhật tùy theo màn hình. [Hướng dẫn chạy hai máy](DEMO.md)

### Xác thực và phân quyền

1. `AuthContext.login()` gửi thông tin tới `POST /api/auth/login?useCookies=false`. Identity xác thực tài khoản bằng email hoặc số điện thoại đã liên kết. Với tài khoản bật OTP, người dùng có thể dùng mã từ ứng dụng xác thực hoặc mã khôi phục.
2. React dùng token gọi `GET /api/me` để đọc hồ sơ và danh sách vai trò, rồi chọn khu vực làm việc. Các lời gọi được bảo vệ gửi header `Authorization: Bearer <token>`.
3. `RequireAuth` kiểm soát việc mở trang. Backend kiểm tra quyền lần nữa bằng `[Authorize]`, ID người dùng trong token và truy vấn có giới hạn phạm vi. Khách chỉ xem dữ liệu cá nhân. Staff thao tác trên các bãi được phân công. Admin có phạm vi toàn hệ thống và có thể vào khu vực ca trực. [AuthContext.jsx](frontend/src/auth/AuthContext.jsx) · [AccountEndpoints.cs](backend/Parking.Api/Services/AccountEndpoints.cs) · [ParkingLotAccess.cs](backend/Parking.Api/Data/Queries/ParkingLotAccess.cs)

## 2. Các bảng liên kết nghiệp vụ

```mermaid
erDiagram
    ASP_NET_USERS ||--o| ACCOUNT_PROFILES : "có hồ sơ"
    ASP_NET_USERS ||--o{ VEHICLES : "sở hữu"
    ASP_NET_USERS ||--o{ STAFF_PARKING_LOTS : "được phân công"
    PARKING_LOTS ||--o{ STAFF_PARKING_LOTS : "có nhân viên"
    PARKING_LOTS ||--o{ PARKING_SPOTS : "có ô đỗ"
    ASP_NET_USERS ||--o{ RESERVATIONS : "tạo lịch"
    VEHICLES ||--o{ RESERVATIONS : "có lịch đặt"
    PARKING_SPOTS ||--o{ RESERVATIONS : "được giữ theo giờ"
    VEHICLES ||--o{ PARKING_SESSIONS : "có lượt gửi"
    PARKING_SPOTS ||--o{ PARKING_SESSIONS : "đón xe"
    RESERVATIONS o|--o{ PARKING_SESSIONS : "lịch gốc nếu đặt trước"
    PARKING_SESSIONS ||--o| PAYMENTS : "ghi nhận thanh toán"
    PARKING_SESSIONS ||--o{ PARKING_EXTENSIONS : "có yêu cầu gia hạn"
    ASP_NET_USERS ||--o{ WALLET_TOP_UPS : "nạp số dư"
    PARKING_LOTS ||--o{ FORECAST_OBSERVATIONS : "được quan sát"
```

| Nhóm bảng | Dữ liệu có ý nghĩa gì? |
| --- | --- |
| `AspNetUsers`, các bảng vai trò Identity, `AccountProfiles` | Tài khoản và vai trò được lưu trong Identity. Hồ sơ bổ sung tên, điện thoại và địa chỉ. CCCD được lưu dưới dạng đã bảo vệ. API hồ sơ chỉ trả bốn số cuối khi giải mã được. |
| `ParkingLots`, `ParkingSpots`, `StaffParkingLots` | Ô thuộc một bãi. Cặp ID bãi và mã ô xác định một ô duy nhất trong bãi đó. Bảng phân công nối tài khoản Staff với các bãi được phép vận hành. |
| `Vehicles`, `Reservations` | Xe thuộc một tài khoản, biển số là duy nhất. Lịch đặt giữ ô theo khoảng giờ, lưu cọc và biểu giá tại thời điểm đặt. |
| `ParkingSessions`, `ParkingExtensions` | Lượt gửi lưu giờ vào, giờ ra thực tế và các khoản phí đã chốt. Lượt xe đến trực tiếp có thể để trống `ReservationId`. Một lượt gửi có nhiều lần gia hạn nhưng chỉ tối đa một yêu cầu ở trạng thái chờ tại cùng thời điểm. |
| `WalletTopUps`, `Payments`, `BankReceipts` | Lệnh nạp ví lưu thông tin chuyển khoản và kết quả duyệt. Bản ghi thanh toán thuộc một lượt gửi. `BankReceipts` là bảng mã giao dịch dùng chung để phát hiện đối soát trùng giữa nạp ví và thu phí. |
| `ForecastObservations` | Lưu quan sát theo bãi, loại xe, thời điểm quan sát và thời điểm mục tiêu để đánh giá dự báo có ngữ cảnh. |

Sơ đồ biểu diễn quan hệ khóa ngoại trong database. Nghiệp vụ nhận xe chỉ dùng một lịch đặt còn hiệu lực một lần. Khi xe vào, lịch đổi từ `Active` sang `Used` trong cùng giao dịch tạo lượt gửi. [Mô hình EF Core](backend/Parking.Api/Data/ParkingDbContext.cs)

## 3. Ví dụ truy vết một yêu cầu đặt chỗ

```mermaid
sequenceDiagram
    actor C as Khách hàng
    participant F as React
    participant A as ASP.NET Core
    participant D as PostgreSQL
    C->>F: Chọn xe, bãi, ô và giờ gửi
    F->>A: GET bản đồ ô và báo giá
    A->>D: Đọc bãi, ô, lịch giữ chỗ và xe đang gửi
    D-->>A: Trạng thái các ô
    A-->>F: Danh sách ô và báo giá
    C->>F: Xác nhận đặt cọc
    F->>A: POST /api/reservations với token
    A->>D: Kiểm tra xe, ô, lịch trùng và số dư
    alt Đủ điều kiện
        A->>D: Lưu lịch Active và tiền cọc trong giao dịch
        D-->>A: Commit thành công
        A-->>F: 201 Created và thông tin lịch đặt
        F->>A: Tải lại lịch, số dư và sơ đồ
    else Có xung đột
        A-->>F: 409 Conflict và thông báo
        F->>A: Tải lại ô, báo giá và số dư
    end
```

Trong [ReservationsPage.jsx](frontend/src/views/customer/ReservationsPage.jsx), `create()` gửi các trường bên dưới. ID xe, ID ô và giờ trong ví dụ là dữ liệu minh họa. Mức phí giả định theo biểu giá mặc định của xe máy.

```json
{
  "vehicleId": 12,
  "parkingSpotId": 35,
  "startUtc": "2026-12-28T02:00:00Z",
  "endUtc": "2026-12-28T04:00:00Z",
  "expectedFee": 10000,
  "expectedDeposit": 5000,
  "requestId": "cab84800-8a84-4831-91ad-3788b3dece26"
}
```

- `expectedFee` và `expectedDeposit` là số tiền khách đã xem. `ReservationsController.Create()` tính lại trước khi lưu. Nếu giá thay đổi, API trả `409` để khách xác nhận theo báo giá mới.
- `requestId` nhận diện một thao tác đặt. Gửi lại cùng mã và nội dung có thể nhận kết quả lịch cũ. Dùng lại mã với nội dung khác trả lỗi xung đột.
- Tiền cọc ghi trên `Reservations.DepositAmount`. `WalletBalanceAsync()` trừ phần đang giữ khi tính số dư khả dụng. Khi lịch hoàn tất, bị hủy hoặc khách vắng mặt, `CapturedDeposit` ghi phần thực thu.
- Một số phản hồi thường gặp gồm `400` khi dữ liệu sai, `401` khi thiếu phiên hợp lệ, `403` khi vai trò bị chặn, `404` khi bản ghi nằm ngoài phạm vi của truy vấn, và `409` khi trạng thái thay đổi hoặc dữ liệu xung đột. [ReservationsController.cs](backend/Parking.Api/Controllers/Customer/ReservationsController.cs) · [WalletQueries.cs](backend/Parking.Api/Data/Queries/WalletQueries.cs)

## 4. Chức năng đã triển khai

| Nhóm người dùng | Chức năng | API và dữ liệu chính |
| --- | --- | --- |
| Khách truy cập | Xem bản đồ Đà Nẵng, danh sách bãi, sơ đồ 2D/3D, tìm bãi theo điểm đến, loại xe và giờ dự kiến. Xem bảng giá và dự báo tại trang chi tiết bãi. | `GET /api/parking-lots`, `GET /api/parking-search`, `GET /api/parking-spots/map`, `GET /api/pricing`, `GET /api/parking-lots/{id}/forecast`. |
| Khách hàng | Đăng ký, đăng nhập bằng email hoặc điện thoại đã liên kết, cập nhật hồ sơ, quản lý bảo mật hai bước. | `/api/accounts`, `/api/auth`, `/api/me`, `/api/security/authenticator`. |
| Khách hàng | Đăng ký và quản lý xe, chọn ô, xem phí, giữ cọc, xem và hủy lịch đặt. Xem trước ô đã chọn ở 2D hoặc 3D. | `/api/vehicles`, `/api/reservations`, `/api/pricing/estimate`. |
| Khách hàng | Tìm vị trí xe đã vào bãi, xem lịch sử, xem giá gia hạn, gửi yêu cầu gia hạn và xem phí trước khi xác nhận xe ra. | `GET /api/parking-sessions/mine/active`, `GET /api/parking-sessions/mine`, `GET /api/parking-extensions/mine/{id}/quote`, `POST /api/parking-extensions/mine/{id}`. |
| Khách hàng | Tạo lệnh nạp bằng VietQR, theo dõi số dư, mở hóa đơn và chọn trả qua VietQR hoặc số dư. | `/api/wallet`, `/api/payments`, `WalletTopUps`, `Payments`. |
| Nhân viên | Xem bãi phụ trách, xem lịch đến theo bãi, tra biển số, xác nhận xe đã đặt hoặc nhận xe trực tiếp. | `/api/parking-lots/assigned`, `/api/reservations/arrivals`, `/api/vehicles/search`, `/api/parking-sessions/check-in`. |
| Nhân viên | Theo dõi xe đang gửi, xử lý lịch cũ còn chờ duyệt, giải phóng lịch từ phía bãi, duyệt gia hạn quá hạn, xác nhận xe ra, thu tiền mặt và đối soát phí chuyển khoản. | `/api/reservations`, `/api/parking-extensions/pending`, `/api/parking-sessions/{id}/check-out`, `/api/payments`. |
| Nhân viên | Xem biểu đồ doanh thu theo bãi được giao và theo ngày, tháng, năm. Xem công suất dự kiến 12 giờ tới theo loại xe. | `/api/dashboard/revenue`, `/api/parking-search/operations/{id}`. |
| Quản trị viên | Xem tổng quan, tạo/sửa/xóa bãi theo điều kiện, quản lý ô đỗ, cấp/thu hồi vai trò Staff và phân công bãi. | `/api/dashboard/summary`, `/api/parking-lots`, `/api/parking-spots`, `/api/admin/staff`. |
| Quản trị viên | Duyệt nạp số dư, theo dõi doanh thu toàn bộ danh mục bãi và xem đối chiếu sai số dự báo khi có dữ liệu. Có thể thực hiện nghiệp vụ ca trực. | `/api/wallet/top-ups/pending`, `/api/wallet/top-ups/{id}/approve`, `/api/dashboard/revenue`. |
| Người đã đăng nhập | Hỏi trợ lý theo quyền của tài khoản, nhận đề xuất chỗ đỗ hoặc giờ gia hạn, rồi tự xác nhận thao tác từ chat. | `POST /api/assistant/messages`. Khi bấm xác nhận, React gọi API đặt chỗ hoặc gia hạn như trên biểu mẫu. |

## 5. Quy tắc nghiệp vụ và cách dữ liệu thay đổi

### 5.1. Trạng thái ô và lịch đặt

- **Ô trống**, **đã giữ chỗ**, **đang có xe** và **ngừng hoạt động** được tính từ `ParkingSpots.IsActive`, lịch giữ ô và lượt gửi chưa có giờ ra. Khi xem theo khung giờ, API xét lịch giữ chỗ giao với khoảng thời gian người dùng chọn. [ParkingSpotsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSpotsController.cs)
- **Quản lý danh mục:** Chỉ Admin được xóa bãi và bãi phải hết ô đỗ. Đóng một ô yêu cầu ô không có xe và các lịch đang chờ xe đến đã được xử lý. Khách được xóa xe của mình khi xe chưa có lịch sử đặt chỗ hoặc gửi xe. [ParkingLotsController.cs](backend/Parking.Api/Controllers/Shared/ParkingLotsController.cs) · [ParkingSpotsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSpotsController.cs) · [VehiclesController.cs](backend/Parking.Api/Controllers/Customer/VehiclesController.cs)
- **Đặt mới:** Kiểm tra xe thuộc khách, ô đúng loại xe, giờ đến ở tương lai, thời lượng tối đa **30 ngày**, lịch trùng và số dư đủ cọc. Cọc bằng một giờ gửi theo biểu giá đang áp dụng. Lịch hợp lệ chuyển ngay sang `Active`.
- **Hạn nhận xe:** Tối đa **15 phút** sau giờ đến và không vượt giờ lấy xe. Khách hủy trước giờ đến được hoàn toàn bộ cọc. Khách hủy từ giờ đến bị thu cọc. Nếu bãi hủy lịch bằng thao tác giải phóng, hệ thống hoàn cọc. Tác vụ nền chuyển lịch có hạn nhận xe đã qua sang `NoShow` và quyết toán cọc. Màn duyệt thủ công xử lý các lịch cũ còn `Pending`. [ReservationQueries.cs](backend/Parking.Api/Data/Queries/ReservationQueries.cs) · [ReservationExpiryWorker.cs](backend/Parking.Api/Services/ReservationExpiryWorker.cs)

### 5.2. Nhận xe, gia hạn và trả xe

- **Nhận xe:** Staff chọn xe và ô trong bãi được giao. Với lượt đặt trước, hệ thống kiểm tra lịch, giờ đến và đúng xe/ô. Với xe đến trực tiếp, hệ thống kiểm tra xe hoặc ô đang có lượt gửi hay lịch đến còn hiệu lực. Khi nhận thành công, API tạo `ParkingSession`. Hai chỉ mục duy nhất có điều kiện bảo đảm một xe hoặc một ô chỉ có một lượt đang mở.
- **Gia hạn:** Khách yêu cầu báo giá mới. Backend kiểm tra lượt đang mở có lịch đặt, giờ mới ở tương lai, giới hạn 30 ngày tính từ giờ bắt đầu lịch và lịch trùng kế tiếp. Gia hạn trước hạn có thể tự xác nhận. Gia hạn quá hạn vào hàng chờ. Khi duyệt, backend cập nhật giờ lấy xe và giữ khoản phí trễ đã phát sinh.
- **Trả xe:** Nhân viên có thể ghi nhận xe ra. Khách cũng có thể xem báo giá và xác nhận xe của mình đã ra. Backend kiểm tra lại phí, lưu giờ ra, chốt từng khoản, quyết toán cọc và hủy yêu cầu gia hạn còn chờ. Hai cách thao tác cùng dùng nghiệp vụ chốt lượt gửi. [ParkingSessionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSessionsController.cs) · [ParkingExtensionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingExtensionsController.cs)

### 5.3. Phí, ví và VietQR

**Tổng phí gửi** bằng phí giờ cộng phí ra sớm, phí trễ và phụ phí áp dụng. Số giờ gửi làm tròn lên với tối thiểu một giờ. Với lượt có lịch và biểu giá lưu tại lúc đặt, trả sớm tính thêm phí sớm, trả trễ tính theo số ngày trễ làm tròn lên. Trả trong cùng phút với giờ hẹn được tính đúng giờ. Phí trễ đã phát sinh trước lần gia hạn duyệt được cộng vào phí cuối. Các khoản sớm, trễ và phụ phí phụ thuộc biểu giá được áp dụng cho lượt đó. [ParkingPricing.cs](backend/Parking.Api/Services/ParkingPricing.cs)

**Khoản còn phải trả** bằng tổng phí trừ cọc đã khấu trừ. Nếu cọc đủ, hệ thống ghi nhận lượt đã thanh toán qua cọc. **Số dư khả dụng** bằng tiền nạp đã duyệt, trừ khoản trả bằng ví, trừ cọc đang giữ hoặc phần cọc đã quyết toán. Ví dụ, lượt xe máy gửi 30 phút, trả sớm và áp dụng biểu giá mặc định có tổng phí **10.000 đ**. Sau khi trừ cọc **5.000 đ**, hóa đơn còn **5.000 đ**.

| Nghiệp vụ | Trạng thái và kiểm tra |
| --- | --- |
| **Nạp ví** | Tạo yêu cầu kèm số tiền và nội dung chuyển khoản. Admin kiểm tra sao kê, số tiền thực nhận và mã giao dịch. Sau khi duyệt, yêu cầu mới được tính vào số dư. [WalletController.cs](backend/Parking.Api/Controllers/Customer/WalletController.cs) |
| **Thanh toán phí bằng VietQR** | Khách hoặc người vận hành mở luồng chuyển khoản cho hóa đơn. Backend đánh dấu `BankTransferRequestedAtUtc`. Trong lúc chờ, hệ thống chặn thu tiền mặt và trả bằng ví. Staff phụ trách hoặc Admin đối soát số tiền thực nhận và mã giao dịch. Nếu xác nhận chưa nhận tiền, người vận hành có thể gỡ trạng thái chờ. [PaymentsController.cs](backend/Parking.Api/Controllers/Customer/PaymentsController.cs) |
| **Thu tiền mặt hoặc trả bằng số dư** | Người vận hành ghi nhận đã thu tiền mặt. Khách sử dụng số dư nếu đủ tiền và hóa đơn đang cho phép. Khi thanh toán, backend khóa lượt gửi và kiểm tra trạng thái trong giao dịch. Database chỉ cho một bản ghi thanh toán mỗi lượt và một lần dùng mỗi mã đối soát ngân hàng. [PaymentsController.cs](backend/Parking.Api/Controllers/Customer/PaymentsController.cs) |

Đối soát VietQR hiện dùng **xác nhận thủ công từ sao kê**. Khi chạy `parking_demo`, dữ liệu nạp và nhận tiền là dữ liệu diễn tập, với thông tin QR mẫu riêng.

### 5.4. Doanh thu, học máy và trợ lý

- **Doanh thu:** Backend tổng hợp khoản phí đã thanh toán và phần cọc đã quyết toán, theo bãi và giờ Việt Nam. Nạp ví được ghi nhận là tiền của khách trong ví. Doanh thu gửi xe phát sinh khi thu phí hoặc quyết toán cọc. Kỳ ngày hiển thị theo giờ, kỳ tháng theo ngày, kỳ năm theo tháng. Staff xem trong phạm vi được giao. Admin có thể chọn bãi bất kỳ. [DashboardController.cs](backend/Parking.Api/Controllers/Admin/DashboardController.cs)
- **Dự báo:** KNN dùng giờ, thứ và đặc điểm cuối tuần để ước lượng số ô có xe. Khi đủ dữ liệu, hệ thống đánh giá thêm biến ngữ cảnh như số ô có xe hiện tại và lịch đã xác nhận. Lịch sử vận hành lấy từ PostgreSQL. CSV mẫu phục vụ khi bãi có mẫu và chưa đủ lịch sử vận hành. Chi tiết bãi xem dự báo **12 giờ, 7 ngày hoặc 4 tuần**. Màn vận hành xem **12 giờ tới**, kèm số ô có lịch. Khả năng đặt được chốt theo trạng thái và lịch tại lúc gọi API đặt chỗ. [ParkingForecasts.cs](backend/Parking.Api/Services/ParkingForecasts.cs) · [OccupancyModel.cs](backend/Parking.Api/Services/OccupancyModel.cs) · [ForecastController.cs](backend/Parking.Api/Controllers/Shared/ForecastController.cs)
- **Trợ lý Gemini:** React gửi hội thoại cho backend. Gemini hỗ trợ nhận diện ý định, sau đó backend tra dữ liệu trong phạm vi cho phép và trả gợi ý, liên kết hoặc đề xuất. Khách có thể tìm bãi, xem vị trí xe, xem lịch hoặc báo giá gia hạn. Staff xem lịch đến, còn chức năng tra doanh thu trong chat dành cho Admin. Khi khách xác nhận đề xuất đặt chỗ hay gia hạn, trợ lý gọi cùng API nghiệp vụ như giao diện thường. [AssistantController.cs](backend/Parking.Api/Controllers/Customer/AssistantController.cs) · [ParkingAssistant.jsx](frontend/src/components/ParkingAssistant.jsx)

## 6. Một luồng ngắn để giải thích khi bảo vệ

Trên máy **msi**, khách chọn ô và xác nhận đặt cọc. React gửi JSON, backend kiểm tra và lưu lịch `Active` trong PostgreSQL. Trên máy **trung**, nhân viên tải lịch của bãi phụ trách, thấy xe và ghi nhận xe vào. Backend chuyển lịch sang `Used` và tạo lượt gửi. Khi xe ra, API chốt số tiền và trừ cọc. Sau khi khoản thu được ghi nhận, cả khách và nhân viên đều có thể tải trạng thái mới. Quản trị viên xem khoản đã thu trong báo cáo doanh thu.

Có thể xem trọn luồng trên database `parking_demo` với bộ mẫu **3 vai trò và 8 bãi**. [Kịch bản thực hành](DEMO.md)
