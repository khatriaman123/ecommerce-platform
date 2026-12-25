import { useState } from 'react';
import productCategories from '../utils/productCategories.js';

function ProductForm({
  product,
  submitting,
  error,
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({
    name: product?.name ?? '',
    description: product?.description ?? '',
    price: product ? String(product.price) : '',
    category: product?.category ?? productCategories[0],
    imageUrl: product?.imageUrl ?? '',
    stockQuantity: product ? String(product.stockQuantity) : '0',
    isActive: product?.isActive ?? true,
  });
  const [validationError, setValidationError] = useState('');

  function updateField(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setValidationError('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    const price = Number(values.price);
    const stockQuantity = Number(values.stockQuantity);

    let imageUrl;
    try {
      imageUrl = new URL(values.imageUrl);
    } catch {
      setValidationError('Enter a valid HTTPS image URL.');
      return;
    }

    if (imageUrl.protocol !== 'https:') {
      setValidationError('Product images must use an HTTPS URL.');
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setValidationError('Price must be greater than zero.');
      return;
    }

    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
      setValidationError('Stock must be a non-negative whole number.');
      return;
    }

    onSubmit({
      name: values.name.trim(),
      description: values.description.trim(),
      price,
      category: values.category,
      imageUrl: values.imageUrl.trim(),
      stockQuantity,
      isActive: values.isActive,
    });
  }

  return (
    <form className="product-form" onSubmit={handleSubmit}>
      <div className="product-form-grid">
        <div className="auth-field">
          <label htmlFor="product-name">Product name</label>
          <input
            className="auth-input"
            id="product-name"
            name="name"
            value={values.name}
            onChange={updateField}
            minLength={2}
            maxLength={120}
            required
          />
        </div>
        <div className="auth-field">
          <label htmlFor="product-category">Category</label>
          <select
            className="auth-input"
            id="product-category"
            name="category"
            value={values.category}
            onChange={updateField}
            required
          >
            {productCategories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>
        <div className="auth-field">
          <label htmlFor="product-price">Price (INR)</label>
          <input
            className="auth-input"
            id="product-price"
            name="price"
            type="number"
            min="0.01"
            step="0.01"
            value={values.price}
            onChange={updateField}
            required
          />
        </div>
        <div className="auth-field">
          <label htmlFor="product-stock">Stock quantity</label>
          <input
            className="auth-input"
            id="product-stock"
            name="stockQuantity"
            type="number"
            min="0"
            step="1"
            value={values.stockQuantity}
            onChange={updateField}
            required
          />
        </div>
        <div className="auth-field product-form-wide">
          <label htmlFor="product-image">Image URL (HTTPS)</label>
          <input
            className="auth-input"
            id="product-image"
            name="imageUrl"
            type="url"
            value={values.imageUrl}
            onChange={updateField}
            placeholder="https://example.com/product.jpg"
            required
          />
        </div>
        <div className="auth-field product-form-wide">
          <label htmlFor="product-description">Description</label>
          <textarea
            className="auth-input product-description-input"
            id="product-description"
            name="description"
            value={values.description}
            onChange={updateField}
            maxLength={5000}
            rows={4}
            required
          />
        </div>
      </div>
      <label className="product-active-toggle" htmlFor="product-active">
        <input
          id="product-active"
          name="isActive"
          type="checkbox"
          checked={values.isActive}
          onChange={updateField}
        />
        Available in the public catalog
      </label>
      {(validationError || error) && (
        <p className="auth-api-error" role="alert">{validationError || error}</p>
      )}
      <div className="product-form-actions">
        <button className="button-link" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
        {onCancel && (
          <button
            className="product-form-cancel"
            type="button"
            onClick={onCancel}
            disabled={submitting}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default ProductForm;
