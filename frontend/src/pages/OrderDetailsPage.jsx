import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary.jsx';
import useAuth from '../hooks/useAuth.js';
import useShop from '../hooks/useShop.js';
import * as orderService from '../services/orderService.js';

function OrderDetailsPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const { refresh: refreshShop } = useShop();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setOrder(await orderService.getMyOrder(id, token));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  async function handleCancel() {
    if (!order || !window.confirm(`Cancel order ${order.orderNumber}?`)) {
      return;
    }
    setIsCancelling(true);
    setFeedback('');
    setError('');
    try {
      setOrder(await orderService.cancelMyOrder(order.id, token));
      await refreshShop();
      setFeedback('Your order was cancelled.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <section className="order-page" aria-labelledby="order-detail-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Order details</p>
          <h1 id="order-detail-heading">
            {order ? order.orderNumber : 'Your order'}
          </h1>
        </div>
        <Link className="text-link" to="/orders">Back to my orders</Link>
      </div>

      {error && <p className="auth-api-error" role="alert">{error}</p>}
      {feedback && <p className="shop-feedback" role="status">{feedback}</p>}
      {isLoading ? (
        <p className="catalog-state" role="status">Loading order details…</p>
      ) : order ? (
        <>
          <OrderSummary order={order} />
          {order.canCancel && (
            <button
              className="remove-item-button order-cancel-action"
              type="button"
              disabled={isCancelling}
              onClick={handleCancel}
            >
              {isCancelling ? 'Cancelling…' : 'Cancel this order'}
            </button>
          )}
        </>
      ) : (
        <div className="shop-empty-state">
          <h2>Order unavailable</h2>
          <p>This order may not exist or may belong to another account.</p>
          <Link className="button-link" to="/orders">Go to my orders</Link>
        </div>
      )}
    </section>
  );
}

export default OrderDetailsPage;
