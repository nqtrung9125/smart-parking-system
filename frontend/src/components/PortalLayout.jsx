import { Link, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { portalFor, portalPaths } from '../lib/portal'
import AccountLink from './AccountLink'
import NavDisclosure from './NavDisclosure'
import { Brand, SiteFooter } from './SiteChrome'
import Icon from './Icon'
import { AssistantMenuButton } from './ParkingAssistant'
import { ThemeToggle } from './ThemeToggle'
import './portal.css'

const accountLinks = [
  { to: '/account', label: 'Tài khoản', icon: 'car' },
  { to: '/security', label: 'Bảo mật', icon: 'grid' },
]

const areas = {
  customer: {
    title: 'Gửi xe cá nhân',
    primary: [
      { to: '/my-parking', label: 'Tổng quan', icon: 'grid' },
      { to: '/reservations', label: 'Đặt chỗ', icon: 'pin' },
      { to: '/parking-search', label: 'Tìm bãi theo giờ', icon: 'search' },
      { to: '/parked', label: 'Tìm xe', icon: 'map' },
      { to: '/vehicles', label: 'Xe của tôi', icon: 'car' },
      { to: '/payments', label: 'Thanh toán', icon: 'wallet' },
      { to: '/wallet', label: 'Số dư', icon: 'wallet' },
      { to: '/history', label: 'Lịch sử', icon: 'clock' },
    ],
  },
  staff: {
    title: 'Ca trực bãi xe',
    primary: [
      { to: '/staff/check-in', label: 'Nhận xe', icon: 'car' },
      { to: '/staff/check-out', label: 'Trả xe & thu phí', icon: 'arrow' },
      { to: '/staff/reservations', label: 'Lịch đặt theo bãi', icon: 'clock' },
      { to: '/staff/revenue', label: 'Doanh thu', icon: 'wallet' },
      { to: '/staff/forecast', label: 'Dự báo bãi xe', icon: 'clock' },
    ],
  },
  admin: {
    title: 'Quản trị hệ thống',
    primary: [
      { to: '/admin', label: 'Tổng quan', icon: 'grid' },
      { to: '/admin/manage', label: 'Bãi xe', icon: 'pin' },
      { to: '/admin/manage?tab=spots', label: 'Chỗ đỗ', icon: 'map' },
      { to: '/admin/manage?tab=staff', label: 'Nhân viên', icon: 'car' },
      { to: '/admin/reservations', label: 'Lịch đặt theo bãi', icon: 'clock' },
      { to: '/admin/wallet', label: 'Duyệt nạp số dư', icon: 'wallet' },
      { to: '/admin/revenue', label: 'Doanh thu', icon: 'wallet' },
      { to: '/admin/forecast', label: 'Dự báo bãi xe', icon: 'clock' },
    ],
  },
}

function currentLink(to, { pathname, search }) {
  const [targetPath, targetSearch] = to.split('?')
  if (pathname !== targetPath) return false
  if (pathname !== '/admin/manage') return true
  const requested = new URLSearchParams(search).get('tab')
  const tab = requested === 'spots' || requested === 'staff' ? requested : 'lots'
  return tab === (new URLSearchParams(targetSearch).get('tab') || 'lots')
}

function PortalNav({ links, label, location }) {
  return <nav className="portal-nav" aria-label={label}>
    {links.map(({ to, label: name, icon }) => {
      const active = currentLink(to, location)
      return <Link key={to} to={to} aria-current={active ? 'page' : undefined}>
        <Icon name={icon} size={17} /><span>{name}</span>
      </Link>
    })}
  </nav>
}

const mobileTabs = {
  customer: [
    { to: '/my-parking', label: 'Tổng quan', icon: 'grid' },
    { to: '/reservations', label: 'Đặt chỗ', icon: 'pin' },
    { to: '/parked', label: 'Tìm xe', icon: 'map' },
    { to: '/payments', label: 'Thanh toán', icon: 'wallet' },
  ],
  staff: [
    { to: '/staff/check-in', label: 'Nhận xe', icon: 'car' },
    { to: '/staff/check-out', label: 'Trả xe', icon: 'arrow' },
    { to: '/staff/reservations', label: 'Lịch hẹn', icon: 'clock' },
    { to: '/staff/revenue', label: 'Doanh thu', icon: 'wallet' },
  ],
}

export default function PortalLayout({ area }) {
  const { user } = useAuth()
  const location = useLocation()
  const ownArea = portalFor(user)
  const view = area || ownArea
  const config = areas[view]
  const admin = user.roles.includes('Admin')
  const browsing = location.pathname === '/' || location.pathname.startsWith('/lots/')
  const bottomLinks = mobileTabs[view]
  const matchedNav = [...config.primary, ...accountLinks].find(({ to }) => currentLink(to, location))
  const currentPageLabel = matchedNav?.label ||
    (location.pathname === '/' ? 'Bản đồ & danh sách bãi' :
      location.pathname.startsWith('/lots/') ? 'Chi tiết bãi xe' :
        location.pathname === '/parking-search' ? 'Tìm bãi theo giờ đến' : null)

  return <div className={'workspace-shell portal-shell portal-' + view + (bottomLinks ? ' has-bottom-nav' : '')}>
    <aside className="portal-sidebar" aria-label={config.title}>
      <div className="portal-brand"><Brand /><span>{config.title}</span></div>
      <PortalNav links={config.primary} label={config.title} location={location} />
      {view !== 'customer' && <div className="portal-sidebar-bottom">
        <PortalNav links={accountLinks} label="Thông tin cá nhân" location={location} />
        {admin && view === 'admin' && <Link className="portal-switch" to={portalPaths.staff}>Mở ca trực <Icon name="arrow" size={16} /></Link>}
        {admin && view === 'staff' && <Link className="portal-switch" to={portalPaths.admin}>Về quản trị <Icon name="arrow" size={16} /></Link>}
      </div>}
    </aside>
    <div className="portal-body">
      <header className="portal-topbar" id="site-top">
        <NavDisclosure className="mobile-menu" label="Mở điều hướng" trigger="☰ Menu">
          <Link to="/">Trang chủ</Link><PortalNav links={config.primary} label={config.title} location={location} />
          {admin && <Link to={view === 'staff' ? portalPaths.admin : portalPaths.staff}>{view === 'staff' ? 'Về quản trị' : 'Mở ca trực'}</Link>}
          <AssistantMenuButton />
        </NavDisclosure>
        <div className="portal-top-links">
          <span className={'portal-role-badge role-' + view}>{config.title}</span>
          {currentPageLabel && <>
            <span className="portal-crumb-sep" aria-hidden="true">/</span>
            <span className="portal-page-crumb">{currentPageLabel}</span>
          </>}
          <Link to="/#lots" aria-current={browsing ? 'location' : undefined}>{ownArea === 'staff' ? 'Bãi phụ trách' : 'Danh sách bãi xe'}</Link>
          {view === 'customer' && ownArea !== 'customer' && <Link to={portalPaths[ownArea]}>{areas[ownArea].title}</Link>}
        </div>
        <div className="topbar-actions"><ThemeToggle /><AssistantMenuButton className="assistant-header-action" /><AccountLink user={user} /></div>
      </header>
      <div id="main-content" tabIndex={-1} />
      <Outlet />
      <SiteFooter area={view} />
    </div>
    {bottomLinks && <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh">
      {bottomLinks.map(({ to, label: name, icon }) => {
        const active = currentLink(to, location)
        return <Link key={to} to={to} aria-current={active ? 'page' : undefined}>
          <Icon name={icon} size={19} /><span>{name}</span>
        </Link>
      })}
    </nav>}
  </div>
}
