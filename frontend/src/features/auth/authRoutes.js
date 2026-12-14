export const ROLE_HOME_ROUTES = {
  ADMIN: '/admin',
  FACULTY: '/faculty',
  STUDENT: '/student',
}

function isPathWithinPrefix(path, prefix) {
  return path === prefix || path.startsWith(`${prefix}/`)
}

export function getAuthorizedRedirect(role, fromPath) {
  const defaultRoute = ROLE_HOME_ROUTES[role] || null
  if (!defaultRoute) {
    return null
  }
  if (!fromPath || typeof fromPath !== 'string') {
    return defaultRoute
  }
  if (role === 'ADMIN' && isPathWithinPrefix(fromPath, '/admin')) {
    return fromPath
  }
  if (role === 'FACULTY' && isPathWithinPrefix(fromPath, '/faculty')) {
    return fromPath
  }
  if (role === 'STUDENT' && isPathWithinPrefix(fromPath, '/student')) {
    return fromPath
  }
  return defaultRoute
}
