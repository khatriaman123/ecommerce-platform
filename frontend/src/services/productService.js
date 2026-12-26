import { ApiError as ProductApiError, request } from './apiClient.js';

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
    || (
      product.imagePublicId !== null
      && typeof product.imagePublicId !== 'undefined'
      && typeof product.imagePublicId !== 'string'
    )
  ) {
    throw new ProductApiError('The server returned incomplete product data.');
  }
  return product;
}

function productRequestBody(productData) {
  const { imageFile, ...product } = productData;
  if (!imageFile) {
    return product;
  }

  const formData = new FormData();
  formData.append('product', JSON.stringify(product));
  formData.append('image', imageFile);
  return formData;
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
    body: productRequestBody(product),
    token,
  });
  return requireProduct(response.product);
}

export async function updateProduct(id, product, token) {
  const response = await request(`/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: productRequestBody(product),
    token,
  });
  return {
    product: requireProduct(response.product),
    warning: typeof response.warning === 'string' ? response.warning : null,
  };
}

export async function deactivateProduct(id, token) {
  const response = await request(`/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
  return requireProduct(response.product);
}
