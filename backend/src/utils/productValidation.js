export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Fashion',
  'Home & Living',
  'Accessories',
];

const requiredFields = [
  'name',
  'description',
  'price',
  'category',
  'stockQuantity',
];
const allowedFields = new Set([...requiredFields, 'imageUrl', 'isActive']);

export function createProductSlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateProductInput(body, { allowMissingImageUrl = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide a valid product object.' };
  }

  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    return { error: 'The product contains unsupported fields.' };
  }

  if (requiredFields.some((field) => !Object.hasOwn(body, field))) {
    return { error: 'Complete all required product fields.' };
  }
  const hasImageUrl = typeof body.imageUrl !== 'undefined'
    && body.imageUrl !== '';
  if (!allowMissingImageUrl && !hasImageUrl) {
    return { error: 'Complete all required product fields.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 120 || !createProductSlug(name)) {
    return { error: 'Product name must contain 2 to 120 valid characters.' };
  }

  const description = typeof body.description === 'string'
    ? body.description.trim()
    : '';
  if (description.length < 1 || description.length > 5000) {
    return { error: 'Product description must contain 1 to 5000 characters.' };
  }

  if (
    typeof body.price !== 'number'
    || !Number.isFinite(body.price)
    || body.price <= 0
  ) {
    return { error: 'Product price must be a number greater than zero.' };
  }

  if (
    typeof body.category !== 'string'
    || !PRODUCT_CATEGORIES.includes(body.category)
  ) {
    return { error: 'Choose a supported product category.' };
  }

  let imageUrl;
  if (hasImageUrl) {
    if (typeof body.imageUrl !== 'string' || body.imageUrl.length > 2048) {
      return { error: 'Provide a valid HTTPS product image URL.' };
    }

    try {
      const parsedUrl = new URL(body.imageUrl.trim());
      if (
        parsedUrl.protocol !== 'https:'
        || !parsedUrl.hostname
        || parsedUrl.username
        || parsedUrl.password
      ) {
        return { error: 'Provide a valid HTTPS product image URL.' };
      }
      imageUrl = parsedUrl.toString();
    } catch {
      return { error: 'Provide a valid HTTPS product image URL.' };
    }
  }

  if (
    typeof body.stockQuantity !== 'number'
    || !Number.isSafeInteger(body.stockQuantity)
    || body.stockQuantity < 0
  ) {
    return { error: 'Stock quantity must be a non-negative whole number.' };
  }

  if (Object.hasOwn(body, 'isActive') && typeof body.isActive !== 'boolean') {
    return { error: 'Product status must be active or inactive.' };
  }

  const product = {
    name,
    description,
    price: body.price,
    category: body.category,
    stockQuantity: body.stockQuantity,
  };

  if (imageUrl) {
    product.imageUrl = imageUrl;
  }
  if (Object.hasOwn(body, 'isActive')) {
    product.isActive = body.isActive;
  }

  return { product };
}
