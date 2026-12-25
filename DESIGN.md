# Smart Parking — Design System (`DESIGN.md`)

Tailored design specification for Smart Parking (Đà Nẵng). Synthesizes patterns from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md):

- **Uber & Airbnb** (`uber.md`, `airbnb.md`): high-contrast mobility hierarchy, inline pill quick-search bar, map-first lot selection, sticky booking summary.
- **Cal.com** (`cal.md`): crisp duration pills, live embedded UI previews, dark closing footer.
- **Wise** (`wise.md`): teal/sage-tinted financial neutrals, guided 3-step VietQR transfer tracker, unambiguous tabular VND amounts.
- **Linear & shadcn/ui** (`linear.app.md`): hairline-bordered operational consoles, native modal confirmations, semantic skeletons, non-blocking toasts, and Night/Garage dark mode.

## 1. Color Roles (`light-dark()`)

All surfaces and ink pairs adapt automatically via `<meta name="color-scheme" content="light dark">` mapped to CSS `color-scheme`.

| Token | Light | Dark (Garage / Night) | Usage |
| --- | --- | --- | --- |
| `--surface-canvas` | `#f4f7f6` | `#090f13` | Page ground |
| `--surface-card` | `#ffffff` | `#131e26` | Cards, panels, `.live-plan`, modals |
| `--surface-elevated` | `#edf4f2` | `#1a2933` | Nested metrics, map switches, estimate boxes |
| `--surface-subtle` | `#e2eeeb` | `#213440` | Hover tints, chips, progress tracks |
| `--surface-band` | `#eaf2f3` | `#0e171e` | Tinted section bands (e.g. 3-step booking guide) |
| `--card-top-highlight` | `rgba(255,255,255,0.9)` | `rgba(255,255,255,0.08)` | Subtle specular card top hairline |
| `--ink-primary` | `#0f242e` | `#edf4f7` | Headings, primary copy |
| `--ink-muted` | `#4a626d` | `#95acb7` | Secondary labels, helper copy |
| `--border-hairline` | `#d5e2df` | `#243642` | Card/panel dividers |
| `--border-strong` | `#a9c0bc` | `#364f5e` | Interactive control borders |
| `--accent-teal` | `#087163` (ink `#fff`) | `#2dd4bf` (ink `#06201c`) | Coastal primary CTA, step 01, customer portal |
| `--accent-sky` | `#0284c7` (bg `#e0f2fe`) | `#38bdf8` (bg `#0d2b40`) | Maps, car tags, directions, step 02 |
| `--accent-amber` | `#d97706` (bg `#fef3c7`) | `#fbbf24` (bg `#38280b`) | City badge, motorbike tags, warnings, step 03, staff portal |
| `--accent-indigo` | `#4338ca` (bg `#e0e7ff`) | `#818cf8` (bg `#1f2147`) | Admin portal identity & system KPIs |
| `--accent-rose` | `#e11d48` (bg `#ffe4e6`) | `#fb7185` (bg `#3b1420`) | Full/critical capacity & destructive actions |

Role-coded sidebar rails remain distinct (`#102d3e` customer, `#202750` admin, `#263244` staff) in both schemes.

## 2. Typography

- **UI / Display**: `'Be Vietnam Pro'` (Google Fonts, full Vietnamese diacritics, weights 400–800) with `'Segoe UI Variable', system-ui, sans-serif` fallback.
- **Mono / Identifiers**: `'JetBrains Mono'` (weights 500–700) on license plates (`43A-12345`), spot codes (`A01`), VietQR transfer references, and inline `<code>`.
- **Numbers**: `font-variant-numeric: tabular-nums` enforced across `.workspace-shell` so prices, countdowns, and tables align vertically.

## 3. Shape, Elevation & Motion

- **Radii**: `999px` pill quick-search / status badges / duration chips; `16px` cards/panels; `10px` inputs and buttons; `20px` hero banners and modals.
- **Elevation**: Subtle hairline border + soft two-layer ambient shadow using `light-dark()` alpha tokens.
- **Motion**: 2px hover lift on interactive directory cards, subtle button press (`scale(0.985)`), shimmer skeletons, discrete top-layer toast transitions — all guarded by `@media (prefers-reduced-motion: no-preference)`.

## 4. Core UI Patterns

1. **Hero Quick-Search Pill (`App.jsx`)**: Lot selector + vehicle type pills + duration chips + primary CTA routing straight into `/parking-search` or `/reservations`.
2. **2D / 3D Viewport HUD (`BookingPreview.jsx`)**: Live status count chips (`Trống`, `Đã đặt`, `Đang đỗ`) directly inside the preview card above the canvas.
3. **Sticky Booking Summary (`ReservationsPage.jsx`)**: Desktop sticky cost/deposit column showing live wallet balance check and inline top-up link.
4. **Live Stay Countdown (`ParkedVehiclesPage.jsx`)**: Elapsed time, remaining time progress bar, and overdue indicator driven by `useNow(15000)`.
5. **Guided VietQR Transfer Card (`VietQrDetails.jsx`)**: 3-step transfer indicator (`Quét mã → Giữ đúng nội dung → Chờ xác nhận`) + inline `"Đã sao chép ✓"` button state + toast feedback.
6. **Native `<dialog>` Confirmations (`FeedbackProvider.jsx`)**: Replaces `window.confirm()` everywhere; safe Cancel button focused by default, `overscroll-behavior: contain`, light-dismiss via `closedby="any"` with Safari fallback.
7. **Semantic Skeletons (`Ui.jsx`)**: Single `aria-busy="true"` hook on `.skeleton` containers using `cap`/`lh` units and `color-mix(in oklab, ...)` tones, forced-colors safe.
8. **Persistent Manual Toasts (`FeedbackProvider.jsx`)**: `popover="manual"` region with `ariaNotify()` + live-region fallback, paused while focused, suppressed when a modal dialog is open.
9. **Night/Garage Dark Mode (`theme.js`, `ThemeToggle.jsx`)**: Two-state header toggle (never pins system default when reverting) + three-state selector (`Theo hệ thống`, `Sáng`, `Tối`) on Account settings.
10. **Mobile Bottom Tab Bar (`PortalLayout.jsx`)**: Fixed 4-tab bar (`<= 760px`) for Customer and Staff portals.
