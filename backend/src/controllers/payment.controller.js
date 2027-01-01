import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import {
  roundCurrency,
  runTransaction,
  toOrderResponse,
  validateCheckoutInput,
} from './order.controller.js';
import * as defaultGateway from '../services/razorpay.service.js';

class PaymentWorkflowError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function canAttemptPayment(paymentStatus) {
  return paymentStatus === 'pending' || paymentStatus === 'failed';
}

function isObjectBody(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseOrderId(value) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(value).toString();
}

function isValidIdempotencyKey(value) {
  return typeof value === 'string'
    && value.length >= 16
    && value.length <= 128
    && /^[A-Za-z0-9._:-]+$/.test(value);
}

function paymentDetailsResponse(response, order, keyId, providerOrder) {
  return response.status(200).json({
    status: 'ok',
    order: {
      id: order._id.toString(),
      orderNumber: order.orderNumber,
    },
    payment: {
      keyId,
      orderId: providerOrder.id,
      amount: providerOrder.amount,
      currency: providerOrder.currency,
    },
  });
}

function getCartEntries(cart) {
  if (cart.items instanceof Map) {
    return [...cart.items.entries()];
  }
  if (cart.items && typeof cart.items === 'object' && !Array.isArray(cart.items)) {
    return Object.entries(cart.items);
  }
  return [];
}

async function buildOrderItems(cart, session) {
  const entries = getCartEntries(cart);
  if (entries.length === 0) {
    throw new PaymentWorkflowError(400, 'Your cart is empty.');
  }

  const products = await Product.find({
    _id: { $in: entries.map(([productId]) => productId) },
  }).session(session);
  const productsById = new Map(
    products.map((product) => [product._id.toString(), product]),
  );
  const orderItems = [];
  let subtotal = 0;

  for (const [productId, quantity] of entries) {
    const product = productsById.get(productId.toString());
    if (!product || !product.isActive) {
      throw new PaymentWorkflowError(
        409,
        'A product in your cart is no longer available.',
      );
    }
    if (
      !Number.isSafeInteger(quantity)
      || quantity < 1
      || quantity > product.stockQuantity
    ) {
      throw new PaymentWorkflowError(
        409,
        `There is not enough stock for ${product.name}.`,
      );
    }

    const itemSubtotal = roundCurrency(product.price * quantity);
    orderItems.push({
      productId: product._id,
      productName: product.name,
      imageUrl: product.imageUrl,
      priceAtPurchase: product.price,
      quantity,
      subtotal: itemSubtotal,
    });
    subtotal = roundCurrency(subtotal + itemSubtotal);
  }

  return { orderItems, subtotal };
}

async function deductStock(orderItems, session) {
  for (const item of orderItems) {
    const result = await Product.updateOne(
      {
        _id: item.productId,
        isActive: true,
        stockQuantity: { $gte: item.quantity },
      },
      { $inc: { stockQuantity: -item.quantity } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw new PaymentWorkflowError(
        409,
        'Product stock changed during checkout. Review your cart and try again.',
      );
    }
  }
}

async function restoreStock(order, session) {
  for (const item of order.items) {
    const result = await Product.updateOne(
      { _id: item.productId },
      { $inc: { stockQuantity: item.quantity } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw new PaymentWorkflowError(
        409,
        'Reserved stock could not be restored. Contact support.',
      );
    }
  }
}

async function reserveExistingOrder(orderId, customerId) {
  return runTransaction(async (session) => {
    const order = await Order.findOne({
      _id: orderId,
      customerId,
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'failed',
      stockDeducted: false,
      razorpayOrderId: { $exists: false },
      razorpayOrderCreating: false,
    }).session(session);
    if (!order) {
      return null;
    }

    const productIds = order.items.map((item) => item.productId);
    const products = await Product.find({
      _id: { $in: productIds },
    }).session(session);
    const productsById = new Map(
      products.map((product) => [product._id.toString(), product]),
    );
    for (const item of order.items) {
      const product = productsById.get(item.productId.toString());
      if (!product || !product.isActive || product.stockQuantity < item.quantity) {
        throw new PaymentWorkflowError(
          409,
          `There is not enough stock for ${item.productName}.`,
        );
      }
    }

    await deductStock(order.items, session);
    order.stockDeducted = true;
    order.paymentStatus = 'pending';
    order.razorpayOrderCreating = true;
    try {
      await order.save({ session });
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        error.modelName = 'Order';
        error.validationOperation = 'save';
      }
      throw error;
    }
    return order;
  });
}

async function releaseUnlinkedReservation(orderId) {
  return runTransaction(async (session) => {
    const order = await Order.findOne({
      _id: orderId,
      paymentMethod: 'RAZORPAY',
      razorpayOrderCreating: true,
      razorpayOrderId: { $exists: false },
      stockDeducted: true,
    }).session(session);
    if (!order) {
      return;
    }

    await restoreStock(order, session);
    order.stockDeducted = false;
    order.paymentStatus = 'failed';
    order.razorpayOrderCreating = false;
    try {
      await order.save({ session });
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        error.modelName = 'Order';
        error.validationOperation = 'save';
      }
      throw error;
    }
  });
}

function providerOrderIsValid(providerOrder, expectedAmount) {
  return providerOrder
    && typeof providerOrder.id === 'string'
    && providerOrder.id.length > 0
    && providerOrder.amount === expectedAmount
    && providerOrder.currency === 'INR';
}

function safeRazorpayLogText(value) {
  if (typeof value !== 'string') {
    return undefined;
  }
  return value
    .replace(/\brzp(?:_[a-z]+)*_[A-Za-z0-9]+\b/gi, '[REDACTED_KEY]')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~-]+\b/gi, '$1 [REDACTED_TOKEN]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/(\b(?:phone|mobile|customer(?:_|\s)?(?:id|email|phone))\b\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .replace(/(\b(?:api[_ -]?key|key[_ -]?secret|webhook[_ -]?secret|authorization|password|token)\b\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, 512);
}

function razorpayOrderErrorDetails(error) {
  const details = {};
  const message = safeRazorpayLogText(error?.message);
  const code = error?.code ?? error?.error?.code ?? error?.response?.data?.error?.code;
  const status = error?.status
    ?? error?.statusCode
    ?? error?.response?.status
    ?? error?.response?.statusCode
    ?? error?.response?.data?.status;
  const description = safeRazorpayLogText(
    error?.error?.description
      ?? error?.response?.data?.error?.description
      ?? error?.response?.data?.description
      ?? error?.description,
  );

  if (message) details.message = message;
  if (typeof code === 'string' || typeof code === 'number') details.code = code;
  if (typeof status === 'string' || typeof status === 'number') details.status = status;
  if (description) details.description = description;
  return details;
}

async function createProviderOrder(order, gateway, keyId, response) {
  let amount;
  try {
    amount = gateway.toPaise(order.total);
  } catch {
    await releaseUnlinkedReservation(order._id);
    return response.status(409).json({
      status: 'error',
      message: 'The order total is outside the supported payment range.',
    });
  }

  let providerOrder;
  try {
    providerOrder = await gateway.createOrder({
      amount,
      currency: 'INR',
      receipt: `${order.orderNumber}-${randomUUID().slice(0, 8)}`,
      notes: { localOrderId: order._id.toString() },
    });
  } catch (error) {
    await releaseUnlinkedReservation(order._id);
    console.error(
      'Razorpay order creation failed.',
      razorpayOrderErrorDetails(error),
    );
    return response.status(502).json({
      status: 'error',
      message: 'Online payment could not be started. Please try again.',
    });
  }

  if (!providerOrderIsValid(providerOrder, amount)) {
    await releaseUnlinkedReservation(order._id);
    console.error('Razorpay returned an invalid order response.');
    return response.status(502).json({
      status: 'error',
      message: 'Online payment could not be started. Please try again.',
    });
  }

  let savedOrder;
  try {
    savedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        paymentMethod: 'RAZORPAY',
        razorpayOrderCreating: true,
        razorpayOrderId: { $exists: false },
      },
      {
        $set: {
          razorpayOrderId: providerOrder.id,
          razorpayOrderCreating: false,
        },
      },
      { new: true, runValidators: true },
    );
  } catch (error) {
    await releaseUnlinkedReservation(order._id);
    throw error;
  }

  if (!savedOrder) {
    await releaseUnlinkedReservation(order._id);
    return response.status(409).json({
      status: 'error',
      message: 'This payment request has already been processed.',
    });
  }
  return paymentDetailsResponse(response, savedOrder, keyId, providerOrder);
}

async function clearPurchasedCartItems(order, session) {
  const cart = await Cart.findOne({ customerId: order.customerId }).session(session);
  if (!cart) {
    return;
  }

  const remainingItems = new Map(cart.items.entries());
  for (const item of order.items) {
    const productId = item.productId.toString();
    const currentQuantity = Number(remainingItems.get(productId) || 0);
    if (currentQuantity === item.quantity) {
      remainingItems.delete(productId);
    } else if (currentQuantity > item.quantity) {
      remainingItems.set(productId, currentQuantity - item.quantity);
    }
  }
  cart.items = remainingItems;
  cart.markModified('items');
  try {
    await cart.save({ session });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      error.modelName = 'Cart';
      error.validationOperation = 'save';
    }
    throw error;
  }
}

function paymentMatchesOrder(payment, order, paymentId, gateway) {
  let expectedAmount;
  try {
    expectedAmount = gateway.toPaise(order.total);
  } catch {
    return false;
  }
  return payment
    && payment.id === paymentId
    && payment.order_id === order.razorpayOrderId
    && payment.amount === expectedAmount
    && payment.currency === 'INR'
    && payment.status === 'captured'
    && payment.captured === true;
}

async function finalizeCapturedPayment(order, payment) {
  return runTransaction(async (session) => {
    const currentOrder = await Order.findOne({
      _id: order._id,
      customerId: order.customerId,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: order.razorpayOrderId,
    }).session(session);
    if (!currentOrder) {
      throw new PaymentWorkflowError(404, 'Payment order was not found.');
    }

    if (currentOrder.paymentStatus === 'paid') {
      if (currentOrder.razorpayPaymentId === payment.id) {
        return currentOrder;
      }
      throw new PaymentWorkflowError(
        409,
        'A different payment has already completed this order.',
      );
    }
    if (!canAttemptPayment(currentOrder.paymentStatus)) {
      throw new PaymentWorkflowError(
        409,
        'This order is not eligible for payment confirmation.',
      );
    }
    if (!currentOrder.stockDeducted || currentOrder.status === 'cancelled') {
      throw new PaymentWorkflowError(
        409,
        'The order no longer has a valid stock reservation.',
      );
    }

    currentOrder.paymentStatus = 'paid';
    currentOrder.razorpayPaymentId = payment.id;
    currentOrder.razorpayLastPaymentId = payment.id;
    currentOrder.razorpayLastPaymentStatus = undefined;
    try {
      await currentOrder.save({ session });
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        error.modelName = 'Order';
        error.validationOperation = 'save';
      }
      throw error;
    }
    await clearPurchasedCartItems(currentOrder, session);
    return currentOrder;
  });
}

async function markPaymentFailed(order, payment) {
  return runTransaction(async (session) => {
    const currentOrder = await Order.findOne({
      _id: order._id,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: order.razorpayOrderId,
    }).session(session);
    if (!currentOrder) {
      return null;
    }
    if (
      currentOrder.paymentStatus === 'paid'
      || currentOrder.paymentStatus === 'refunded'
      || currentOrder.razorpayLastPaymentId === payment.id
    ) {
      return currentOrder;
    }

    currentOrder.paymentStatus = 'failed';
    currentOrder.razorpayLastPaymentId = payment.id;
    currentOrder.razorpayLastPaymentStatus = 'failed';
    try {
      await currentOrder.save({ session });
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        error.modelName = 'Order';
        error.validationOperation = 'save';
      }
      throw error;
    }
    return currentOrder;
  });
}

function sendPaymentError(response, error) {
  if (!(error instanceof PaymentWorkflowError)) {
    return null;
  }
  return response.status(error.status).json({
    status: 'error',
    message: error.message,
  });
}

function sendConfigurationError(response, error) {
  if (error?.status !== 503) {
    return null;
  }
  return response.status(503).json({
    status: 'error',
    message: 'Online payments are not configured.',
  });
}

async function findExistingCheckout(customerId, idempotencyKey) {
  return Order.findOne({
    customerId,
    idempotencyKey,
    paymentMethod: 'RAZORPAY',
  });
}

export function createPaymentController(gateway = defaultGateway) {
  async function createRazorpayOrder(request, response) {
    const { error, value } = validateCheckoutInput(request.body, 'RAZORPAY');
    if (error) {
      return response.status(400).json({ status: 'error', message: error });
    }
    const idempotencyKey = request.get('idempotency-key');
    if (!isValidIdempotencyKey(idempotencyKey)) {
      return response.status(400).json({
        status: 'error',
        message: 'A valid Idempotency-Key header is required.',
      });
    }

    let keyId;
    try {
      keyId = gateway.getPublicKeyId();
    } catch (configurationError) {
      const handledResponse = sendConfigurationError(response, configurationError);
      if (handledResponse) {
        return handledResponse;
      }
      throw configurationError;
    }
    const existing = await findExistingCheckout(request.user.id, idempotencyKey);
    if (existing) {
      if (existing.razorpayOrderId) {
        if (
          !canAttemptPayment(existing.paymentStatus)
          || existing.status !== 'pending'
        ) {
          return response.status(409).json({
            status: 'error',
            message: 'This order is not eligible for online payment.',
          });
        }
        let amount;
        try {
          amount = gateway.toPaise(existing.total);
        } catch {
          return response.status(409).json({
            status: 'error',
            message: 'The order total is outside the supported payment range.',
          });
        }
        return paymentDetailsResponse(response, existing, keyId, {
          id: existing.razorpayOrderId,
          amount,
          currency: 'INR',
        });
      }
      if (existing.paymentStatus !== 'failed' || existing.razorpayOrderCreating) {
        return response.status(409).json({
          status: 'error',
          message: 'Payment setup for this order is already in progress.',
        });
      }

      try {
        const reservedOrder = await reserveExistingOrder(
          existing._id,
          request.user.id,
        );
        if (!reservedOrder) {
          return response.status(409).json({
            status: 'error',
            message: 'This order is not eligible for another payment attempt.',
          });
        }
        return createProviderOrder(reservedOrder, gateway, keyId, response);
      } catch (reserveError) {
        const handledResponse = sendPaymentError(response, reserveError);
        if (handledResponse) {
          return handledResponse;
        }
        throw reserveError;
      }
    }

    try {
      let createdOrder;
      await runTransaction(async (session) => {
        const cart = await Cart.findOne({ customerId: request.user.id }).session(session);
        if (!cart || getCartEntries(cart).length === 0) {
          throw new PaymentWorkflowError(400, 'Your cart is empty.');
        }
        const { orderItems, subtotal } = await buildOrderItems(cart, session);
        await deductStock(orderItems, session);

        const [order] = await Order.create(
          [{
            orderNumber: `ORD-${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`,
            idempotencyKey,
            customerId: request.user.id,
            customerSnapshot: {
              fullName: request.user.fullName,
              email: request.user.email,
              phone: value.phone,
            },
            deliveryAddress: {
              ...value.deliveryAddress,
              recipientName: value.deliveryAddress.recipientName
                || request.user.fullName,
            },
            items: orderItems,
            subtotal,
            total: subtotal,
            paymentMethod: 'RAZORPAY',
            paymentStatus: 'pending',
            stockDeducted: true,
            razorpayOrderCreating: true,
            status: 'pending',
          }],
          { session },
        );
        createdOrder = order;
      });
      return createProviderOrder(createdOrder, gateway, keyId, response);
    } catch (workflowError) {
      const duplicateOrder = await findExistingCheckout(
        request.user.id,
        idempotencyKey,
      );
      if (duplicateOrder) {
        if (duplicateOrder.razorpayOrderId) {
          if (
            !canAttemptPayment(duplicateOrder.paymentStatus)
            || duplicateOrder.status !== 'pending'
          ) {
            return response.status(409).json({
              status: 'error',
              message: 'This order is not eligible for online payment.',
            });
          }
          let amount;
          try {
            amount = gateway.toPaise(duplicateOrder.total);
          } catch {
            return response.status(409).json({
              status: 'error',
              message: 'The order total is outside the supported payment range.',
            });
          }
          return paymentDetailsResponse(response, duplicateOrder, keyId, {
            id: duplicateOrder.razorpayOrderId,
            amount,
            currency: 'INR',
          });
        }
        return response.status(409).json({
          status: 'error',
          message: 'Payment setup for this order is already in progress.',
        });
      }
      const handledResponse = sendPaymentError(response, workflowError);
      if (handledResponse) {
        return handledResponse;
      }
      if (workflowError?.code === 11000) {
        return response.status(409).json({
          status: 'error',
          message: 'This payment request could not be created. Please retry.',
        });
      }
      throw workflowError;
    }
  }

  async function retryRazorpayPayment(request, response) {
    const orderId = parseOrderId(request.params.id);
    if (!orderId) {
      return response.status(400).json({
        status: 'error',
        message: 'Provide a valid order ID.',
      });
    }
    let keyId;
    try {
      keyId = gateway.getPublicKeyId();
    } catch (configurationError) {
      const handledResponse = sendConfigurationError(response, configurationError);
      if (handledResponse) {
        return handledResponse;
      }
      throw configurationError;
    }
    const order = await Order.findOne({
      _id: orderId,
      customerId: request.user.id,
      paymentMethod: 'RAZORPAY',
    });
    if (!order) {
      return response.status(404).json({
        status: 'error',
        message: 'Online payment order not found.',
      });
    }
    if (!canAttemptPayment(order.paymentStatus) || order.status !== 'pending') {
      return response.status(409).json({
        status: 'error',
        message: 'This order is not eligible for payment retry.',
      });
    }

    if (order.razorpayOrderId && order.stockDeducted) {
      if (order.paymentStatus === 'failed') {
        order.paymentStatus = 'pending';
        try {
          await order.save();
        } catch (error) {
          if (error instanceof mongoose.Error.ValidationError) {
            error.modelName = 'Order';
            error.validationOperation = 'save';
          }
          throw error;
        }
      }
      let amount;
      try {
        amount = gateway.toPaise(order.total);
      } catch {
        return response.status(409).json({
          status: 'error',
          message: 'The order total is outside the supported payment range.',
        });
      }
      return paymentDetailsResponse(response, order, keyId, {
        id: order.razorpayOrderId,
        amount,
        currency: 'INR',
      });
    }

    if (order.paymentStatus !== 'failed' || order.razorpayOrderCreating) {
      return response.status(409).json({
        status: 'error',
        message: 'This order is not eligible for payment retry.',
      });
    }

    try {
      const reservedOrder = await reserveExistingOrder(orderId, request.user.id);
      if (!reservedOrder) {
        return response.status(409).json({
          status: 'error',
          message: 'This order is not eligible for another payment attempt.',
        });
      }
      return createProviderOrder(reservedOrder, gateway, keyId, response);
    } catch (retryError) {
      const handledResponse = sendPaymentError(response, retryError);
      if (handledResponse) {
        return handledResponse;
      }
      throw retryError;
    }
  }

  async function verifyRazorpayPayment(request, response) {
    if (!isObjectBody(request.body)) {
      return response.status(400).json({
        status: 'error',
        message: 'Provide the Razorpay payment verification details.',
      });
    }
    const {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    } = request.body;
    if (
      typeof razorpayOrderId !== 'string'
      || razorpayOrderId.length > 100
      || typeof razorpayPaymentId !== 'string'
      || razorpayPaymentId.length > 100
      || typeof razorpaySignature !== 'string'
      || razorpaySignature.length > 128
    ) {
      return response.status(400).json({
        status: 'error',
        message: 'Provide valid Razorpay payment verification details.',
      });
    }

    const order = await Order.findOne({
      customerId: request.user.id,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId,
    });
    if (!order) {
      return response.status(404).json({
        status: 'error',
        message: 'Pending payment order not found.',
      });
    }
    let signatureIsValid;
    try {
      signatureIsValid = gateway.verifyPaymentSignature(
        order.razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      );
    } catch (configurationError) {
      const handledResponse = sendConfigurationError(response, configurationError);
      if (handledResponse) {
        return handledResponse;
      }
      throw configurationError;
    }
    if (!signatureIsValid) {
      return response.status(400).json({
        status: 'error',
        message: 'Razorpay payment signature is invalid.',
      });
    }

    let payment;
    try {
      payment = await gateway.fetchPayment(razorpayPaymentId);
    } catch {
      console.error('Razorpay payment status lookup failed.');
      return response.status(502).json({
        status: 'error',
        message: 'Payment status could not be confirmed. Please retry shortly.',
      });
    }
    if (!paymentMatchesOrder(payment, order, razorpayPaymentId, gateway)) {
      return response.status(409).json({
        status: 'error',
        message: 'Razorpay has not confirmed a captured payment for this order.',
      });
    }

    try {
      const completedOrder = await finalizeCapturedPayment(
        order,
        payment,
      );
      return response.status(200).json({
        status: 'ok',
        order: toOrderResponse(completedOrder),
      });
    } catch (finalizeError) {
      const handledResponse = sendPaymentError(response, finalizeError);
      if (handledResponse) {
        return handledResponse;
      }
      throw finalizeError;
    }
  }

  async function handleRazorpayWebhook(request, response) {
    const signature = request.get('x-razorpay-signature');
    if (!Buffer.isBuffer(request.body) || typeof signature !== 'string') {
      return response.status(400).json({
        status: 'error',
        message: 'A signed Razorpay webhook body is required.',
      });
    }
    let signatureIsValid;
    try {
      signatureIsValid = gateway.verifyWebhookSignature(request.body, signature);
    } catch (configurationError) {
      const handledResponse = sendConfigurationError(response, configurationError);
      if (handledResponse) {
        return handledResponse;
      }
      throw configurationError;
    }
    if (!signatureIsValid) {
      return response.status(401).json({
        status: 'error',
        message: 'Razorpay webhook signature is invalid.',
      });
    }

    let event;
    try {
      event = JSON.parse(request.body.toString('utf8'));
    } catch {
      return response.status(400).json({
        status: 'error',
        message: 'Razorpay webhook body is invalid JSON.',
      });
    }
    if (!['payment.captured', 'payment.failed'].includes(event?.event)) {
      return response.status(200).json({ status: 'ok', received: true });
    }

    const payment = event?.payload?.payment?.entity;
    if (
      !payment
      || typeof payment.id !== 'string'
      || typeof payment.order_id !== 'string'
      || !Number.isSafeInteger(payment.amount)
      || payment.currency !== 'INR'
    ) {
      return response.status(400).json({
        status: 'error',
        message: 'Razorpay webhook payment details are invalid.',
      });
    }

    const order = await Order.findOne({
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: payment.order_id,
    });
    if (!order) {
      return response.status(200).json({ status: 'ok', received: true });
    }

    let expectedAmount;
    try {
      expectedAmount = gateway.toPaise(order.total);
    } catch {
      return response.status(409).json({
        status: 'error',
        message: 'The local payment amount is invalid.',
      });
    }
    if (payment.amount !== expectedAmount) {
      return response.status(409).json({
        status: 'error',
        message: 'Razorpay payment amount does not match the order.',
      });
    }

    try {
      if (event.event === 'payment.captured') {
        if (payment.status !== 'captured' || payment.captured !== true) {
          return response.status(409).json({
            status: 'error',
            message: 'Razorpay has not captured this payment.',
          });
        }
        await finalizeCapturedPayment(order, payment);
      } else {
        if (payment.status !== 'failed') {
          return response.status(409).json({
            status: 'error',
            message: 'Razorpay has not marked this payment as failed.',
          });
        }
        await markPaymentFailed(order, payment);
      }
      return response.status(200).json({ status: 'ok', received: true });
    } catch (webhookError) {
      const handledResponse = sendPaymentError(response, webhookError);
      if (handledResponse) {
        return handledResponse;
      }
      throw webhookError;
    }
  }

  return {
    createRazorpayOrder,
    retryRazorpayPayment,
    verifyRazorpayPayment,
    handleRazorpayWebhook,
  };
}
