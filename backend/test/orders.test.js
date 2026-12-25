import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';

process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '5m';

const customerId = new mongoose.Types.ObjectId().toString();
const otherCustomerId = new mongoose.Types.ObjectId().toString();
const adminId = new mongoose.Types.ObjectId().toString();
const salesId = new mongoose.Types.ObjectId().toString();
const firstProductId = new mongoose.Types.ObjectId().toString();
const secondProductId = new mongoose.Types.ObjectId().toString();
const inactiveProductId = new mongoose.Types.ObjectId().toString();

const originalMethods = {
  cartDeleteOne: Cart.deleteOne,
  cartFindOne: Cart.findOne,
  orderCountDocuments: Order.countDocuments,
  orderCreate: Order.create,
  orderFind: Order.find,
  orderFindOne: Order.findOne,
  orderFindOneAndUpdate: Order.findOneAndUpdate,
  productFind: Product.find,
  productUpdateOne: Product.updateOne,
  startSession: mongoose.startSession,
  userFindById: User.findById,
};

const productRecords = new Map([
  [firstProductId, {
    _id: new mongoose.Types.ObjectId(firstProductId),
    name: 'Desk Lamp',
    price: 10.25,
    imageUrl: 'https://example.com/lamp.jpg',
    stockQuantity: 8,
    isActive: true,
  }],
  [secondProductId, {
    _id: new mongoose.Types.ObjectId(secondProductId),
    name: 'Cotton Tote',
    price: 4.5,
    imageUrl: 'https://example.com/tote.jpg',
    stockQuantity: 5,
    isActive: true,
  }],
  [inactiveProductId, {
    _id: new mongoose.Types.ObjectId(inactiveProductId),
    name: 'Retired Speaker',
    price: 30,
    imageUrl: 'https://example.com/speaker.jpg',
    stockQuantity: 2,
    isActive: false,
  }],
]);

let storedCart;
let storedOrders;
let transactionCount;

function createToken(id) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function makeQuery(value) {
  const promise = Promise.resolve(value);
  promise.session = async () => value;
  return promise;
}

function buildCart(customer = customerId, entries = [[firstProductId, 2]]) {
  return {
    customerId: new mongoose.Types.ObjectId(customer),
    items: new Map(entries),
  };
}

function buildOrder(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    orderNumber: 'ORD-TEST-ORDER',
    idempotencyKey: 'order-test-idempotency-key',
    customerId: new mongoose.Types.ObjectId(customerId),
    customerSnapshot: {
      fullName: 'Test Customer',
      email: 'customer@example.com',
      phone: '+911234567890',
    },
    deliveryAddress: {
      recipientName: 'Test Customer',
      line1: '12 Market Road',
      line2: '',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      country: 'India',
    },
    items: [{
      productId: new mongoose.Types.ObjectId(firstProductId),
      productName: 'Desk Lamp',
      imageUrl: 'https://example.com/lamp.jpg',
      priceAtPurchase: 10.25,
      quantity: 2,
      subtotal: 20.5,
    }],
    subtotal: 20.5,
    total: 20.5,
    paymentMethod: 'COD',
    paymentStatus: 'pending',
    status: 'pending',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

function restoreMethods() {
  Cart.deleteOne = originalMethods.cartDeleteOne;
  Cart.findOne = originalMethods.cartFindOne;
  Order.countDocuments = originalMethods.orderCountDocuments;
  Order.create = originalMethods.orderCreate;
  Order.find = originalMethods.orderFind;
  Order.findOne = originalMethods.orderFindOne;
  Order.findOneAndUpdate = originalMethods.orderFindOneAndUpdate;
  Product.find = originalMethods.productFind;
  Product.updateOne = originalMethods.productUpdateOne;
  mongoose.startSession = originalMethods.startSession;
  User.findById = originalMethods.userFindById;
}

function configureMocks() {
  storedCart = buildCart();
  storedOrders = [];
  transactionCount = 0;
  for (const product of productRecords.values()) {
    product.stockQuantity = product._id.toString() === firstProductId ? 8 : 5;
  }

  User.findById = async (id) => {
    const idString = id.toString();
    const role = idString === adminId
      ? 'Admin'
      : idString === salesId
        ? 'Sales Person'
        : 'Customer';
    return {
      id: idString,
      role,
      accountStatus: 'active',
      fullName: 'Test Customer',
      email: 'customer@example.com',
    };
  };

  Cart.findOne = (filter) => makeQuery(
    storedCart?.customerId.toString() === filter.customerId.toString()
      ? storedCart
      : null,
  );
  Cart.deleteOne = async (filter) => {
    if (storedCart?.customerId.toString() === filter.customerId.toString()) {
      storedCart = null;
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  };

  Product.find = (filter) => {
    const ids = filter._id.$in.map((id) => id.toString());
    return makeQuery(ids.map((id) => productRecords.get(id)).filter(Boolean));
  };
  Product.updateOne = async (filter, update) => {
    const product = productRecords.get(filter._id.toString());
    if (!product) {
      return { modifiedCount: 0 };
    }
    if (
      filter.isActive === true
      && !product.isActive
    ) {
      return { modifiedCount: 0 };
    }
    const amount = update.$inc.stockQuantity;
    if (amount < 0 && product.stockQuantity < -amount) {
      return { modifiedCount: 0 };
    }
    product.stockQuantity += amount;
    return { modifiedCount: 1 };
  };

  Order.findOne = (filter) => {
    let order = null;
    if (filter.idempotencyKey) {
      order = storedOrders.find((candidate) => (
        candidate.customerId.toString() === filter.customerId.toString()
        && candidate.idempotencyKey === filter.idempotencyKey
      ));
    } else if (filter._id) {
      order = storedOrders.find((candidate) => (
        candidate._id.toString() === filter._id.toString()
        && (!filter.customerId
          || candidate.customerId.toString() === filter.customerId.toString())
      ));
    }
    return makeQuery(order || null);
  };
  Order.create = async ([data]) => {
    const order = buildOrder({
      ...data,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    storedOrders.push(order);
    return [order];
  };
  Order.findOneAndUpdate = (filter, update) => {
    const order = storedOrders.find((candidate) => (
      candidate._id.toString() === filter._id.toString()
      && candidate.status === filter.status
    ));
    if (order) {
      order.status = update.$set.status;
      order.updatedAt = new Date();
    }
    return makeQuery(order || null);
  };
  Order.find = (filter) => {
    const matching = storedOrders.filter((order) => {
      if (filter.status && order.status !== filter.status) {
        return false;
      }
      if (filter.customerId && order.customerId.toString() !== filter.customerId.toString()) {
        return false;
      }
      return true;
    });
    let results = matching;
    return {
      sort() { return this; },
      skip(value) {
        results = results.slice(value);
        return this;
      },
      limit(value) {
        results = results.slice(0, value);
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(results).then(resolve, reject);
      },
    };
  };
  Order.countDocuments = async (filter) => storedOrders.filter((order) => (
    (!filter.customerId
      || order.customerId.toString() === filter.customerId.toString())
    && (!filter.status || order.status === filter.status)
  )).length;

  mongoose.startSession = async () => {
    const session = {
      async withTransaction(operation) {
        transactionCount += 1;
        return operation(session);
      },
      async endSession() {},
    };
    return session;
  };
}

const validCheckout = {
  phone: '+911234567890',
  paymentMethod: 'COD',
  deliveryAddress: {
    line1: '12 Market Road',
    line2: '',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'India',
  },
};

function checkoutRequest(idempotencyKey = 'checkout-request-key-123456') {
  return request(app)
    .post('/api/orders')
    .set('Authorization', `Bearer ${createToken(customerId)}`)
    .set('Idempotency-Key', idempotencyKey);
}

test('order schema validates snapshots and customer idempotency index', async () => {
  const validOrder = new Order(buildOrder());
  await validOrder.validate();

  const invalidOrder = new Order(buildOrder({
    paymentMethod: 'Online',
    total: 0,
    items: [],
  }));
  await assert.rejects(invalidOrder.validate());

  assert.ok(Order.schema.indexes().some(
    ([fields, options]) => (
      fields.customerId === 1
      && fields.idempotencyKey === 1
      && options.unique
    ),
  ));
});

test('order APIs create snapshot COD orders transactionally and protect customer access', async (suite) => {
  suite.after(restoreMethods);
  configureMocks();

  await suite.test('checkout rejects unauthorized users and invalid request data', async () => {
    const anonymous = await request(app).post('/api/orders').send(validCheckout);
    assert.equal(anonymous.status, 401);

    for (const id of [adminId, salesId]) {
      const denied = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${createToken(id)}`)
        .set('Idempotency-Key', 'staff-checkout-key-123456')
        .send(validCheckout);
      assert.equal(denied.status, 403);
    }

    const missingKey = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${createToken(customerId)}`)
      .send(validCheckout);
    assert.equal(missingKey.status, 400);

    const invalidAddress = await checkoutRequest()
      .set('Idempotency-Key', 'invalid-address-key-123456')
      .send({ ...validCheckout, deliveryAddress: { line1: 'x' } });
    assert.equal(invalidAddress.status, 400);
    assert.equal(transactionCount, 0);
  });

  await suite.test('checkout calculates prices from products, snapshots items and retries idempotently', async () => {
    configureMocks();
    const response = await checkoutRequest()
      .send({
        ...validCheckout,
        items: [{ productId: firstProductId, priceAtPurchase: 0.01 }],
        total: 0.01,
        subtotal: 0.01,
      });

    assert.equal(response.status, 201);
    assert.equal(response.body.order.paymentMethod, 'COD');
    assert.equal(response.body.order.paymentStatus, 'pending');
    assert.equal(response.body.order.status, 'pending');
    assert.equal(response.body.order.customerSnapshot.fullName, 'Test Customer');
    assert.equal(response.body.order.deliveryAddress.recipientName, 'Test Customer');
    assert.equal(response.body.order.items[0].productName, 'Desk Lamp');
    assert.equal(response.body.order.items[0].priceAtPurchase, 10.25);
    assert.equal(response.body.order.items[0].subtotal, 20.5);
    assert.equal(response.body.order.total, 20.5);
    assert.equal(productRecords.get(firstProductId).stockQuantity, 6);
    assert.equal(storedCart, null);
    assert.equal(transactionCount, 1);

    const retry = await checkoutRequest().send(validCheckout);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.order.id, response.body.order.id);
    assert.equal(storedOrders.length, 1);
    assert.equal(productRecords.get(firstProductId).stockQuantity, 6);
    assert.equal(transactionCount, 1);
  });

  await suite.test('checkout rejects empty carts, inactive products, and insufficient stock', async () => {
    configureMocks();
    storedCart = null;
    const empty = await checkoutRequest().send(validCheckout);
    assert.equal(empty.status, 400);

    configureMocks();
    storedCart = buildCart(customerId, [[inactiveProductId, 1]]);
    const inactive = await checkoutRequest('inactive-checkout-key-123456').send(validCheckout);
    assert.equal(inactive.status, 409);

    configureMocks();
    storedCart = buildCart(customerId, [[firstProductId, 9]]);
    const insufficient = await checkoutRequest('insufficient-stock-key-123456').send(validCheckout);
    assert.equal(insufficient.status, 409);
    assert.equal(productRecords.get(firstProductId).stockQuantity, 8);
    assert.equal(storedOrders.length, 0);
  });

  await suite.test('customers can only view their own orders and can cancel eligible orders', async () => {
    configureMocks();
    const otherOrder = buildOrder({
      customerId: new mongoose.Types.ObjectId(otherCustomerId),
    });
    storedOrders.push(otherOrder);

    const privateOrder = await request(app)
      .get(`/api/orders/my/${otherOrder._id}`)
      .set('Authorization', `Bearer ${createToken(customerId)}`);
    assert.equal(privateOrder.status, 404);

    const ownOrder = buildOrder();
    storedOrders.push(ownOrder);
    const fetched = await request(app)
      .get(`/api/orders/my/${ownOrder._id}`)
      .set('Authorization', `Bearer ${createToken(customerId)}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.order.id, ownOrder._id.toString());

    const cancelled = await request(app)
      .patch(`/api/orders/my/${ownOrder._id}/cancel`)
      .set('Authorization', `Bearer ${createToken(customerId)}`);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.order.status, 'cancelled');
    assert.equal(productRecords.get(firstProductId).stockQuantity, 10);

    const processingOrder = buildOrder({
      status: 'processing',
      customerId: new mongoose.Types.ObjectId(customerId),
    });
    storedOrders.push(processingOrder);
    const tooLate = await request(app)
      .patch(`/api/orders/my/${processingOrder._id}/cancel`)
      .set('Authorization', `Bearer ${createToken(customerId)}`);
    assert.equal(tooLate.status, 409);
    assert.equal(productRecords.get(firstProductId).stockQuantity, 10);
  });

  await suite.test('staff can list orders and apply only valid status transitions', async () => {
    configureMocks();
    const processingOrder = buildOrder({ status: 'processing' });
    storedOrders.push(processingOrder);

    const customerToken = createToken(customerId);
    const deniedList = await request(app)
      .get('/api/orders/manage')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(deniedList.status, 403);

    for (const id of [adminId, salesId]) {
      const listed = await request(app)
        .get('/api/orders/manage?status=processing&search=Test')
        .set('Authorization', `Bearer ${createToken(id)}`);
      assert.equal(listed.status, 200);
      assert.equal(listed.body.orders.length, 1);
    }

    const cancelled = await request(app)
      .patch(`/api/orders/manage/${processingOrder._id}/status`)
      .set('Authorization', `Bearer ${createToken(salesId)}`)
      .send({ status: 'cancelled' });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.order.status, 'cancelled');

    const invalidTransition = await request(app)
      .patch(`/api/orders/manage/${processingOrder._id}/status`)
      .set('Authorization', `Bearer ${createToken(adminId)}`)
      .send({ status: 'pending' });
    assert.equal(invalidTransition.status, 409);
  });
});
