# Tìm mã nguồn backend Smart Parking

Mở `Parking.Api/Parking.Api.csproj` trong Visual Studio. Bắt đầu từ `Program.cs` để xem thứ tự khởi động API, xác thực và các tác vụ chạy nền. Các bước cài PostgreSQL, cấu hình tài khoản và chạy dự án nằm trong [hướng dẫn chung](../README.md).

## Thư mục trong Parking.Api (MVC + phân nhóm theo Role)

| Thư mục | Nội dung |
| --- | --- |
| `Models/` | 12 lớp thực thể ánh xạ bảng nghiệp vụ (`ParkingLot`, `ParkingSpot`, `Vehicle`, `Reservation`, `ParkingSession`, `ParkingExtension`, `Payment`, `WalletTopUp`, `BankReceipt`, `AccountProfile`, `StaffParkingLot`, `ForecastObservation`). |
| `Controllers/Admin/` | API dành cho Quản trị viên (`StaffController`, `DashboardController`). |
| `Controllers/Staff/` | API vận hành bãi xe (`ParkingSessionsController`, `ParkingExtensionsController`, `ParkingSpotsController`). |
| `Controllers/Customer/` | API nghiệp vụ khách hàng (`VehiclesController`, `ReservationsController`, `PaymentsController`, `WalletController`, `AssistantController`). |
| `Controllers/Shared/` | API dùng chung / công khai (`AccountsController`, `MeController`, `SecurityController`, `ParkingLotsController`, `ParkingSearchController`, `PricingController`, `ForecastController`). |
| `Contracts/` | Các DTO / Request dùng để nhận và trả dữ liệu JSON. |
| `Services/` | Nghiệp vụ tính phí, gia hạn, VietQR, Gemini AI, dự báo KNN, tác vụ nền và cấu hình Identity endpoints. |
| `Data/` | `ParkingDbContext.cs`, `Queries/` (truy vấn dùng chung), `Seeding/` (dữ liệu mẫu) và `Training/` (CSV dự báo). |
| `Migrations/` | Lịch sử thay đổi cơ sở dữ liệu và bản chụp mô hình Entity Framework. |

Ví dụ, khi sửa phí trả xe trễ, bắt đầu ở `Services/ParkingPricing.cs`. Lần theo `Controllers/Staff/ParkingSessionsController.cs` để xem lúc chốt hóa đơn và `Controllers/Staff/ParkingExtensionsController.cs` để xem phí đã phát sinh được chuyển sang lần gia hạn thế nào.

## Bảo mật & toàn vẹn dữ liệu

- `Program.cs` cấu hình `UseForwardedHeaders()` (proxy loopback), lưu vòng khóa Data Protection mã hóa CCCD (`DataProtection:KeyDirectory`, mặc định `App_Data/DataProtection-Keys`) và đọc CORS ngoài Development từ `Cors:AllowedOrigins`.
- `AccountEndpoints.cs` phân vùng giới hạn tần suất `"Account"` theo user ID (đã đăng nhập) hoặc IP khách (ẩn danh). `SecurityController.cs` áp dụng cơ chế khóa tạm của Identity khi nhập sai mật khẩu/OTP.
- Migration `20261225023316_HardenIntegrityConstraints` bổ sung unique index cho `ParkingSessions.ReservationId`, `WalletTopUps.BankTransactionCode`, khóa ngoại người duyệt và các ràng buộc `CHECK` (gồm chuẩn hóa `BankReceipts.Code` không chứa khoảng trắng).
