import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard.jsx';
import { getProducts } from '../services/productService.js';
import productCategories from '../utils/productCategories.js';

function ProductCatalogPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || '';
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    category: productCategories.includes(initialCategory) ? initialCategory : '',
    sort: 'newest',
    page: 1,
    limit: 12,
  });
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError('');

    getProducts(filters)
      .then((result) => {
        if (isCurrent) {
          setProducts(result.products);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message);
          setProducts([]);
          setPagination(null);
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
  }, [filters]);

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));
  }

  function handleSearch(event) {
    event.preventDefault();
    updateFilter('search', searchInput.trim());
  }

  return (
    <section className="catalog-page" aria-labelledby="catalog-heading">
      <div className="catalog-heading">
        <div>
          <p className="eyebrow">Find something you love</p>
          <h1 id="catalog-heading">Shop all products</h1>
          <p>Browse the latest products across our collection.</p>
        </div>
        <Link className="text-link" to="/">Back to home</Link>
      </div>

      <form className="catalog-toolbar" onSubmit={handleSearch}>
        <div className="catalog-search">
          <label className="visually-hidden" htmlFor="product-search">
            Search products
          </label>
          <input
            id="product-search"
            name="search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search product names"
            maxLength={100}
          />
          <button className="button-link" type="submit">Search</button>
        </div>
        <div className="catalog-filter">
          <label htmlFor="category-filter">Category</label>
          <select
            id="category-filter"
            value={filters.category}
            onChange={(event) => updateFilter('category', event.target.value)}
          >
            <option value="">All categories</option>
            {productCategories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>
        <div className="catalog-filter">
          <label htmlFor="price-sort">Sort by</label>
          <select
            id="price-sort"
            value={filters.sort}
            onChange={(event) => updateFilter('sort', event.target.value)}
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
      </form>

      {isLoading && <p className="catalog-state" role="status">Loading products…</p>}
      {!isLoading && error && (
        <div className="catalog-state catalog-error" role="alert">
          <p>{error}</p>
          <button
            className="product-form-cancel"
            type="button"
            onClick={() => setFilters((current) => ({ ...current }))}
          >
            Try again
          </button>
        </div>
      )}
      {!isLoading && !error && products.length === 0 && (
        <p className="catalog-state">No products match your search yet.</p>
      )}
      {!isLoading && !error && products.length > 0 && (
        <>
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <div className="catalog-pagination" aria-label="Product pages">
            <button
              className="product-form-cancel"
              type="button"
              onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              disabled={!pagination || pagination.page <= 1}
            >
              Previous
            </button>
            <span>
              Page {pagination?.page ?? 1} of {pagination?.totalPages ?? 1}
            </span>
            <button
              className="product-form-cancel"
              type="button"
              onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
              disabled={!pagination || pagination.page >= pagination.totalPages}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export default ProductCatalogPage;
