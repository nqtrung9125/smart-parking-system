import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import Home from './App'
import { Layout, RequireAuth } from './components/Layout'
import AuthPage from './views/shared/AuthPage'
import LotDetailPage from './views/shared/LotDetailPage'
import VehiclesPage from './views/customer/VehiclesPage'
import ReservationsPage from './views/customer/ReservationsPage'
import ReservationReviewPage from './views/staff/ReservationReviewPage'
import HistoryPage from './views/customer/HistoryPage'
import { StaffCheckInPage, StaffCheckOutPage } from './views/staff/StaffPages'
import { AdminDashboardPage, AdminManagePage } from './views/admin/AdminPages'
import SecurityPage from './views/shared/SecurityPage'
import AccountPage from './views/shared/AccountPage'
import ParkedVehiclesPage from './views/customer/ParkedVehiclesPage'
import CustomerDashboardPage from './views/customer/CustomerDashboardPage'
import CustomerPaymentsPage from './views/customer/CustomerPaymentsPage'
import WalletPage from './views/customer/WalletPage'
import WalletReviewPage from './views/admin/WalletReviewPage'
import RevenuePage from './views/staff/RevenuePage'
import ParkingSearchPage from './views/shared/ParkingSearchPage'
import ForecastOperationsPage from './views/staff/ForecastOperationsPage'
import PortalLayout from './components/PortalLayout'
import { useAuth } from './auth/useAuth'
import ParkingAssistant from './components/ParkingAssistant'

export default function AppRouter() {
  const { pathname, hash } = useLocation()
  const { ready } = useAuth()
  useEffect(() => {
    if (!ready) return
    const anchor = hash && document.getElementById(hash.slice(1))
    if (anchor) anchor.scrollIntoView({ behavior: 'instant' })
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, ready])

  return <><Routes>
    {/* Nhóm công khai / dùng chung */}
    <Route element={<Layout matchPortal />}>
      <Route path="/" element={<Home />} />
      <Route path="/lots/:id" element={<LotDetailPage />} />
      <Route path="/parking-search" element={<ParkingSearchPage />} />
    </Route>
    {/* Đăng nhập / Đăng ký */}
    <Route element={<Layout />}>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage key="register" register />} />
    </Route>
    {/* Tài khoản đã đăng nhập & khu vực Khách hàng (Customer) */}
    <Route element={<RequireAuth />}>
      <Route element={<PortalLayout />}>
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/account" element={<AccountPage />} />
      </Route>
      <Route element={<PortalLayout area="customer" />}>
        <Route path="/my-parking" element={<CustomerDashboardPage />} />
        <Route path="/vehicles" element={<VehiclesPage />} />
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/parked" element={<ParkedVehiclesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/payments" element={<CustomerPaymentsPage />} />
        <Route path="/wallet" element={<WalletPage />} />
      </Route>
    </Route>
    {/* Khu vực Nhân viên vận hành (Staff & Admin) */}
    <Route element={<RequireAuth roles={['Admin', 'Staff']} />}>
      <Route element={<PortalLayout area="staff" />}>
        <Route path="/staff/check-in" element={<StaffCheckInPage />} />
        <Route path="/staff/check-out" element={<StaffCheckOutPage />} />
        <Route path="/staff/reservations" element={<ReservationReviewPage />} />
        <Route path="/staff/revenue" element={<RevenuePage />} />
        <Route path="/staff/forecast" element={<ForecastOperationsPage />} />
      </Route>
    </Route>
    {/* Khu vực Quản trị viên (Admin) */}
    <Route element={<RequireAuth roles={['Admin']} />}>
      <Route element={<PortalLayout area="admin" />}>
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/manage" element={<AdminManagePage />} />
        <Route path="/admin/reservations" element={<ReservationReviewPage />} />
        <Route path="/admin/wallet" element={<WalletReviewPage />} />
        <Route path="/admin/revenue" element={<RevenuePage />} />
        <Route path="/admin/forecast" element={<ForecastOperationsPage admin />} />
      </Route>
    </Route>
    <Route element={<Layout matchPortal />}>
      <Route path="*" element={<main className="page-wrap"><section className="panel"><h1>Không tìm thấy trang</h1><a className="button main-button" href="/">Về trang chủ</a></section></main>} />
    </Route>
  </Routes><ParkingAssistant /></>
}
