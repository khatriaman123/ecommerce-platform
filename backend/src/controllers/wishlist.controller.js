import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Wishlist from '../models/Wishlist.js';

function isObjectBody(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseProductId(value) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(value).toString();
}

async function buildWishlistResponse(wishlist) {
  const productIds = wishlist?.items ?? [];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } })
      .select('name price category imageUrl stockQuantity isActive')
      .lean()
    : [];
  const productsById = new Map(
    products.map((product) => [product._id.toString(), product]),
  );

  return {
    items: productIds.map((productId) => {
      const id = productId.toString();
      const product = productsById.get(id);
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
        isAvailable: Boolean(
          product && product.isActive && product.stockQuantity > 0,
        ),
      };
    }),
  };
}

async function respondWithWishlist(request, response) {
  const wishlist = await Wishlist.findOne({ customerId: request.user.id });
  return response.status(200).json({
    status: 'ok',
    wishlist: await buildWishlistResponse(wishlist),
  });
}

export async function getWishlist(request, response) {
  return respondWithWishlist(request, response);
}

export async function addWishlistItem(request, response) {
  if (!isObjectBody(request.body)) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const productId = parseProductId(request.body.productId);
  if (!productId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) {
    return response.status(404).json({
      status: 'error',
      message: 'This product is unavailable.',
    });
  }

  let wishlist;
  try {
    wishlist = await Wishlist.findOneAndUpdate(
      { customerId: request.user.id },
      { $addToSet: { items: product._id } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }

    wishlist = await Wishlist.findOneAndUpdate(
      { customerId: request.user.id },
      { $addToSet: { items: product._id } },
      { new: true },
    );
    if (!wishlist) {
      throw error;
    }
  }

  return response.status(200).json({
    status: 'ok',
    wishlist: await buildWishlistResponse(wishlist),
  });
}

export async function removeWishlistItem(request, response) {
  const productId = parseProductId(request.params.productId);
  if (!productId) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid product ID.',
    });
  }

  const wishlist = await Wishlist.findOneAndUpdate(
    { customerId: request.user.id },
    { $pull: { items: new mongoose.Types.ObjectId(productId) } },
    { new: true },
  );
  return response.status(200).json({
    status: 'ok',
    wishlist: await buildWishlistResponse(wishlist),
  });
}
