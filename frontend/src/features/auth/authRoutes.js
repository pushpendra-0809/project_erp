export const ROLE_HOME_ROUTES = {
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
  DEPARTMENT_ADMIN: '/admin',
  FACULTY: '/faculty',
  STUDENT: '/student',
}

const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN'])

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
  if (ADMIN_ROLES.has(role) && isPathWithinPrefix(fromPath, '/admin')) {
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
