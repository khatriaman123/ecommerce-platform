import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from '../components/SafeImage.jsx';
import useShop from '../hooks/useShop.js';
import formatPrice from '../utils/formatPrice.js';

function WishlistPage() {
  const {
    addToCart,
    error,
    isCustomer,
    isLoading,
    refresh,
    removeFromWishlist,
    wishlist,
  } = useShop();
  const [pendingItem, setPendingItem] = useState('');
  const [feedback, setFeedback] = useState('');
  const [hasError, setHasError] = useState(false);

  async function runAction(productId, operation, successMessage) {
    setPendingItem(productId);
    setFeedback('');
    setHasError(false);
    try {
      await operation();
      setFeedback(successMessage);
    } catch (actionError) {
      setFeedback(actionError.message);
      setHasError(true);
    } finally {
      setPendingItem('');
    }
  }

  if (isLoading) {
    return <p className="catalog-state" role="status">Loading your wishlist…</p>;
  }

  if (!isCustomer) {
    return (
      <section className="shop-page" aria-labelledby="wishlist-heading">
        <p className="eyebrow">Keep your favorites close</p>
        <h1 id="wishlist-heading">Wishlist</h1>
        <div className="catalog-state">
          <p>Sign in with a Customer account to save products to your wishlist.</p>
          <Link className="button-link" to="/login">Sign in</Link>
          {' '}
          <Link className="text-link" to="/products">Browse products</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="shop-page" aria-labelledby="wishlist-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Keep your favorites close</p>
          <h1 id="wishlist-heading">Wishlist</h1>
        </div>
        <Link className="text-link" to="/products">Browse products</Link>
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

      {error ? null : wishlist.items.length === 0 ? (
        <div className="shop-empty-state">
          <h2>Your wishlist is empty</h2>
          <p>Save products here and come back to them anytime.</p>
          <Link className="button-link" to="/products">Browse products</Link>
        </div>
      ) : (
        <div className="wishlist-grid">
          {wishlist.items.map((item) => {
            const product = item.product;
            const name = product?.name || 'Unavailable product';

            return (
              <article className="wishlist-item product-card" key={item.productId}>
                <div className="product-image-frame wishlist-image">
                  {product ? (
                    <SafeImage
                      className="product-image"
                      src={product.imageUrl}
                      alt={name}
                    />
                  ) : (
                    <div className="safe-image-fallback">Product unavailable</div>
                  )}
                  {product?.category && (
                    <span className="product-category">{product.category}</span>
                  )}
                </div>
                <div className="product-card-content">
                  {item.isAvailable ? (
                    <h2><Link to={`/products/${product.id}`}>{name}</Link></h2>
                  ) : (
                    <h2>{name}</h2>
                  )}
                  <p className="product-price">
                    {product ? formatPrice(product.price) : 'Price unavailable'}
                  </p>
                  {!item.isAvailable && (
                    <p className="stock-unavailable">This product is currently unavailable.</p>
                  )}
                  <div className="wishlist-item-actions">
                    <button
                      className="button-link"
                      type="button"
                      disabled={pendingItem !== '' || !item.isAvailable}
                      onClick={() => runAction(
                        item.productId,
                        () => addToCart(item.productId),
                        'Added to your cart.',
                      )}
                    >
                      {pendingItem === item.productId ? 'Working…' : 'Add to cart'}
                    </button>
                    <button
                      className="product-form-cancel"
                      type="button"
                      disabled={pendingItem !== ''}
                      onClick={() => runAction(
                        item.productId,
                        () => removeFromWishlist(item.productId),
                        'Removed from your wishlist.',
                      )}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default WishlistPage;
