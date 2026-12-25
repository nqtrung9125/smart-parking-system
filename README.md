<div align="center">

# Smart Parking System

**Hệ thống quản lý và đặt chỗ đỗ xe thông minh tại Đà Nẵng**

Tìm ô trống trên bản đồ 2D/3D · Đặt cọc & thanh toán VietQR · Dự báo công suất KNN · Trợ lý AI Gemini

<p>
  <img alt=".NET 10" src="https://img.shields.io/badge/.NET-10.0-512BD4?logo=dotnet&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D%20Preview-000000?logo=threedotjs&logoColor=white" />
  <img alt="Leaflet" src="https://img.shields.io/badge/Leaflet-City%20Map-199900?logo=leaflet&logoColor=white" />
  <img alt="Gemini API" src="https://img.shields.io/badge/Gemini-AI%20Assistant-4285F4?logo=googlegemini&logoColor=white" />
</p>

[Tính năng](#tính-năng-theo-vai-trò) · [Kiến trúc](#kiến-trúc-hệ-thống) · [Cài đặt](#cài-đặt-trên-windows) · [Tài khoản mẫu](#ba-tài-khoản-mẫu) · [Cấu hình](#cấu-hình-mở-rộng) · [Cấu trúc mã nguồn](#cấu-trúc-dự-án--tài-liệu) · [Ảnh giao diện](#ảnh-giao-diện-dự-kiến)

</div>

---

## Tổng quan

Smart Parking hỗ trợ trọn vòng đời gửi xe tại **8 bãi, 254 ô đỗ mô phỏng ở Đà Nẵng**: từ tìm kiếm theo khung giờ, xem sơ đồ 2D/3D, đặt cọc qua ví nội bộ, nhận/trả xe tại cổng, gia hạn quá hạn, đối soát VietQR cho tới phân tích doanh thu và dự báo lưu lượng theo giờ bằng thuật toán KNN.

## Tính năng theo vai trò

| Vai trò | Tính năng chính |
| --- | --- |
| **Khách hàng** | Thanh tìm kiếm nhanh trên trang chủ (bãi, loại xe, thời lượng) · Bản đồ Đà Nẵng (Leaflet) & sơ đồ chọn ô 2D/3D (Three.js) kèm HUD đếm trạng thái · Đặt cọc giữ chỗ 1 giờ & hủy hoàn cọc trước giờ hẹn · Thẻ đếm ngược thời gian gửi / cảnh báo quá giờ theo thời gian thực · Gia hạn gửi xe & xem phí dự kiến · Ví gửi xe & nạp VietQR 3 bước có nút sao chép nhanh · Hóa đơn & thanh toán bằng số dư hoặc chuyển khoản · Trợ lý AI Gemini (tìm bãi, đặt cọc, xem vị trí xe, báo giá gia hạn) · Đăng nhập SĐT/email, xác thực 2 bước (OTP) & bảo vệ CCCD · Chế độ tối (Garage/Night Mode) & thanh điều hướng đáy trên di động |
| **Nhân viên** | Cổng nhận xe (`check-in`) hỗ trợ lịch hẹn & xe vãng lai (tự lọc bỏ ô đang có xe và chặn trùng lịch sắp tới) · Cổng trả xe (`check-out`) & thu phí tiền mặt / đối soát chuyển khoản VietQR · Duyệt yêu cầu gia hạn quá hạn (cập nhật phí mới theo thời điểm duyệt) · Theo dõi lịch đặt theo bãi phụ trách & hủy hoàn cọc từ phía bãi · Báo cáo doanh thu theo ngày/tháng/năm & dự báo công suất bãi xe |
| **Quản trị viên** | Tổng quan hệ thống toàn bộ bãi · Quản lý danh mục bãi xe, ô đỗ (bật/tắt), cấp/thu hồi quyền nhân viên & phân công bãi · Duyệt nạp số dư VietQR kèm chống trùng mã giao dịch ngân hàng (`BankReceipts`) · Theo dõi lịch đặt, doanh thu & dự báo công suất toàn hệ thống |

**Nền tảng UX & bảo mật dùng chung:** tự làm mới Bearer token qua `/api/auth/refresh` · hộp thoại xác nhận `<dialog>` bản địa · thông báo toast không chặn (`popover="manual"`) · khung tải skeleton chống lệch bố cục · khóa tạm thời khi nhập sai mật khẩu/OTP ở API bảo mật · `UseForwardedHeaders` cho proxy loopback & lưu khóa Data Protection cho CCCD.

## Kiến trúc hệ thống

```mermaid
flowchart LR
    UI["React 19 + Vite 8\n(Leaflet · Three.js · Dark Mode)"]
    API["ASP.NET Core 10 Web API\n(MVC theo Role · Identity 2FA · Rate Limiter)"]
    BG["Hosted Workers\n(Hết hạn đặt chỗ · Thu thập dự báo KNN)"]
    DB[("PostgreSQL 17\n(EF Core · HardenIntegrityConstraints)")]
    AI["Gemini API\n(Phân tích ý định chat)"]

    UI -->|"REST JSON + Bearer Token"| API
    API -->|"EF Core / Npgsql"| DB
    BG --> DB
    API -->|"HTTPS (tùy chọn)"| AI
```

- **Backend**: tổ chức theo mô hình MVC phân nhóm vai trò (`Admin/`, `Staff/`, `Customer/`, `Shared/`), tách riêng `Contracts/`, `Models/`, `Services/` và `Data/Queries/`.
- **Frontend**: tầng View React 19 với bộ token `light-dark()` trong [DESIGN.md](DESIGN.md) và `frontend/src/tokens.css`, hỗ trợ cả Light Mode và Dark Mode.
- **Database**: `parking_db` quản lý bằng EF Core Migrations (gồm `HardenIntegrityConstraints` bổ sung unique index, FK người duyệt và CHECK constraint). Thiết kế tham khảo tiếng Việt nằm riêng tại [smart-parking-db/](smart-parking-db/README.md).

## Cài đặt trên Windows

Yêu cầu: **PowerShell 7**, **Git**, **.NET SDK 10**, **Node.js 22.12+** và **Docker Desktop** (đã khởi chạy Engine).  
[PowerShell](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows) · [.NET SDK](https://dotnet.microsoft.com/en-us/download/dotnet/10.0) · [Vite](https://vite.dev/guide/) · [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/)

### 1. Tải mã nguồn và khởi chạy PostgreSQL

```powershell
git clone https://github.com/nqtrung9125/smart-parking-system.git
Set-Location smart-parking-system

$dbEnv = './smart-parking-db/.env'
if (-not (Test-Path $dbEnv)) {
    @(
        'POSTGRES_DB=parking_db'
        'POSTGRES_USER=parking_app'
        "POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))"
    ) | Set-Content -LiteralPath $dbEnv -Encoding ascii
}

docker compose --env-file $dbEnv -f ./smart-parking-db/compose.yaml up -d --wait
```

PostgreSQL chạy tại `localhost:5433` và lưu dữ liệu bền vững trong Docker volume `parking_pgdata`.

### 2. Cấu hình API, chạy migration và nạp dữ liệu Đà Nẵng

```powershell
$db = Get-Content ./smart-parking-db/.env -Raw | ConvertFrom-StringData
$connection = "Host=localhost;Port=5433;Database=$($db.POSTGRES_DB);Username=$($db.POSTGRES_USER);Password=$($db.POSTGRES_PASSWORD)"
@{
    'ConnectionStrings:ParkingDb' = $connection
    'BootstrapAdmin:Email' = 'admin@example.test'
    'BootstrapAdmin:Password' = (Read-Host -Prompt 'Nhap mat khau Admin local' -MaskInput)
} | ConvertTo-Json -Compress | dotnet user-secrets set --project ./backend/Parking.Api

dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = 'Development'
dotnet tool run dotnet-ef database update --project ./backend/Parking.Api --startup-project ./backend/Parking.Api
dotnet run --project ./backend/Parking.Api --launch-profile http -- --seed-da-nang
```

> **Lưu ý:** Khi kéo bản mới có migration (như `20261225023316_HardenIntegrityConstraints`), chạy lại lệnh `dotnet tool run dotnet-ef database update` ở trên. Trên database cũ, đảm bảo cột `BankReceipts.Code` không chứa khoảng trắng trước khi migrate.

### 3. Khởi chạy Backend và Frontend (2 terminal)

**Terminal 1 · Backend**

```powershell
dotnet dev-certs https --trust
dotnet run --project ./backend/Parking.Api --launch-profile https
```

*(Hoặc mở `backend/Parking.Api/Parking.Api.csproj` trong Visual Studio, chọn profile **https** và nhấn **F5**.)*

**Terminal 2 · Frontend**

```powershell
Set-Content ./frontend/.env 'VITE_API_BASE_URL=https://localhost:7171' -Encoding ascii
npm ci --prefix frontend
npm run dev --prefix frontend -- --port 5173 --strictPort
```

| Đường dẫn kiểm tra | Kết quả mong đợi |
| --- | --- |
| [http://localhost:5173/](http://localhost:5173/) | Trang chủ Smart Parking và bản đồ Đà Nẵng |
| [https://localhost:7171/api/parking-lots](https://localhost:7171/api/parking-lots) | Danh sách bãi đỗ dạng JSON |
| [https://localhost:7171/openapi/v1.json](https://localhost:7171/openapi/v1.json) | Tài liệu OpenAPI đầy đủ cho REST API |

*(Nếu dùng profile **http**, đổi `VITE_API_BASE_URL=http://localhost:5181` trong `frontend/.env` rồi khởi động lại Vite.)*

## Ba tài khoản mẫu

| Vai trò | Email mẫu | Mật khẩu mẫu | Cách tạo trên môi trường local |
| --- | --- | --- | --- |
| **Quản trị viên** | `admin@example.test` | `ParkingAdmin!4729` | Tự tạo khi API chạy lần đầu ở `Development` với User Secrets bước 2 |
| **Nhân viên** | `staff@example.test` | `ParkingStaff!5731` | Đăng ký tại `/register`, sau đó Admin cấp quyền & phân công bãi |
| **Khách hàng** | `customer@example.test` | `ParkingCustomer!6843` | Đăng ký trực tiếp tại `/register` |

Để thử nhanh một lượt gửi xe khép kín:
1. **Khách hàng** thêm xe máy tại **Xe của tôi**, chọn bãi **Cầu Rồng** từ thanh tìm kiếm trang chủ hoặc `/parking-search`.
2. **Nạp số dư** bằng VietQR (khi đã bật cấu hình bên dưới), Admin duyệt yêu cầu tại **Duyệt nạp số dư**.
3. **Đặt cọc & xác nhận** trên sơ đồ 2D/3D (cọc = 1 giờ gửi; hủy trước giờ hẹn được hoàn cọc; hạn đến trễ tối đa 15 phút).
4. **Nhân viên** xác nhận xe vào ở **Nhận xe**. Khách mở **Tìm xe** để xem vị trí, đồng hồ đếm ngược và xin gia hạn nếu cần.
5. **Trả xe & thanh toán**: hệ thống tự khấu trừ tiền cọc, chốt hóa đơn và ghi nhận vào báo cáo **Doanh thu**.

## Cấu hình mở rộng

<details>
<summary><strong>Bật VietQR & đối soát sao kê</strong></summary>

```powershell
@{
    'VietQr:BankBin' = (Read-Host 'Ma BIN ngan hang 6 chu so')
    'VietQr:BankName' = (Read-Host 'Ten ngan hang (tuy chon)')
    'VietQr:AccountNumber' = (Read-Host 'So tai khoan nhan')
    'VietQr:AccountName' = (Read-Host 'Ten tai khoan nhan')
} | ConvertTo-Json -Compress | dotnet user-secrets set --project ./backend/Parking.Api
```

- Khi diễn tập trên database mẫu (`parking_demo`), có thể dùng BIN `970422`, số tài khoản `0000000000`, tên `KIEM THU`.
- Mã giao dịch ngân hàng được chuẩn hóa chữ hoa và **từ chối khoảng trắng bên trong** để chống dùng lại biên lai trong `BankReceipts`.
- Khởi động lại API sau khi cập nhật User Secrets.

</details>

<details>
<summary><strong>Bật trợ lý AI Gemini</strong></summary>

Tạo khóa tại [Google AI Studio](https://aistudio.google.com/api-keys) rồi lưu vào User Secrets và khởi động lại API:

```powershell
@{ 'Assistant:ApiKey' = (Read-Host -Prompt 'Gemini API key' -MaskInput) } |
    ConvertTo-Json -Compress |
    dotnet user-secrets set --project ./backend/Parking.Api
```

Model mặc định là **`gemini-3.5-flash-lite`** (đổi qua `Assistant:Model` / `Assistant__Model`). Ví dụ câu hỏi:
- **Khách hàng:** *"Đặt giúp mình chỗ cho xe máy gần Cầu Rồng, ngày mai từ 19:00 đến 22:00."* · *"Xe tôi đang đỗ ở đâu?"* · *"Gia hạn thêm 2 tiếng thì bao nhiêu?"*
- **Nhân viên:** *"Hôm nay các bãi tôi phụ trách có xe nào sắp đến?"*
- **Quản trị viên:** *"Bãi nào có doanh thu cao nhất tháng này?"*

*Không gửi mật khẩu, CCCD hay mã OTP vào khung chat.*

</details>

<details>
<summary><strong>Bảng biến cấu hình & User Secrets</strong></summary>

| Khóa cấu hình | Môi trường | Ý nghĩa |
| --- | --- | --- |
| `ConnectionStrings:ParkingDb` | Backend | Chuỗi kết nối PostgreSQL |
| `BootstrapAdmin:Email` / `Password` | Backend (Dev) | Tài khoản Admin khởi tạo lần đầu |
| `DataProtection:KeyDirectory` | Backend | Thư mục lưu vòng khóa mã hóa CCCD (mặc định `App_Data/DataProtection-Keys`, đã ignore trong git) |
| `Cors:AllowedOrigins` | Backend | Danh sách origin được phép gọi API (mảng chuỗi) khi chạy ngoài Development |
| `Demo:WebRoot` | Backend (Demo) | Trỏ tới `frontend/dist` khi chạy chế độ demo một địa chỉ qua Tailscale Serve |
| `VietQr:BankBin` / `BankName` / `AccountNumber` / `AccountName` | Backend | Thông tin tài khoản nhận chuyển khoản VietQR |
| `Assistant:ApiKey` / `Assistant:Model` | Backend | Khóa API và tên model Gemini (mặc định `gemini-3.5-flash-lite`) |
| `VITE_API_BASE_URL` | Frontend (`.env`) | Địa chỉ API ASP.NET Core cho Vite |

</details>

<details>
<summary><strong>Xử lý lỗi thường gặp</strong></summary>

| Triệu chứng | Cách xử lý |
| --- | --- |
| Docker báo không kết nối Engine | Mở Docker Desktop, chờ Engine chạy rồi chạy lại lệnh bước 1 |
| PostgreSQL báo sai mật khẩu | So khớp mật khẩu trong `smart-parking-db/.env` với User Secrets và volume cũ |
| Web báo `Failed to fetch` | Mở thử `/api/parking-lots` trên trình duyệt, kiểm tra cổng `VITE_API_BASE_URL` trong `frontend/.env` rồi khởi động lại Vite |
| Cổng 7171 / 5173 đang bị chiếm | Đóng phiên backend/frontend cũ đúng cổng rồi chạy lại |
| Không đăng nhập được Admin mẫu | Dùng đúng email/mật khẩu lúc tạo lần đầu (đổi User Secrets không tự đổi mật khẩu đã lưu) |
| Nhân viên không thấy bãi xe | Kiểm tra lại quyền và danh sách bãi được giao ở trang **Nhân viên**, sau đó đăng nhập lại |
| Trợ lý AI báo lỗi kết nối | Kiểm tra `Assistant:ApiKey` trong User Secrets và khởi động lại API; nếu bị giới hạn tần suất, chờ vài giây rồi thử lại |
| Migration báo lỗi `CK_BankReceipts_CodeFormat` | Xóa khoảng trắng thừa trong các mã `BankReceipts.Code` cũ rồi chạy lại `dotnet ef database update` |

</details>

## Cấu trúc dự án & tài liệu

```text
smart-parking-system/
├── backend/Parking.Api/
│   ├── Controllers/           # Admin/, Staff/, Customer/, Shared/
│   ├── Contracts/             # Request / Response DTOs
│   ├── Models/                # 12 thực thể EF Core
│   ├── Services/              # Pricing, VietQR, Gemini AI, KNN Forecast, Workers, Identity endpoints
│   ├── Data/                  # ParkingDbContext, Queries/, Seeding/, Training/da-nang-occupancy.csv
│   ├── Migrations/            # Lịch sử migration EF Core
│   └── Program.cs             # DI, ForwardedHeaders, DataProtection, CORS, Rate Limiter
├── frontend/src/
│   ├── views/                 # admin/, staff/, customer/, shared/
│   ├── components/            # 2D/3D map, VietQR, Assistant, FeedbackProvider, ThemeToggle, Ui
│   ├── auth/                  # AuthContext (auto refresh token)
│   ├── lib/                   # api, theme, useResource, useNow, bookingTime, format
│   └── tokens.css             # Semantic light-dark() design tokens
├── smart-parking-db/          # Docker Compose, ERD tiếng Việt & thiet-ke-v2.sql
├── scripts/                   # generate-training-data.mjs
├── tests/                     # smoke.ps1 (PowerShell 7+)
├── MO_DATABASE_DEMO.ps1       # Mở nhanh dữ liệu & sơ đồ demo PostgreSQL
├── DESIGN.md                  # Hệ thống thiết kế UI (light/dark, typography, components)
├── CODE_GUIDE.md              # Giải thích mã nguồn theo vai trò
├── KIEN_TRUC_VA_NGHIEP_VU.md  # Kiến trúc & quy tắc nghiệp vụ chi tiết
└── DEMO.md                    # Kịch bản thuyết trình & chạy demo hai máy
```

| Tài liệu / Script | Nội dung |
| --- | --- |
| [DESIGN.md](DESIGN.md) | Hệ thống thiết kế giao diện (`Be Vietnam Pro`, `JetBrains Mono`, `light-dark()`, pattern UI) |
| [CODE_GUIDE.md](CODE_GUIDE.md) | Lần theo từng luồng từ React View → ASP.NET Core Controller → PostgreSQL |
| [KIEN_TRUC_VA_NGHIEP_VU.md](KIEN_TRUC_VA_NGHIEP_VU.md) | Kiến trúc 3 tầng, ràng buộc dữ liệu, công thức phí & dự báo |
| [DEMO.md](DEMO.md) | Hướng dẫn chạy demo 2 máy với `parking_demo` & Tailscale Serve |
| [backend/README.md](backend/README.md) | Tổng quan cấu trúc MVC trong `backend/Parking.Api` |
| [frontend/README.md](frontend/README.md) | Tổng quan `frontend/src/views/` & design tokens |
| [smart-parking-db/README.md](smart-parking-db/README.md) | Docker PostgreSQL & bản thiết kế [ERD tiếng Việt](smart-parking-db/erd-tieng-viet.md) |
| [MO_DATABASE_DEMO.ps1](MO_DATABASE_DEMO.ps1) | Script mở nhanh sơ đồ và dữ liệu diễn tập từ PostgreSQL Docker |
| [tests/smoke.ps1](tests/smoke.ps1) | Bộ kiểm tra tích hợp API tự động (chạy trên PowerShell 7+) |

## Ảnh giao diện (dự kiến)

*Thay các ô bên dưới bằng ảnh chụp màn hình thực tế trong thư mục `docs/screenshots/` khi hoàn thiện báo cáo.*

| Trang chủ & Bản đồ Đà Nẵng | Sơ đồ 2D/3D & HUD trạng thái |
| :---: | :---: |
| *`docs/screenshots/home-map.png`*<br>Hero Quick-Search + Leaflet Map | *`docs/screenshots/spot-3d-hud.png`*<br>Chọn ô 2D/3D & đếm ô trống trực tiếp |
| **Chế độ tối & Đếm ngược gửi xe** | **Cổng nhân viên & Doanh thu / Dự báo** |
| *`docs/screenshots/dark-stay-countdown.png`*<br>Garage Dark Mode + VietQR 3 bước | *`docs/screenshots/staff-revenue-forecast.png`*<br>Check-in/out, doanh thu & dự báo KNN |

## Quy trình nhánh & kiểm tra chất lượng

- **`main`**: nhánh tích hợp chính đã qua kiểm tra build và lint.
- **`backend`**: phát triển ASP.NET Core API, EF Core migrations, database và script kiểm thử.
- **`frontend`**: phát triển giao diện React, `DESIGN.md`, token sáng/tối và các thành phần 2D/3D.

```powershell
# Kiểm tra build & lint cục bộ
dotnet build ./backend/Parking.Api --nologo -v minimal
npm run lint --prefix frontend
npm run build --prefix frontend

# Kiểm tra tích hợp API (PowerShell 7+, chạy trên database test riêng đã migrate)
$env:PARKING_TEST_ADMIN_EMAIL = 'admin@example.test'
$env:PARKING_TEST_ADMIN_PASSWORD = '<mat-khau-admin-test>'
./tests/smoke.ps1 -BaseUrl https://localhost:7171
```
