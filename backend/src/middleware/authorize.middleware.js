import { USER_ROLES } from '../models/User.js';

export function authorizeRoles(...allowedRoles) {
  if (
    allowedRoles.length === 0
    || allowedRoles.some((role) => !USER_ROLES.includes(role))
  ) {
    throw new Error('Authorization middleware requires valid user roles.');
  }

  return function authorizeUserRole(request, response, next) {
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      return response.status(403).json({
        status: 'error',
        message: 'You do not have permission to access this resource.',
      });
    }

    return next();
  };
}
