import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from './ProductCard.jsx';
import { getProducts } from '../services/productService.js';

function FeaturedProducts() {
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;

    getProducts({ limit: 6, sort: 'newest' })
      .then((result) => {
        if (isCurrent) {
          setProducts(result.products);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message);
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
  }, []);

  return (
    <section
      className="content-section featured-section"
      id="featured-products"
      aria-labelledby="featured-heading"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">Picked for you</p>
          <h2 id="featured-heading">Featured finds</h2>
        </div>
        <Link className="text-link" to="/products">Browse all products</Link>
      </div>
      {isLoading && <p className="catalog-state" role="status">Loading featured products…</p>}
      {!isLoading && error && <p className="catalog-state" role="alert">{error}</p>}
      {!isLoading && !error && products.length === 0 && (
        <p className="catalog-state">New products are on their way. Check back soon.</p>
      )}
      {!isLoading && !error && products.length > 0 && (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

export default FeaturedProducts;
