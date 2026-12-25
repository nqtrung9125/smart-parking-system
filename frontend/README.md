# Smart Parking frontend

Giao diện React + Vite (tầng **View** trong mô hình MVC) của dự án Smart Parking. Chạy từ thư mục này:

```powershell
npm ci
npm run dev
```

Mở `http://localhost:5173`. API ASP.NET Core cần chạy tại `http://localhost:5181`. Nếu dùng cổng khác, tạo `frontend/.env` với `VITE_API_BASE_URL=http://localhost:PORT`; file `.env` không được commit. Chạy `npm run lint` và `npm run build` trước khi đưa thay đổi lên GitHub.

## Cấu trúc `src/views/` theo Role

- `views/admin/`: Màn hình quản trị viên (`AdminPages`, `WalletReviewPage`).
- `views/staff/`: Màn hình vận hành bãi cho nhân viên & quản trị viên (`StaffPages`, `ReservationReviewPage`, `RevenuePage`, `ForecastOperationsPage`).
- `views/customer/`: Màn hình khách hàng (`CustomerDashboardPage`, `VehiclesPage`, `ReservationsPage`, `ParkedVehiclesPage`, `HistoryPage`, `CustomerPaymentsPage`, `WalletPage`).
- `views/shared/`: Màn hình công khai và tài khoản dùng chung (`AuthPage`, `AccountPage`, `SecurityPage`, `LotDetailPage`, `ParkingSearchPage`).

## Hệ thống thiết kế & UI

Xem đặc tả đầy đủ trong [DESIGN.md](../DESIGN.md). Các mô-đun giao diện chính:

- `src/tokens.css`: token màu `light-dark()`, typography (`Be Vietnam Pro` & `JetBrains Mono`), dark mode cho Leaflet, sticky summary, skeleton, dialog, toast và mobile bottom bar.
- `src/lib/theme.js` & `src/components/ThemeToggle.jsx`: bật/tắt 2 trạng thái trên header và bộ chọn 3 trạng thái (`Theo hệ thống`, `Sáng`, `Tối`) trong `AccountPage`.
- `src/lib/useNow.js`: cập nhật thời gian thực cho lọc lịch đặt và thanh đếm ngược giờ gửi.
- `src/components/FeedbackProvider.jsx`: hộp thoại xác nhận `<dialog>` bản địa (`useConfirm`) và thông báo toast `popover="manual"` (`useToast`), thay thế hoàn toàn `window.confirm`.
