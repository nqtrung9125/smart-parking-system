import { useEffect, useRef, useState } from 'react'
import { money } from '../lib/format'
import { useToast } from './feedback'
import QrImage from './QrImage'

export default function VietQrDetails({ transfer, reference, label }) {
  const toast = useToast()
  const [feedback, setFeedback] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const timerRef = useRef(null)

  useEffect(() => () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current)
  }, [])

  async function copy(key, value, name) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      setFeedback('Đã sao chép ' + name + '.')
      toast('Đã sao chép ' + name + '.')
      if (timerRef.current != null) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopiedKey(''), 2500)
    } catch {
      setFeedback('Hãy chọn và sao chép ' + name + ' thủ công.')
    }
  }

  return <div className="qr-block">
    <ol className="qr-steps" aria-label="Quy trình chuyển khoản">
      <li><span>1</span>Quét mã QR</li>
      <li><span>2</span>Giữ đúng nội dung</li>
      <li><span>3</span>Chờ xác nhận</li>
    </ol>
    {transfer.payload && <QrImage value={transfer.payload} label={label} />}
    <dl className="bill-facts">
      <div><dt>Ngân hàng</dt><dd>{transfer.bankName || (transfer.bankBin ? 'BIN ' + transfer.bankBin : '—')}</dd></div>
      <div><dt>Chủ tài khoản</dt><dd>{transfer.name}</dd></div>
      <div><dt>Số tài khoản</dt><dd><code>{transfer.account}</code></dd></div>
      <div><dt>Số tiền</dt><dd>{money(transfer.amount)}</dd></div>
      <div><dt>Nội dung</dt><dd><code>{reference}</code></dd></div>
    </dl>
    <div className="payment-actions">
      <button type="button" className={`button light-button ${copiedKey === 'account' ? 'copy-done' : ''}`}
        onClick={() => copy('account', transfer.account, 'số tài khoản')}>
        {copiedKey === 'account' ? 'Đã sao chép ✓' : 'Sao chép số tài khoản'}
      </button>
      <button type="button" className={`button light-button ${copiedKey === 'reference' ? 'copy-done' : ''}`}
        onClick={() => copy('reference', reference, 'nội dung')}>
        {copiedKey === 'reference' ? 'Đã sao chép ✓' : 'Sao chép nội dung'}
      </button>
    </div>
    <p className="sr-only" role="status">{feedback}</p>
  </div>
}
