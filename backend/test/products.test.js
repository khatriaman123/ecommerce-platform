import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';

process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '5m';

const adminId = new mongoose.Types.ObjectId().toString();
const customerId = new mongoose.Types.ObjectId().toString();
const productId = new mongoose.Types.ObjectId().toString();
const originalMethods = {
  userFindById: User.findById,
  productCreate: Product.create,
  productCountDocuments: Product.countDocuments,
  productFind: Product.find,
  productFindById: Product.findById,
  productFindByIdAndUpdate: Product.findByIdAndUpdate,
  productFindOne: Product.findOne,
};

const validInput = {
  name: 'Studio Wireless Headphones',
  description: 'Comfortable wireless headphones for everyday listening.',
  price: 7499,
  category: 'Electronics',
  imageUrl: 'https://example.com/headphones.jpg',
  stockQuantity: 24,
  isActive: true,
};

function createProductDocument(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    ...validInput,
    slug: 'studio-wireless-headphones',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createToken(id) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function setAuthenticatedUser(role) {
  const id = role === 'Admin' ? adminId : customerId;
  User.findById = async () => ({
    id,
    role,
    accountStatus: 'active',
  });
  return createToken(id);
}

function restoreMethods() {
  User.findById = originalMethods.userFindById;
  Product.create = originalMethods.productCreate;
  Product.countDocuments = originalMethods.productCountDocuments;
  Product.find = originalMethods.productFind;
  Product.findById = originalMethods.productFindById;
  Product.findByIdAndUpdate = originalMethods.productFindByIdAndUpdate;
  Product.findOne = originalMethods.productFindOne;
}

test('product schema validation and indexes', async () => {
  const validProduct = new Product({
    ...validInput,
    slug: 'studio-wireless-headphones',
  });
  await validProduct.validate();

  const invalidProduct = new Product({
    ...validInput,
    name: '',
    slug: 'invalid-product',
    price: 0,
    stockQuantity: -1,
  });
  await assert.rejects(invalidProduct.validate());

  const indexes = Product.schema.indexes();
  assert.ok(indexes.some(([fields, options]) => fields.slug === 1 && options.unique));
  assert.ok(indexes.some(([fields]) => fields.name === 'text'));
  assert.ok(indexes.some(([fields]) => fields.isActive === 1 && fields.category === 1));
});

test('product API enforces access, filtering, validation, and soft deletion', async (suite) => {
  suite.after(restoreMethods);

  await suite.test('public list filters active products and paginates/sorts', async () => {
    restoreMethods();
    let capturedFilter;
    let capturedSort;
    let capturedSkip;
    let capturedLimit;
    const listedProduct = createProductDocument();
    Product.find = (filter) => {
      capturedFilter = filter;
      return {
        sort(sort) {
          capturedSort = sort;
          return this;
        },
        skip(skip) {
          capturedSkip = skip;
          return this;
        },
        limit(limit) {
          capturedLimit = limit;
          return this;
        },
        lean: async () => [listedProduct],
      };
    };
    Product.countDocuments = async () => 31;

    const response = await request(app)
      .get('/api/products?page=2&limit=5&search=wireless&category=Electronics&sort=price_asc&status=inactive');

    assert.equal(response.status, 200);
    assert.deepEqual(capturedFilter, {
      isActive: true,
      category: 'Electronics',
      $text: { $search: 'wireless' },
    });
    assert.deepEqual(capturedSort, { price: 1, _id: 1 });
    assert.equal(capturedSkip, 5);
    assert.equal(capturedLimit, 5);
    assert.equal(response.body.products[0].id, listedProduct._id.toString());
    assert.deepEqual(response.body.pagination, {
      page: 2,
      limit: 5,
      total: 31,
      totalPages: 7,
    });
    assert.equal(Object.hasOwn(response.body.products[0], '__v'), false);

    const invalidPagination = await request(app).get('/api/products?page=1000001');
    assert.equal(invalidPagination.status, 400);
  });

  await suite.test('public product details only query active items and reject invalid IDs', async () => {
    restoreMethods();
    let capturedFilter;
    const detail = createProductDocument({ _id: new mongoose.Types.ObjectId(productId) });
    Product.findOne = (filter) => {
      capturedFilter = filter;
      return { lean: async () => detail };
    };

    const invalid = await request(app).get('/api/products/not-an-object-id');
    assert.equal(invalid.status, 400);

    const response = await request(app).get(`/api/products/${productId}`);
    assert.equal(response.status, 200);
    assert.deepEqual(capturedFilter, { _id: productId, isActive: true });

    Product.findOne = () => ({ lean: async () => null });
    const inactive = await request(app).get(`/api/products/${productId}`);
    assert.equal(inactive.status, 404);
  });

  await suite.test('Admin list includes inactive items and supports status filtering', async () => {
    restoreMethods();
    let capturedFilter;
    Product.find = (filter) => {
      capturedFilter = filter;
      return {
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        lean: async () => [],
      };
    };
    Product.countDocuments = async () => 0;
    const token = setAuthenticatedUser('Admin');

    const allProducts = await request(app)
      .get('/api/products/admin')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(allProducts.status, 200);
    assert.deepEqual(capturedFilter, {});

    const inactiveProducts = await request(app)
      .get('/api/products/admin?status=inactive')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(inactiveProducts.status, 200);
    assert.deepEqual(capturedFilter, { isActive: false });
  });

  await suite.test('create rejects public and non-Admin users, then creates as Admin', async () => {
    restoreMethods();
    let createdData;
    Product.create = async (data) => {
      createdData = data;
      return createProductDocument({ ...data, _id: new mongoose.Types.ObjectId() });
    };

    const noToken = await request(app).post('/api/products').send(validInput);
    assert.equal(noToken.status, 401);

    const customerToken = setAuthenticatedUser('Customer');
    const customer = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(validInput);
    assert.equal(customer.status, 403);

    const salesToken = setAuthenticatedUser('Sales Person');
    const sales = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${salesToken}`)
      .send(validInput);
    assert.equal(sales.status, 403);

    const adminToken = setAuthenticatedUser('Admin');
    const admin = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validInput);
    assert.equal(admin.status, 201);
    assert.equal(createdData.slug, 'studio-wireless-headphones');
    assert.equal(admin.body.product.name, validInput.name);
    assert.equal(Object.hasOwn(admin.body.product, 'password'), false);
  });

  await suite.test('Customer and Sales Person cannot create, update, or delete products', async () => {
    restoreMethods();
    let writeCount = 0;
    Product.create = async () => {
      writeCount += 1;
    };
    Product.findByIdAndUpdate = async () => {
      writeCount += 1;
    };

    for (const role of ['Customer', 'Sales Person']) {
      const token = setAuthenticatedUser(role);
      const createResponse = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${token}`)
        .send(validInput);
      const updateResponse = await request(app)
        .put(`/api/products/${productId}`)
        .set('Authorization', `Bearer ${token}`)
        .send(validInput);
      const deleteResponse = await request(app)
        .delete(`/api/products/${productId}`)
        .set('Authorization', `Bearer ${token}`);

      assert.equal(createResponse.status, 403);
      assert.equal(updateResponse.status, 403);
      assert.equal(deleteResponse.status, 403);
    }

    assert.equal(writeCount, 0);
  });

  await suite.test('invalid data and duplicate slugs return client errors', async () => {
    restoreMethods();
    let createAttempts = 0;
    Product.create = async () => {
      createAttempts += 1;
      throw { code: 11000 };
    };
    const token = setAuthenticatedUser('Admin');

    const invalid = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validInput, price: 0 });
    assert.equal(invalid.status, 400);
    assert.equal(createAttempts, 0);

    const duplicate = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send(validInput);
    assert.equal(duplicate.status, 409);
  });

  await suite.test('Admin can update products with validators enabled', async () => {
    restoreMethods();
    let updateArguments;
    Product.findById = async () => createProductDocument({
      _id: new mongoose.Types.ObjectId(productId),
    });
    Product.findByIdAndUpdate = async (...args) => {
      updateArguments = args;
      return createProductDocument({
        _id: new mongoose.Types.ObjectId(productId),
        name: 'Updated Headphones',
        slug: 'updated-headphones',
      });
    };
    const token = setAuthenticatedUser('Admin');

    const response = await request(app)
      .put(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validInput, name: 'Updated Headphones' });

    assert.equal(response.status, 200);
    assert.equal(updateArguments[0], productId);
    assert.equal(updateArguments[1].slug, 'updated-headphones');
    assert.equal(updateArguments[2].runValidators, true);
  });

  await suite.test('Admin delete deactivates instead of removing the record', async () => {
    restoreMethods();
    let updateArguments;
    Product.findByIdAndUpdate = async (...args) => {
      updateArguments = args;
      return createProductDocument({
        _id: new mongoose.Types.ObjectId(productId),
        isActive: false,
      });
    };
    const token = setAuthenticatedUser('Admin');

    const response = await request(app)
      .delete(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.deepEqual(updateArguments[1], { isActive: false });
    assert.equal(response.body.product.isActive, false);
    assert.equal(response.body.message, 'Product deactivated.');
  });
});
