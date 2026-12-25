import { useTheme } from '../lib/theme'

export function ThemeToggle({ className = '' }) {
  const { effective, toggle } = useTheme()
  const isDark = effective === 'dark'
  const label = isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'

  return <button
    type="button"
    className={`theme-toggle ${className}`.trim()}
    onClick={toggle}
    aria-label={label}
    title={label}
  >
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {isDark ? <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
      </> : <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />}
    </svg>
  </button>
}

export function ThemeSelector() {
  const { preference, system, setPreference } = useTheme()
  const systemLabel = `Theo hệ thống (${system === 'dark' ? 'Tối' : 'Sáng'})`
  const options = [
    [null, systemLabel],
    ['light', 'Sáng'],
    ['dark', 'Tối'],
  ]

  return <div className="theme-selector" role="group" aria-label="Giao diện sáng / tối">
    {options.map(([value, label]) => <button
      key={String(value)}
      type="button"
      className="button light-button"
      aria-pressed={preference === value}
      onClick={() => setPreference(value)}
    >
      {label}
    </button>)}
  </div>
}
