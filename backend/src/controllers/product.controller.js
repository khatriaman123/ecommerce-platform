import mongoose from 'mongoose';
import Product from '../models/Product.js';
import {
  createProductSlug,
  PRODUCT_CATEGORIES,
  validateProductInput,
} from '../utils/productValidation.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_PAGE = 1000000;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const sortOptions = {
  newest: { createdAt: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
};

function parseIntegerQuery(value, defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) {
    return { value: defaultValue };
  }

  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    return { error: 'Pagination values must be positive whole numbers.' };
  }

  const parsedValue = Number(value);
  if (!Number.isSafeInteger(parsedValue) || parsedValue > maximum) {
    return { error: `Pagination values cannot exceed ${maximum}.` };
  }

  return { value: parsedValue };
}

function parseListOptions(query, { admin = false } = {}) {
  const pageResult = parseIntegerQuery(query.page, DEFAULT_PAGE, MAX_PAGE);
  const limitResult = parseIntegerQuery(query.limit, DEFAULT_LIMIT, MAX_LIMIT);

  if (pageResult.error || limitResult.error) {
    return { error: pageResult.error || limitResult.error };
  }

  if (typeof query.search !== 'undefined' && typeof query.search !== 'string') {
    return { error: 'Search must be a single text value.' };
  }
  const search = query.search === undefined ? '' : query.search.trim();
  if (search.length > MAX_SEARCH_LENGTH) {
    return { error: `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.` };
  }

  const category = query.category ?? '';
  if (
    typeof category !== 'string'
    || (category && !PRODUCT_CATEGORIES.includes(category))
  ) {
    return { error: 'Choose a supported product category.' };
  }

  const sort = query.sort ?? 'newest';
  if (typeof sort !== 'string' || !Object.hasOwn(sortOptions, sort)) {
    return { error: 'Choose a supported product sort order.' };
  }

  const filter = {};
  if (!admin) {
    filter.isActive = true;
  } else if (query.status === 'active') {
    filter.isActive = true;
  } else if (query.status === 'inactive') {
    filter.isActive = false;
  } else if (query.status !== undefined && query.status !== 'all') {
    return { error: 'Choose a supported product status filter.' };
  }

  if (category) {
    filter.category = category;
  }
  if (search) {
    filter.$text = { $search: search };
  }

  return {
    options: {
      filter,
      page: pageResult.value,
      limit: limitResult.value,
      sort: sortOptions[sort],
    },
  };
}

function toProductResponse(product) {
  return {
    id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    description: product.description,
    price: product.price,
    category: product.category,
    imageUrl: product.imageUrl,
    stockQuantity: product.stockQuantity,
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function sendProductError(response, error) {
  if (error?.code === 11000) {
    return response.status(409).json({
      status: 'error',
      message: 'A product with this name already exists.',
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return response.status(400).json({
      status: 'error',
      message: 'The product data is invalid.',
    });
  }

  return null;
}

async function listProducts(request, response, { admin = false } = {}) {
  const parsed = parseListOptions(request.query, { admin });
  if (parsed.error) {
    return response.status(400).json({
      status: 'error',
      message: parsed.error,
    });
  }

  const { filter, page, limit, sort } = parsed.options;
  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return response.status(200).json({
    status: 'ok',
    products: products.map(toProductResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export function getProducts(request, response) {
  return listProducts(request, response);
}

export function getAdminProducts(request, response) {
  return listProducts(request, response, { admin: true });
}

export async function getProductById(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const product = await Product.findOne({
    _id: request.params.id,
    isActive: true,
  }).lean();

  if (!product) {
    return response.status(404).json({
      status: 'error',
      message: 'Product not found.',
    });
  }

  return response.status(200).json({
    status: 'ok',
    product: toProductResponse(product),
  });
}

export async function createProduct(request, response) {
  const { error, product } = validateProductInput(request.body);
  if (error) {
    return response.status(400).json({ status: 'error', message: error });
  }

  try {
    const createdProduct = await Product.create({
      ...product,
      slug: createProductSlug(product.name),
    });

    return response.status(201).json({
      status: 'ok',
      product: toProductResponse(createdProduct),
    });
  } catch (createError) {
    const handledResponse = sendProductError(response, createError);
    if (handledResponse) {
      return handledResponse;
    }
    throw createError;
  }
}

export async function updateProduct(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const { error, product } = validateProductInput(request.body);
  if (error) {
    return response.status(400).json({ status: 'error', message: error });
  }

  try {
    const updatedProduct = await Product.findByIdAndUpdate(
      request.params.id,
      { ...product, slug: createProductSlug(product.name) },
      { new: true, runValidators: true },
    );

    if (!updatedProduct) {
      return response.status(404).json({
        status: 'error',
        message: 'Product not found.',
      });
    }

    return response.status(200).json({
      status: 'ok',
      product: toProductResponse(updatedProduct),
    });
  } catch (updateError) {
    const handledResponse = sendProductError(response, updateError);
    if (handledResponse) {
      return handledResponse;
    }
    throw updateError;
  }
}

export async function deleteProduct(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const product = await Product.findByIdAndUpdate(
    request.params.id,
    { isActive: false },
    { new: true, runValidators: true },
  );

  if (!product) {
    return response.status(404).json({
      status: 'error',
      message: 'Product not found.',
    });
  }

  return response.status(200).json({
    status: 'ok',
    message: 'Product deactivated.',
    product: toProductResponse(product),
  });
}
