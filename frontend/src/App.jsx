import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Icon from './components/Icon'
import { parkingTones } from './lib/parkingLayout'
import { spotStatus } from './lib/format'
import ParkingPlan from './components/ParkingPlan'
import { useAuth } from './auth/useAuth'
import { portalFor, portalPaths } from './lib/portal'
import { useResource } from './lib/useResource'
import './App.css'

const CityLotMap = lazy(() => import('./components/CityLotMap'))
const spotFilters = [[0, 'Tất cả'], [2, 'Ô tô'], [1, 'Xe máy']]

const guide = [
  ['01', 'teal', 'search', 'Chọn bãi', 'Tìm theo tên, địa chỉ hoặc loại xe.'],
  ['02', 'sky', 'map', 'Xem sơ đồ', 'Kiểm tra trạng thái từng vị trí đỗ trước khi đến.'],
  ['03', 'amber', 'clock', 'Đặt chỗ', 'Chọn xe, vị trí và khung giờ bạn dự kiến gửi.'],
]

const operatorLinks = {
  admin: 'Quản trị hệ thống',
  staff: 'Mở ca trực',
}

function HomeHero({ operation, area, lots, busy, error, retry }) {
  const navigate = useNavigate()
  const [selection, setSelection] = useState('')
  const [mode, setMode] = useState('city')
  const [quickLot, setQuickLot] = useState('')
  const [quickType, setQuickType] = useState(2)
  const [quickHours, setQuickHours] = useState(2)
  const catalogue = useResource('/api/parking-search/destinations')
  const locations = useMemo(() => lots.flatMap((item) => {
    const point = catalogue.data?.find((entry) => entry.lotName === item.name && entry.address === item.address)
    return point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
      ? [{ ...item, latitude: point.latitude, longitude: point.longitude }] : []
  }), [lots, catalogue.data])
  const lot = lots.find((item) => String(item.id) === selection) || locations[0] || lots[0]
  const hasCoordinates = locations.some((item) => item.id === lot?.id)
  const city = mode === 'city' && hasCoordinates
  const map = useResource(lot ? '/api/parking-spots/map?parkingLotId=' + lot.id : null, undefined, { refreshInterval: 30000 })
  const vacant = map.data?.filter((spot) => spot.status === 'Available').length

  function submitQuickSearch(event) {
    event.preventDefault()
    const startMs = Date.now() + 10 * 60000
    const endMs = startMs + quickHours * 3600000
    const query = new URLSearchParams({
      type: String(quickType),
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
    })
    if (quickLot) {
      query.set('lot', quickLot)
      navigate('/reservations?' + query.toString())
    } else {
      navigate('/parking-search?' + query.toString())
    }
  }

  return <section className="landing-hero" aria-labelledby="hero-title">
    <div className="hero-copy">
      <span className="city-label"><Icon name="pin" size={16} /> Đà Nẵng</span>
      <h1 id="hero-title">{operation ? (area === 'staff' ? 'Theo dõi bãi phụ trách' : 'Theo dõi các bãi xe') : 'Tìm chỗ đỗ tại Đà Nẵng'}</h1>
      <p>{operation ? 'Tra cứu bãi, kiểm tra sơ đồ và trạng thái các ô đỗ.' : 'Tìm bãi theo địa chỉ, xem chỗ trống trên sơ đồ và đặt trước khi đến.'}</p>
      {!operation ? <form className="hero-quick-search" onSubmit={submitQuickSearch} aria-label="Tìm nhanh chỗ đỗ">
        <div className="hero-quick-row">
          <select className="hero-quick-select" aria-label="Chọn bãi xe" value={quickLot} onChange={(event) => setQuickLot(event.target.value)}>
            <option value="">Tất cả bãi Đà Nẵng</option>
            {lots.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <button type="submit" className="hero-quick-submit">Tìm chỗ ngay →</button>
        </div>
        <div className="hero-quick-row">
          <div className="hero-pill-group" role="group" aria-label="Loại xe">
            {[[1, 'Xe máy'], [2, 'Ô tô']].map(([value, label]) => (
              <button key={value} type="button" aria-pressed={quickType === value} onClick={() => setQuickType(value)}>{label}</button>
            ))}
          </div>
          <div className="hero-pill-group" role="group" aria-label="Thời lượng gửi">
            {[1, 2, 4].map((hours) => (
              <button key={hours} type="button" aria-pressed={quickHours === hours} onClick={() => setQuickHours(hours)}>{hours} giờ</button>
            ))}
          </div>
        </div>
      </form> : <div className="hero-buttons">
        <Link className="landing-button hero-primary" to={portalPaths[area]}>{operation} <Icon name="arrow" size={18} /></Link>
        <Link className="landing-button hero-secondary" to="/#lots">Xem danh sách bãi</Link>
      </div>}
    </div>
    <section className="live-plan" aria-label="Sơ đồ bãi xe">
      <div className="live-plan-head">
        <label htmlFor="home-lot">Chọn bãi xe</label>
        {vacant != null && <span className="live-dot-badge" aria-live="polite">{vacant} chỗ trống</span>}
        {!!lots.length && <select id="home-lot" value={lot.id} onChange={(event) => setSelection(event.target.value)}>
          {lots.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
      </div>
      {!!locations.length && <div className="city-modes" role="group" aria-label="Loại bản đồ">
        <button type="button" aria-pressed={city} disabled={!hasCoordinates} onClick={() => setMode('city')}>Bản đồ thành phố</button>
        <button type="button" aria-pressed={!city} onClick={() => setMode('plan')}>Sơ đồ ô đỗ</button>
      </div>}
      {city ? <Suspense fallback={<div className="live-surface">Đang mở bản đồ…</div>}>
        <CityLotMap locations={locations} selectedId={lot.id} onChoose={setSelection} />
      </Suspense> : <div className="live-surface">
        {busy || map.loading ? <p role="status">Đang tải sơ đồ…</p> : error || map.error ?
          <div role="status">Chưa tải được sơ đồ. <button type="button" onClick={error ? retry : map.refresh}>Thử lại</button></div> :
          map.data?.length ? <div className="map-key-layout"><ParkingPlan spots={map.data} />
            <dl className="map-key" aria-label="Tình trạng ô đỗ">
              {Object.entries(parkingTones).map(([status, color]) => <div key={status}><dt><i style={{background: color}} />{spotStatus[status]}</dt><dd>{map.data.filter((spot) => spot.status === status).length}</dd></div>)}
            </dl></div> : <p>{lot ? 'Bãi chưa có ô đỗ.' : 'Chưa có bãi để hiển thị.'}</p>}
      </div>}
      {city && <small className="city-note">Vị trí bãi trên bản đồ mang tính gần đúng.</small>}
      {lot && catalogue.data && !hasCoordinates && <small className="city-note">Bãi này chưa có tọa độ. Bạn có thể mở chỉ đường theo địa chỉ trong danh sách bãi.</small>}
      {lot && <div className="live-plan-foot"><span>{vacant != null ? vacant + ' ô trống hiện tại' : lot.name}</span><Link to={'/lots/' + lot.id}>Mở sơ đồ ↗</Link></div>}
    </section>
  </section>
}

function LotCard({ lot, activeCount, vacantCount, carCount, motoCount, tone, operation }) {
  const pct = activeCount ? Math.round((vacantCount / activeCount) * 100) : 0
  return <article className={'directory-card tone-' + tone}>
    <div className="directory-card-top">
      <div className="lot-vehicle-tags">
        {carCount > 0 && <span className="vtag vtag-car">Ô tô</span>}
        {motoCount > 0 && <span className="vtag vtag-moto">Xe máy</span>}
        {!carCount && !motoCount && <span className="metric-icon"><Icon name="car" /></span>}
      </div>
      <span className={'directory-chip status-' + tone}>
        <i className="status-dot" aria-hidden="true" />
        {activeCount ? `Trống ${vacantCount}/${activeCount} ô` : 'Chưa có ô'}
      </span>
    </div>
    <h3>{lot.name}</h3>
    <p><Icon name="pin" size={16} /> {lot.address}</p>
    <div className="lot-capacity">
      <div className="lot-capacity-meta">
        <span>{!activeCount ? 'Chưa mở ô đỗ' : vacantCount === 0 ? 'Đã kín chỗ' : `Còn trống ${pct}%`}</span>
        <span>{activeCount} ô hoạt động</span>
      </div>
      <div className="lot-capacity-track" aria-hidden="true">
        <span className={'lot-capacity-fill fill-' + tone} style={{ width: `${activeCount ? pct : 0}%` }} />
      </div>
    </div>
    <div className="lot-actions">
      <a className="lot-dir-link" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent([lot.name, lot.address].filter(Boolean).join(', '))} target="_blank" rel="noreferrer" aria-label={'Chỉ đường đến ' + lot.name}>Chỉ đường ↗</a>
      {operation ? <Link className="lot-map-cta" to={'/lots/' + lot.id} aria-label={'Xem sơ đồ ' + lot.name}>Xem sơ đồ <Icon name="arrow" size={16} /></Link> :
        <div className="lot-cta-group">
          <Link className="lot-map-secondary" to={'/lots/' + lot.id} aria-label={'Xem sơ đồ ' + lot.name}>Sơ đồ</Link>
          <Link className="lot-book-cta" to={'/reservations?lot=' + lot.id} aria-label={'Đặt chỗ tại ' + lot.name}>Đặt chỗ <Icon name="arrow" size={14} /></Link>
        </div>}
    </div>
  </article>
}

export default function App() {
  const { user, token } = useAuth()
  const area = portalFor(user)
  const operation = operatorLinks[area]
  const staff = area === 'staff'
  const lots = useResource(staff ? '/api/parking-lots/assigned' : '/api/parking-lots', staff ? token : undefined)
  const spots = useResource(staff ? '/api/parking-spots/operational' : '/api/parking-spots', staff ? token : undefined)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(0)
  const [onlyVacant, setOnlyVacant] = useState(false)
  const lotRows = lots.data || []
  const allSpots = spots.data || []
  const activeSpotsByLot = new Map()
  let activeCount = 0

  for (const spot of allSpots) {
    if (!spot.isActive) continue
    const active = activeSpotsByLot.get(spot.parkingLotId) || []
    active.push(spot)
    activeSpotsByLot.set(spot.parkingLotId, active)
    activeCount += 1
  }

  const term = query.trim().toLocaleLowerCase('vi')
  const results = lotRows.filter((lot) =>
    [lot.name, lot.address].some((value) => value.toLocaleLowerCase('vi').includes(term)) &&
    (!filter || activeSpotsByLot.get(lot.id)?.some((spot) => spot.type === filter)) &&
    (!onlyVacant || (activeSpotsByLot.get(lot.id)?.some((spot) => !spot.isOccupied) ?? false)))
  const error = lots.error || spots.error
  const busy = lots.loading || spots.loading
  const metrics = [
    ['sky', 'pin', lotRows.length, 'Bãi xe'],
    ['amber', 'grid', allSpots.length, 'Ô đỗ'],
    ['emerald', 'car', activeCount, 'Ô đang hoạt động'],
  ]

  function refreshDirectory() {
    lots.refresh()
    spots.refresh()
  }

  return <main className="page-wrap home-page">
    <HomeHero operation={operation} area={area} lots={lotRows} busy={lots.loading} error={lots.error} retry={lots.refresh} />
    <dl className="landing-metrics" aria-label="Tổng quan hệ thống">
      {metrics.map(([tone, icon, value, label]) => <div key={label} className={'metric-card metric-' + tone}>
        <span className="metric-icon"><Icon name={icon} size={18} /></span>
        <dt>{label}</dt>
        <dd>{busy || error ? '—' : value}</dd>
      </div>)}
    </dl>

    <section className="directory" id="lots" aria-labelledby="directory-title">
      <div className="directory-heading">
        <div>
          <h2 id="directory-title">{staff ? 'Bãi được phân công' : 'Danh sách bãi xe'}</h2>
          <p>Chọn một bãi để xem sơ đồ và tình trạng chỗ đỗ.</p>
        </div>
        <button className="landing-button refresh-light" type="button" disabled={busy} onClick={refreshDirectory}><Icon name="refresh" size={17} /> Cập nhật</button>
      </div>
      <div className="directory-tools">
        <label className="directory-search">
          <Icon name="search" size={19} />
          <span className="sr-only">Tìm theo tên hoặc địa chỉ</span>
          <input placeholder="Tìm theo tên hoặc địa chỉ…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="directory-filters" role="group" aria-label="Loại xe">
          {spotFilters.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <button type="button" className="vacant-toggle" aria-pressed={onlyVacant} onClick={() => setOnlyVacant((value) => !value)}>
          <i className="status-dot" aria-hidden="true" />Chỉ xem bãi còn trống
        </button>
        {!busy && !error && <span className="directory-count" aria-live="polite">Hiển thị {results.length}/{lotRows.length} bãi</span>}
      </div>
      {busy && <div className="directory-state" role="status">Đang tải bãi xe…</div>}
      {!busy && error && <div className="directory-state" role="status">Chưa tải được danh sách bãi. Hãy thử cập nhật lại.</div>}
      {!busy && !error && (results.length ? <div className="directory-cards">
        {results.map((lot) => {
          const lotSpots = activeSpotsByLot.get(lot.id) || []
          const lotActive = lotSpots.length
          const vacantCount = lotSpots.filter((spot) => !spot.isOccupied).length
          const carCount = lotSpots.filter((spot) => spot.type === 2).length
          const motoCount = lotSpots.filter((spot) => spot.type === 1).length
          const tone = lotActive === 0 || vacantCount === 0 ? 'bad' : (vacantCount <= 3 || vacantCount / lotActive < 0.5) ? 'warn' : 'ok'
          return <LotCard key={lot.id} lot={lot} activeCount={lotActive} vacantCount={vacantCount} carCount={carCount} motoCount={motoCount} tone={tone} operation={Boolean(operation)} />
        })}
      </div> : <div className="directory-state" role="status">{lotRows.length ? 'Không tìm thấy bãi xe phù hợp.' : staff ? 'Tài khoản chưa được phân công bãi.' : 'Chưa có bãi xe nào.'}</div>)}
    </section>

    {!operation && <section className="landing-guide" id="guide" aria-labelledby="guide-title">
      <div className="guide-header">
        <span className="guide-kicker">3 bước nhanh</span>
        <h2 id="guide-title">Cách đặt chỗ</h2>
      </div>
      <ol className="guide-steps">
        {guide.map(([num, tone, icon, title, body]) => <li key={title} className={'guide-step step-' + tone}>
          <div className="step-head">
            <span className="metric-icon"><Icon name={icon} size={18} /></span>
            <span className="step-num" aria-hidden="true">{num}</span>
          </div>
          <h3>{title}</h3>
          <p>{body}</p>
        </li>)}
      </ol>
    </section>}
  </main>
}
