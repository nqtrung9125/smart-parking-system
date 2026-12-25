// View [Shared]: Tìm kiếm bãi xe trống gần điểm đến theo giờ dự kiến.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { Field, Empty, Loading, Notice, PageHeader } from '../../components/Ui'
import Icon from '../../components/Icon'
import { useResource } from '../../lib/useResource'
import { bookingInputTime, hourMs, maxDuration } from '../../lib/bookingTime'
import { dateTime, money, vehicleType } from '../../lib/format'
import './parking-search.css'

const kilometers = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const searchDurations = [[1, '1 giờ'], [2, '2 giờ'], [3, '3 giờ'], [4, '4 giờ'], [8, '8 giờ']]
const sortOptions = [
  ['recommended', 'Đề xuất'],
  ['distance', 'Gần nhất'],
  ['spots', 'Nhiều chỗ trống'],
  ['fee', 'Phí thấp nhất'],
]

function parseInitialState(searchParams) {
  const paramDest = searchParams.get('destination') || 'cau-rong'
  const paramType = searchParams.get('type')
  const type = paramType === '1' || paramType === '2' ? paramType : '2'
  const startMsRaw = searchParams.get('startUtc') ? Date.parse(searchParams.get('startUtc')) : NaN
  const endMsRaw = searchParams.get('endUtc') ? Date.parse(searchParams.get('endUtc')) : NaN
  const now = Date.now()
  const hasValidRange = Number.isFinite(startMsRaw) && Number.isFinite(endMsRaw) &&
    startMsRaw > now && startMsRaw <= now + maxDuration && endMsRaw > startMsRaw && endMsRaw - startMsRaw <= maxDuration
  const startMs = hasValidRange ? startMsRaw : now + 2 * hourMs
  const endMs = hasValidRange ? endMsRaw : now + 5 * hourMs
  const shouldAutoSearch = Boolean(searchParams.get('destination') || searchParams.get('type') || searchParams.get('startUtc'))
  const submitted = shouldAutoSearch && hasValidRange ? {
    path: '/api/parking-search?' + new URLSearchParams({
      destination: paramDest,
      type,
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
    }),
    destinationKey: paramDest,
  } : null
  return {
    destination: paramDest,
    type,
    start: bookingInputTime(startMs),
    end: bookingInputTime(endMs),
    submitted,
  }
}

function SearchResults({ result, destination }) {
  const { startUtc, endUtc, type, lots } = result
  const [sortBy, setSortBy] = useState('recommended')
  const [onlyBookable, setOnlyBookable] = useState(false)
  const bestLotId = lots.find((lot) => lot.bookable > 0)?.lotId
  const filteredLots = onlyBookable ? lots.filter((lot) => lot.bookable > 0) : lots
  const displayedLots = [...filteredLots].sort((a, b) => {
    if (sortBy === 'distance') return a.distanceKm - b.distanceKm
    if (sortBy === 'spots') return b.bookable - a.bookable || a.distanceKm - b.distanceKm
    if (sortBy === 'fee') return a.estimatedFee - b.estimatedFee || a.distanceKm - b.distanceKm
    return 0
  })

  return <section className="arrival-results" aria-labelledby="arrival-results-title">
    <div className="panel-head">
      <div>
        <h2 id="arrival-results-title">Bãi xe gần {destination}</h2>
        <p>{vehicleType(type)} · Đến {dateTime(startUtc)} · Lấy xe {dateTime(endUtc)}</p>
      </div>
      <span className="arrival-result-count">{onlyBookable ? `${displayedLots.length}/${lots.length} bãi` : `${lots.length} bãi phù hợp`}</span>
    </div>
    {lots.length > 0 && <div className="arrival-toolbar">
      <div className="arrival-chip-group" role="group" aria-label="Sắp xếp bãi xe">
        {sortOptions.map(([key, label]) => <button key={key} type="button" className="arrival-chip"
          aria-pressed={sortBy === key} onClick={() => setSortBy(key)}>{label}</button>)}
      </div>
      <button type="button" className="arrival-chip arrival-bookable-toggle" aria-pressed={onlyBookable}
        onClick={() => setOnlyBookable((value) => !value)}>Chỉ hiện bãi còn ô đặt được</button>
    </div>}
    {lots.length === 0 ? <Empty>Chưa có bãi trong danh mục Đà Nẵng hỗ trợ loại xe này.</Empty> :
      displayedLots.length === 0 ? <Empty action={<button type="button" className="button light-button" onClick={() => setOnlyBookable(false)}>Hiện lại tất cả bãi</button>}>
        Không có bãi nào còn ô đặt trước trong khung giờ này.
      </Empty> :
      <div className="arrival-results-grid">
        {displayedLots.map((lot) => {
          const tone = lot.bookable === 0 ? 'bad' : lot.bookable <= 3 ? 'warn' : 'ok'
          return <article key={lot.lotId} className={'panel arrival-card tone-' + tone}>
            <div className="arrival-card-top">
              <div className="arrival-top-left">
                <span className="arrival-place"><Icon name="pin" size={13} />{lot.distanceKm < 0.05 ? 'Tại điểm đến' : kilometers.format(lot.distanceKm) + ' km'}</span>
                {lot.lotId === bestLotId && <span className="arrival-best-badge">★ Gần nhất</span>}
              </div>
              <span className={'arrival-status-chip status-' + tone}>
                <i className="status-dot" aria-hidden="true" />
                {lot.bookable > 0 ? `Còn ${lot.bookable} ô` : 'Hết ô'}
              </span>
            </div>
            <div className="arrival-card-heading">
              <h3>{lot.name}</h3>
              <p className="arrival-address">{lot.address}</p>
            </div>
            <dl className="arrival-metrics">
              <div className="metric-sky"><dt>Dự kiến lúc đến</dt><dd>{lot.predictedAvailable == null ? '—' : lot.predictedAvailable + ' chỗ'}</dd></div>
              <div className={'metric-status status-' + tone}><dt>Ô đặt được</dt><dd>{lot.bookable} ô</dd></div>
              <div className="metric-amber"><dt>Phí dự kiến</dt><dd>{money(lot.estimatedFee)}</dd></div>
            </dl>
            <p className="arrival-source">{lot.source === 'synthetic' ? 'Dự báo từ dữ liệu mô phỏng' :
              lot.model === 'context-knn' ? 'Dự báo có xét xe đang đỗ và lịch đã duyệt' :
                lot.source === 'operational' ? 'Dự báo từ lịch sử vận hành' : 'Chưa đủ lịch sử để dự báo'}</p>
            <div className="arrival-actions">
              {lot.bookable > 0 && <Link className="button main-button" to={'/reservations?' +
                new URLSearchParams({ lot: lot.lotId, type, startUtc, endUtc })}>Xem ô có thể đặt <Icon name="arrow" size={16} /></Link>}
              <Link className="button light-button" to={'/lots/' + lot.lotId}>Sơ đồ bãi</Link>
            </div>
          </article>
        })}
      </div>}
  </section>
}

export default function ParkingSearchPage() {
  const { token } = useAuth()
  const [searchParams] = useSearchParams()
  const destinations = useResource('/api/parking-search/destinations')
  const [initial] = useState(() => parseInitialState(searchParams))
  const [destination, setDestination] = useState(initial.destination)
  const [type, setType] = useState(initial.type)
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(initial.end)
  const [submitted, setSubmitted] = useState(initial.submitted)
  const [error, setError] = useState('')
  const result = useResource(submitted?.path, token)
  const submittedName = submitted?.name || destinations.data?.find((item) => item.key === submitted?.destinationKey)?.name || submitted?.destinationKey
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)

  function submit(event) {
    event.preventDefault()
    const from = Date.parse(start)
    const to = Date.parse(end)
    const now = Date.now()
    if (!(from > now && from <= now + maxDuration && to > from && to - from <= maxDuration)) {
      setError('Chọn giờ đến trong 30 ngày tới và giờ lấy xe tối đa 30 ngày sau giờ đến.')
      return
    }
    const params = new URLSearchParams({ destination, type, startUtc: new Date(from).toISOString(), endUtc: new Date(to).toISOString() })
    const path = '/api/parking-search?' + params
    if (path === submitted?.path) result.refresh()
    setSubmitted({ path, destinationKey: destination, name: destinations.data?.find((item) => item.key === destination)?.name })
    setError('')
  }

  return <main className="page-wrap arrival-page">
    <PageHeader title="Tìm bãi theo giờ đến" description="So sánh chỗ đỗ dự kiến, số ô có thể đặt và chi phí gần điểm đến của bạn tại Đà Nẵng." />
    <form className="panel arrival-form" onSubmit={submit}>
      {destinations.data?.length > 0 && <div className="arrival-quick-row">
        <span className="arrival-quick-label">Điểm phổ biến:</span>
        <div className="arrival-chip-group" role="group" aria-label="Chọn nhanh điểm đến">
          {destinations.data.slice(0, 6).map((item) => <button key={item.key} type="button" className="arrival-chip"
            aria-pressed={destination === item.key} onClick={() => setDestination(item.key)}>{item.name}</button>)}
        </div>
      </div>}
      <div className="arrival-fields">
        <Field label="Điểm đến"><select value={destination} onChange={(event) => setDestination(event.target.value)} required>
          {destinations.data?.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
        </select></Field>
        <Field label="Loại xe"><select value={type} onChange={(event) => setType(event.target.value)}>
          <option value="2">Ô tô</option><option value="1">Xe máy</option>
        </select></Field>
        <Field label="Giờ đến"><input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required /></Field>
        <Field label="Giờ lấy xe"><input type="datetime-local" value={end} min={start} onChange={(event) => setEnd(event.target.value)} required /></Field>
      </div>
      <div className="arrival-form-footer">
        <div className="arrival-chip-group" role="group" aria-label="Chọn nhanh thời lượng gửi">
          {searchDurations.map(([hours, label]) => <button key={hours} type="button" className="arrival-chip arrival-duration-chip"
            disabled={!Number.isFinite(startMs)}
            aria-pressed={Number.isFinite(startMs) && Number.isFinite(endMs) && Math.abs(endMs - startMs - hours * hourMs) < 60000}
            onClick={() => { if (Number.isFinite(startMs)) setEnd(bookingInputTime(startMs + hours * hourMs)) }}>{label}</button>)}
        </div>
        <button className="button main-button" type="submit" disabled={!destinations.data?.length || result.loading}>
          <Icon name="search" size={17} /> {result.loading ? 'Đang so sánh…' : 'So sánh bãi xe'}
        </button>
      </div>
    </form>
    <Notice error={error || destinations.error || result.error} />
    {result.loading ? <Loading>Đang dự báo và kiểm tra các ô có thể đặt…</Loading> :
      result.data && <SearchResults result={result.data} destination={submittedName} />}
  </main>
}
