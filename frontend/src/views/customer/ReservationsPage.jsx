// View [Customer]: Đặt chỗ giữ ô trước và theo dõi lịch đặt của tôi.
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { api } from '../../lib/api'
import { useResource } from '../../lib/useResource'
import { useNow } from '../../lib/useNow'
import { dateTime, money, parkingDuration, spotStatus, vehicleType } from '../../lib/format'
import { Notice, Loading, Empty, Field } from '../../components/Ui'
import { useConfirm, useToast } from '../../components/feedback'
import BookingPreview from '../../components/BookingPreview'
import ReservationBadge from '../../components/ReservationBadge'
import Icon from '../../components/Icon'
import ParkingPriceTable from '../../components/ParkingPriceTable'
import { bookingInputTime as localTime, hourMs, maxDuration } from '../../lib/bookingTime'

const quickDurations = [[2, '2 giờ'], [24, '1 ngày'], [72, '3 ngày'], [168, '7 ngày']]

function ReservationHistory({ reservations, cancel, busy }) {
  return <section className="panel section-gap reservation-history" id="my-reservations" aria-labelledby="reservation-history-title">
    <div className="reservation-section-head">
      <h2 id="reservation-history-title">Đặt chỗ của tôi</h2>
      <button type="button" className="button light-button" onClick={reservations.refresh} disabled={reservations.loading || busy}>
        <Icon name="refresh" size={16} /> Cập nhật trạng thái
      </button>
    </div>
    {reservations.loading ? <Loading /> : reservations.error ? <Notice error={reservations.error} /> :
      reservations.data?.length ? <ul className="reservation-list">
        {reservations.data.map((item) => <li key={item.id} className="reservation-list-item">
          <div className="reservation-list-title">
            <strong>{item.lotName} · Ô {item.spotCode}</strong>
            <span className="reservation-meta-line"><span className="plate-badge">{item.plateNumber}</span><span>#{item.id}</span></span>
          </div>
          <div className="reservation-list-time">
            <span>Đến <strong>{dateTime(item.startUtc)}</strong></span>
            <span>Lấy xe <strong>{dateTime(item.endUtc)}</strong></span>
            {item.estimatedFee != null && <span>Phí dự kiến <strong>{money(item.estimatedFee)}</strong></span>}
            {item.depositAmount > 0 && <span>{item.capturedDeposit == null ? 'Cọc đang giữ' : item.capturedDeposit === 0 ? 'Cọc đã hoàn' :
              item.status === 3 ? 'Cọc đã trừ vào phí' : 'Cọc đã thu'} <strong>{money(item.capturedDeposit || item.depositAmount)}</strong></span>}
            {item.status === 1 && item.arrivalDeadlineUtc && <span>Nhận xe trước <strong>{dateTime(item.arrivalDeadlineUtc)}</strong></span>}
            {item.rejectionReason && <span className="reservation-reason">Lý do từ chối: {item.rejectionReason}</span>}
          </div>
          <div className="reservation-row-actions">
            <ReservationBadge status={item.status} />
            {item.canCancel && <button type="button" className="text-danger" disabled={busy} onClick={() => cancel(item)}>Hủy đơn #{item.id}</button>}
          </div>
        </li>)}
      </ul> : <Empty>Bạn chưa có lượt đặt chỗ.</Empty>}
  </section>
}

export default function ReservationsPage() {
  const { token } = useAuth()
  const confirm = useConfirm()
  const toast = useToast()
  const [params] = useSearchParams()
  const vehicles = useResource('/api/vehicles/mine', token)
  const lots = useResource('/api/parking-lots')
  const reservations = useResource('/api/reservations/mine', token, { refreshInterval: 15000 })
  const wallet = useResource('/api/wallet/mine', token, { refreshInterval: 15000 })
  const submission = useRef(null)
  const pricing = useResource('/api/pricing')
  const [requestedVehicle, setVehicleId] = useState(null)
  const matchingVehicles = (vehicles.data || []).filter((vehicle) => vehicle.type === Number(params.get('type')))
  const vehicleId = requestedVehicle ?? (matchingVehicles.length === 1 ? String(matchingVehicles[0].id) : '')
  const [lotId, setLotId] = useState(() => params.get('lot') || '')
  const [spotId, setSpotId] = useState(() => params.get('spot') || '')
  const now = useNow()
  const [openedAt] = useState(Date.now)
  const [start, setStart] = useState(() => localTime(params.get('startUtc') || NaN) || localTime(openedAt + 10 * 60000))
  const [end, setEnd] = useState(() => localTime(params.get('endUtc') || NaN) || localTime(openedAt + 70 * 60000))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const selectedLot = lots.data?.find((lot) => lot.id === Number(lotId))
  const selectedVehicle = vehicles.data?.find((vehicle) => vehicle.id === Number(vehicleId))
  const startMs = Date.parse(start)
  const endMs = Date.parse(end)
  const duration = endMs - startMs
  const durationValid = duration > 0 && duration <= maxDuration
  const estimateQuery = selectedVehicle && durationValid && new URLSearchParams({
    vehicleType: String(selectedVehicle.type), startUtc: new Date(startMs).toISOString(), endUtc: new Date(endMs).toISOString(),
  })
  const estimate = useResource(estimateQuery ? '/api/pricing/estimate?' + estimateQuery : null)

  const mapQuery = selectedLot && durationValid && new URLSearchParams({
    parkingLotId: String(selectedLot.id),
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
  })
  const spotMap = useResource(mapQuery ? '/api/parking-spots/map?' + mapQuery : null)
  const compatibleSpots = (spotMap.data || []).filter((spot) => !selectedVehicle || spot.type === selectedVehicle.type)
  const chosenSpot = compatibleSpots.find((spot) => spot.id === Number(spotId))
  const availableSpots = compatibleSpots.filter((spot) => spot.status === 'Available')

  async function create(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!durationValid || startMs <= now) {
      setError('Chọn giờ đến trong tương lai và giờ lấy xe trong vòng 30 ngày sau khi đến.')
      return
    }
    if (chosenSpot?.status !== 'Available' || !selectedVehicle || !estimate.data || pricing.error) return
    setBusy(true)
    try {
      const body = {
        vehicleId: selectedVehicle.id, parkingSpotId: chosenSpot.id,
        startUtc: new Date(startMs).toISOString(), endUtc: new Date(endMs).toISOString(), expectedFee: estimate.data.total,
        expectedDeposit: estimate.data.depositAmount,
      }
      const fingerprint = JSON.stringify(body)
      if (submission.current?.fingerprint !== fingerprint) {
        submission.current = { fingerprint, id: crypto.randomUUID() }
      }
      const result = await api('/api/reservations', { method: 'POST', token,
        body: { ...body, requestId: submission.current.id } })
      submission.current = null
      setMessage(result.status !== 1 ? `Giao dịch thuộc lịch #${result.id}. Xem trạng thái hiện tại trong Đặt chỗ của tôi.` : `Đã xác nhận đặt chỗ #${result.id}. Tiền cọc ${money(result.depositAmount)}. Vui lòng nhận xe trước ${dateTime(result.arrivalDeadlineUtc)}.`)
      wallet.refresh()
      reservations.refresh()
      spotMap.refresh()
    } catch (cause) {
      setError(cause.message)
      if (cause.status === 409) { spotMap.refresh(); pricing.refresh(); estimate.refresh(); wallet.refresh(); reservations.refresh() }
    } finally { setBusy(false) }
  }

  async function cancel(item) {
    const id = item.id
    const policy = item.depositAmount > 0 ? ` Hủy trước giờ hẹn được hoàn ${money(item.depositAmount)}. Từ giờ hẹn, bãi thu khoản cọc này.` : ''
    const ok = await confirm({
      title: `Hủy lịch đặt #${id}?`,
      message: `Hủy lịch #${id}?${policy}`,
      confirmLabel: 'Hủy lịch',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api(`/api/reservations/${id}/cancel`, { method: 'POST', token })
      setMessage(`Đã hủy đơn #${id}. Xem kết quả xử lý cọc trong lịch đặt.`)
      toast(`Đã hủy lịch đặt #${id}.`)
      wallet.refresh()
      reservations.refresh()
      spotMap.refresh()
    } catch (cause) {
      setError(cause.message)
      if (cause.status === 409) reservations.refresh()
    } finally { setBusy(false) }
  }

  const step1Done = Boolean(selectedVehicle && selectedLot)
  const step2Done = Boolean(durationValid && chosenSpot?.status === 'Available')
  const step3Ready = Boolean(estimate.data && pricing.data && wallet.data && wallet.data.balance >= estimate.data.depositAmount)
  const blockReason = !vehicles.loading && !vehicles.data?.length
    ? 'Cần đăng ký ít nhất 1 xe ở mục Xe của tôi trước khi đặt chỗ.'
    : !selectedVehicle
      ? 'Chọn xe của bạn để tiếp tục.'
      : !selectedLot
        ? 'Chọn bãi xe bạn muốn đặt.'
        : !durationValid
          ? 'Chọn khung giờ đến và giờ lấy xe hợp lệ (tối đa 30 ngày).'
          : chosenSpot?.status !== 'Available'
            ? 'Chọn 1 ô đỗ còn trống trên sơ đồ hoặc danh sách ô.'
            : !estimate.data || !pricing.data
              ? 'Đang tính dự kiến chi phí và tiền cọc…'
              : !wallet.data
                ? 'Đang kiểm tra số dư ví…'
                : wallet.data.balance < estimate.data.depositAmount
                  ? 'Số dư ví chưa đủ tiền cọc — nhấn Nạp thêm ở trên.'
                  : ''
  const bookingSteps = [
    ['1', 'teal', step1Done, !step1Done, 'Chọn xe & bãi', step1Done ? `${selectedVehicle.plateNumber} · ${selectedLot.name}` : 'Chọn biển số và bãi muốn gửi'],
    ['2', 'sky', step2Done, step1Done && !step2Done, 'Chọn giờ & ô đỗ', step2Done ? `Ô ${chosenSpot.code} · ${parkingDuration(duration)}` : 'Chọn khung giờ và ô còn trống'],
    ['3', 'amber', step1Done && step2Done && step3Ready, step1Done && step2Done && !step3Ready, 'Xác nhận đặt cọc', step3Ready ? `Sẵn sàng cọc ${money(estimate.data.depositAmount)}` : 'Kiểm tra cọc & số dư ví'],
  ]

  return <main className="page-wrap reservations-page">
    <section className="portal-hero reservation-hero">
      <div className="portal-hero-copy">
        <h1>Đặt chỗ đỗ xe</h1>
        <p>Chọn xe, bãi và khung giờ gửi. Lịch được xác nhận ngay khi ví đủ tiền cọc và ô đỗ còn trống.</p>
      </div>
      <a href="#my-reservations" className="button portal-hero-action"><Icon name="clock" size={17} /> Đặt chỗ của tôi</a>
    </section>
    <Notice error={error || vehicles.error || lots.error || pricing.error || estimate.error || wallet.error} success={message} />
    <ol className="booking-stepper" aria-label="Tiến trình đặt chỗ">
      {bookingSteps.map(([num, tone, done, current, label, note]) => (
        <li key={num} className={`booking-step tone-${tone}${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}>
          <span className="step-badge" aria-hidden="true">{done ? '✓' : num}</span>
          <div><strong>{label}</strong><small>{note}</small></div>
        </li>
      ))}
    </ol>
    <form className="booking-workbench" onSubmit={create}>
      <section className="panel booking-form booking-controls">
        <h2>Xe, bãi và giờ gửi</h2>
        {!vehicles.loading && !vehicles.error && !vehicles.data?.length && <p className="helper-text">Bạn cần <Link to="/vehicles">đăng ký xe</Link> trước khi đặt chỗ.</p>}
        <div className="form-grid">
          <Field label="Xe của bạn"><select value={vehicleId} onChange={(event) => {
            const id = event.target.value
            const type = vehicles.data?.find((vehicle) => vehicle.id === Number(id))?.type
            if (type && chosenSpot?.type !== type) setSpotId('')
            setVehicleId(id)
          }} required>
            <option value="">{vehicles.loading ? 'Đang tải xe…' : 'Chọn xe'}</option>
            {vehicles.data?.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.plateNumber} · {vehicleType(vehicle.type)}</option>)}
          </select></Field>
          <Field label="Bãi xe"><select value={lotId} onChange={(event) => { setLotId(event.target.value); setSpotId('') }} required>
            <option value="">Chọn bãi xe</option>
            {lots.data?.map((lot) => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
          </select></Field>
        </div>
        <div className="form-grid">
          <Field label="Giờ đến"><input type="datetime-local" value={start} min={localTime(now)} onChange={(event) => setStart(event.target.value)} required /></Field>
          <Field label="Giờ lấy xe dự kiến"><input type="datetime-local" value={end} min={start || undefined}
            max={Number.isFinite(startMs) ? localTime(new Date(startMs + maxDuration)) : undefined}
            onChange={(event) => setEnd(event.target.value)} required /></Field>
        </div>
        <div className="payment-actions booking-durations" role="group" aria-label="Chọn nhanh thời gian gửi">
          {quickDurations.map(([hours, label]) => <button type="button" key={hours} className="button light-button"
            disabled={!Number.isFinite(startMs)} aria-pressed={duration === hours * hourMs}
            onClick={() => setEnd(localTime(new Date(startMs + hours * hourMs)))}>{label}</button>)}
        </div>
        <p className="helper-text" aria-live="polite">{durationValid ? 'Thời gian dự kiến ' + parkingDuration(duration) + '. ' : ''}Mỗi lượt đặt tối đa 30 ngày.</p>
        <Field label="Ô đỗ" hint={spotMap.data ? availableSpots.length ? availableSpots.length + ' ô phù hợp đang nhận đặt chỗ.' : 'Hãy chọn khung giờ hoặc bãi khác.' : undefined}>
          <select value={chosenSpot ? spotId : ''} disabled={!spotMap.data} onChange={(event) => setSpotId(event.target.value)} required>
            <option value="">{spotMap.loading ? 'Đang kiểm tra ô đỗ…' : 'Chọn ô theo khung giờ'}</option>
            {chosenSpot && chosenSpot.status !== 'Available' && <option value={spotId} disabled>{chosenSpot.code} · {spotStatus[chosenSpot.status]}</option>}
            {availableSpots.map((spot) => <option key={spot.id} value={spot.id}>{spot.code} · {vehicleType(spot.type)}</option>)}
          </select>
        </Field>
      </section>
      <BookingPreview map={spotMap} lot={selectedLot} spotId={spotId} onChoose={setSpotId} vehicleTypeId={selectedVehicle?.type} initialMode={params.get('view')?.toUpperCase()} />
      <section className="panel booking-form booking-payment">
        <h2>Chi phí và tiền cọc</h2>
        {chosenSpot && <p className="booked-position"><Icon name="pin" size={16} /> {selectedLot?.name} · Ô {chosenSpot.code}</p>}
        <div className="booking-estimate" aria-live="polite">
          <div><span>Dự kiến nếu ra đúng giờ</span><strong>{estimate.loading ? 'Đang tính…' : estimate.data ? money(estimate.data.total) : '—'}</strong></div>
          {pricing.data && <a href="#parking-prices">Xem bảng giá</a>}
        </div>
        {estimate.data && <p className="helper-text">{estimate.data.billableHours} giờ tính phí{estimate.data.surcharge > 0 ? ' · Đã gồm phụ phí ' + money(estimate.data.surcharge) : ''}. Hệ thống chốt phí khi xác nhận xe ra.</p>}
        {estimate.data && <section className="deposit-summary" aria-label="Tiền cọc đặt chỗ">
          <dl>
            <div><dt>Cọc giữ chỗ · 1 giờ gửi</dt><dd>{money(estimate.data.depositAmount)}</dd></div>
            <div><dt>Số dư khả dụng</dt><dd>{money(wallet.data?.balance)}</dd></div>
            <div><dt>Dự kiến trả thêm khi ra đúng giờ</dt><dd>{money(estimate.data.total - estimate.data.depositAmount)}</dd></div>
          </dl>
          <p>Hủy trước giờ đến được hoàn toàn bộ cọc. Hủy từ giờ đến hoặc vắng mặt sẽ mất cọc. Bãi giữ ô tối đa {estimate.data.arrivalGraceMinutes} phút sau giờ hẹn, trong giới hạn giờ lấy xe.</p>
          {wallet.data && wallet.data.balance < estimate.data.depositAmount &&
            <Link to="/wallet">Nạp thêm {money(estimate.data.depositAmount - wallet.data.balance)} để đặt chỗ →</Link>}
        </section>}
        {!busy && blockReason && <p className="submit-hint" role="status">{blockReason}</p>}
        <button className="button main-button" disabled={busy || !wallet.data || wallet.data.balance < estimate.data?.depositAmount || !selectedVehicle || chosenSpot?.status !== 'Available' || !estimate.data || !pricing.data}>
          {busy ? 'Đang xử lý…' : 'Đặt cọc và xác nhận'}
        </button>
      </section>
    </form>
    {pricing.data && <ParkingPriceTable rates={pricing.data} />}
    <ReservationHistory reservations={reservations} cancel={cancel} busy={busy} />
  </main>
}
