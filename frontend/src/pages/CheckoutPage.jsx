import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SafeImage from '../components/SafeImage.jsx';
import useAuth from '../hooks/useAuth.js';
import useShop from '../hooks/useShop.js';
import * as orderService from '../services/orderService.js';
import { openRazorpayCheckout } from '../services/razorpayCheckout.js';
import formatPrice from '../utils/formatPrice.js';

function createRequestKey() {
  return globalThis.crypto?.randomUUID?.()
    || `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function CheckoutPage() {
  const { token, user } = useAuth();
  const { cart, error: cartError, isLoading, refresh } = useShop();
  const navigate = useNavigate();
  const requestKey = useRef(createRequestKey());
  const isSubmittingRef = useRef(false);
  const [form, setForm] = useState({
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [paymentOrderId, setPaymentOrderId] = useState('');

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmittingRef.current) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setError('');
    try {
      const checkoutDetails = {
        phone: form.phone,
        paymentMethod,
        deliveryAddress: {
          line1: form.line1,
          line2: form.line2,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        },
      };

      if (paymentMethod === 'COD') {
        const order = await orderService.placeOrder(
          checkoutDetails,
          token,
          requestKey.current,
        );
        await refresh();
        navigate(`/order-confirmation/${order.id}`, { state: { order } });
        return;
      }

      const intent = await orderService.createRazorpayOrder(
        checkoutDetails,
        token,
        requestKey.current,
      );
      setPaymentOrderId(intent.order.id);
      const checkoutResult = await openRazorpayCheckout({
        order: intent.order,
        payment: intent.payment,
        customer: user,
        phone: form.phone,
      });

      if (checkoutResult.type === 'dismissed') {
        setError(
          'Payment was not confirmed. Your cart is unchanged; you can retry from the order details.',
        );
        return;
      }
      if (checkoutResult.type === 'failed') {
        setError(
          `${checkoutResult.message} Your cart is unchanged; you can retry from the order details.`,
        );
        return;
      }

      const order = await orderService.verifyRazorpayPayment(
        checkoutResult.payment,
        token,
      );
      await refresh();
      navigate(`/order-confirmation/${order.id}`, { state: { order } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const unavailableItems = cart.items.filter((item) => !item.isAvailable);

  if (isLoading) {
    return <p className="catalog-state" role="status">Loading checkout…</p>;
  }

  if (cart.items.length === 0) {
    return (
      <section className="checkout-page" aria-labelledby="checkout-heading">
        <p className="eyebrow">Almost there</p>
        <h1 id="checkout-heading">Checkout</h1>
        <div className="shop-empty-state">
          <h2>Your cart is empty</h2>
          <p>Add a product before starting checkout.</p>
          <Link className="button-link" to="/products">Browse products</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="checkout-page" aria-labelledby="checkout-heading">
      <div className="shop-page-heading">
        <div>
          <p className="eyebrow">Almost there</p>
          <h1 id="checkout-heading">Checkout</h1>
          <p>Review your delivery details and choose how to pay.</p>
        </div>
        <Link className="text-link" to="/cart">Back to cart</Link>
      </div>

      {cartError && (
        <div className="shop-error" role="alert">
          <p>{cartError}</p>
          <button className="product-form-cancel" type="button" onClick={refresh}>
            Refresh cart
          </button>
        </div>
      )}
      {error && <p className="auth-api-error" role="alert">{error}</p>}
      {error && paymentOrderId && (
        <p className="checkout-payment-retry">
          <Link className="text-link" to={`/orders/${paymentOrderId}`}>
            View payment status and retry
          </Link>
        </p>
      )}

      <div className="checkout-layout">
        <form className="checkout-form-panel" onSubmit={handleSubmit}>
          <section aria-labelledby="contact-heading">
            <h2 id="contact-heading">Contact information</h2>
            <div className="checkout-account-summary">
              <p><strong>{user.fullName}</strong></p>
              <p>{user.email}</p>
            </div>
            <label className="checkout-field" htmlFor="checkout-phone">
              Phone number
              <input
                id="checkout-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={updateField}
                autoComplete="tel"
                pattern="\+?[0-9][0-9 \-]{6,23}"
                maxLength={24}
                required
                disabled={Boolean(paymentOrderId)}
              />
            </label>
          </section>

          <section aria-labelledby="address-heading">
            <h2 id="address-heading">Delivery address</h2>
            <div className="checkout-fields-grid">
              <label className="checkout-field checkout-field-wide" htmlFor="address-line1">
                Address line 1
                <input
                  id="address-line1"
                  name="line1"
                  value={form.line1}
                  onChange={updateField}
                  autoComplete="address-line1"
                  minLength={3}
                  maxLength={150}
                  required
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
              <label className="checkout-field checkout-field-wide" htmlFor="address-line2">
                Address line 2 <span>(optional)</span>
                <input
                  id="address-line2"
                  name="line2"
                  value={form.line2}
                  onChange={updateField}
                  autoComplete="address-line2"
                  maxLength={150}
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
              <label className="checkout-field" htmlFor="address-city">
                City
                <input
                  id="address-city"
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  autoComplete="address-level2"
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
              <label className="checkout-field" htmlFor="address-state">
                State or province
                <input
                  id="address-state"
                  name="state"
                  value={form.state}
                  onChange={updateField}
                  autoComplete="address-level1"
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
              <label className="checkout-field" htmlFor="address-postal">
                Postal code
                <input
                  id="address-postal"
                  name="postalCode"
                  value={form.postalCode}
                  onChange={updateField}
                  autoComplete="postal-code"
                  minLength={3}
                  maxLength={20}
                  required
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
              <label className="checkout-field" htmlFor="address-country">
                Country
                <input
                  id="address-country"
                  name="country"
                  value={form.country}
                  onChange={updateField}
                  autoComplete="country-name"
                  minLength={2}
                  maxLength={80}
                  required
                  disabled={Boolean(paymentOrderId)}
                />
              </label>
            </div>
          </section>

          <section aria-labelledby="payment-heading">
            <h2 id="payment-heading">Payment method</h2>
            <label className="payment-choice">
              <input
                type="radio"
                name="payment"
                value="COD"
                checked={paymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
                disabled={Boolean(paymentOrderId)}
              />
              <span>
                <strong>Cash on Delivery</strong>
                <small>Pay when your order arrives. No online payment is taken now.</small>
              </span>
            </label>
            <label className="payment-choice">
              <input
                type="radio"
                name="payment"
                value="RAZORPAY"
                checked={paymentMethod === 'RAZORPAY'}
                onChange={() => setPaymentMethod('RAZORPAY')}
                disabled={Boolean(paymentOrderId)}
              />
              <span>
                <strong>Online Payment with Razorpay</strong>
                <small>
                  Pay securely with a Razorpay Test Mode checkout. Your order is confirmed
                  only after the server verifies the captured payment.
                </small>
              </span>
            </label>
          </section>

          {unavailableItems.length > 0 && (
            <p className="auth-api-error" role="alert">
              Some cart items are unavailable. Remove or adjust them before placing your order.
              {' '}
              <Link to="/cart">Review cart</Link>
            </p>
          )}
          <button
            className="button-link checkout-submit"
            type="submit"
            disabled={
              isSubmitting
              || Boolean(paymentOrderId)
              || Boolean(cartError)
              || unavailableItems.length > 0
            }
          >
            {isSubmitting
              ? paymentMethod === 'COD' ? 'Placing order…' : 'Opening secure payment…'
              : `Place order · ${formatPrice(cart.total)}`}
          </button>
        </form>

        <aside className="checkout-summary-panel" aria-label="Order summary">
          <h2>Your items</h2>
          <div className="checkout-items">
            {cart.items.map((item) => (
              <div className="checkout-item" key={item.productId}>
                {item.product && (
                  <SafeImage
                    className="checkout-item-image"
                    src={item.product.imageUrl}
                    alt={item.product.name}
                  />
                )}
                <div>
                  <strong>{item.product?.name || 'Unavailable product'}</strong>
                  <span>Qty {item.quantity}</span>
                </div>
                <strong>
                  {item.isAvailable ? formatPrice(item.lineTotal) : 'Unavailable'}
                </strong>
              </div>
            ))}
          </div>
          <div className="cart-summary-row">
            <span>Subtotal</span>
            <strong>{formatPrice(cart.subtotal)}</strong>
          </div>
          <div className="cart-summary-row cart-summary-total">
            <span>Total</span>
            <strong>{formatPrice(cart.total)}</strong>
          </div>
          <p>The server rechecks stock and recalculates the total when you place the order.</p>
        </aside>
      </div>
    </section>
  );
}

export default CheckoutPage;
