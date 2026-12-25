import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from '../components/SafeImage.jsx';
import useShop from '../hooks/useShop.js';
import formatPrice from '../utils/formatPrice.js';

function CartPage() {
  const {
    cart,
    clearCart,
    error,
    isCustomer,
    isLoading,
    refresh,
    removeFromCart,
    updateCartQuantity,
  } = useShop();
  const [pendingAction, setPendingAction] = useState('');
  const [feedback, setFeedback] = useState('');
  const [hasError, setHasError] = useState(false);

  async function runAction(action, operation, successMessage) {
    setPendingAction(action);
    setFeedback('');
    setHasError(false);
    try {
      await operation();
      setFeedback(successMessage);
    } catch (actionError) {
      setFeedback(actionError.message);
      setHasError(true);
    } finally {
      setPendingAction('');
    }
  }

  if (isLoading) {
    return <p className="catalog-state" role="status">Loading your cart…</p>;
  }

  if (!isCustomer) {
    return (
      <section className="shop-page" aria-labelledby="cart-heading">
        <p className="eyebrow">Your saved items</p>
        <h1 id="cart-heading">Shopping cart</h1>
        <div className="catalog-state">
          <p>
            Sign in with a Customer account to save cart items across visits.
          </p>
          <Link className="button-link" to="/login">Sign in</Link>
          {' '}
          <Link className="text-link" to="/products">Continue shopping</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="shop-page" aria-labelledby="cart-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Your saved items</p>
          <h1 id="cart-heading">Shopping cart</h1>
        </div>
        <Link className="text-link" to="/products">Continue shopping</Link>
      </div>

      {error && (
        <div className="shop-error" role="alert">
          <p>{error}</p>
          <button className="product-form-cancel" type="button" onClick={refresh}>
            Try again
          </button>
        </div>
      )}
      {feedback && (
        <p className={hasError ? 'shop-feedback shop-feedback-error' : 'shop-feedback'} role={hasError ? 'alert' : 'status'}>
          {feedback}
        </p>
      )}

      {error ? null : cart.items.length === 0 ? (
        <div className="shop-empty-state">
          <h2>Your cart is empty</h2>
          <p>Find something you love and it will be waiting here.</p>
          <Link className="button-link" to="/products">Browse products</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-item-list">
            {cart.items.map((item) => {
              const product = item.product;
              const name = product?.name || 'Unavailable product';
              const canAdjustUp = Boolean(
                item.isAvailable
                && product
                && item.quantity < product.stockQuantity,
              );

              return (
                <article className="cart-item" key={item.productId}>
                  <div className="shop-item-image">
                    {product ? (
                      <SafeImage src={product.imageUrl} alt={name} />
                    ) : (
                      <div className="safe-image-fallback">Product unavailable</div>
                    )}
                  </div>
                  <div className="shop-item-copy">
                    <p className="eyebrow">{product?.category || 'Unavailable'}</p>
                    {item.isAvailable ? (
                      <h2><Link to={`/products/${product.id}`}>{name}</Link></h2>
                    ) : (
                      <h2>{name}</h2>
                    )}
                    <p className="shop-item-price">{formatPrice(item.unitPrice)} each</p>
                    {!item.isAvailable && (
                      <p className="stock-unavailable">
                        This item is unavailable or the requested quantity exceeds stock.
                      </p>
                    )}
                    <div className="cart-item-controls">
                      <div className="quantity-control" aria-label={`Quantity for ${name}`}>
                        <button
                          type="button"
                          aria-label={`Decrease ${name} quantity`}
                          disabled={pendingAction !== '' || item.quantity <= 1}
                          onClick={() => runAction(
                            item.productId,
                            () => updateCartQuantity(item.productId, item.quantity - 1),
                            'Cart quantity updated.',
                          )}
                        >
                          −
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${name} quantity`}
                          disabled={pendingAction !== '' || !canAdjustUp}
                          onClick={() => runAction(
                            item.productId,
                            () => updateCartQuantity(item.productId, item.quantity + 1),
                            'Cart quantity updated.',
                          )}
                        >
                          +
                        </button>
                      </div>
                      <button
                        className="remove-item-button"
                        type="button"
                        disabled={pendingAction !== ''}
                        onClick={() => runAction(
                          item.productId,
                          () => removeFromCart(item.productId),
                          'Item removed from your cart.',
                        )}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p className="cart-line-total">
                    {item.isAvailable ? formatPrice(item.lineTotal) : 'Unavailable'}
                  </p>
                </article>
              );
            })}
          </div>

          <aside className="cart-summary" aria-label="Cart summary">
            <h2>Order summary</h2>
            <div className="cart-summary-row">
              <span>Subtotal</span>
              <strong>{formatPrice(cart.subtotal)}</strong>
            </div>
            <div className="cart-summary-row cart-summary-total">
              <span>Total</span>
              <strong>{formatPrice(cart.total)}</strong>
            </div>
            <p>Shipping and any applicable taxes are calculated later.</p>
            {cart.items.some((item) => !item.isAvailable) ? (
              <p className="stock-unavailable">
                Remove unavailable items before proceeding to checkout.
              </p>
            ) : error ? null : (
              <Link className="button-link cart-checkout-link" to="/checkout">
                Proceed to checkout
              </Link>
            )}
            <button
              className="product-form-cancel"
              type="button"
              disabled={pendingAction !== ''}
              onClick={() => runAction('clear', clearCart, 'Cart cleared.')}
            >
              Clear cart
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}

export default CartPage;
