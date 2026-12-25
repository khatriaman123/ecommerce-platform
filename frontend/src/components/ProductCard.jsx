import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from './SafeImage.jsx';
import formatPrice from '../utils/formatPrice.js';

function ProductCard({ product }) {
  const [feedback, setFeedback] = useState('');

  return (
    <article className="product-card">
      <div className="product-image-frame">
        <SafeImage
          key={product.id}
          className="product-image"
          src={product.imageUrl}
          alt={product.name}
        />
        <span className="product-category">{product.category}</span>
      </div>
      <div className="product-card-content">
        <h3>{product.name}</h3>
        <p className="product-price">{formatPrice(product.price)}</p>
        <div className="product-card-actions">
          <button
            className="button-link product-action-primary"
            type="button"
            onClick={() => setFeedback('Cart functionality is coming soon.')}
          >
            Add to cart
          </button>
          <Link className="product-details-button" to={`/products/${product.id}`}>
            Details
          </Link>
        </div>
        <p className="product-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      </div>
    </article>
  );
}

export default ProductCard;
