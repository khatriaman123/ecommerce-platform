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

function requirePaymentIntent(response) {
  const payment = response.payment;
  const order = response.order;
  if (
    !payment
    || typeof payment.keyId !== 'string'
    || typeof payment.orderId !== 'string'
    || !Number.isSafeInteger(payment.amount)
    || payment.amount <= 0
    || payment.currency !== 'INR'
    || !order
    || typeof order.id !== 'string'
    || typeof order.orderNumber !== 'string'
  ) {
    throw new ApiError('The server returned incomplete payment details.');
  }
  return { order, payment };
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

export async function createRazorpayOrder(order, token, idempotencyKey) {
  const response = await request('/orders/razorpay', {
    method: 'POST',
    body: order,
    token,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return requirePaymentIntent(response);
}

export async function retryRazorpayPayment(id, token) {
  const response = await request(
    `/orders/${encodeURIComponent(id)}/razorpay/retry`,
    { method: 'POST', token },
  );
  return requirePaymentIntent(response);
}

export async function verifyRazorpayPayment(payment, token) {
  const response = await request('/orders/razorpay/verify', {
    method: 'POST',
    body: {
      razorpay_order_id: payment.razorpay_order_id,
      razorpay_payment_id: payment.razorpay_payment_id,
      razorpay_signature: payment.razorpay_signature,
    },
    token,
  });
  const order = requireOrder(response.order);
  if (order.paymentStatus !== 'paid') {
    throw new ApiError('The server has not confirmed payment for this order.');
  }
  return order;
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
