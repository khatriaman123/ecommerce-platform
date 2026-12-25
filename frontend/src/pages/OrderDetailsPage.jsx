import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import OrderSummary from '../components/OrderSummary.jsx';
import useAuth from '../hooks/useAuth.js';
import useShop from '../hooks/useShop.js';
import * as orderService from '../services/orderService.js';
import { openRazorpayCheckout } from '../services/razorpayCheckout.js';

function OrderDetailsPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const { refresh: refreshShop } = useShop();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);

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

  async function handleRetryPayment() {
    if (!order) {
      return;
    }
    setIsRetryingPayment(true);
    setFeedback('');
    setError('');
    try {
      const intent = await orderService.retryRazorpayPayment(order.id, token);
      const result = await openRazorpayCheckout({
        order: intent.order,
        payment: intent.payment,
        customer: {
          fullName: order.customerSnapshot.fullName,
          email: order.customerSnapshot.email,
        },
        phone: order.customerSnapshot.phone,
      });

      if (result.type === 'success') {
        const confirmedOrder = await orderService.verifyRazorpayPayment(
          result.payment,
          token,
        );
        setOrder(confirmedOrder);
        await refreshShop();
        setFeedback('Payment was verified and your order is confirmed.');
      } else if (result.type === 'failed') {
        const message = `${result.message} The order remains unpaid; you can retry.`;
        await loadOrder();
        setError(message);
      } else {
        setFeedback('Payment was not confirmed. The order remains unpaid.');
        await loadOrder();
      }
    } catch (requestError) {
      await loadOrder();
      setError(requestError.message);
    } finally {
      setIsRetryingPayment(false);
    }
  }

  const canRetryPayment = Boolean(
    order
    && order.paymentMethod === 'RAZORPAY'
    && ['pending', 'failed'].includes(order.paymentStatus)
    && order.status === 'pending',
  );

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
          {canRetryPayment && (
            <div className="order-payment-retry">
              <p>
                Payment is {order.paymentStatus}. You can retry the same reserved payment
                order; stock will not be deducted again.
              </p>
              <button
                className="button-link"
                type="button"
                disabled={isRetryingPayment}
                onClick={handleRetryPayment}
              >
                {isRetryingPayment ? 'Opening secure payment…' : 'Retry online payment'}
              </button>
            </div>
          )}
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
