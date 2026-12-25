import products from '../data/products.js';
import ProductCard from './ProductCard.jsx';

function FeaturedProducts() {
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
        <p className="section-heading-note">A few good things to get you started.</p>
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export default FeaturedProducts;
