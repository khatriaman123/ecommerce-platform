import { Link } from 'react-router-dom';
import SafeImage from './SafeImage.jsx';
import ProductActions from './ProductActions.jsx';
import formatPrice from '../utils/formatPrice.js';

function ProductCard({ product }) {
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
          <ProductActions product={product} />
          <Link className="product-details-button" to={`/products/${product.id}`}>
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
