import { ApiError, request } from './apiClient.js';

export { ApiError };

function requireUser(user) {
  if (
    !user
    || typeof user.id !== 'string'
    || typeof user.fullName !== 'string'
    || typeof user.email !== 'string'
    || typeof user.role !== 'string'
    || typeof user.accountStatus !== 'string'
  ) {
    throw new ApiError('The server returned an incomplete user profile.');
  }

  return user;
}

export async function register(credentials) {
  const response = await request('/auth/register', {
    method: 'POST',
    body: {
      fullName: credentials.fullName,
      email: credentials.email,
      password: credentials.password,
    },
  });

  return requireUser(response.user);
}

export async function login(credentials) {
  const response = await request('/auth/login', {
    method: 'POST',
    body: {
      email: credentials.email,
      password: credentials.password,
    },
  });

  if (typeof response.token !== 'string' || response.token.length === 0) {
    throw new ApiError('The server did not return an authentication token.');
  }

  return {
    token: response.token,
    user: requireUser(response.user),
  };
}

export async function getCurrentUser(token) {
  const response = await request('/auth/me', { token });
  return requireUser(response.user);
}
