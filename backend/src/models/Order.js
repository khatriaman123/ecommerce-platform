import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    priceAtPurchase: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    subtotal: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    customerSnapshot: {
      fullName: { type: String, required: true, trim: true, maxlength: 100 },
      email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
      phone: { type: String, required: true, trim: true, maxlength: 24 },
    },
    deliveryAddress: {
      recipientName: { type: String, required: true, trim: true, maxlength: 100 },
      line1: { type: String, required: true, trim: true, maxlength: 150 },
      line2: { type: String, trim: true, maxlength: 150, default: '' },
      city: { type: String, required: true, trim: true, maxlength: 80 },
      state: { type: String, required: true, trim: true, maxlength: 80 },
      postalCode: { type: String, required: true, trim: true, maxlength: 20 },
      country: { type: String, required: true, trim: true, maxlength: 80 },
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: 'An order must contain at least one item.',
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    total: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    paymentMethod: {
      type: String,
      enum: ['COD', 'RAZORPAY'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: 'pending',
    },
    stockDeducted: {
      type: Boolean,
      required: true,
      default: false,
    },
    razorpayOrderCreating: {
      type: Boolean,
      required: true,
      default: false,
    },
    razorpayOrderId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    razorpayLastPaymentId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    razorpayLastPaymentStatus: {
      type: String,
      enum: ['failed'],
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
      default: 'pending',
    },
  },
  { timestamps: true },
);

orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index(
  { razorpayOrderId: 1 },
  { unique: true, partialFilterExpression: { razorpayOrderId: { $type: 'string' } } },
);

const Order = mongoose.model('Order', orderSchema);

export default Order;
