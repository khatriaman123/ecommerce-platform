import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Order, { ORDER_STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_PAGE = 1000000;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const CUSTOMER_CANCELLABLE_STATUSES = ['pending', 'confirmed'];
const ALLOWED_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
const PHONE_PATTERN = /^\+?[0-9][0-9\s()-]{6,23}$/;

class OrderWorkflowError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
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

export function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function validateCheckoutInput(body, expectedPaymentMethod = 'COD') {
  if (!isObjectBody(body) || body.paymentMethod !== expectedPaymentMethod) {
    const methodName = expectedPaymentMethod === 'COD'
      ? 'Cash on Delivery'
      : 'Razorpay online payment';
    return { error: `Choose ${methodName} as the payment method.` };
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  if (phone.length < 7 || phone.length > 24 || !PHONE_PATTERN.test(phone)) {
    return { error: 'Provide a valid contact phone number.' };
  }

  const address = body.deliveryAddress;
  if (!isObjectBody(address)) {
    return { error: 'Provide a complete delivery address.' };
  }

  const fields = {
    line1: { min: 3, max: 150, label: 'Address line 1' },
    line2: { min: 0, max: 150, label: 'Address line 2' },
    city: { min: 2, max: 80, label: 'City' },
    state: { min: 2, max: 80, label: 'State or province' },
    postalCode: { min: 3, max: 20, label: 'Postal code' },
    country: { min: 2, max: 80, label: 'Country' },
  };
  const normalizedAddress = {};
  for (const [field, { min, max, label }] of Object.entries(fields)) {
    const value = address[field] === undefined && field === 'line2'
      ? ''
      : typeof address[field] === 'string' ? address[field].trim() : null;
    if (value === null || value.length < min || value.length > max) {
      return { error: `Provide a valid ${label.toLowerCase()}.` };
    }
    normalizedAddress[field] = value;
  }

  let recipientName = '';
  if (body.recipientName !== undefined) {
    if (typeof body.recipientName !== 'string') {
      return { error: 'Provide a valid recipient name.' };
    }
    recipientName = body.recipientName.trim();
    if (recipientName && (recipientName.length < 2 || recipientName.length > 100)) {
      return { error: 'Provide a valid recipient name.' };
    }
  }

  return {
    value: {
      phone,
      deliveryAddress: {
        recipientName,
        ...normalizedAddress,
      },
    },
  };
}

function isValidIdempotencyKey(value) {
  return typeof value === 'string'
    && value.length >= 16
    && value.length <= 128
    && /^[A-Za-z0-9._:-]+$/.test(value);
}

export function toOrderResponse(order) {
  const value = typeof order.toObject === 'function' ? order.toObject() : order;
  return {
    id: value._id.toString(),
    orderNumber: value.orderNumber,
    customerId: value.customerId.toString(),
    customerSnapshot: value.customerSnapshot,
    deliveryAddress: value.deliveryAddress,
    items: value.items.map((item) => ({
      productId: item.productId.toString(),
      productName: item.productName,
      imageUrl: item.imageUrl,
      priceAtPurchase: item.priceAtPurchase,
      quantity: item.quantity,
      subtotal: item.subtotal,
    })),
    subtotal: value.subtotal,
    total: value.total,
    paymentMethod: value.paymentMethod,
    paymentStatus: value.paymentStatus,
    paymentId: value.razorpayPaymentId ?? null,
    status: value.status,
    canCancel: value.paymentMethod === 'COD'
      && CUSTOMER_CANCELLABLE_STATUSES.includes(value.status),
    allowedNextStatuses: value.paymentMethod === 'RAZORPAY'
      && value.paymentStatus !== 'paid'
      ? []
      : (ALLOWED_TRANSITIONS[value.status] ?? [])
        .filter((status) => (
          status !== 'cancelled' || value.paymentMethod === 'COD'
        )),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

export async function runTransaction(operation) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } finally {
    await session.endSession();
  }
}

function sendWorkflowError(response, error) {
  if (!(error instanceof OrderWorkflowError)) {
    return null;
  }
  return response.status(error.status).json({
    status: 'error',
    message: error.message,
  });
}

async function findOrderByIdempotencyKey(customerId, idempotencyKey) {
  return Order.findOne({ customerId, idempotencyKey });
}

function responseWithOrder(response, order, statusCode = 200) {
  return response.status(statusCode).json({
    status: 'ok',
    order: toOrderResponse(order),
  });
}

export async function placeOrder(request, response) {
  const customerId = request.user.id;
  const idempotencyKey = request.get('idempotency-key');
  if (!isValidIdempotencyKey(idempotencyKey)) {
    return response.status(400).json({
      status: 'error',
      message: 'A valid Idempotency-Key header is required.',
    });
  }

  const existingOrder = await findOrderByIdempotencyKey(customerId, idempotencyKey);
  if (existingOrder) {
    return responseWithOrder(response, existingOrder);
  }

  const { error, value } = validateCheckoutInput(request.body);
  if (error) {
    return response.status(400).json({ status: 'error', message: error });
  }

  try {
    let createdOrder;
    await runTransaction(async (session) => {
      const cart = await Cart.findOne({ customerId }).session(session);
      if (!cart || cart.items.size === 0) {
        throw new OrderWorkflowError(400, 'Your cart is empty.');
      }

      const cartEntries = [...cart.items.entries()];
      const productIds = cartEntries.map(([productId]) => productId);
      const products = await Product.find({
        _id: { $in: productIds },
      }).session(session);
      const productsById = new Map(
        products.map((product) => [product._id.toString(), product]),
      );

      const orderItems = [];
      let subtotal = 0;
      for (const [productId, quantity] of cartEntries) {
        const id = productId.toString();
        const product = productsById.get(id);
        if (!product || !product.isActive) {
          throw new OrderWorkflowError(
            409,
            'A product in your cart is no longer available.',
          );
        }
        if (
          !Number.isSafeInteger(quantity)
          || quantity < 1
          || quantity > product.stockQuantity
        ) {
          throw new OrderWorkflowError(
            409,
            `There is not enough stock for ${product.name}.`,
          );
        }

        const lineSubtotal = roundCurrency(product.price * quantity);
        orderItems.push({
          productId: product._id,
          productName: product.name,
          imageUrl: product.imageUrl,
          priceAtPurchase: product.price,
          quantity,
          subtotal: lineSubtotal,
        });
        subtotal = roundCurrency(subtotal + lineSubtotal);
      }

      for (const item of orderItems) {
        const stockUpdate = await Product.updateOne(
          {
            _id: item.productId,
            isActive: true,
            stockQuantity: { $gte: item.quantity },
          },
          { $inc: { stockQuantity: -item.quantity } },
          { session },
        );
        if (stockUpdate.modifiedCount !== 1) {
          throw new OrderWorkflowError(
            409,
            'Product stock changed during checkout. Review your cart and try again.',
          );
        }
      }

      const [order] = await Order.create(
        [{
          orderNumber: `ORD-${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`,
          idempotencyKey,
          customerId,
          customerSnapshot: {
            fullName: request.user.fullName,
            email: request.user.email,
            phone: value.phone,
          },
          deliveryAddress: {
            ...value.deliveryAddress,
            recipientName: value.deliveryAddress.recipientName || request.user.fullName,
          },
          items: orderItems,
          subtotal,
          total: subtotal,
          paymentMethod: 'COD',
          paymentStatus: 'pending',
          stockDeducted: true,
          status: 'pending',
        }],
        { session },
      );

      const clearedCart = await Cart.deleteOne({ customerId }, { session });
      if (clearedCart.deletedCount !== 1) {
        throw new OrderWorkflowError(
          409,
          'Your cart changed during checkout. Please try again.',
        );
      }
      createdOrder = order;
    });

    return responseWithOrder(response, createdOrder, 201);
  } catch (workflowError) {
    const duplicateOrder = await findOrderByIdempotencyKey(
      customerId,
      idempotencyKey,
    );
    if (duplicateOrder) {
      return responseWithOrder(response, duplicateOrder);
    }

    const handledResponse = sendWorkflowError(response, workflowError);
    if (handledResponse) {
      return handledResponse;
    }
    if (workflowError?.code === 11000) {
      return response.status(409).json({
        status: 'error',
        message: 'This order request could not be completed. Please retry.',
      });
    }
    throw workflowError;
  }
}

function parsePagination(query) {
  const values = {};
  for (const [name, defaultValue, maximum] of [
    ['page', DEFAULT_PAGE, MAX_PAGE],
    ['limit', DEFAULT_LIMIT, MAX_LIMIT],
  ]) {
    const raw = query[name];
    if (raw === undefined) {
      values[name] = defaultValue;
      continue;
    }
    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) {
      return { error: 'Pagination values must be positive whole numbers.' };
    }
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed > maximum) {
      return { error: `Pagination values cannot exceed ${maximum}.` };
    }
    values[name] = parsed;
  }
  return { values };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listOrders(request, response, { customerId } = {}) {
  const paginationResult = parsePagination(request.query);
  if (paginationResult.error) {
    return response.status(400).json({
      status: 'error',
      message: paginationResult.error,
    });
  }

  const search = request.query.search === undefined ? '' : request.query.search;
  if (typeof search !== 'string' || search.trim().length > MAX_SEARCH_LENGTH) {
    return response.status(400).json({
      status: 'error',
      message: `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
    });
  }

  const filter = customerId ? { customerId } : {};
  const status = request.query.status;
  if (status !== undefined) {
    if (typeof status !== 'string' || !ORDER_STATUSES.includes(status)) {
      return response.status(400).json({
        status: 'error',
        message: 'Choose a supported order status.',
      });
    }
    filter.status = status;
  }

  const normalizedSearch = search.trim();
  if (normalizedSearch) {
    const match = new RegExp(escapeRegExp(normalizedSearch), 'i');
    filter.$or = [
      { orderNumber: match },
      { 'customerSnapshot.fullName': match },
      { 'customerSnapshot.email': match },
    ];
  }

  const { page, limit } = paginationResult.values;
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  return response.status(200).json({
    status: 'ok',
    orders: orders.map(toOrderResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function getMyOrders(request, response) {
  return listOrders(request, response, { customerId: request.user.id });
}

export async function getManagedOrders(request, response) {
  return listOrders(request, response);
}

async function getOrderForViewer(orderId, filter, response) {
  const order = await Order.findOne({ _id: orderId, ...filter });
  if (!order) {
    return response.status(404).json({
      status: 'error',
      message: 'Order not found.',
    });
  }
  return responseWithOrder(response, order);
}

export async function getMyOrder(request, response) {
  const orderId = parseOrderId(request.params.id);
  if (!orderId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid order ID.',
    });
  }
  return getOrderForViewer(orderId, { customerId: request.user.id }, response);
}

export async function getManagedOrder(request, response) {
  const orderId = parseOrderId(request.params.id);
  if (!orderId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid order ID.',
    });
  }
  return getOrderForViewer(orderId, {}, response);
}

async function changeOrderStatus(
  orderId,
  targetStatus,
  filter = {},
  allowedFrom = null,
) {
  return runTransaction(async (session) => {
    const order = await Order.findOne({ _id: orderId, ...filter }).session(session);
    if (!order) {
      throw new OrderWorkflowError(404, 'Order not found.');
    }
    if (order.status === targetStatus) {
      return order;
    }
    if (
      order.paymentMethod === 'RAZORPAY'
      && order.paymentStatus !== 'paid'
      && targetStatus !== 'cancelled'
    ) {
      throw new OrderWorkflowError(
        409,
        'Payment must be captured before order fulfillment can begin.',
      );
    }
    if (targetStatus === 'cancelled' && order.paymentMethod === 'RAZORPAY') {
      throw new OrderWorkflowError(
        409,
        'Online orders cannot be cancelled until a refund workflow is available.',
      );
    }
    if (
      !ALLOWED_TRANSITIONS[order.status]?.includes(targetStatus)
      || (allowedFrom && !allowedFrom.includes(order.status))
    ) {
      throw new OrderWorkflowError(
        409,
        `An order cannot move from ${order.status} to ${targetStatus}.`,
      );
    }

    if (targetStatus === 'cancelled') {
      for (const item of order.items) {
        const restoreResult = await Product.updateOne(
          { _id: item.productId },
          { $inc: { stockQuantity: item.quantity } },
          { session },
        );
        if (restoreResult.modifiedCount !== 1) {
          throw new OrderWorkflowError(
            409,
            'Order stock could not be restored. Contact support before retrying.',
          );
        }
      }
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: orderId, status: order.status },
      { $set: { status: targetStatus } },
      { new: true, runValidators: true, session },
    );
    if (!updatedOrder) {
      throw new OrderWorkflowError(
        409,
        'The order changed during this update. Refresh and try again.',
      );
    }
    return updatedOrder;
  });
}

export async function cancelMyOrder(request, response) {
  const orderId = parseOrderId(request.params.id);
  if (!orderId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid order ID.',
    });
  }

  try {
    const order = await changeOrderStatus(
      orderId,
      'cancelled',
      { customerId: request.user.id },
      CUSTOMER_CANCELLABLE_STATUSES,
    );
    return responseWithOrder(response, order);
  } catch (error) {
    const handledResponse = sendWorkflowError(response, error);
    if (handledResponse) {
      return handledResponse;
    }
    throw error;
  }
}

export async function updateManagedOrderStatus(request, response) {
  const orderId = parseOrderId(request.params.id);
  const status = request.body?.status;
  if (
    !orderId
    || typeof status !== 'string'
    || !ORDER_STATUSES.includes(status)
  ) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid order ID and supported status.',
    });
  }

  try {
    const order = await changeOrderStatus(orderId, status);
    return responseWithOrder(response, order);
  } catch (error) {
    const handledResponse = sendWorkflowError(response, error);
    if (handledResponse) {
      return handledResponse;
    }
    throw error;
  }
}
