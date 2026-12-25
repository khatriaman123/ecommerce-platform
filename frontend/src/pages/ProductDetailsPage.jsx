import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SafeImage from '../components/SafeImage.jsx';
import ProductActions from '../components/ProductActions.jsx';
import { getProduct } from '../services/productService.js';
import formatPrice from '../utils/formatPrice.js';

function ProductDetailsPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setProduct(null);
    setIsLoading(true);
    setError('');

    getProduct(id)
      .then((result) => {
        if (isCurrent) {
          setProduct(result);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(
            requestError.status === 400 || requestError.status === 404
              ? 'This product is unavailable.'
              : requestError.message,
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [id]);

  if (isLoading) {
    return <p className="catalog-state" role="status">Loading product…</p>;
  }

  if (error || !product) {
    return (
      <section className="catalog-state" role="alert">
        <h1>Product unavailable</h1>
        <p>{error || 'This product could not be found.'}</p>
        <Link className="text-link" to="/products">Browse products</Link>
      </section>
    );
  }

  return (
    <section className="product-details-page">
      <Link className="text-link" to="/products">← Back to products</Link>
      <article className="product-details-layout">
        <div className="product-details-image">
          <SafeImage
            key={product.id}
            src={product.imageUrl}
            alt={product.name}
            priority
          />
        </div>
        <div className="product-details-copy">
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="product-details-price">{formatPrice(product.price)}</p>
          <p className="product-details-description">{product.description}</p>
          <p className={product.stockQuantity > 0 ? 'stock-available' : 'stock-unavailable'}>
            {product.stockQuantity > 0
              ? `${product.stockQuantity} available`
              : 'Currently out of stock'}
          </p>
          <ProductActions product={product} />
        </div>
      </article>
    </section>
  );
}

export default ProductDetailsPage;
