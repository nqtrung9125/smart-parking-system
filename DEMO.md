# Chạy và demo Smart Parking

Làm các bước trên **máy trung**. Máy này chạy Docker và chương trình. **Máy msi** chỉ cần trình duyệt và Tailscale. Dữ liệu diễn tập nằm trong database `parking_demo`.

## 1. Bật PostgreSQL và chuẩn bị chương trình

Mở **Docker Desktop**. Máy trung cần **PowerShell 7.4 trở lên**, **.NET SDK 10** với ASP.NET Core Runtime **10.0.16 trở lên**, và **Node.js 22.12 trở lên**. Nếu đang chạy backend trong Visual Studio hoặc cửa sổ khác trên cổng **5181**, dừng phiên đó trước.

Mở PowerShell 7 và chạy từ thư mục dự án. Giữ nguyên cửa sổ này cho đến hết mục 2.

```powershell
# Chạy trong thư mục SmartParking vừa giải nén.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$dbEnv = './smart-parking-db/.env'
$containerState = docker ps -a --filter 'name=^/smart-parking-postgres$' --format '{{.State}}'
if (-not (Test-Path -LiteralPath $dbEnv)) {
    if ($containerState) { throw 'Đã có container PostgreSQL. Khôi phục file smart-parking-db/.env đã dùng để tạo container.' }
    @(
        'POSTGRES_DB=parking_db'
        'POSTGRES_USER=parking_app'
        "POSTGRES_PASSWORD=$([guid]::NewGuid().ToString('N'))"
    ) | Set-Content -LiteralPath $dbEnv -Encoding ascii
}

if (-not $containerState) {
    docker compose --env-file $dbEnv -f ./smart-parking-db/compose.yaml up -d --wait
} elseif ($containerState -ne 'running') {
    docker start smart-parking-postgres
}

$db = Get-Content -LiteralPath $dbEnv -Raw | ConvertFrom-StringData
if ($db.POSTGRES_DB -eq 'parking_demo') { throw 'Cần dùng parking_demo riêng với database của dự án.' }

for ($attempt = 0; $attempt -lt 30; $attempt++) {
    $health = docker inspect --format '{{.State.Health.Status}}' smart-parking-postgres
    if ($health -eq 'healthy') { break }
    Start-Sleep -Milliseconds 500
}
if ($health -ne 'healthy') { throw 'PostgreSQL chưa sẵn sàng. Kiểm tra container trong Docker Desktop.' }

$exists = docker exec smart-parking-postgres psql -X -v ON_ERROR_STOP=1 -U $db.POSTGRES_USER -d postgres -tA -c "SELECT 1 FROM pg_database WHERE datname = 'parking_demo'"
if ($exists -ne '1') {
    docker exec smart-parking-postgres createdb -U $db.POSTGRES_USER parking_demo
}

$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__ParkingDb = "Host=127.0.0.1;Port=5433;Database=parking_demo;Username=$($db.POSTGRES_USER);Password=$($db.POSTGRES_PASSWORD)"

dotnet tool restore
dotnet tool run dotnet-ef database update --project ./backend/Parking.Api

npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build -- --mode demo
```

Nếu cài trên máy khác và Docker Compose báo lỗi gắn địa chỉ Tailscale, giữ cấu hình cổng `127.0.0.1:5433:5432` và bỏ dòng ánh xạ có IP riêng của máy trung trong [compose.yaml](smart-parking-db/compose.yaml). Sau đó chạy lại bước bật PostgreSQL.

## 2. Nạp dữ liệu, mở sơ đồ, chạy website

Chạy khối dưới **gần giờ trình bày** để lịch mẫu `43-DEMO-01` còn trong khung nhận xe. Nếu đây là lần tạo tài khoản diễn tập đầu tiên, nhập mật khẩu có chữ hoa, chữ thường, số và ký tự đặc biệt. Các tài khoản đã tồn tại tiếp tục dùng mật khẩu cũ.

```powershell
$credentials = Join-Path $env:LOCALAPPDATA 'SmartParking/demo-accounts.txt'
if (-not (Test-Path -LiteralPath $credentials)) {
    $env:DemoSeed__Password = Read-Host 'Nhap mat khau dien tap neu tao tai khoan lan dau' -MaskInput
}

dotnet run --project ./backend/Parking.Api --no-launch-profile -- --seed-demo-roles
Remove-Item Env:DemoSeed__Password -ErrorAction SilentlyContinue

powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\MO_DATABASE_DEMO.ps1

$env:Demo__WebRoot = (Resolve-Path ./frontend/dist).Path
dotnet run --project ./backend/Parking.Api --no-launch-profile --urls http://127.0.0.1:5181
```

- [Màn xem database](MO_DATABASE_DEMO.ps1) sẽ mở trong trình duyệt. Giữ tab này để chiếu trước.
- Giữ PowerShell mở. Kiểm tra [trang chủ](http://127.0.0.1:5181/) và [API danh sách bãi](http://127.0.0.1:5181/api/parking-lots) trên máy trung. Trang chủ phải mở được và API phải trả danh sách bãi dưới dạng JSON.

## 3. Mở cùng website trên hai máy

1. Bật Tailscale trên **trung** và **msi**. Cả hai máy cần hiện đã kết nối trong cùng tailnet.
2. Mở **PowerShell thứ hai trên trung** rồi chạy hai lệnh bên dưới.

   ```powershell
   $tailscale = Join-Path $env:ProgramFiles 'Tailscale/tailscale.exe'
   & $tailscale serve --bg http://127.0.0.1:5181
   & $tailscale serve status
   ```

3. Sao chép **URL HTTPS** mà Tailscale in ra. Mở **cùng URL đó** ở cả hai máy. Nếu lần đầu Tailscale yêu cầu bật HTTPS, làm theo liên kết hiện trong terminal rồi chạy lại lệnh.
4. Trên msi, đăng nhập tài khoản khách hàng. Trên trung, mở hai hồ sơ trình duyệt riêng cho nhân viên và quản trị viên. Nếu msi không kết nối được, dùng ba hồ sơ trình duyệt trên trung và mở [địa chỉ cục bộ](http://127.0.0.1:5181/).

| Vai trò | Tài khoản |
| --- | --- |
| Khách hàng | `customer.demo@example.test` |
| Nhân viên | `staff.demo@example.test` |
| Quản trị viên | `admin.demo@example.test` |

Trên máy trung, mật khẩu đã lưu trong `%LOCALAPPDATA%\SmartParking\demo-accounts.txt`. Mở file **trước khi chia sẻ màn hình**. Nếu tự cài ở máy khác, dùng mật khẩu đã đặt khi tạo tài khoản.

## 4. Trình tự demo khoảng 10 phút

| Bước | Ai thao tác | Làm gì và cho thầy xem gì |
| --- | --- | --- |
| **1. Mở database** | Trung | Mở tab sơ đồ đã chuẩn bị. Chọn lần lượt **Reservations**, **ParkingSessions**, **Payments** và bấm **Xem dữ liệu**. Cho xem mã lịch đặt, lượt gửi và khoản thu liên kết với nhau. |
| **2. Tìm bãi và xem trước chỗ** | Khách trên msi | Mở **Danh sách bãi**, chọn **Cầu Rồng**, chuyển 2D/3D. Vào **Đặt chỗ**, chọn xe, ô và thời gian để cho xem phí dự kiến cùng số tiền cọc. Có thể dùng lịch mẫu ở bước 4 để tránh chờ một lịch mới tới giờ. |
| **3. Nạp số dư** | Admin trên trung, khách trên msi | Admin mở **Duyệt nạp số dư**, chọn lệnh **50.000 đ** có nội dung `NAP DEMO DOI SOAT`. Nhập đúng số tiền và một mã giao dịch giả lập mới. Khách mở **Số dư** rồi cập nhật để thấy số tiền tăng. Nếu đã duyệt lệnh mẫu, khách tạo yêu cầu nạp mới trước khi diễn tập bước này. |
| **4. Nhận xe và tìm xe** | Staff trên trung, khách trên msi | Staff mở **Nhận xe**, tìm `43-DEMO-01` ở Cầu Rồng và xác nhận xe đã vào. Khách mở **Tìm xe** để thấy vị trí đỗ. Có thể dùng `43-DEMO-03` đang gửi để thử tìm xe và xem phí trả xe. Dùng `43-DEMO-04` để minh họa yêu cầu gia hạn quá giờ. |
| **5. Trả xe và thanh toán** | Khách trên msi, Staff trên trung | Cho xem báo giá xe ra. Để minh họa VietQR nhanh, khách mở hóa đơn `43-DEMO-05` đang chờ đối soát. Staff vào **Trả xe & thu phí**, tìm biển số, bấm **Đối soát VietQR** và nhập số tiền đúng theo hóa đơn cùng một mã giả lập mới. Khách cập nhật và cho xem trạng thái **Đã thanh toán**. |
| **6. Xem doanh thu và dự báo** | Staff và Admin trên trung | Mở **Doanh thu**, chọn bãi và đổi kỳ **ngày / tháng / năm**. Vào **Dự báo bãi xe** để xem 12 giờ tới. Mở **chi tiết bãi** nếu muốn trình bày dự báo theo ngày hoặc tuần. |

Dùng dữ liệu và mã đối soát giả lập trên `parking_demo`. Mỗi giao dịch dùng một mã riêng, ví dụ `DEMO-NAP-001` và `DEMO-THU-001`. Chỉ xem mã QR mẫu khi trình bày.

Nếu đã cài khóa Gemini, có thể kết thúc bằng câu **“Mở ví”** trong **Trợ lý AI**.

## 5. Xử lý nhanh và kết thúc

| Vướng ở đâu | Làm gì |
| --- | --- |
| Cổng **5181** đang bị dùng | Dừng phiên API cũ trong Visual Studio hoặc PowerShell. Chạy lại lệnh mở website ở mục 2. |
| **msi** báo không kết nối được | Kiểm tra Tailscale trên hai máy và lệnh `serve status` trên trung. Thử trang cục bộ trên trung trước. |
| Staff chưa thấy lịch `43-DEMO-01` | Bấm **Cập nhật** ở màn **Nhận xe**. Nếu lịch đã hết hạn, dừng backend bằng **Ctrl+C**, chạy lại lệnh `--seed-demo-roles` trong cửa sổ đã đặt chuỗi kết nối, rồi mở website lại. Nếu xe còn đang trong bãi, có thể chuyển thẳng sang **Tìm xe**. |
| Muốn xem trạng thái mới nhất trong sơ đồ database | Chạy lại `MO_DATABASE_DEMO.ps1` để lấy dữ liệu mới từ Docker. |
| Bản đồ hoặc 3D tải chậm | Chuyển sang **Sơ đồ ô đỗ** hoặc chế độ **2D**. |

Khi xong, nhấn **Ctrl+C** ở cửa sổ backend. Nếu cấu hình Tailscale Serve mặc định được bật riêng cho buổi demo, tắt bằng `& $tailscale serve --https=443 off` trong cửa sổ thứ hai.
