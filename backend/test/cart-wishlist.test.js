import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Cart from '../src/models/Cart.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import Wishlist from '../src/models/Wishlist.js';

process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '5m';

const customerId = new mongoose.Types.ObjectId().toString();
const adminId = new mongoose.Types.ObjectId().toString();
const salesId = new mongoose.Types.ObjectId().toString();
const firstProductId = new mongoose.Types.ObjectId().toString();
const secondProductId = new mongoose.Types.ObjectId().toString();
const inactiveProductId = new mongoose.Types.ObjectId().toString();

const originalMethods = {
  cartCreate: Cart.create,
  cartFindOne: Cart.findOne,
  cartFindOneAndDelete: Cart.findOneAndDelete,
  productFind: Product.find,
  productFindOne: Product.findOne,
  userFindById: User.findById,
  wishlistFindOne: Wishlist.findOne,
  wishlistFindOneAndUpdate: Wishlist.findOneAndUpdate,
};

const productRecords = new Map([
  [firstProductId, {
    _id: new mongoose.Types.ObjectId(firstProductId),
    name: 'Desk Lamp',
    price: 10.25,
    category: 'Home & Living',
    imageUrl: 'https://example.com/lamp.jpg',
    stockQuantity: 8,
    isActive: true,
  }],
  [secondProductId, {
    _id: new mongoose.Types.ObjectId(secondProductId),
    name: 'Cotton Tote',
    price: 4.5,
    category: 'Accessories',
    imageUrl: 'https://example.com/tote.jpg',
    stockQuantity: 5,
    isActive: true,
  }],
  [inactiveProductId, {
    _id: new mongoose.Types.ObjectId(inactiveProductId),
    name: 'Retired Speaker',
    price: 30,
    category: 'Electronics',
    imageUrl: 'https://example.com/speaker.jpg',
    stockQuantity: 2,
    isActive: false,
  }],
]);

let storedCart;
let storedWishlist;

function createToken(id) {
  return jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function createCart(data) {
  const cart = Cart.hydrate({
    _id: new mongoose.Types.ObjectId(),
    customerId: data.customerId,
    items: data.items instanceof Map
      ? Object.fromEntries(data.items.entries())
      : data.items,
  });
  cart.save = async function saveCart() {
    await this.validate();
    storedCart = this;
    return this;
  };
  return cart;
}

function createWishlist(data) {
  const wishlist = new Wishlist(data);
  wishlist.save = async function saveWishlist() {
    storedWishlist = this;
    return this;
  };
  return wishlist;
}

function restoreMethods() {
  Cart.create = originalMethods.cartCreate;
  Cart.findOne = originalMethods.cartFindOne;
  Cart.findOneAndDelete = originalMethods.cartFindOneAndDelete;
  Product.find = originalMethods.productFind;
  Product.findOne = originalMethods.productFindOne;
  User.findById = originalMethods.userFindById;
  Wishlist.findOne = originalMethods.wishlistFindOne;
  Wishlist.findOneAndUpdate = originalMethods.wishlistFindOneAndUpdate;
}

function configureMocks() {
  storedCart = null;
  storedWishlist = null;

  User.findById = async (id) => {
    const idString = id.toString();
    const role = idString === adminId
      ? 'Admin'
      : idString === salesId ? 'Sales Person' : 'Customer';
    return { id: idString, role, accountStatus: 'active' };
  };

  Product.findOne = async (filter) => {
    const product = productRecords.get(filter._id.toString().toLowerCase());
    if (!product || (filter.isActive === true && !product.isActive)) {
      return null;
    }
    return product;
  };
  Product.find = (filter) => ({
    select() {
      return this;
    },
    lean: async () => {
      const requestedIds = filter._id.$in.map((id) => id.toString().toLowerCase());
      return requestedIds
        .map((id) => productRecords.get(id))
        .filter(Boolean);
    },
  });

  Cart.findOne = async (filter) => (
    storedCart?.customerId.toString() === filter.customerId.toString()
      ? storedCart
      : null
  );
  Cart.create = async (data) => createCart(data);
  Cart.findOneAndDelete = async (filter) => {
    if (storedCart?.customerId.toString() === filter.customerId.toString()) {
      const deletedCart = storedCart;
      storedCart = null;
      return deletedCart;
    }
    return null;
  };

  Wishlist.findOne = async (filter) => (
    storedWishlist?.customerId.toString() === filter.customerId.toString()
      ? storedWishlist
      : null
  );
  Wishlist.findOneAndUpdate = async (filter, update, options) => {
    if (
      !storedWishlist
      && options?.upsert
    ) {
      storedWishlist = createWishlist({
        customerId: filter.customerId,
        items: [],
      });
    }
    if (!storedWishlist) {
      return null;
    }

    if (update.$addToSet?.items) {
      const productId = update.$addToSet.items.toString();
      const alreadyExists = storedWishlist.items.some(
        (id) => id.toString() === productId,
      );
      if (!alreadyExists) {
        storedWishlist.items.push(new mongoose.Types.ObjectId(productId));
      }
    }
    if (update.$pull?.items) {
      const productId = update.$pull.items.toString();
      storedWishlist.items = storedWishlist.items.filter(
        (id) => id.toString() !== productId,
      );
    }
    return storedWishlist;
  };
}

test('cart and wishlist schemas enforce customer ownership and quantities', async () => {
  const cart = new Cart({
    customerId,
    items: new Map([[firstProductId, 2]]),
  });
  await cart.validate();

  const oldDeletion = new Cart({
    customerId,
    items: new Map([[firstProductId, 2]]),
  });
  oldDeletion.items.delete(firstProductId);
  await assert.rejects(
    oldDeletion.validate(),
    (error) => error.errors[`items.${firstProductId}`]?.kind === 'required',
  );

  const fullyRemoved = Cart.hydrate({
    _id: new mongoose.Types.ObjectId(),
    customerId,
    items: { [firstProductId]: 2 },
  });
  fullyRemoved.items = new Map();
  fullyRemoved.markModified('items');
  await fullyRemoved.validate();

  const partiallyRemoved = Cart.hydrate({
    _id: new mongoose.Types.ObjectId(),
    customerId,
    items: { [firstProductId]: 3 },
  });
  const remainingItems = new Map(partiallyRemoved.items.entries());
  remainingItems.set(firstProductId, 1);
  partiallyRemoved.items = remainingItems;
  partiallyRemoved.markModified('items');
  await partiallyRemoved.validate();
  assert.equal(partiallyRemoved.items.get(firstProductId), 1);

  const invalidRemainingQuantity = Cart.hydrate({
    _id: new mongoose.Types.ObjectId(),
    customerId,
    items: { [firstProductId]: 3 },
  });
  invalidRemainingQuantity.items = new Map([[firstProductId, 0]]);
  invalidRemainingQuantity.markModified('items');
  await assert.rejects(invalidRemainingQuantity.validate());

  const invalidCart = new Cart({
    customerId,
    items: new Map([[firstProductId, 0.5]]),
  });
  await assert.rejects(invalidCart.validate());

  assert.ok(Cart.schema.indexes().some(
    ([fields, options]) => fields.customerId === 1 && options.unique,
  ));
  assert.ok(Wishlist.schema.indexes().some(
    ([fields, options]) => fields.customerId === 1 && options.unique,
  ));
});

test('cart and wishlist APIs authenticate Customer access and use product data', async (suite) => {
  suite.after(restoreMethods);
  configureMocks();

  await suite.test('cart is private to authenticated Customer accounts', async () => {
    const anonymous = await request(app).get('/api/cart');
    assert.equal(anonymous.status, 401);

    for (const id of [adminId, salesId]) {
      const denied = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${createToken(id)}`);
      assert.equal(denied.status, 403);
    }

    const customer = await request(app)
      .get('/api/cart')
      .set('Authorization', `Bearer ${createToken(customerId)}`);
    assert.equal(customer.status, 200);
    assert.deepEqual(customer.body.cart, {
      items: [],
      itemCount: 0,
      subtotal: 0,
      total: 0,
    });
  });

  await suite.test('cart add, quantity update, totals, removal, and clear use database prices', async () => {
    const token = createToken(customerId);
    const addFirst = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: firstProductId, quantity: 2, price: 0.01 });

    assert.equal(addFirst.status, 200);
    assert.equal(addFirst.body.cart.items[0].unitPrice, 10.25);
    assert.equal(addFirst.body.cart.items[0].lineTotal, 20.5);
    assert.equal(addFirst.body.cart.subtotal, 20.5);

    const addSecond = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: secondProductId, quantity: 3 });
    assert.equal(addSecond.status, 200);
    assert.equal(addSecond.body.cart.itemCount, 5);
    assert.equal(addSecond.body.cart.total, 34);

    const update = await request(app)
      .patch(`/api/cart/items/${firstProductId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 4 });
    assert.equal(update.status, 200);
    assert.equal(update.body.cart.total, 54.5);

    storedCart = Cart.hydrate({
      _id: storedCart._id,
      customerId,
      items: {
        [firstProductId]: 4,
        [secondProductId]: 3,
      },
    });
    storedCart.save = async function saveCart() {
      await this.validate();
      storedCart = this;
      return this;
    };

    const remove = await request(app)
      .delete(`/api/cart/items/${secondProductId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(remove.status, 200);
    assert.equal(remove.body.cart.items.length, 1);
    assert.equal(remove.body.cart.total, 41);
    await storedCart.validate();
    assert.equal(storedCart.items.has(secondProductId), false);

    const clear = await request(app)
      .delete('/api/cart')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(clear.status, 200);
    assert.equal(clear.body.cart.itemCount, 0);
    assert.equal(storedCart, null);
  });

  await suite.test('cart rejects invalid quantities, out-of-stock amounts, and inactive products', async () => {
    const token = createToken(customerId);
    for (const quantity of [0, -1, 1.5, '2']) {
      const invalid = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${token}`)
        .send({ productId: firstProductId, quantity });
      assert.equal(invalid.status, 400);
    }

    const tooMany = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: firstProductId, quantity: 9 });
    assert.equal(tooMany.status, 409);

    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: firstProductId });
    const invalidUpdate = await request(app)
      .patch(`/api/cart/items/${firstProductId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 0 });
    assert.equal(invalidUpdate.status, 400);

    const excessiveUpdate = await request(app)
      .patch(`/api/cart/items/${firstProductId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 9 });
    assert.equal(excessiveUpdate.status, 409);

    const inactive = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: inactiveProductId });
    assert.equal(inactive.status, 404);

    const invalidId = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 'not-an-id' });
    assert.equal(invalidId.status, 400);
  });

  await suite.test('wishlist is private, duplicate-safe, and removable', async () => {
    const token = createToken(customerId);
    const noToken = await request(app).get('/api/wishlist');
    assert.equal(noToken.status, 401);
    for (const id of [adminId, salesId]) {
      const denied = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${createToken(id)}`);
      assert.equal(denied.status, 403);
    }

    const added = await request(app)
      .post('/api/wishlist/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: firstProductId });
    assert.equal(added.status, 200);
    assert.equal(added.body.wishlist.items.length, 1);

    const duplicate = await request(app)
      .post('/api/wishlist/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: firstProductId });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.wishlist.items.length, 1);

    const inactive = await request(app)
      .post('/api/wishlist/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: inactiveProductId });
    assert.equal(inactive.status, 404);

    const remove = await request(app)
      .delete(`/api/wishlist/items/${firstProductId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(remove.status, 200);
    assert.equal(remove.body.wishlist.items.length, 0);
  });
});
