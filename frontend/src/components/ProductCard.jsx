import { useState } from 'react';
import SafeImage from './SafeImage.jsx';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

function ProductCard({ product }) {
  const [feedback, setFeedback] = useState('');

  return (
    <article className="product-card">
      <div className="product-image-frame">
        <SafeImage
          className="product-image"
          src={product.imageUrl}
          alt={product.name}
        />
        <span className="product-category">{product.category}</span>
      </div>
      <div className="product-card-content">
        <h3>{product.name}</h3>
        <p className="product-price">{inrFormatter.format(product.price)}</p>
        <div className="product-card-actions">
          <button
            className="button-link product-action-primary"
            type="button"
            onClick={() => setFeedback('Cart functionality is coming soon.')}
          >
            Add to cart
          </button>
          <button
            className="product-details-button"
            type="button"
            onClick={() => setFeedback('Product details will be available soon.')}
          >
            Details
          </button>
        </div>
        <p className="product-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      </div>
    </article>
  );
}

export default ProductCard;
