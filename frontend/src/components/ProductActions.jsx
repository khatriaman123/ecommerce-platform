import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import useShop from '../hooks/useShop.js';

function ProductActions({ product }) {
  const { isAuthenticated } = useAuth();
  const {
    addToCart,
    addToWishlist,
    isCustomer,
    removeFromWishlist,
    wishlist,
  } = useShop();
  const [pendingAction, setPendingAction] = useState('');
  const [feedback, setFeedback] = useState('');
  const [hasError, setHasError] = useState(false);
  const isSaved = wishlist.items.some((item) => item.productId === product.id);

  async function runAction(action, operation, successMessage) {
    setPendingAction(action);
    setFeedback('');
    setHasError(false);
    try {
      await operation();
      setFeedback(successMessage);
    } catch (error) {
      setFeedback(error.message);
      setHasError(true);
    } finally {
      setPendingAction('');
    }
  }

  if (!isCustomer) {
    return isAuthenticated ? (
      <p className="product-actions-note" role="status">
        Shopping is available to Customer accounts.
      </p>
    ) : (
      <Link className="text-link" to="/login">Sign in to shop</Link>
    );
  }

  return (
    <div className="product-actions">
      <button
        className="button-link product-action-primary"
        type="button"
        disabled={pendingAction !== '' || product.stockQuantity < 1}
        onClick={() => runAction(
          'cart',
          () => addToCart(product.id),
          'Added to your cart.',
        )}
      >
        {pendingAction === 'cart' ? 'Adding…' : 'Add to cart'}
      </button>
      <button
        className="product-form-cancel"
        type="button"
        disabled={pendingAction !== ''}
        onClick={() => runAction(
          'wishlist',
          () => (isSaved
            ? removeFromWishlist(product.id)
            : addToWishlist(product.id)),
          isSaved ? 'Removed from your wishlist.' : 'Saved to your wishlist.',
        )}
      >
        {pendingAction === 'wishlist'
          ? 'Saving…'
          : isSaved ? 'Remove from wishlist' : 'Add to wishlist'}
      </button>
      <p
        className={hasError ? 'product-feedback product-feedback-error' : 'product-feedback'}
        role={hasError ? 'alert' : 'status'}
        aria-live={hasError ? 'assertive' : 'polite'}
      >
        {feedback}
      </p>
    </div>
  );
}

export default ProductActions;
