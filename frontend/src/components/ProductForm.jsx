import { useEffect, useState } from 'react';
import SafeImage from './SafeImage.jsx';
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
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(product?.imageUrl ?? '');
  const [isWorking, setIsWorking] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
  }, [imagePreview]);

  function updateField(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (name === 'imageUrl') {
      setSelectedFile(null);
      setImagePreview(value);
      setUploadError('');
    }
    setValidationError('');
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(null);
    setImagePreview(values.imageUrl);
    setUploadError('');
    setValidationError('');
    if (!file) {
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'].includes(file.type)) {
      setUploadError('Choose a JPEG, PNG, WebP, AVIF, or GIF image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Choose an image 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    setSelectedFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isWorking || submitting) {
      return;
    }
    const price = Number(values.price);
    const stockQuantity = Number(values.stockQuantity);

    if (!selectedFile) {
      let imageUrl;
      try {
        imageUrl = new URL(values.imageUrl);
      } catch {
        setValidationError('Choose an image file or enter a valid HTTPS image URL.');
        return;
      }

      if (imageUrl.protocol !== 'https:') {
        setValidationError('Product images must use an HTTPS URL.');
        return;
      }
    }

    if (!Number.isFinite(price) || price <= 0) {
      setValidationError('Price must be greater than zero.');
      return;
    }

    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
      setValidationError('Stock must be a non-negative whole number.');
      return;
    }

    setIsWorking(true);
    setUploadError('');
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description.trim(),
        price,
        category: values.category,
        imageUrl: values.imageUrl.trim(),
        imageFile: selectedFile,
        stockQuantity,
        isActive: values.isActive,
      });
    } catch (requestError) {
      setUploadError(requestError.message);
    } finally {
      setIsWorking(false);
    }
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
            disabled={isWorking || submitting}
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
            disabled={isWorking || submitting}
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
            disabled={isWorking || submitting}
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
            disabled={isWorking || submitting}
          />
        </div>
        <div className="auth-field product-form-wide">
          <label htmlFor="product-image-file">Product image file</label>
          <input
            className="auth-input"
            id="product-image-file"
            name="imageFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            onChange={handleFileChange}
            disabled={isWorking || submitting}
          />
          <small>JPEG, PNG, WebP, AVIF, or GIF. Max 5 MB.</small>
          {selectedFile && (
            <small>{selectedFile.name} will be uploaded when you save the product.</small>
          )}
          {imagePreview && (
            <SafeImage
              key={imagePreview}
              className="product-image-preview"
              src={imagePreview}
              alt="Product image preview"
            />
          )}
        </div>
        <div className="auth-field product-form-wide">
          <label htmlFor="product-image">Or provide an image URL (HTTPS)</label>
          <input
            className="auth-input"
            id="product-image"
            name="imageUrl"
            type="url"
            value={values.imageUrl}
            onChange={updateField}
            placeholder="https://example.com/product.jpg"
            required={!selectedFile}
            disabled={isWorking || submitting}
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
            disabled={isWorking || submitting}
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
          disabled={isWorking || submitting}
        />
        Available in the public catalog
      </label>
      {(validationError || uploadError || error) && (
        <p className="auth-api-error" role="alert">
          {validationError || uploadError || error}
        </p>
      )}
      <div className="product-form-actions">
        <button
          className="button-link"
          type="submit"
          disabled={submitting || isWorking}
        >
          {isWorking
            ? selectedFile ? 'Uploading & saving…' : 'Saving…'
            : submitting ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
        {onCancel && (
          <button
            className="product-form-cancel"
            type="button"
            onClick={onCancel}
            disabled={submitting || isWorking}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default ProductForm;
