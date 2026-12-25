import SafeImage from './SafeImage.jsx';
import formatPrice from '../utils/formatPrice.js';
import { formatOrderDate, formatOrderStatus } from '../utils/orderUtils.js';

function OrderSummary({ order }) {
  const address = order.deliveryAddress;

  return (
    <div className="order-detail-grid">
      <section className="order-detail-panel" aria-labelledby="ordered-items-heading">
        <h2 id="ordered-items-heading">Items</h2>
        <div className="order-items">
          {order.items.map((item) => (
            <article className="order-item" key={item.productId}>
              <div className="order-item-image">
                <SafeImage src={item.imageUrl} alt={item.productName} />
              </div>
              <div className="order-item-copy">
                <h3>{item.productName}</h3>
                <p>{item.quantity} × {formatPrice(item.priceAtPurchase)}</p>
              </div>
              <strong>{formatPrice(item.subtotal)}</strong>
            </article>
          ))}
        </div>
        <div className="cart-summary-row">
          <span>Subtotal</span>
          <strong>{formatPrice(order.subtotal)}</strong>
        </div>
        <div className="cart-summary-row cart-summary-total">
          <span>Total</span>
          <strong>{formatPrice(order.total)}</strong>
        </div>
      </section>

      <section className="order-detail-panel" aria-labelledby="delivery-heading">
        <h2 id="delivery-heading">Delivery and payment</h2>
        <dl className="order-contact-details">
          <div>
            <dt>Recipient</dt>
            <dd>{address.recipientName}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>
              {address.line1}
              {address.line2 && <>, {address.line2}</>}
              <br />
              {address.city}, {address.state} {address.postalCode}
              <br />
              {address.country}
            </dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{order.customerSnapshot.phone}</dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>{order.paymentMethod} · {formatOrderStatus(order.paymentStatus)}</dd>
          </div>
          {order.paymentId && (
            <div>
              <dt>Payment ID</dt>
              <dd>{order.paymentId}</dd>
            </div>
          )}
          <div>
            <dt>Order status</dt>
            <dd>{formatOrderStatus(order.status)}</dd>
          </div>
          <div>
            <dt>Placed</dt>
            <dd>{formatOrderDate(order.createdAt)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

export default OrderSummary;
