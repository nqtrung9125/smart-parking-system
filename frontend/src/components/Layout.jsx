import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { portalFor, portalPaths } from '../lib/portal'
import { SiteHeader, SiteFooter } from './SiteChrome'
import PortalLayout from './PortalLayout'
import '../workspace.css'

export function Layout({ matchPortal = false }) {
  const { user, ready } = useAuth()
  if (matchPortal && !ready) return <main className="page-wrap" role="status">Đang kiểm tra phiên đăng nhập…</main>
  if (matchPortal && user) return <PortalLayout />
  return <div className="workspace-shell public-shell">
    <SiteHeader />
    <div id="main-content" tabIndex={-1} />
    <Outlet />
    <SiteFooter />
  </div>
}

export function RequireAuth({ roles, children }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <div className="page-wrap"><p>Đang kiểm tra phiên đăng nhập…</p></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.some((role) => user.roles.includes(role))) {
    return <main className="page-wrap"><section className="panel">
      <h1>Không có quyền truy cập</h1>
      <p>Tài khoản hiện tại không có quyền mở trang này.</p>
      <Link className="button main-button" to={portalPaths[portalFor(user)]}>Về khu vực của tôi</Link>
    </section></main>
  }
  return children || <Outlet />
}
