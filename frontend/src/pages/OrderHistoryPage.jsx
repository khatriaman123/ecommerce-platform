import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import useShop from '../hooks/useShop.js';
import * as orderService from '../services/orderService.js';
import formatPrice from '../utils/formatPrice.js';
import { formatOrderDate, formatOrderStatus } from '../utils/orderUtils.js';

function OrderHistoryPage() {
  const { token } = useAuth();
  const { refresh: refreshShop } = useShop();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingOrderId, setPendingOrderId] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    orderService.getMyOrders({ page, limit: 10 }, token)
      .then((result) => {
        if (active) {
          setOrders(result.orders);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [page, reloadKey, token]);

  async function handleCancel(order) {
    if (!window.confirm(`Cancel order ${order.orderNumber}?`)) {
      return;
    }
    setPendingOrderId(order.id);
    setFeedback('');
    setError('');
    try {
      await orderService.cancelMyOrder(order.id, token);
      await refreshShop();
      setFeedback(`Order ${order.orderNumber} was cancelled.`);
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPendingOrderId('');
    }
  }

  return (
    <section className="order-page" aria-labelledby="orders-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Your purchases</p>
          <h1 id="orders-heading">My orders</h1>
          <p>Review your order status, delivery details and previous purchases.</p>
        </div>
        <Link className="text-link" to="/products">Continue shopping</Link>
      </div>

      {error && (
        <div className="shop-error" role="alert">
          <p>{error}</p>
          <button
            className="product-form-cancel"
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {feedback && <p className="shop-feedback" role="status">{feedback}</p>}

      {isLoading ? (
        <p className="catalog-state" role="status">Loading your orders…</p>
      ) : orders.length === 0 ? (
        <div className="shop-empty-state">
          <h2>No orders yet</h2>
          <p>Your placed orders will appear here.</p>
          <Link className="button-link" to="/products">Browse products</Link>
        </div>
      ) : (
        <>
          <div className="order-history-list">
            {orders.map((order) => (
              <article className="order-history-card" key={order.id}>
                <div className="order-history-main">
                  <div>
                    <p className="eyebrow">Order number</p>
                    <h2>{order.orderNumber}</h2>
                    <p className="order-history-date">{formatOrderDate(order.createdAt)}</p>
                  </div>
                  <span className={`order-status-pill order-status-${order.status}`}>
                    {formatOrderStatus(order.status)}
                  </span>
                </div>
                <div className="order-history-items">
                  {order.items.map((item) => (
                    <p key={item.productId}>
                      {item.productName} <span>× {item.quantity}</span>
                    </p>
                  ))}
                </div>
                <div className="order-history-footer">
                  <div className="order-history-payment">
                    <p>Total <strong>{formatPrice(order.total)}</strong></p>
                    <p>
                      Payment: {order.paymentMethod} · {formatOrderStatus(order.paymentStatus)}
                    </p>
                  </div>
                  <div className="order-actions">
                    <Link className="text-link" to={`/orders/${order.id}`}>
                      View details
                    </Link>
                    {order.canCancel && (
                      <button
                        className="remove-item-button"
                        type="button"
                        disabled={pendingOrderId !== ''}
                        onClick={() => handleCancel(order)}
                      >
                        {pendingOrderId === order.id ? 'Cancelling…' : 'Cancel order'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <nav className="order-pagination" aria-label="Order pages">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </button>
              <span>Page {pagination.page} of {pagination.totalPages}</span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export default OrderHistoryPage;
