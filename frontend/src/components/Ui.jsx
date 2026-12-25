import Icon from './Icon'

export function PageHeader({ eyebrow, title, description, actions }) {
  return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>
}

export function Notice({ error, success }) {
  if (!error && !success) return null
  return <div role="status" className={`notice ${error ? 'notice-error' : 'notice-success'}`}>{error || success}</div>
}

export function Loading({ children = 'Đang tải dữ liệu…' }) {
  return <>
    <p className="sr-only" role="status">{children}</p>
    <section className="panel skeleton skeleton-stack" aria-busy="true" inert aria-hidden="true">
      <h2>Đang tải tiêu đề nội dung</h2>
      <p>Đang tải nội dung chi tiết cho mục này. Vui lòng chờ trong giây lát.</p>
      <button type="button" className="button light-button" tabIndex={-1}>Đang tải</button>
    </section>
  </>
}

export function Empty({ children, icon, action }) {
  return <div className="panel muted empty-state">
    {icon && <span className="empty-state-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>}
    <div>{children}</div>
    {action && <div className="empty-state-action">{action}</div>}
  </div>
}

export function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}
