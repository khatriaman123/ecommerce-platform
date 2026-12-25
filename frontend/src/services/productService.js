import { API_BASE_URL } from './apiConfig.js';

class ProductApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ProductApiError';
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
    throw new ProductApiError(
      'Unable to reach the server. Check your connection and try again.',
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ProductApiError(
      'The server returned an unreadable response. Please try again.',
      response.status,
    );
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ProductApiError(
      'The server response did not match the expected format.',
      response.status,
    );
  }

  if (!response.ok) {
    throw new ProductApiError(
      typeof payload.message === 'string'
        ? payload.message
        : 'The request could not be completed.',
      response.status,
    );
  }

  if (payload.status !== 'ok') {
    throw new ProductApiError(
      'The server response did not match the expected format.',
      response.status,
    );
  }

  return payload;
}

function createQueryString(options) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value !== '' && value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function requireProduct(product) {
  if (
    !product
    || typeof product.id !== 'string'
    || typeof product.name !== 'string'
    || typeof product.price !== 'number'
    || typeof product.category !== 'string'
    || typeof product.imageUrl !== 'string'
  ) {
    throw new ProductApiError('The server returned incomplete product data.');
  }
  return product;
}

export async function getProducts(options = {}) {
  const query = createQueryString(options);
  const response = await request(`/products${query ? `?${query}` : ''}`);
  if (!Array.isArray(response.products) || !response.pagination) {
    throw new ProductApiError('The server returned an invalid product list.');
  }
  return {
    products: response.products.map(requireProduct),
    pagination: response.pagination,
  };
}

export async function getAdminProducts(options, token) {
  const query = createQueryString(options);
  const response = await request(
    `/products/admin${query ? `?${query}` : ''}`,
    { token },
  );
  if (!Array.isArray(response.products) || !response.pagination) {
    throw new ProductApiError('The server returned an invalid product list.');
  }
  return {
    products: response.products.map(requireProduct),
    pagination: response.pagination,
  };
}

export async function getProduct(id) {
  const response = await request(`/products/${encodeURIComponent(id)}`);
  return requireProduct(response.product);
}

export async function createProduct(product, token) {
  const response = await request('/products', {
    method: 'POST',
    body: product,
    token,
  });
  return requireProduct(response.product);
}

export async function updateProduct(id, product, token) {
  const response = await request(`/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: product,
    token,
  });
  return requireProduct(response.product);
}

export async function deactivateProduct(id, token) {
  const response = await request(`/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
  return requireProduct(response.product);
}
