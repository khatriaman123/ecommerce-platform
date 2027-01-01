import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import express from 'express';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import {
  errorHandler,
  getMongooseValidationDiagnostic,
} from '../src/middleware/error.middleware.js';
import { createPaymentController } from '../src/controllers/payment.controller.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import { createPaymentRouter } from '../src/routes/payment.routes.js';
import {
  getRazorpayCredentials,
  getRazorpayWebhookSecret,
  toPaise,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../src/config/razorpay.js';
import {
  createOrder,
  fetchPayment,
} from '../src/services/razorpay.service.js';

const customerId = new mongoose.Types.ObjectId().toString();
const otherCustomerId = new mongoose.Types.ObjectId().toString();
const adminId = new mongoose.Types.ObjectId().toString();
const productId = new mongoose.Types.ObjectId().toString();
const originalMethods = {
  cartFindOne: Cart.findOne,
  orderCreate: Order.create,
  orderFindOne: Order.findOne,
  orderFindOneAndUpdate: Order.findOneAndUpdate,
  productFind: Product.find,
  productUpdateOne: Product.updateOne,
  startSession: mongoose.startSession,
  userFindById: User.findById,
};
const originalEnvironment = {
  keyId: process.env.RAZORPAY_KEY_ID,
  keySecret: process.env.RAZORPAY_KEY_SECRET,
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
};

let storedCart;
let storedOrders;
let products;
let transactionCount;
let createProviderOrderCalls;
let fetchPaymentCalls;
let providerPaymentStatus;
let controllerApp;
let providerOrderRequest;
let lastWebhookBody;

function makeQuery(value) {
  return {
    session: async () => value,
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function attachSave(order) {
  order.save = async () => order;
  return order;
}

function buildOrder(overrides = {}) {
  return attachSave({
    _id: new mongoose.Types.ObjectId(),
    orderNumber: 'ORD-RAZORPAY-TEST',
    idempotencyKey: 'razorpay-test-key-123456',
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
      productId: new mongoose.Types.ObjectId(productId),
      productName: 'Desk Lamp',
      imageUrl: 'https://example.com/lamp.jpg',
      priceAtPurchase: 10.25,
      quantity: 2,
      subtotal: 20.5,
    }],
    subtotal: 20.5,
    total: 20.5,
    paymentMethod: 'RAZORPAY',
    paymentStatus: 'pending',
    stockDeducted: true,
    razorpayOrderCreating: false,
    razorpayOrderId: 'order_provider_123',
    status: 'pending',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  });
}

function orderMatches(order, filter) {
  return Object.entries(filter).every(([field, expected]) => {
    const actual = order[field];
    if (expected && typeof expected === 'object' && '$exists' in expected) {
      return expected.$exists ? actual !== undefined : actual === undefined;
    }
    if (
      actual !== null
      && actual !== undefined
      && expected !== null
      && (
        typeof actual === 'object'
        || typeof expected === 'object'
      )
    ) {
      return actual.toString() === expected.toString();
    }
    return actual === expected;
  });
}

function createGateway(overrides = {}) {
  return {
    getPublicKeyId: () => 'rzp_test_public_key',
    toPaise,
    async createOrder(details) {
      createProviderOrderCalls += 1;
      providerOrderRequest = details;
      return {
        id: 'order_provider_123',
        amount: details.amount,
        currency: details.currency,
      };
    },
    verifyPaymentSignature: (orderId, paymentId, signature) => (
      orderId === 'order_provider_123'
      && paymentId === 'pay_provider_123'
      && signature === 'valid-signature'
    ),
    verifyWebhookSignature: (rawBody, signature) => {
      lastWebhookBody = rawBody.toString();
      return signature === 'valid-webhook';
    },
    async fetchPayment(paymentId) {
      fetchPaymentCalls += 1;
      return {
        id: paymentId,
        order_id: 'order_provider_123',
        amount: 2050,
        currency: 'INR',
        status: providerPaymentStatus,
        captured: providerPaymentStatus === 'captured',
      };
    },
    ...overrides,
  };
}

function configureMocks(gateway = createGateway()) {
  storedCart = Cart.hydrate({
    customerId: new mongoose.Types.ObjectId(customerId),
    items: { [productId]: 2 },
  });
  storedCart.save = async function saveCart() {
    await this.validate();
    return this;
  };
  storedOrders = [];
  products = new Map([[
    productId,
    {
      _id: new mongoose.Types.ObjectId(productId),
      name: 'Desk Lamp',
      price: 10.25,
      imageUrl: 'https://example.com/lamp.jpg',
      stockQuantity: 8,
      isActive: true,
    },
  ]]);
  transactionCount = 0;
  createProviderOrderCalls = 0;
  fetchPaymentCalls = 0;
  providerPaymentStatus = 'captured';
  providerOrderRequest = null;
  lastWebhookBody = '';

  User.findById = async (id) => {
    const idString = id.toString();
    return {
      id: idString,
      role: idString === adminId ? 'Admin' : 'Customer',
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
  Product.find = (filter) => makeQuery(
    filter._id.$in
      .map((id) => products.get(id.toString()))
      .filter(Boolean),
  );
  Product.updateOne = async (filter, update) => {
    const product = products.get(filter._id.toString());
    if (!product || (filter.isActive && !product.isActive)) {
      return { modifiedCount: 0 };
    }
    const stockDelta = update.$inc.stockQuantity;
    if (stockDelta < 0 && product.stockQuantity < -stockDelta) {
      return { modifiedCount: 0 };
    }
    product.stockQuantity += stockDelta;
    return { modifiedCount: 1 };
  };
  Order.findOne = (filter) => makeQuery(
    storedOrders.find((order) => orderMatches(order, filter)) ?? null,
  );
  Order.create = async ([data]) => {
    const order = attachSave({
      ...data,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    storedOrders.push(order);
    return [order];
  };
  Order.findOneAndUpdate = (filter, update) => {
    const order = storedOrders.find((item) => orderMatches(item, filter));
    if (order) {
      Object.assign(order, update.$set);
    }
    return makeQuery(order ?? null);
  };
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

  const controller = createPaymentController(gateway);
  controllerApp = express();
  controllerApp.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json' }),
    controller.handleRazorpayWebhook,
  );
  controllerApp.use(express.json());
  controllerApp.use('/api/orders', createPaymentRouter(controller));
  controllerApp.use(errorHandler);
}

function restoreMethods() {
  Cart.findOne = originalMethods.cartFindOne;
  Order.create = originalMethods.orderCreate;
  Order.findOne = originalMethods.orderFindOne;
  Order.findOneAndUpdate = originalMethods.orderFindOneAndUpdate;
  Product.find = originalMethods.productFind;
  Product.updateOne = originalMethods.productUpdateOne;
  mongoose.startSession = originalMethods.startSession;
  User.findById = originalMethods.userFindById;
  for (const [name, value] of Object.entries(originalEnvironment)) {
    const environmentName = {
      keyId: 'RAZORPAY_KEY_ID',
      keySecret: 'RAZORPAY_KEY_SECRET',
      webhookSecret: 'RAZORPAY_WEBHOOK_SECRET',
      jwtSecret: 'JWT_SECRET',
      jwtExpiresIn: 'JWT_EXPIRES_IN',
    }[name];
    if (value === undefined) {
      delete process.env[environmentName];
    } else {
      process.env[environmentName] = value;
    }
  }
}

function tokenFor(id = customerId) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function authenticatedRequest(method, path, id = customerId) {
  return request(controllerApp)[method](path)
    .set('Authorization', `Bearer ${tokenFor(id)}`);
}

const checkoutDetails = {
  phone: '+911234567890',
  paymentMethod: 'RAZORPAY',
  deliveryAddress: {
    line1: '12 Market Road',
    line2: '',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'India',
  },
};

const idempotencyKey = 'razorpay-checkout-key-123456';

function seedPendingPayment() {
  const order = buildOrder();
  storedOrders.push(order);
  products.get(productId).stockQuantity = 6;
  return order;
}

function paymentVerificationBody(orderId = 'order_provider_123') {
  return {
    razorpay_order_id: orderId,
    razorpay_payment_id: 'pay_provider_123',
    razorpay_signature: 'valid-signature',
  };
}

function signedWebhook(event, payment) {
  return JSON.stringify({
    event,
    payload: { payment: { entity: payment } },
  });
}

test('Razorpay configuration validates credentials, signatures, and paise amounts', async (suite) => {
  suite.after(restoreMethods);
  process.env.RAZORPAY_KEY_ID = 'rzp_test_public_key';
  process.env.RAZORPAY_KEY_SECRET = 'test-secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook-secret';

  await suite.test('exports the order and payment functions used by the controller', () => {
    assert.equal(typeof createOrder, 'function');
    assert.equal(typeof fetchPayment, 'function');
  });

  await suite.test('converts rupees to safe integer paise', () => {
    assert.equal(toPaise(10.25), 1025);
    assert.equal(toPaise(0.01), 1);
    assert.throws(() => toPaise(0));
    assert.throws(() => toPaise(Number.MAX_VALUE));
  });
  await suite.test('rejects missing credentials without returning secrets', () => {
    const savedSecret = process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_KEY_SECRET;
    assert.throws(
      () => getRazorpayCredentials(),
      (error) => error.status === 503 && !error.message.includes(savedSecret),
    );
    process.env.RAZORPAY_KEY_SECRET = savedSecret;
    assert.equal(getRazorpayCredentials().keyId, 'rzp_test_public_key');
  });
  await suite.test('verifies payment and raw webhook HMAC signatures', () => {
    const paymentMessage = 'order_provider_123|pay_provider_123';
    const paymentSignature = createHmac('sha256', 'test-secret')
      .update(paymentMessage)
      .digest('hex');
    assert.equal(
      verifyPaymentSignature('order_provider_123', 'pay_provider_123', paymentSignature),
      true,
    );
    assert.equal(
      verifyPaymentSignature('order_provider_123', 'pay_provider_123', '0'.repeat(64)),
      false,
    );

    const rawBody = Buffer.from('{"event":"payment.captured"}');
    const webhookSignature = createHmac('sha256', 'webhook-secret')
      .update(rawBody)
      .digest('hex');
    assert.equal(verifyWebhookSignature(rawBody, webhookSignature), true);
    assert.equal(verifyWebhookSignature(rawBody, '0'.repeat(64)), false);
    assert.equal(getRazorpayWebhookSecret(), 'webhook-secret');
  });
});

test('Mongoose validation diagnostics identify models and fields without sensitive values', () => {
  const orderError = new mongoose.Error.ValidationError();
  orderError.modelName = 'Order';
  orderError.validationOperation = 'save';
  orderError.stack = 'STACK_SECRET_ORDER';
  orderError.errors = {
    paymentStatus: {
      path: 'paymentStatus',
      kind: 'enum',
      properties: {
        message: "'SECRET_PAYMENT_STATUS' is not valid; pay_sensitive123",
      },
    },
  };

  const orderDiagnostic = getMongooseValidationDiagnostic(orderError);
  assert.deepEqual(orderDiagnostic, {
    modelName: 'Order',
    operation: 'save',
    validationFields: [{
      path: 'paymentStatus',
      kind: 'enum',
      message: 'This field has an unsupported value.',
    }],
  });

  const cartError = new mongoose.Error.ValidationError();
  cartError.modelName = 'Cart';
  cartError.validationOperation = 'save';
  cartError.stack = 'STACK_SECRET_CART';
  cartError.errors = {
    'items.product_quantity': {
      path: 'items.product_quantity',
      kind: 'validate',
      properties: {
        message: 'customer@example.com supplied quantity 99',
      },
    },
  };

  const cartDiagnostic = getMongooseValidationDiagnostic(cartError);
  assert.deepEqual(cartDiagnostic, {
    modelName: 'Cart',
    operation: 'save',
    validationFields: [{
      path: 'items.product_quantity',
      kind: 'validate',
      message: 'This field failed validation.',
    }],
  });

  const originalConsoleError = console.error;
  const logged = [];
  let response;
  console.error = (...args) => logged.push(args);
  try {
    response = {
      headersSent: false,
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    errorHandler(orderError, {}, response, () => {});
    errorHandler(cartError, {}, response, () => {});
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.statusCode, 500);
  assert.equal(response.body.message, 'Request failed.');
  assert.equal(JSON.stringify(logged).includes('SECRET_PAYMENT_STATUS'), false);
  assert.equal(JSON.stringify(logged).includes('pay_sensitive123'), false);
  assert.equal(JSON.stringify(logged).includes('customer@example.com'), false);
  assert.equal(JSON.stringify(logged).includes('99'), false);
  assert.equal(JSON.stringify(logged).includes('STACK_SECRET_ORDER'), false);
  assert.equal(JSON.stringify(logged).includes('STACK_SECRET_CART'), false);
  assert.equal(JSON.stringify(logged).includes('Cart'), true);
  assert.equal(JSON.stringify(logged).includes('Order'), true);
});

test('error handler does not expose errors after response headers are sent', () => {
  const error = new mongoose.Error.ValidationError(
    null,
    'SECRET_REJECTED_VALUE',
  );
  error.stack = 'INTERNAL_STACK_SECRET';

  const originalConsoleError = console.error;
  const logged = [];
  let endCalled = false;
  let nextCalled = false;
  console.error = (...args) => logged.push(args);
  try {
    errorHandler(
      error,
      {},
      {
        headersSent: true,
        end() {
          endCalled = true;
        },
      },
      () => {
        nextCalled = true;
      },
    );
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(endCalled, true);
  assert.equal(nextCalled, false);
  assert.deepEqual(logged, [['Request failed after response headers were sent.']]);
  assert.equal(JSON.stringify(logged).includes('SECRET_REJECTED_VALUE'), false);
  assert.equal(JSON.stringify(logged).includes('INTERNAL_STACK_SECRET'), false);
});

test('Razorpay checkout endpoints reserve stock and require customer authorization', async (suite) => {
  suite.after(restoreMethods);
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_EXPIRES_IN = '5m';

  await suite.test('creates an idempotent online order from database prices', async () => {
    configureMocks();
    const anonymous = await request(controllerApp)
      .post('/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(anonymous.status, 401);

    const staff = await authenticatedRequest('post', '/api/orders/razorpay', adminId)
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(staff.status, 403);

    const response = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send({ ...checkoutDetails, total: 0.01, items: [] });
    assert.equal(response.status, 200);
    assert.equal(response.body.payment.amount, 2050);
    assert.equal(response.body.payment.currency, 'INR');
    assert.equal(response.body.payment.keyId, 'rzp_test_public_key');
    assert.equal(response.body.payment.keySecret, undefined);
    assert.equal(storedOrders[0].total, 20.5);
    assert.equal(storedOrders[0].paymentMethod, 'RAZORPAY');
    assert.equal(storedOrders[0].stockDeducted, true);
    assert.equal(products.get(productId).stockQuantity, 6);
    assert.equal(storedCart.items.get(productId), 2);
    assert.equal(providerOrderRequest.amount, 2050);

    const retry = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.order.id, response.body.order.id);
    assert.equal(storedOrders.length, 1);
    assert.equal(createProviderOrderCalls, 1);
    assert.equal(products.get(productId).stockQuantity, 6);
  });

  await suite.test('rejects an empty cart and missing payment credentials clearly', async () => {
    configureMocks();
    storedCart.items.clear();
    const empty = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(empty.status, 400);

    configureMocks();
    products.get(productId).isActive = false;
    const inactiveProduct = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(inactiveProduct.status, 409);
    assert.equal(storedOrders.length, 0);
    assert.equal(products.get(productId).stockQuantity, 8);

    configureMocks();
    products.get(productId).stockQuantity = 1;
    const insufficientStock = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(insufficientStock.status, 409);
    assert.equal(storedOrders.length, 0);
    assert.equal(products.get(productId).stockQuantity, 1);

    configureMocks(createGateway({
      getPublicKeyId() {
        const error = new Error('not configured');
        error.status = 503;
        throw error;
      },
    }));
    const unavailable = await authenticatedRequest('post', '/api/orders/razorpay')
      .set('Idempotency-Key', idempotencyKey)
      .send(checkoutDetails);
    assert.equal(unavailable.status, 503);
    assert.equal(unavailable.body.message, 'Online payments are not configured.');

    configureMocks(createGateway({
      async createOrder() {
        const error = new Error(
          'Authentication failed for rzp_test_secret123; customer=customer@example.com',
        );
        error.code = 'BAD_REQUEST_ERROR';
        error.status = 401;
        error.error = {
          description: 'Invalid API credentials for customer@example.com',
        };
        throw error;
      },
    }));
    const originalConsoleError = console.error;
    const loggedDetails = [];
    console.error = (...args) => loggedDetails.push(args);
    let providerFailure;
    try {
      providerFailure = await authenticatedRequest('post', '/api/orders/razorpay')
        .set('Idempotency-Key', idempotencyKey)
        .send(checkoutDetails);
    } finally {
      console.error = originalConsoleError;
    }
    assert.equal(providerFailure.status, 502);
    assert.equal(
      providerFailure.body.message,
      'Online payment could not be started. Please try again.',
    );
    assert.equal(loggedDetails.length, 1);
    assert.deepEqual(loggedDetails[0][1], {
      message: 'Authentication failed for [REDACTED_KEY]; customer=[REDACTED_EMAIL]',
      code: 'BAD_REQUEST_ERROR',
      status: 401,
      description: 'Invalid API credentials for [REDACTED_EMAIL]',
    });
    const serializedLog = JSON.stringify(loggedDetails);
    assert.equal(serializedLog.includes('rzp_test_secret123'), false);
    assert.equal(serializedLog.includes('customer@example.com'), false);
  });
});

test('payment verification checks signatures and finalizes captured payments once', async (suite) => {
  suite.after(restoreMethods);
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_EXPIRES_IN = '5m';
  configureMocks();

  await suite.test('rejects mismatched orders, invalid signatures, and uncaptured payments', async () => {
    const order = seedPendingPayment();
    const otherCustomer = await authenticatedRequest('post', '/api/orders/razorpay/verify', otherCustomerId)
      .send(paymentVerificationBody());
    assert.equal(otherCustomer.status, 404);

    const mismatch = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send(paymentVerificationBody('order_other'));
    assert.equal(mismatch.status, 404);

    const invalidSignature = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send({ ...paymentVerificationBody(), razorpay_signature: 'invalid' });
    assert.equal(invalidSignature.status, 400);
    assert.equal(fetchPaymentCalls, 0);

    providerPaymentStatus = 'authorized';
    const uncaptured = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send(paymentVerificationBody());
    assert.equal(uncaptured.status, 409);
    assert.equal(order.paymentStatus, 'pending');
    assert.equal(storedCart.items.get(productId), 2);
    assert.equal(products.get(productId).stockQuantity, 6);
  });

  await suite.test('clears only purchased cart quantity and is idempotent', async () => {
    configureMocks();
    const order = seedPendingPayment();
    storedCart.items.set(productId, 3);

    const first = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send(paymentVerificationBody());
    assert.equal(first.status, 200);
    assert.equal(first.body.order.paymentStatus, 'paid');
    assert.equal(first.body.order.paymentId, 'pay_provider_123');
    assert.equal(storedCart.items.get(productId), 1);
    assert.equal(products.get(productId).stockQuantity, 6);

    const second = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send(paymentVerificationBody());
    assert.equal(second.status, 200);
    assert.equal(second.body.order.paymentStatus, 'paid');
    assert.equal(storedCart.items.get(productId), 1);
    assert.equal(products.get(productId).stockQuantity, 6);
    assert.equal(order.paymentStatus, 'paid');
  });

  await suite.test('fully removes purchased cart items and can save the Cart', async () => {
    configureMocks();
    const order = seedPendingPayment();

    const result = await authenticatedRequest('post', '/api/orders/razorpay/verify')
      .send(paymentVerificationBody());

    assert.equal(result.status, 200);
    assert.equal(storedCart.items.has(productId), false);
    await storedCart.validate();
    assert.equal(order.paymentStatus, 'paid');
  });
});

test('signed Razorpay webhooks handle capture and failure idempotently', async (suite) => {
  suite.after(restoreMethods);
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.JWT_EXPIRES_IN = '5m';
  configureMocks();
  const order = seedPendingPayment();

  await suite.test('rejects an invalid webhook signature', async () => {
    const body = signedWebhook('payment.captured', {
      id: 'pay_provider_123',
      order_id: 'order_provider_123',
      amount: 2050,
      currency: 'INR',
      status: 'captured',
      captured: true,
    });
    const response = await request(controllerApp)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'invalid')
      .send(body);
    assert.equal(response.status, 401);
    assert.equal(order.paymentStatus, 'pending');
  });

  await suite.test('accepts verified capture once and records verified failures', async () => {
    assert.equal(
      orderMatches(order, {
        paymentMethod: 'RAZORPAY',
        razorpayOrderId: 'order_provider_123',
      }),
      true,
    );
    const capturedPayment = {
      id: 'pay_provider_123',
      order_id: 'order_provider_123',
      amount: 2050,
      currency: 'INR',
      status: 'captured',
      captured: true,
    };
    const body = signedWebhook('payment.captured', capturedPayment);
    const captured = await request(controllerApp)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'valid-webhook')
      .send(body);
    assert.equal(captured.status, 200);
    assert.equal(JSON.parse(lastWebhookBody).event, 'payment.captured');
    assert.equal(order.paymentStatus, 'paid');
    assert.equal(storedCart.items.has(productId), false);

    const duplicate = await request(controllerApp)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'valid-webhook')
      .send(body);
    assert.equal(duplicate.status, 200);
    assert.equal(products.get(productId).stockQuantity, 6);

    const failedOrder = buildOrder({
      _id: new mongoose.Types.ObjectId(),
      razorpayOrderId: 'order_provider_failed',
    });
    storedOrders.push(failedOrder);
    const failedBody = signedWebhook('payment.failed', {
      id: 'pay_provider_failed',
      order_id: 'order_provider_failed',
      amount: 2050,
      currency: 'INR',
      status: 'failed',
      captured: false,
    });
    const failed = await request(controllerApp)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'valid-webhook')
      .send(failedBody);
    assert.equal(failed.status, 200);
    assert.equal(failedOrder.paymentStatus, 'failed');
    assert.equal(failedOrder.stockDeducted, true);

    const failedDuplicate = await request(controllerApp)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'valid-webhook')
      .send(failedBody);
    assert.equal(failedDuplicate.status, 200);
    assert.equal(failedOrder.paymentStatus, 'failed');
  });
});
