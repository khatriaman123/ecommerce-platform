import mongoose from 'mongoose';
import { CloudinaryConfigurationError } from '../config/cloudinary.js';
import Product from '../models/Product.js';
import * as defaultImageService from '../services/cloudinary.service.js';
import {
  createProductSlug,
  PRODUCT_CATEGORIES,
  validateProductInput,
} from '../utils/productValidation.js';
import { isSupportedProductImage } from '../utils/productImage.js';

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
    imagePublicId: product.imagePublicId ?? null,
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

function getProductInput(request) {
  if (!request.is('multipart/form-data')) {
    return { value: request.body };
  }
  if (typeof request.body?.product !== 'string') {
    return { error: 'Provide product details with the image upload.' };
  }
  try {
    return { value: JSON.parse(request.body.product) };
  } catch {
    return { error: 'Provide valid product details with the image upload.' };
  }
}

function getValidatedProductInput(input, hasImageFile) {
  if (
    hasImageFile
    && input.value
    && typeof input.value === 'object'
    && !Array.isArray(input.value)
  ) {
    return validateProductInput(
      { ...input.value, imageUrl: '' },
      { allowMissingImageUrl: true },
    );
  }
  return validateProductInput(input.value, {
    allowMissingImageUrl: hasImageFile,
  });
}

async function uploadImage(request, response, imageService) {
  if (!request.file) {
    return { image: null };
  }
  if (!await isSupportedProductImage(request.file)) {
    return {
      response: response.status(400).json({
        status: 'error',
        message: 'The uploaded file is not a supported image.',
      }),
    };
  }

  try {
    return {
      image: await imageService.uploadProductImage(request.file.buffer),
    };
  } catch (error) {
    if (error instanceof CloudinaryConfigurationError) {
      return {
        response: response.status(error.status).json({
          status: 'error',
          message: error.message,
        }),
      };
    }
    console.error('Cloudinary product image upload failed.');
    return {
      response: response.status(502).json({
        status: 'error',
        message: 'The product image could not be uploaded. Please try again.',
      }),
    };
  }
}

async function removeImageAfterFailure(imageService, publicId) {
  if (!publicId) {
    return;
  }
  try {
    await imageService.deleteProductImage(publicId);
  } catch {
    console.error('Cloudinary cleanup failed after a product save failure.');
  }
}

async function createProductWithImages(request, response, imageService) {
  const input = getProductInput(request);
  if (input.error) {
    return response.status(400).json({ status: 'error', message: input.error });
  }
  const { error, product } = getValidatedProductInput(
    input,
    Boolean(request.file),
  );
  if (error) {
    return response.status(400).json({ status: 'error', message: error });
  }

  const uploadResult = await uploadImage(request, response, imageService);
  if (uploadResult.response) {
    return uploadResult.response;
  }
  const uploadedImage = uploadResult.image;
  if (uploadedImage) {
    product.imageUrl = uploadedImage.secureUrl;
    product.imagePublicId = uploadedImage.publicId;
  } else {
    product.imagePublicId = null;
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
    if (uploadedImage) {
      await removeImageAfterFailure(imageService, uploadedImage.publicId);
    }
    const handledResponse = sendProductError(response, createError);
    if (handledResponse) {
      return handledResponse;
    }
    throw createError;
  }
}

async function updateProductWithImages(request, response, imageService) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const input = getProductInput(request);
  if (input.error) {
    return response.status(400).json({ status: 'error', message: input.error });
  }
  const { error, product } = getValidatedProductInput(
    input,
    Boolean(request.file),
  );
  if (error) {
    return response.status(400).json({ status: 'error', message: error });
  }

  const existingProduct = await Product.findById(request.params.id);
  if (!existingProduct) {
    return response.status(404).json({
      status: 'error',
      message: 'Product not found.',
    });
  }

  const uploadResult = await uploadImage(request, response, imageService);
  if (uploadResult.response) {
    return uploadResult.response;
  }
  const uploadedImage = uploadResult.image;
  const previousPublicId = existingProduct.imagePublicId;
  if (uploadedImage) {
    product.imageUrl = uploadedImage.secureUrl;
    product.imagePublicId = uploadedImage.publicId;
  } else if (product.imageUrl === existingProduct.imageUrl) {
    product.imagePublicId = previousPublicId ?? null;
  } else {
    product.imagePublicId = null;
  }

  let updatedProduct;
  try {
    updatedProduct = await Product.findByIdAndUpdate(
      request.params.id,
      { ...product, slug: createProductSlug(product.name) },
      { new: true, runValidators: true },
    );
  } catch (updateError) {
    if (uploadedImage) {
      await removeImageAfterFailure(imageService, uploadedImage.publicId);
    }
    const handledResponse = sendProductError(response, updateError);
    if (handledResponse) {
      return handledResponse;
    }
    throw updateError;
  }

  if (!updatedProduct) {
    if (uploadedImage) {
      await removeImageAfterFailure(imageService, uploadedImage.publicId);
    }
    return response.status(404).json({
      status: 'error',
      message: 'Product not found.',
    });
  }

  let warning;
  if (previousPublicId && previousPublicId !== product.imagePublicId) {
    try {
      await imageService.deleteProductImage(previousPublicId);
    } catch {
      console.error('The previous Cloudinary product image could not be deleted.');
      warning = 'Product updated, but the previous image could not be removed from Cloudinary.';
    }
  }

  return response.status(200).json({
    status: 'ok',
    product: toProductResponse(updatedProduct),
    ...(warning ? { warning } : {}),
  });
}

export function createProductController(imageService = defaultImageService) {
  return {
    createProduct: (request, response) => (
      createProductWithImages(request, response, imageService)
    ),
    updateProduct: (request, response) => (
      updateProductWithImages(request, response, imageService)
    ),
  };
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
