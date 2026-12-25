import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary.jsx';
import useAuth from '../hooks/useAuth.js';
import * as orderService from '../services/orderService.js';

function OrderConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const { token } = useAuth();
  const [order, setOrder] = useState(
    location.state?.order?.id === id ? location.state.order : null,
  );
  const [isLoading, setIsLoading] = useState(!order);
  const [error, setError] = useState('');

  const loadOrder = useCallback(async () => {
    if (order) {
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      setOrder(await orderService.getMyOrder(id, token));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [id, order, token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  return (
    <section className="order-page" aria-labelledby="confirmation-heading">
      <div className="order-confirmation-banner">
        <p className="eyebrow">Thank you for your order</p>
        <h1 id="confirmation-heading">Order placed successfully</h1>
        {order && (
          <p>
            Order number <strong>{order.orderNumber}</strong>
          </p>
        )}
      </div>

      {error && <p className="auth-api-error" role="alert">{error}</p>}
      {isLoading ? (
        <p className="catalog-state" role="status">Loading your order…</p>
      ) : order ? (
        <>
          <OrderSummary order={order} />
          <div className="order-confirmation-actions">
            <Link className="button-link" to={`/orders/${order.id}`}>View order details</Link>
            <Link className="text-link" to="/products">Continue shopping</Link>
          </div>
        </>
      ) : (
        <div className="shop-empty-state">
          <h2>Order details unavailable</h2>
          <p>The order could not be loaded. You can find it in your order history.</p>
          <Link className="button-link" to="/orders">My orders</Link>
        </div>
      )}
    </section>
  );
}

export default OrderConfirmationPage;
