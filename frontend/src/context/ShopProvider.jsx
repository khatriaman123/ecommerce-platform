import { useCallback, useEffect, useState } from 'react';
import useAuth from '../hooks/useAuth.js';
import * as shopService from '../services/shopService.js';
import ShopContext from './ShopContext.js';

const emptyCart = { items: [], itemCount: 0, subtotal: 0, total: 0 };
const emptyWishlist = { items: [] };

function ShopProvider({ children }) {
  const { isLoading: isAuthLoading, token, user } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [wishlist, setWishlist] = useState(emptyWishlist);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const isCustomer = Boolean(user && user.role === 'Customer' && token);

  const refresh = useCallback(async () => {
    if (!isCustomer) {
      setCart(emptyCart);
      setWishlist(emptyWishlist);
      setIsLoading(false);
      setError('');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const [nextCart, nextWishlist] = await Promise.all([
        shopService.getCart(token),
        shopService.getWishlist(token),
      ]);
      setCart(nextCart);
      setWishlist(nextWishlist);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [isCustomer, token]);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!isCustomer) {
      setCart(emptyCart);
      setWishlist(emptyWishlist);
      setIsLoading(false);
      setError('');
      return;
    }

    refresh();
  }, [isAuthLoading, isCustomer, refresh]);

  async function addToCart(productId, quantity = 1) {
    const nextCart = await shopService.addCartItem(
      { productId, quantity },
      token,
    );
    setCart(nextCart);
    setError('');
    return nextCart;
  }

  async function updateCartQuantity(productId, quantity) {
    const nextCart = await shopService.updateCartItem(productId, quantity, token);
    setCart(nextCart);
    setError('');
    return nextCart;
  }

  async function removeFromCart(productId) {
    const nextCart = await shopService.removeCartItem(productId, token);
    setCart(nextCart);
    setError('');
    return nextCart;
  }

  async function clearCart() {
    const nextCart = await shopService.clearCart(token);
    setCart(nextCart);
    setError('');
    return nextCart;
  }

  async function addToWishlist(productId) {
    const nextWishlist = await shopService.addWishlistItem(productId, token);
    setWishlist(nextWishlist);
    setError('');
    return nextWishlist;
  }

  async function removeFromWishlist(productId) {
    const nextWishlist = await shopService.removeWishlistItem(productId, token);
    setWishlist(nextWishlist);
    setError('');
    return nextWishlist;
  }

  const value = {
    cart,
    wishlist,
    isLoading,
    isCustomer,
    error,
    refresh,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    addToWishlist,
    removeFromWishlist,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export default ShopProvider;
