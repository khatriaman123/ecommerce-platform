import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { errorHandler } from '../src/middleware/error.middleware.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import { createProductRouter } from '../src/routes/product.routes.js';

const adminId = new mongoose.Types.ObjectId().toString();
const customerId = new mongoose.Types.ObjectId().toString();
const productId = new mongoose.Types.ObjectId().toString();
const productInput = {
  name: 'Studio Wireless Headphones',
  description: 'Comfortable wireless headphones for everyday listening.',
  price: 7499,
  category: 'Electronics',
  imageUrl: 'https://example.com/headphones.jpg',
  stockQuantity: 24,
  isActive: true,
};
const pngImage = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j8ioAAAAASUVORK5CYII=',
  'base64',
);
const originalMethods = {
  productCreate: Product.create,
  productFindById: Product.findById,
  productFindByIdAndUpdate: Product.findByIdAndUpdate,
  userFindById: User.findById,
};

let createError;
let uploadError;
let deleteError;
let storedProduct;
let savedProduct;
let uploadCalls;
let deleteCalls;
let operations;

const imageService = {
  async uploadProductImage(buffer) {
    uploadCalls.push(buffer);
    if (uploadError) {
      throw uploadError;
    }
    operations.push('upload');
    return {
      secureUrl: 'https://res.cloudinary.com/shop-images/image/upload/product.jpg',
      publicId: 'ecommerce/products/new-image',
    };
  },
  async deleteProductImage(publicId) {
    deleteCalls.push(publicId);
    if (deleteError) {
      throw deleteError;
    }
    operations.push('delete');
  },
};

process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '5m';

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use('/api/products', createProductRouter(imageService));
app.use(errorHandler);

function tokenFor(id) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function imageRequest(method, path, {
  token = tokenFor(adminId),
  input = { ...productInput, imageUrl: '' },
  buffer = pngImage,
  contentType = 'image/png',
} = {}) {
  let imageRequestBuilder = request(app)[method](path);
  if (token) {
    imageRequestBuilder = imageRequestBuilder.set(
      'Authorization',
      `Bearer ${token}`,
    );
  }
  return imageRequestBuilder
    .field('product', JSON.stringify(input))
    .attach('image', buffer, { filename: 'product.png', contentType });
}

function configureMocks() {
  createError = null;
  uploadError = null;
  deleteError = null;
  storedProduct = null;
  savedProduct = null;
  uploadCalls = [];
  deleteCalls = [];
  operations = [];

  User.findById = async (id) => ({
    id: id.toString(),
    role: id.toString() === customerId ? 'Customer' : 'Admin',
    accountStatus: 'active',
  });
  Product.create = async (product) => {
    if (createError) {
      throw createError;
    }
    savedProduct = {
      _id: new mongoose.Types.ObjectId(),
      ...product,
    };
    operations.push('save');
    return savedProduct;
  };
  Product.findById = async (id) => (
    storedProduct?._id.toString() === id.toString() ? storedProduct : null
  );
  Product.findByIdAndUpdate = async (id, update, options) => {
    assert.equal(options.runValidators, true);
    if (storedProduct?._id.toString() !== id.toString()) {
      return null;
    }
    savedProduct = { ...storedProduct, ...update };
    storedProduct = savedProduct;
    operations.push('save');
    return savedProduct;
  };
}

function restoreMethods() {
  Product.create = originalMethods.productCreate;
  Product.findById = originalMethods.productFindById;
  Product.findByIdAndUpdate = originalMethods.productFindByIdAndUpdate;
  User.findById = originalMethods.userFindById;
}

test('Admin product image uploads validate, persist, and replace images safely', async (suite) => {
  suite.after(restoreMethods);
  configureMocks();

  await suite.test('requires Admin authorization before accepting upload data', async () => {
    const anonymous = await imageRequest('post', '/api/products', { token: null });
    assert.equal(anonymous.status, 401);

    const customer = await imageRequest('post', '/api/products', {
      token: tokenFor(customerId),
    });
    assert.equal(customer.status, 403);
    assert.equal(uploadCalls.length, 0);
  });

  await suite.test('rejects unsupported MIME types and spoofed image contents', async () => {
    const unsupported = await imageRequest('post', '/api/products', {
      contentType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    assert.equal(unsupported.status, 400);

    const spoofed = await imageRequest('post', '/api/products', {
      contentType: 'image/png',
      buffer: Buffer.from('not an image'),
    });
    assert.equal(spoofed.status, 400);
    assert.equal(uploadCalls.length, 0);
  });

  await suite.test('rejects files larger than 5 MB', async () => {
    const oversized = await imageRequest('post', '/api/products', {
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
    });
    assert.equal(oversized.status, 413);
    assert.equal(uploadCalls.length, 0);
  });

  await suite.test('stores Cloudinary secure URL and public ID on create', async () => {
    const response = await imageRequest('post', '/api/products');

    assert.equal(response.status, 201);
    assert.equal(uploadCalls.length, 1);
    assert.deepEqual(uploadCalls[0], pngImage);
    assert.equal(savedProduct.imageUrl, 'https://res.cloudinary.com/shop-images/image/upload/product.jpg');
    assert.equal(savedProduct.imagePublicId, 'ecommerce/products/new-image');
    assert.equal(response.body.product.imagePublicId, 'ecommerce/products/new-image');
  });

  await suite.test('reports Cloudinary failures without saving a product', async () => {
    configureMocks();
    uploadError = new Error('provider failure');

    const response = await imageRequest('post', '/api/products');

    assert.equal(response.status, 502);
    assert.equal(response.body.message, 'The product image could not be uploaded. Please try again.');
    assert.equal(savedProduct, null);
  });

  await suite.test('keeps the previous product image if the replacement upload fails', async () => {
    configureMocks();
    storedProduct = {
      _id: new mongoose.Types.ObjectId(productId),
      ...productInput,
      imageUrl: 'https://res.cloudinary.com/shop-images/image/upload/old.jpg',
      imagePublicId: 'ecommerce/products/old-image',
    };
    uploadError = new Error('provider failure');

    const response = await imageRequest('put', `/api/products/${productId}`);

    assert.equal(response.status, 502);
    assert.equal(storedProduct.imagePublicId, 'ecommerce/products/old-image');
    assert.deepEqual(deleteCalls, []);
  });

  await suite.test('removes a replaced Cloudinary image only after the product is saved', async () => {
    configureMocks();
    storedProduct = {
      _id: new mongoose.Types.ObjectId(productId),
      ...productInput,
      imageUrl: 'https://res.cloudinary.com/shop-images/image/upload/old.jpg',
      imagePublicId: 'ecommerce/products/old-image',
    };

    const response = await imageRequest('put', `/api/products/${productId}`);

    assert.equal(response.status, 200);
    assert.deepEqual(operations, ['upload', 'save', 'delete']);
    assert.deepEqual(deleteCalls, ['ecommerce/products/old-image']);
    assert.equal(savedProduct.imagePublicId, 'ecommerce/products/new-image');
    assert.equal(response.body.product.imageUrl, savedProduct.imageUrl);
  });

  await suite.test('preserves the Cloudinary image when updating product details only', async () => {
    configureMocks();
    storedProduct = {
      _id: new mongoose.Types.ObjectId(productId),
      ...productInput,
      imageUrl: 'https://res.cloudinary.com/shop-images/image/upload/old.jpg',
      imagePublicId: 'ecommerce/products/old-image',
    };

    const response = await request(app)
      .put(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({
        ...productInput,
        imageUrl: storedProduct.imageUrl,
        name: 'Updated Headphones',
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.product.imagePublicId, 'ecommerce/products/old-image');
    assert.deepEqual(deleteCalls, []);
    assert.deepEqual(uploadCalls, []);
  });

  await suite.test('cleans up a new Cloudinary image if product persistence fails', async () => {
    configureMocks();
    createError = { code: 11000 };

    const response = await imageRequest('post', '/api/products');

    assert.equal(response.status, 409);
    assert.deepEqual(deleteCalls, ['ecommerce/products/new-image']);
  });

  await suite.test('surfaces cleanup failure after a successful image replacement', async () => {
    configureMocks();
    storedProduct = {
      _id: new mongoose.Types.ObjectId(productId),
      ...productInput,
      imageUrl: 'https://res.cloudinary.com/shop-images/image/upload/old.jpg',
      imagePublicId: 'ecommerce/products/old-image',
    };
    deleteError = new Error('provider failure');

    const response = await imageRequest('put', `/api/products/${productId}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.product.imagePublicId, 'ecommerce/products/new-image');
    assert.match(response.body.warning, /previous image could not be removed/);
  });
});
