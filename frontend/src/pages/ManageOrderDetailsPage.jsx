import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary.jsx';
import useAuth from '../hooks/useAuth.js';
import * as orderService from '../services/orderService.js';
import {
  formatOrderStatus,
  ORDER_STATUS_OPTIONS,
} from '../utils/orderUtils.js';

function ManageOrderDetailsPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const [order, setOrder] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadOrder = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const loadedOrder = await orderService.getManagedOrder(id, token);
      setOrder(loadedOrder);
      setSelectedStatus('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  async function handleStatusUpdate(event) {
    event.preventDefault();
    if (!selectedStatus) {
      return;
    }
    setIsSaving(true);
    setError('');
    setFeedback('');
    try {
      const updatedOrder = await orderService.updateManagedOrderStatus(
        id,
        selectedStatus,
        token,
      );
      setOrder(updatedOrder);
      setSelectedStatus('');
      setFeedback(`Order status updated to ${formatOrderStatus(updatedOrder.status)}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="order-page" aria-labelledby="manage-order-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Staff tools</p>
          <h1 id="manage-order-heading">
            {order ? order.orderNumber : 'Order details'}
          </h1>
        </div>
        <Link className="text-link" to="/manage/orders">Back to orders</Link>
      </div>

      {error && <p className="auth-api-error" role="alert">{error}</p>}
      {feedback && <p className="shop-feedback" role="status">{feedback}</p>}
      {isLoading ? (
        <p className="catalog-state" role="status">Loading order details…</p>
      ) : order ? (
        <>
          <OrderSummary order={order} />
          <form className="order-status-form" onSubmit={handleStatusUpdate}>
            <label htmlFor="next-order-status">Update order status</label>
            {order.allowedNextStatuses.length > 0 ? (
              <>
                <select
                  id="next-order-status"
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  required
                >
                  <option value="" disabled>Choose the next status</option>
                  {ORDER_STATUS_OPTIONS
                    .filter((status) => order.allowedNextStatuses.includes(status))
                    .map((status) => (
                      <option value={status} key={status}>
                        {formatOrderStatus(status)}
                      </option>
                    ))}
                </select>
                <button
                  className="button-link"
                  type="submit"
                  disabled={isSaving || !selectedStatus}
                >
                  {isSaving ? 'Saving…' : 'Update status'}
                </button>
              </>
            ) : (
              <p>This order is complete and has no further status transitions.</p>
            )}
          </form>
        </>
      ) : (
        <div className="shop-empty-state">
          <h2>Order unavailable</h2>
          <p>This order could not be found.</p>
          <Link className="button-link" to="/manage/orders">Back to orders</Link>
        </div>
      )}
    </section>
  );
}

export default ManageOrderDetailsPage;
