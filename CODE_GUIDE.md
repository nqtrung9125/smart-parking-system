# Smart Parking · Giải thích mã nguồn theo vai trò

Tài liệu đi từ màn hình React đến hàm C# xử lý và bảng PostgreSQL liên quan. Quy trình cài đặt và kịch bản trình bày nằm trong [DEMO.md](DEMO.md).

## 1. Cấu trúc dự án và luồng xử lý

| Thành phần | Trách nhiệm |
| --- | --- |
| [frontend/src/main.jsx](frontend/src/main.jsx) và [Router.jsx](frontend/src/Router.jsx) | Khởi tạo React và đăng ký các đường dẫn trang. |
| [frontend/src/views/](frontend/src/views/) | Mỗi trang giữ trạng thái màn hình, đọc dữ liệu và gọi API khi người dùng thao tác. |
| [frontend/src/components/](frontend/src/components/) | Thành phần dùng lại như sơ đồ, bảng giá, QR, biểu mẫu gia hạn và menu. |
| [frontend/src/lib/api.js](frontend/src/lib/api.js) và [useResource.js](frontend/src/lib/useResource.js) | `api()` gửi HTTP, đính kèm Bearer token, phân tích JSON và chuẩn hóa lỗi. `useResource()` tải dữ liệu, làm mới và có thể tự cập nhật theo chu kỳ. |
| [backend/Parking.Api/Program.cs](backend/Parking.Api/Program.cs) | Đăng ký dịch vụ, EF Core, Identity, CORS, xử lý lỗi, giới hạn tần suất và tác vụ chạy nền. Cấu hình `Demo:WebRoot` cho phép cùng backend phục vụ cả React và API. |
| [backend/Parking.Api/Controllers/](backend/Parking.Api/Controllers/) và [Models/](backend/Parking.Api/Models/) | Tổ chức theo mô hình MVC: `Models/` chứa thực thể, `Controllers/` chia theo role (`Admin/`, `Staff/`, `Customer/`, `Shared/`), `Contracts/` chứa DTO và `Services/` chứa nghiệp vụ. |
| [backend/Parking.Api/Data/ParkingDbContext.cs](backend/Parking.Api/Data/ParkingDbContext.cs) | Khai báo bảng dưới dạng `DbSet`, thiết lập quan hệ, khóa và chỉ mục. EF Core chuyển truy vấn LINQ sang SQL. |
| [backend/Parking.Api/Migrations/](backend/Parking.Api/Migrations/) và [smart-parking-db/compose.yaml](smart-parking-db/compose.yaml) | Migrations quản lý phiên bản cấu trúc bảng. Docker chạy PostgreSQL và lưu dữ liệu trong volume. |

Ví dụ, nút **Đặt cọc và xác nhận** gọi `create()` trong React. Hàm này gửi `POST /api/reservations`. `ReservationsController.Create()` kiểm tra điều kiện và lưu lịch bằng EF Core. React tải lại lịch và số dư sau khi nhận phản hồi.

Về kiến trúc, backend dùng **ASP.NET Core Web API** tổ chức theo **MVC** (`Models/`, `Controllers/` chia theo role `Admin`, `Staff`, `Customer`, `Shared`, kết hợp `Contracts/` và `Services/`). Model biểu diễn dữ liệu, controller nhận yêu cầu và trả JSON, còn React đảm nhiệm giao diện. Khi báo cáo về MVC, có thể giải thích ba trách nhiệm này và nêu rằng phần hiển thị nằm ở React.

## 2. Đăng nhập, phân quyền và hồ sơ dùng chung

1. `AuthPage.submit()` gọi `login()` hoặc `register()` trong [AuthContext.jsx](frontend/src/auth/AuthContext.jsx). Đăng ký qua `POST /api/accounts`, do [AccountsController.Register()](backend/Parking.Api/Controllers/Shared/AccountsController.cs) tạo tài khoản và hồ sơ.
2. `login()` gọi `POST /api/auth/login`. [AccountEndpoints.cs](backend/Parking.Api/Services/AccountEndpoints.cs) đăng ký ASP.NET Core Identity. `FilterAccountRequest()` hỗ trợ đăng nhập bằng số điện thoại đã lưu bằng cách chuẩn hóa số và tra tên đăng nhập trước khi Identity xác thực mật khẩu.
3. React dùng token gọi `GET /api/me` để lấy hồ sơ và vai trò. Token của phiên được lưu trong `sessionStorage`. `portalFor()` và `returnAfterLogin()` chọn trang mặc định hoặc trả người dùng về đường dẫn họ có quyền mở. [portal.js](frontend/src/lib/portal.js)
4. `RequireAuth` chặn mở trang theo vai trò ở React. Backend dùng `[Authorize]`, quyền sở hữu và truy vấn phạm vi bãi để kiểm tra lại ở mỗi nghiệp vụ. `OperationalLots()`, `OperationalSpots()` và `OperationalSessions()` cho Admin phạm vi toàn hệ thống và cho Staff phạm vi các bãi được giao. [Layout.jsx](frontend/src/components/Layout.jsx) · [ParkingLotAccess.cs](backend/Parking.Api/Data/Queries/ParkingLotAccess.cs)

| Vai trò | Trang mặc định | Cách nhận diện |
| --- | --- | --- |
| Khách hàng | `/my-parking` | Tài khoản đăng ký thông thường. Các API cá nhân lọc theo ID chủ xe hoặc chủ giao dịch. |
| Nhân viên | `/staff/check-in` | Có vai trò `Staff`. Phân công từng bãi lưu trong bảng `StaffParkingLots`. |
| Quản trị viên | `/admin` | Có vai trò `Admin`. Có thể mở các trang vận hành của nhân viên. |

**Hồ sơ và bảo mật.** `AccountPage.save()` gọi `PUT /api/me`. `MeController.Get()` và `Update()` đọc hoặc lưu tên, số điện thoại, địa chỉ và CCCD của phiên hiện tại. CCCD được bảo vệ bằng ASP.NET Core Data Protection. Phản hồi hồ sơ chỉ có bốn số cuối khi giải mã được. `ReadCitizenIdLast4()` xử lý trường hợp thiếu khóa để trang hồ sơ vẫn mở được. `SecurityController.Status()`, `Setup()`, `Enable()` và `Disable()` quản lý xác thực hai bước bằng ứng dụng xác thực. [AccountPage.jsx](frontend/src/views/shared/AccountPage.jsx) · [MeController.cs](backend/Parking.Api/Controllers/Shared/MeController.cs) · [SecurityController.cs](backend/Parking.Api/Controllers/Shared/SecurityController.cs)

## 3. Khách hàng

| Chức năng | Màn hình và hàm React | API, hàm C# và dữ liệu |
| --- | --- | --- |
| Xem bãi, tìm theo giờ và xem sơ đồ | [App.jsx](frontend/src/App.jsx), [ParkingSearchPage.jsx](frontend/src/views/shared/ParkingSearchPage.jsx), [LotDetailPage.jsx](frontend/src/views/shared/LotDetailPage.jsx). `submit()` gửi điểm đến, loại xe và khung giờ. | `GET /api/parking-search` gọi `ParkingSearchController.Compare()` để so sánh bãi có tọa độ, khoảng cách, ô có thể đặt và phí ước tính. `GET /api/parking-spots/map` gọi `ParkingSpotsController.Map()` để lấy trạng thái từng ô. [ParkingSearchController.cs](backend/Parking.Api/Controllers/Shared/ParkingSearchController.cs) · [ParkingSpotsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSpotsController.cs) |
| Quản lý xe | [VehiclesPage.jsx](frontend/src/views/customer/VehiclesPage.jsx). `addVehicle()` đăng ký biển số và loại xe. `removeVehicle()` gửi yêu cầu xóa. | `VehiclesController.Mine()`, `Create()` và `Delete()` xử lý `GET /api/vehicles/mine`, `POST /api/vehicles` và `DELETE /api/vehicles/{id}`. Dữ liệu lưu trong `Vehicles`. [VehiclesController.cs](backend/Parking.Api/Controllers/Customer/VehiclesController.cs) |
| Xem giá, đặt cọc và hủy lịch | [ReservationsPage.jsx](frontend/src/views/customer/ReservationsPage.jsx). `create()` gửi xe, ô, thời gian, mức phí đã xem và mã yêu cầu. `cancel()` hủy lịch. | `PricingController.Estimate()` trả giá dự kiến. `ReservationsController.Create()` xử lý `POST /api/reservations`. `Mine()` lấy lịch cá nhân và `Cancel()` xử lý `POST /api/reservations/{id}/cancel`. [PricingController.cs](backend/Parking.Api/Controllers/Shared/PricingController.cs) · [ReservationsController.cs](backend/Parking.Api/Controllers/Customer/ReservationsController.cs) |
| Tìm xe và xem lịch sử | [ParkedVehiclesPage.jsx](frontend/src/views/customer/ParkedVehiclesPage.jsx), [HistoryPage.jsx](frontend/src/views/customer/HistoryPage.jsx), [CustomerDashboardPage.jsx](frontend/src/views/customer/CustomerDashboardPage.jsx). | `MyParkedVehicles()` phục vụ `GET /api/parking-sessions/mine/active`, trả bãi và mã ô của xe đang gửi. `Mine()` phục vụ `GET /api/parking-sessions/mine` cho lịch sử. [ParkingSessionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSessionsController.cs) |
| Xem giá gia hạn | [ParkingExtensionForm.jsx](frontend/src/components/ParkingExtensionForm.jsx). `preview()` yêu cầu báo giá, `confirm()` gửi xác nhận, `cancel()` rút yêu cầu đang chờ. | `ParkingExtensionsController.Preview()` và `Submit()` xử lý `GET /api/parking-extensions/mine/{id}/quote` và `POST /api/parking-extensions/mine/{id}`. `ParkingExtensionPricing.Quote()` tính chênh lệch và kiểm tra lịch trùng. [ParkingExtensionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingExtensionsController.cs) · [ParkingExtensionPricing.cs](backend/Parking.Api/Services/ParkingExtensionPricing.cs) |
| Xác nhận xe ra | [ParkedVehiclesPage.jsx](frontend/src/views/customer/ParkedVehiclesPage.jsx). `confirmCheckout()` gửi mức phí đã xem. | `MyCheckoutQuote()` trả báo giá tại `GET /api/parking-sessions/mine/{id}/checkout-quote`. `MyCheckOut()` nhận `POST /api/parking-sessions/mine/{id}/check-out`, rồi dùng `CompleteCheckout()` và `SaveCheckout()` để chốt phí. [ParkingSessionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSessionsController.cs) |
| Nạp số dư | [WalletPage.jsx](frontend/src/views/customer/WalletPage.jsx). `create()` tạo yêu cầu và hiển thị VietQR. | `WalletController.CreateTopUp()` xử lý `POST /api/wallet/top-ups`. `Mine()` trả số dư và trạng thái yêu cầu. Chỉ khoản đã được Admin đối soát mới cộng vào số dư. [WalletController.cs](backend/Parking.Api/Controllers/Customer/WalletController.cs) |
| Xem và trả hóa đơn | [CustomerPaymentsPage.jsx](frontend/src/views/customer/CustomerPaymentsPage.jsx). `openTransfer()` mở QR, `payBalance()` trả bằng số dư. | `PaymentsController.Mine()` lấy hóa đơn. `BeginTransfer()` tạo trạng thái chờ đối soát. `Transfer()` trả dữ liệu VietQR. `PayWithBalance()` kiểm tra số dư rồi ghi khoản thu. [PaymentsController.cs](backend/Parking.Api/Controllers/Customer/PaymentsController.cs) |

### Quy tắc đặt chỗ và trả xe

- `ReservationsController.Create()` kiểm tra quyền sở hữu xe, loại ô, khung giờ tối đa 30 ngày, lịch trùng, biểu giá và số dư trong giao dịch PostgreSQL. Khi hợp lệ, lịch mới chuyển thẳng sang `Active`. Mã yêu cầu giúp gửi lại cùng thao tác an toàn.
- Tiền cọc bằng **một giờ gửi**. Hạn đến là giờ hẹn cộng tối đa **15 phút**, đồng thời giới hạn bởi giờ lấy xe. Khách hủy trước giờ đến được hoàn cọc. Hủy từ giờ đến hoặc vắng mặt sẽ bị thu cọc. `ReservationExpiryWorker.ExecuteAsync()` ghi nhận trường hợp vắng mặt. [ReservationQueries.cs](backend/Parking.Api/Data/Queries/ReservationQueries.cs) · [ReservationExpiryWorker.cs](backend/Parking.Api/Services/ReservationExpiryWorker.cs)
- `ParkingExtensionPricing.Quote()` giữ phần phí trễ đã phát sinh và kiểm tra giới hạn giờ lấy xe mới. Gia hạn trước hạn có thể xác nhận tự động nếu đủ điều kiện. Gia hạn sau hạn chuyển sang chờ nhân viên hoặc Admin duyệt.
- `ParkingPricing.Calculate()` tính tối thiểu một giờ và làm tròn số giờ gửi lên. Lượt đặt có biểu giá lưu sẵn sẽ áp dụng phí sớm, phí trễ tính theo ngày làm tròn lên và phụ phí theo cấu hình tại lúc đặt. Giờ trả được so với giờ hẹn theo phút. Khi chốt phí, `SaveCheckout()` trừ cọc tối đa bằng tổng phí và lưu từng thành phần. [ParkingPricing.cs](backend/Parking.Api/Services/ParkingPricing.cs)

Ví dụ với biểu giá mặc định, xe máy đã cọc **5.000 đ**, gửi thực tế 30 phút và ra sớm. Phí giờ là **5.000 đ**, phí ra sớm là **5.000 đ**, phụ phí là **0 đ**. Tổng phí **10.000 đ**, còn trả **5.000 đ** sau khi trừ cọc.

## 4. Nhân viên phụ trách bãi

| Chức năng | File và luồng xử lý |
| --- | --- |
| Xem bãi được giao | `ParkingLotsController.Assigned()` trả `GET /api/parking-lots/assigned`. `ParkingLotAccess.OperationalLots()` lọc bằng bảng `StaffParkingLots`. Trang chủ khi đăng nhập Staff cũng lấy danh sách bãi đã giao. [ParkingLotsController.cs](backend/Parking.Api/Controllers/Shared/ParkingLotsController.cs) · [ParkingLotAccess.cs](backend/Parking.Api/Data/Queries/ParkingLotAccess.cs) |
| Nhận xe theo bãi | `StaffCheckInPage` và `ArrivalQueue` nhóm lịch theo bãi. `ReservationsController.Arrivals()` lấy lịch còn hiệu lực hoặc sắp đến, còn `VehiclesController.Search()` hỗ trợ tra biển số xe đến trực tiếp. `checkIn()` gọi `POST /api/parking-sessions/check-in`. `ParkingSessionsController.CheckIn()` kiểm tra xe, ô, phạm vi bãi và giờ hẹn. Hàm tạo `ParkingSession` và chuyển lịch đã dùng sang `Used`. [StaffPages.jsx](frontend/src/views/staff/StaffPages.jsx) · [ParkingSessionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSessionsController.cs) |
| Theo dõi lịch đặt | `ReservationReviewPage` dùng `Pending()` và `Upcoming()`. `Approve()` và `Reject()` xử lý lịch tạo theo luồng cũ còn trạng thái `Pending`. Với lịch đã xác nhận, `Release()` hủy từ phía bãi và hoàn cọc theo quy tắc. [ReservationReviewPage.jsx](frontend/src/views/staff/ReservationReviewPage.jsx) · [ReservationsController.cs](backend/Parking.Api/Controllers/Customer/ReservationsController.cs) |
| Duyệt gia hạn quá hạn | `ParkingExtensionQueue.review()` gọi `POST /api/parking-extensions/{id}/review`. `Queue()` và `Review()` lọc yêu cầu theo bãi, kiểm tra lại điều kiện rồi duyệt hoặc từ chối. [ParkingExtensionQueue.jsx](frontend/src/components/ParkingExtensionQueue.jsx) · [ParkingExtensionsController.cs](backend/Parking.Api/Controllers/Staff/ParkingExtensionsController.cs) |
| Trả xe và thu phí | `StaffCheckOutPage` dùng `Active()` và `Unpaid()` để lấy xe trong bãi và hóa đơn chờ thu. `checkOut()` ghi xe ra qua `CheckOut()`. `openTransfer()`, `pay()` và `releaseTransfer()` xử lý mở QR, ghi nhận tiền và gỡ trạng thái chờ đối soát sau khi kiểm tra sao kê. [StaffPages.jsx](frontend/src/views/staff/StaffPages.jsx) · [PaymentsController.cs](backend/Parking.Api/Controllers/Customer/PaymentsController.cs) |
| Doanh thu và dự báo | `RevenuePage` lấy doanh thu theo bãi và kỳ ngày, tháng, năm qua `DashboardController.Revenue()`. `ForecastOperationsPage` gọi `ParkingSearchController.Operations()` để xem 12 giờ tới tại bãi phụ trách. [RevenuePage.jsx](frontend/src/views/staff/RevenuePage.jsx) · [DashboardController.cs](backend/Parking.Api/Controllers/Admin/DashboardController.cs) · [ForecastOperationsPage.jsx](frontend/src/views/staff/ForecastOperationsPage.jsx) |

## 5. Quản trị viên

| Chức năng | File và luồng xử lý |
| --- | --- |
| Xem tổng quan | `AdminDashboardPage` gọi `GET /api/dashboard/summary`. `Summary()` tính số bãi, số ô, lượt xe, lịch có hiệu lực và doanh thu trong ngày theo giờ Việt Nam. [AdminPages.jsx](frontend/src/views/admin/AdminPages.jsx) · [DashboardController.cs](backend/Parking.Api/Controllers/Admin/DashboardController.cs) |
| Quản lý bãi và ô đỗ | `saveLot()`, `deleteLot()`, `addSpot()` và `toggleSpot()` gọi các API quản lý. `ParkingLotsController.Create()`, `Update()` và `Delete()` dành cho Admin. `ParkingSpotsController.Create()` và `SetActive()` kiểm tra bãi được phép và hỗ trợ cả Staff trong phạm vi được giao. [AdminPages.jsx](frontend/src/views/admin/AdminPages.jsx) · [ParkingLotsController.cs](backend/Parking.Api/Controllers/Shared/ParkingLotsController.cs) · [ParkingSpotsController.cs](backend/Parking.Api/Controllers/Staff/ParkingSpotsController.cs) |
| Cấp quyền và phân công bãi | `addStaff()`, `saveStaffLots()` và `revokeStaff()` gọi nhóm `/api/admin/staff`. `StaffController.Assign()` cấp vai trò cho tài khoản đã có. `SetLots()` cập nhật quan hệ người–bãi. `Revoke()` thu hồi vai trò và xóa phân công. [StaffController.cs](backend/Parking.Api/Controllers/Admin/StaffController.cs) |
| Đối soát nạp ví | `WalletReviewPage.approve()` gửi số tiền và mã giao dịch qua `POST /api/wallet/top-ups/{id}/approve`. `WalletController.Approve()` kiểm tra số tiền, đánh dấu đã duyệt và lưu mã trong `BankReceipts` trong cùng giao dịch. [WalletReviewPage.jsx](frontend/src/views/admin/WalletReviewPage.jsx) · [WalletController.cs](backend/Parking.Api/Controllers/Customer/WalletController.cs) |
| Báo cáo và đánh giá mô hình | Giao diện doanh thu dùng chung với Staff, với danh sách chọn gồm toàn bộ bãi. `Revenue()` nhóm theo giờ trong ngày, ngày trong tháng hoặc tháng trong năm. Báo cáo cộng khoản đã thu và cọc đã quyết toán. Giao diện dự báo Admin còn hiển thị sai số và đối chiếu dự báo với dữ liệu ghi nhận khi có mẫu. [DashboardController.cs](backend/Parking.Api/Controllers/Admin/DashboardController.cs) · [ForecastOperationsPage.jsx](frontend/src/views/staff/ForecastOperationsPage.jsx) |

## 6. Các phần dùng chung cần giải thích khi trình bày

### VietQR, số dư và chống ghi nhận trùng

- `VietQrAccount.Build()` tạo nội dung VietQR từ tài khoản nhận, số tiền và mã tham chiếu. `VietQrDetails` và `QrImage` hiển thị mã cùng nội dung để đối chiếu. [VietQrAccount.cs](backend/Parking.Api/Services/VietQrAccount.cs) · [VietQrDetails.jsx](frontend/src/components/VietQrDetails.jsx) · [QrImage.jsx](frontend/src/components/QrImage.jsx)
- `SetTransferReview()` lưu `BankTransferRequestedAtUtc` trên lượt gửi. Trong lúc chờ, backend từ chối thu tiền mặt hoặc trả bằng số dư. `Pay()` ghi nhận chuyển khoản sau khi nhân viên nhập số tiền khớp hóa đơn và mã giao dịch. `EndTransfer()` mở lại phương thức khác. Đây là quy trình đối soát thủ công qua sao kê. [PaymentsController.cs](backend/Parking.Api/Controllers/Customer/PaymentsController.cs)
- `WalletBalanceAsync()` tính số dư khả dụng bằng **tiền nạp đã duyệt − khoản trả bằng ví − cọc đang giữ hoặc phần cọc đã quyết toán**. `LockSession()` khóa bản ghi lượt gửi khi xử lý đồng thời. Quan hệ một–một giữa `ParkingSession` và `Payment` giới hạn một bản ghi thanh toán cho mỗi lượt. Khóa của `BankReceipts` ngăn dùng lại mã ngân hàng đã ghi nhận cho cả nạp ví và phí gửi xe. [WalletQueries.cs](backend/Parking.Api/Data/Queries/WalletQueries.cs) · [ParkingDbContext.cs](backend/Parking.Api/Data/ParkingDbContext.cs)

### Bản đồ và mô hình 3D

`CityLotMap` hiển thị điểm bãi trên bản đồ thành phố. `ParkingPlan` vẽ ô đỗ 2D. `SpotScene` và `ParkingWorld.js` tạo cảnh 3D. `BookingPreview` nhận danh sách ô và mã ô đang chọn để hiển thị đúng vị trí trong luồng đặt chỗ hoặc tìm xe. Dữ liệu trạng thái ô lấy từ `ParkingSpotsController.Map()`. [CityLotMap.jsx](frontend/src/components/CityLotMap.jsx) · [BookingPreview.jsx](frontend/src/components/BookingPreview.jsx) · [ParkingPlan.jsx](frontend/src/components/ParkingPlan.jsx) · [SpotScene.jsx](frontend/src/components/SpotScene.jsx) · [ParkingWorld.js](frontend/src/components/ParkingWorld.js)

### Học máy dự báo nhu cầu

1. `ParkingForecasts.ReadHistory()` xét tối đa 35 ngày vận hành và loại các lượt gửi mô phỏng. Mô hình dùng lịch sử vận hành khi có ít nhất 14 ngày dữ liệu và 20 lượt đã kết thúc trong phạm vi đang xét. Khi thiếu dữ liệu, `OccupancyDataset.Samples()` đọc CSV cho các bãi có mẫu. Nếu cũng thiếu mẫu CSV, API báo chưa đủ dữ liệu. [ParkingForecasts.cs](backend/Parking.Api/Services/ParkingForecasts.cs) · [da-nang-occupancy.csv](backend/Parking.Api/Data/Training/da-nang-occupancy.csv)
2. `OccupancyModel.Predict()` gọi `PredictNeighbors()` để lấy tối đa 10 quan sát gần nhất theo giờ, thứ trong tuần và ngày thường/cuối tuần. Trung bình có trọng số cho ra số ô dự kiến có xe. Kết quả nằm trong khoảng từ 0 đến sức chứa. [OccupancyModel.cs](backend/Parking.Api/Services/OccupancyModel.cs)
3. `ForecastObservationWorker.Capture()` lưu quan sát để đánh giá thêm mô hình KNN có ngữ cảnh. `WithContext()` có thể dùng mức lấp đầy hiện tại, lịch đã xác nhận và khoảng cách tới giờ dự báo. Mô hình này được chọn khi đủ dữ liệu và sai số trên tập kiểm tra phù hợp hơn hoặc bằng mô hình theo lịch. [ForecastObservationWorker.cs](backend/Parking.Api/Services/ForecastObservationWorker.cs) · [ParkingForecasts.cs](backend/Parking.Api/Services/ParkingForecasts.cs)
4. Màn **chi tiết bãi** dùng `ForecastPanel` và `ForecastController.Get()` để xem **12 giờ, 7 ngày hoặc 4 tuần**. Màn **vận hành** xem **12 giờ tới** và số ô đã có lịch. Sai số MAE là số ô sai lệch tuyệt đối trung bình. Số chỗ dự báo dùng để tham khảo. Số ô có thể đặt dựa trên trạng thái ô và lịch giữ chỗ ở thời điểm kiểm tra. [ForecastPanel.jsx](frontend/src/components/ForecastPanel.jsx) · [ForecastController.cs](backend/Parking.Api/Controllers/Shared/ForecastController.cs)

### Trợ lý Gemini

`ParkingAssistant.send()` gửi hội thoại tới `POST /api/assistant/messages`. `GeminiIntentClient.Interpret()` nhận diện ý định. `AssistantController.Send()` chọn hàm nghiệp vụ và truy vấn theo quyền của phiên hiện tại. Ví dụ, `FindParking()` gợi ý chỗ, `Parked()` tìm xe của khách, `Arrivals()` lấy lịch cho người vận hành và `Revenue()` trả thông tin doanh thu cho Admin. Khi người dùng chấp nhận đề xuất đặt hoặc gia hạn, `confirm()` gọi cùng API với biểu mẫu React. API vẫn kiểm tra chỗ, phí và quyền trước khi ghi dữ liệu. [ParkingAssistant.jsx](frontend/src/components/ParkingAssistant.jsx) · [GeminiIntentClient.cs](backend/Parking.Api/Services/GeminiIntentClient.cs) · [AssistantController.cs](backend/Parking.Api/Controllers/Customer/AssistantController.cs)

## 7. Quan hệ dữ liệu và thứ tự đọc khi bảo vệ

| Quan hệ | Ý nghĩa |
| --- | --- |
| `AspNetUsers` → `AccountProfiles`, `Vehicles` | Hồ sơ và các xe thuộc tài khoản đăng nhập. |
| `ParkingLots` → `ParkingSpots` | Mỗi bãi có các ô. Mã ô duy nhất trong từng bãi. |
| `AspNetUsers` ↔ `ParkingLots` qua `StaffParkingLots` | Một nhân viên có thể được giao nhiều bãi và một bãi có thể có nhiều nhân viên. |
| `Reservation` → `ParkingSession` → `Payment` | Lịch đặt, lượt xe thực tế và thanh toán là ba bản ghi nghiệp vụ. Xe đến trực tiếp có thể có lượt gửi mà không có lịch đặt. |
| `ParkingSession` → `ParkingExtensions` | Một lượt gửi có thể có nhiều lần gia hạn. Tại mỗi thời điểm chỉ có tối đa một yêu cầu gia hạn đang chờ cho lượt đó. |
| `WalletTopUps`, `Payments`, `Reservations` → số dư khả dụng | Số dư được tính từ các giao dịch và cọc qua `WalletBalanceAsync()`. |

Khi trình bày, mở `Router.jsx` để giới thiệu ba vai trò. Sau đó đi theo một luồng xuyên suốt: `ReservationsController.Create()` giữ ô và cọc, `ParkingSessionsController.CheckIn()` ghi xe vào, `SaveCheckout()` chốt phí, `PaymentsController.Pay()` ghi nhận khoản thu và `DashboardController.Revenue()` đưa số liệu lên biểu đồ. Cuối cùng mở `OccupancyModel.PredictNeighbors()` nếu cần giải thích phần học máy.
