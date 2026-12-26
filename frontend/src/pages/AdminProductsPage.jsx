import { useEffect, useState } from 'react';
import ProductForm from '../components/ProductForm.jsx';
import useAuth from '../hooks/useAuth.js';
import {
  createProduct,
  deactivateProduct,
  getAdminProducts,
  updateProduct,
} from '../services/productService.js';
import formatPrice from '../utils/formatPrice.js';

function AdminProductsPage() {
  const { token } = useAuth();
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [editingProduct, setEditingProduct] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setLoadError('');

    getAdminProducts({ page, limit: 20, status: 'all', sort: 'newest' }, token)
      .then((result) => {
        if (isCurrent) {
          setProducts(result.products);
          setPagination(result.pagination);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setLoadError(requestError.message);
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
  }, [page, refreshKey, token]);

  async function handleSave(productData) {
    setFormError('');
    setActionError('');
    setMessage('');
    setIsSaving(true);

    try {
      if (editingProduct) {
        const result = await updateProduct(editingProduct.id, productData, token);
        setMessage(result.warning || 'Product updated.');
      } else {
        await createProduct(productData, token);
        setMessage('Product added.');
      }
      setEditingProduct(null);
      setPage(1);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeactivate(product) {
    const confirmed = window.confirm(
      `Delete "${product.name}" from the public catalog? Its record will be kept as inactive.`,
    );
    if (!confirmed) {
      return;
    }

    setActionError('');
    setFormError('');
    setMessage('');
    try {
      await deactivateProduct(product.id, token);
      setMessage('Product removed from the public catalog.');
      setPage(1);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  return (
    <section className="admin-products-page" aria-labelledby="admin-products-heading">
      <div className="admin-products-heading">
        <div>
          <p className="eyebrow">Admin tools</p>
          <h1 id="admin-products-heading">Product management</h1>
          <p>Add products, update details, or hide items from the public catalog.</p>
        </div>
      </div>

      <section className="admin-product-form-panel" aria-labelledby="product-form-heading">
        <h2 id="product-form-heading">
          {editingProduct ? 'Edit product' : 'Add a product'}
        </h2>
        <ProductForm
          key={editingProduct?.id ?? 'new'}
          product={editingProduct}
          submitting={isSaving}
          error={formError}
          onSubmit={handleSave}
          onCancel={editingProduct ? () => setEditingProduct(null) : undefined}
        />
      </section>

      {message && <p className="form-message" role="status">{message}</p>}
      {actionError && <p className="auth-api-error" role="alert">{actionError}</p>}

      <section className="admin-product-list" aria-labelledby="product-list-heading">
        <div className="admin-list-heading">
          <h2 id="product-list-heading">Products</h2>
          {pagination && <span>{pagination.total} total</span>}
        </div>
        {isLoading && <p className="catalog-state" role="status">Loading products…</p>}
        {!isLoading && loadError && (
          <p className="catalog-state" role="alert">{loadError}</p>
        )}
        {!isLoading && !loadError && products.length === 0 && (
          <p className="catalog-state">No products have been added yet.</p>
        )}
        {!isLoading && products.length > 0 && (
          <>
            <div className="admin-product-table-wrap">
              <table className="admin-product-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Category</th>
                    <th scope="col">Price</th>
                    <th scope="col">Stock</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <strong>{product.name}</strong>
                        <span className="admin-product-slug">{product.slug}</span>
                      </td>
                      <td>{product.category}</td>
                      <td>{formatPrice(product.price)}</td>
                      <td>{product.stockQuantity}</td>
                      <td>
                        <span className={`product-status ${product.isActive ? 'is-active' : 'is-inactive'}`}>
                          {product.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-product-actions">
                          <button
                            className="product-form-cancel"
                            type="button"
                            onClick={() => {
                              setFormError('');
                              setActionError('');
                              setMessage('');
                              setEditingProduct(product);
                            }}
                          >
                            Edit
                          </button>
                          {product.isActive && (
                            <button
                              className="product-deactivate-button"
                              type="button"
                              onClick={() => handleDeactivate(product)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="catalog-pagination">
              <button
                className="product-form-cancel"
                type="button"
                onClick={() => setPage((current) => current - 1)}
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
                onClick={() => setPage((current) => current + 1)}
                disabled={!pagination || pagination.page >= pagination.totalPages}
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </section>
  );
}

export default AdminProductsPage;
