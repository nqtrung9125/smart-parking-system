import { Link, NavLink, useLocation } from 'react-router'
import { useRef } from 'react'
import Icon from './Icon'
import NavDisclosure from './NavDisclosure'
import AccountLink from './AccountLink'
import { AssistantMenuButton } from './ParkingAssistant'
import { ThemeToggle } from './ThemeToggle'
import { useAuth } from '../auth/useAuth'
import { portalFor, portalPaths } from '../lib/portal'
import './site-chrome.css'

export function Brand({ showCity = false }) {
  return <Link className="parking-brand" to="/" aria-label="Smart Parking, trang chủ">
    <span className="parking-mark">P</span>
    <span className="brand-wordmark">Smart<span>Parking</span></span>
    {showCity && <small className="brand-city">Đà Nẵng</small>}
  </Link>
}

export function SiteHeader() {
  const { user } = useAuth()
  const location = useLocation()
  const area = portalFor(user)
  const home = location.pathname === '/'
  const directory = (home && location.hash !== '#guide') || location.pathname.startsWith('/lots/')
  const guideActive = home && location.hash === '#guide'
  const navigation = <>
    <Link to="/#lots" aria-current={directory ? 'location' : undefined}><Icon name="map" size={16} />Danh sách bãi</Link>
    <NavLink to="/parking-search"><Icon name="search" size={16} />Tìm theo giờ đến</NavLink>
    {area === 'customer' && <NavLink to="/reservations"><Icon name="clock" size={16} />Đặt chỗ</NavLink>}
    {area === 'customer' && <Link to="/#guide" aria-current={guideActive ? 'location' : undefined}><Icon name="guide" size={16} />Cách đặt chỗ</Link>}
    {user && <NavLink to={portalPaths[area]}><Icon name="grid" size={16} />{area === 'admin' ? 'Quản trị' : area === 'staff' ? 'Ca trực' : 'Gửi xe cá nhân'}</NavLink>}
  </>
  return <header className="site-top" id="site-top">
    <a className="skip-link" href="#main-content">Bỏ qua tới nội dung chính</a>
    <div className="site-shell">
      <Brand showCity />
      <nav className="site-nav" aria-label="Điều hướng chính">{navigation}</nav>
      <NavDisclosure className="mobile-menu" label="Mở điều hướng" trigger="☰ Menu">
        <nav aria-label="Điều hướng di động">
          {navigation}
          <AssistantMenuButton />
          {!user && <>
            <Link to="/login">Đăng nhập</Link>
            <Link to="/register">Tạo tài khoản</Link>
          </>}
        </nav>
      </NavDisclosure>
      <div className="site-account topbar-actions">
        <ThemeToggle />
        <AssistantMenuButton className="assistant-header-action" />
        {user ? <AccountLink user={user} /> : <>
          <Link className="site-register" to="/register">Đăng ký</Link>
          <Link className="site-login" to="/login">Đăng nhập <span aria-hidden="true">↗</span></Link>
        </>}
      </div>
    </div>
  </header>
}

const footerLinks = {
  customer: [
    ['/', 'Trang chủ & bản đồ bãi'],
    ['/parking-search', 'Tìm bãi theo giờ đến'],
    ['/reservations', 'Đặt chỗ giữ ô'],
    ['/parked', 'Tìm xe đang gửi (2D/3D)'],
    ['/wallet', 'Ví & thanh toán VietQR'],
  ],
  staff: [
    ['/staff/check-in', 'Quầy nhận xe (Check-in)'],
    ['/staff/check-out', 'Trả xe & thu phí'],
    ['/staff/reservations', 'Lịch hẹn & gia hạn'],
    ['/staff/revenue', 'Doanh thu ca trực'],
    ['/staff/forecast', 'Dự báo lưu lượng'],
  ],
  admin: [
    ['/admin', 'Tổng quan vận hành'],
    ['/admin/manage', 'Quản lý bãi & chỗ đỗ'],
    ['/admin/manage?tab=staff', 'Phân công nhân viên'],
    ['/admin/wallet', 'Duyệt nạp số dư'],
    ['/admin/forecast', 'Dự báo nhu cầu'],
  ],
}

const helpSteps = {
  customer: ['Chọn bãi và khung giờ đến để tìm ô phù hợp với xe.', 'Kiểm tra tiền cọc và phí dự kiến trước khi xác nhận.', 'Mở Tìm xe để xem lại vị trí 2D/3D khi lấy xe.'],
  staff: ['Mở Bãi phụ trách để kiểm tra bãi được phân công.', 'Tra lịch đặt hoặc biển số (nhấn phím /) tại quầy nhận xe.', 'Khi trả xe, lọc nhanh QR / tiền mặt và đối soát trước khi hoàn tất.'],
  admin: ['Mở Quản lý bãi để kiểm tra bãi và ô đỗ.', 'Phân công nhân viên theo bãi trước khi giao ca.', 'Mở Doanh thu, Duyệt ví hoặc Dự báo để theo dõi vận hành.'],
}

const depositPolicy = [
  'Tiền cọc giữ chỗ tương đương 1 giờ gửi đầu tiên và được trừ trực tiếp vào tổng phí khi trả xe.',
  'Hủy lịch trước giờ hẹn sẽ được hoàn lại 100% tiền cọc vào ví SmartParking.',
  'Hủy từ giờ hẹn trở đi hoặc không đến trong thời gian giữ chỗ sẽ bị thu khoản cọc.',
  'Hỗ trợ thanh toán qua Ví SmartParking, chuyển khoản VietQR tự đối soát và tiền mặt tại quầy.',
]

export function SiteFooter({ area }) {
  const { user } = useAuth()
  const view = area || portalFor(user)
  const helpDialog = useRef(null)
  const policyDialog = useRef(null)

  function scrollToTop() {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
  }

  return <footer className="site-bottom"><div className="site-shell">
    <div className="site-bottom-main">
      <div className="footer-intro">
        <Brand />
        <p>Nền tảng tìm bãi, xem sơ đồ 2D/3D trực tuyến và đặt chỗ thông minh tại Đà Nẵng.</p>
        <span className="footer-status"><i aria-hidden="true" /> Hoạt động 24/7 · Đà Nẵng</span>
        <div className="footer-badges" aria-label="Phương thức thanh toán">
          <span>VietQR</span>
          <span>Ví SmartParking</span>
          <span>Tiền mặt</span>
        </div>
      </div>

      <nav aria-label="Lối tắt cuối trang">
        <h2>{view === 'admin' ? 'Quản trị' : view === 'staff' ? 'Ca trực' : 'Khám phá'}</h2>
        {footerLinks[view].map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
      </nav>

      <nav aria-label="Tài khoản và hỗ trợ">
        <h2>Tài khoản &amp; Hỗ trợ</h2>
        <button type="button" onClick={() => helpDialog.current.showModal()}>Hướng dẫn sử dụng</button>
        <button type="button" onClick={() => policyDialog.current.showModal()}>Chính sách cọc &amp; hủy</button>
        <AssistantMenuButton />
        {user ? <>
          <Link to="/account">Hồ sơ tài khoản</Link>
          <Link to="/security">Bảo mật 2FA</Link>
        </> : <>
          <Link to="/login">Đăng nhập</Link>
          <Link to="/register">Tạo tài khoản</Link>
        </>}
      </nav>

      <div className="footer-contact">
        <h2>Liên hệ &amp; Khu vực</h2>
        <ul className="footer-contact-list">
          <li><Icon name="pin" size={15} /><span>Hải Châu · Sơn Trà · Thanh Khê · Liên Chiểu · Ngũ Hành Sơn</span></li>
          <li><Icon name="phone" size={15} /><span>Hotline hỗ trợ: 1900 8868 (24/7)</span></li>
          <li><Icon name="mail" size={15} /><span>hotro@smartparking.vn</span></li>
          <li><Icon name="shield" size={15} /><span>Xác thực 2FA &amp; đối soát VietQR</span></li>
        </ul>
      </div>
    </div>

    <div className="site-bottom-meta">
      <p className="footer-copyright">© 2026 SmartParking Đà Nẵng · Hệ thống bãi đỗ xe thông minh</p>
      <button type="button" className="back-to-top" onClick={scrollToTop}>
        <Icon name="chevronUp" size={14} /> Về đầu trang
      </button>
    </div>

    <dialog ref={helpDialog} className="help-dialog" aria-labelledby="help-title">
      <h2 id="help-title">Hướng dẫn {view === 'admin' ? 'quản trị' : view === 'staff' ? 'ca trực' : 'gửi xe'}</h2>
      <ol>{helpSteps[view].map(step => <li key={step}>{step}</li>)}</ol>
      <form method="dialog"><button className="button main-button">Đóng hướng dẫn</button></form>
    </dialog>

    <dialog ref={policyDialog} className="help-dialog" aria-labelledby="policy-title">
      <h2 id="policy-title">Chính sách cọc &amp; hủy đặt chỗ</h2>
      <ol>{depositPolicy.map(item => <li key={item}>{item}</li>)}</ol>
      <form method="dialog"><button className="button main-button">Đã hiểu</button></form>
    </dialog>
  </div></footer>
}
