import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';

function isObjectBody(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseProductId(value) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(value).toString();
}

function parseQuantity(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function cartEntries(items) {
  if (items instanceof Map) {
    return [...items.entries()];
  }
  if (items && typeof items === 'object' && !Array.isArray(items)) {
    return Object.entries(items);
  }
  return [];
}

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

async function findOrCreateCart(customerId) {
  let cart = await Cart.findOne({ customerId });
  if (cart) {
    return cart;
  }

  try {
    return await Cart.create({ customerId, items: new Map() });
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }

    cart = await Cart.findOne({ customerId });
    if (!cart) {
      throw error;
    }
    return cart;
  }
}

async function buildCartResponse(cart) {
  const entries = cart ? cartEntries(cart.items) : [];
  const productIds = entries.map(([productId]) => productId);
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } })
      .select('name price category imageUrl stockQuantity isActive')
      .lean()
    : [];
  const productsById = new Map(
    products.map((product) => [product._id.toString(), product]),
  );

  let itemCount = 0;
  let subtotal = 0;
  const items = entries.map(([productId, quantity]) => {
    const id = productId.toString();
    const product = productsById.get(id);
    const isAvailable = Boolean(
      product
      && product.isActive
      && product.stockQuantity >= quantity,
    );
    const unitPrice = product?.price ?? 0;
    const lineTotal = isAvailable
      ? roundCurrency(unitPrice * quantity)
      : 0;

    itemCount += quantity;
    subtotal += lineTotal;

    return {
      productId: id,
      product: product
        ? {
          id,
          name: product.name,
          price: product.price,
          category: product.category,
          imageUrl: product.imageUrl,
          stockQuantity: product.stockQuantity,
          isActive: product.isActive,
        }
        : null,
      quantity,
      unitPrice,
      lineTotal,
      isAvailable,
    };
  });

  return {
    items,
    itemCount,
    subtotal: roundCurrency(subtotal),
    total: roundCurrency(subtotal),
  };
}

async function respondWithCart(request, response, statusCode = 200) {
  const cart = await Cart.findOne({ customerId: request.user.id });
  return response.status(statusCode).json({
    status: 'ok',
    cart: await buildCartResponse(cart),
  });
}

export async function getCart(request, response) {
  return respondWithCart(request, response);
}

export async function addCartItem(request, response) {
  if (!isObjectBody(request.body)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a product ID and a valid quantity.',
    });
  }

  const productId = parseProductId(request.body.productId);
  const quantity = request.body.quantity === undefined
    ? 1
    : parseQuantity(request.body.quantity);
  if (!productId || !quantity) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID and positive whole-number quantity.',
    });
  }

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) {
    return response.status(404).json({
      status: 'error',
      message: 'This product is unavailable.',
    });
  }

  const cart = await findOrCreateCart(request.user.id);
  const currentQuantity = Number(cart.items.get(productId) || 0);
  const newQuantity = currentQuantity + quantity;
  if (!Number.isSafeInteger(newQuantity) || newQuantity > product.stockQuantity) {
    return response.status(409).json({
      status: 'error',
      message: 'The requested quantity exceeds available stock.',
    });
  }

  cart.items.set(productId, newQuantity);
  await cart.save();
  return respondWithCart(request, response);
}

export async function updateCartItem(request, response) {
  const productId = parseProductId(request.params.productId);
  const quantity = isObjectBody(request.body)
    ? parseQuantity(request.body.quantity)
    : null;
  if (!productId || !quantity) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID and positive whole-number quantity.',
    });
  }

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) {
    return response.status(404).json({
      status: 'error',
      message: 'This product is unavailable.',
    });
  }
  if (quantity > product.stockQuantity) {
    return response.status(409).json({
      status: 'error',
      message: 'The requested quantity exceeds available stock.',
    });
  }

  const cart = await Cart.findOne({ customerId: request.user.id });
  if (!cart || !cart.items.has(productId)) {
    return response.status(404).json({
      status: 'error',
      message: 'This product is not in your cart.',
    });
  }

  cart.items.set(productId, quantity);
  await cart.save();
  return respondWithCart(request, response);
}

export async function removeCartItem(request, response) {
  const productId = parseProductId(request.params.productId);
  if (!productId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const cart = await Cart.findOne({ customerId: request.user.id });
  if (!cart || !cart.items.has(productId)) {
    return response.status(404).json({
      status: 'error',
      message: 'This product is not in your cart.',
    });
  }

  cart.items = new Map(
    [...cart.items.entries()].filter(
      ([itemProductId]) => itemProductId.toString() !== productId,
    ),
  );
  cart.markModified('items');
  await cart.save();
  return respondWithCart(request, response);
}

export async function clearCart(request, response) {
  await Cart.findOneAndDelete({ customerId: request.user.id });
  return response.status(200).json({
    status: 'ok',
    cart: await buildCartResponse(null),
  });
}
