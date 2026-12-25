import { ApiError, request } from './apiClient.js';

function createQueryString(options) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value !== '' && value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function requireOrder(order) {
  if (
    !order
    || typeof order.id !== 'string'
    || typeof order.orderNumber !== 'string'
    || typeof order.status !== 'string'
    || typeof order.total !== 'number'
    || !Array.isArray(order.items)
  ) {
    throw new ApiError('The server returned incomplete order data.');
  }
  return order;
}

export async function placeOrder(order, token, idempotencyKey) {
  const response = await request('/orders', {
    method: 'POST',
    body: order,
    token,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return requireOrder(response.order);
}

export async function getMyOrders(options = {}, token) {
  const query = createQueryString(options);
  const response = await request(`/orders/my${query ? `?${query}` : ''}`, { token });
  if (!Array.isArray(response.orders) || !response.pagination) {
    throw new ApiError('The server returned an invalid order list.');
  }
  return {
    orders: response.orders.map(requireOrder),
    pagination: response.pagination,
  };
}

export async function getMyOrder(id, token) {
  const response = await request(`/orders/my/${encodeURIComponent(id)}`, { token });
  return requireOrder(response.order);
}

export async function cancelMyOrder(id, token) {
  const response = await request(
    `/orders/my/${encodeURIComponent(id)}/cancel`,
    { method: 'PATCH', token },
  );
  return requireOrder(response.order);
}

export async function getManagedOrders(options = {}, token) {
  const query = createQueryString(options);
  const response = await request(
    `/orders/manage${query ? `?${query}` : ''}`,
    { token },
  );
  if (!Array.isArray(response.orders) || !response.pagination) {
    throw new ApiError('The server returned an invalid order list.');
  }
  return {
    orders: response.orders.map(requireOrder),
    pagination: response.pagination,
  };
}

export async function getManagedOrder(id, token) {
  const response = await request(
    `/orders/manage/${encodeURIComponent(id)}`,
    { token },
  );
  return requireOrder(response.order);
}

export async function updateManagedOrderStatus(id, status, token) {
  const response = await request(
    `/orders/manage/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: { status }, token },
  );
  return requireOrder(response.order);
}
