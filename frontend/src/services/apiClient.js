import { API_BASE_URL } from './apiConfig.js';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request(
  path,
  {
    method = 'GET',
    body,
    token,
    headers: additionalHeaders = {},
  } = {},
) {
  const headers = { Accept: 'application/json', ...additionalHeaders };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) {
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
      body: body === undefined
        ? undefined
        : isFormData ? body : JSON.stringify(body),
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
    throw new ApiError(
      typeof payload.message === 'string'
        ? payload.message
        : 'The request could not be completed.',
      response.status,
    );
  }

  if (payload.status !== 'ok') {
    throw new ApiError(
      'The server response did not match the expected format.',
      response.status,
    );
  }

  return payload;
}
