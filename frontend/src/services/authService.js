import { API_BASE_URL } from './apiConfig.js';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      'The server returned an unreadable response. Please try again.',
      response.status,
    );
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ApiError(
      'The server response did not match the expected format.',
      response.status,
    );
  }

  if (!response.ok) {
    const message = typeof payload.message === 'string'
      ? payload.message
      : 'The request could not be completed.';
    throw new ApiError(message, response.status);
  }

  if (payload.status !== 'ok') {
    throw new ApiError(
      'The server response did not match the expected format.',
      response.status,
    );
  }

  return payload;
}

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
