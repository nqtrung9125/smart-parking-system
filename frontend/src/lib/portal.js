export function portalFor(user) {
  if (user?.roles?.includes('Admin')) return 'admin'
  if (user?.roles?.includes('Staff')) return 'staff'
  return 'customer'
}

export const portalPaths = {
  customer: '/my-parking',
  staff: '/staff/check-in',
  admin: '/admin',
}

export function returnAfterLogin(from, user) {
  const portal = portalFor(user)
  const home = portalPaths[portal]
  if (typeof from !== 'string' || !from.startsWith('/')) return home

  const base = 'http://parking.local'
  try {
    const url = new URL(from, base)
    if (url.origin !== base || url.pathname.startsWith('//')) return home
    const pathname = decodeURIComponent(url.pathname).toLowerCase()
    if (/^\/(login|register)(\/|$)/.test(pathname)) return home
    if (/^\/admin(\/|$)/.test(pathname) && portal !== 'admin') return home
    if (/^\/staff(\/|$)/.test(pathname) && portal === 'customer') return home
    return url.pathname + url.search + url.hash
  } catch {
    return home
  }
}
