import { ApiError, request } from './apiClient.js';

function requireCart(cart) {
  if (
    !cart
    || !Array.isArray(cart.items)
    || typeof cart.itemCount !== 'number'
    || typeof cart.subtotal !== 'number'
    || typeof cart.total !== 'number'
  ) {
    throw new ApiError('The server returned an invalid cart.');
  }
  return cart;
}

function requireWishlist(wishlist) {
  if (!wishlist || !Array.isArray(wishlist.items)) {
    throw new ApiError('The server returned an invalid wishlist.');
  }
  return wishlist;
}

export async function getCart(token) {
  const response = await request('/cart', { token });
  return requireCart(response.cart);
}

export async function addCartItem(item, token) {
  const response = await request('/cart/items', {
    method: 'POST',
    body: item,
    token,
  });
  return requireCart(response.cart);
}

export async function updateCartItem(productId, quantity, token) {
  const response = await request(`/cart/items/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: { quantity },
    token,
  });
  return requireCart(response.cart);
}

export async function removeCartItem(productId, token) {
  const response = await request(`/cart/items/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    token,
  });
  return requireCart(response.cart);
}

export async function clearCart(token) {
  const response = await request('/cart', { method: 'DELETE', token });
  return requireCart(response.cart);
}

export async function getWishlist(token) {
  const response = await request('/wishlist', { token });
  return requireWishlist(response.wishlist);
}

export async function addWishlistItem(productId, token) {
  const response = await request('/wishlist/items', {
    method: 'POST',
    body: { productId },
    token,
  });
  return requireWishlist(response.wishlist);
}

export async function removeWishlistItem(productId, token) {
  const response = await request(
    `/wishlist/items/${encodeURIComponent(productId)}`,
    { method: 'DELETE', token },
  );
  return requireWishlist(response.wishlist);
}
