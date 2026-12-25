import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrImage({ value, label }) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    let active = true
    QRCode.toDataURL(value, { width: 232, margin: 4, errorCorrectionLevel: 'M' })
      .then((src) => { if (active) setResult({ value, src }) })
      .catch(() => { if (active) setResult({ value, src: null }) })
    return () => { active = false }
  }, [value])
  if (!result || result.value !== value) return <p role="status">Đang tạo mã QR…</p>
  return result.src ? <img className="account-qr" src={result.src} alt={label} width="232" height="232" /> :
    <p role="status">Không thể hiển thị mã QR.</p>
}
