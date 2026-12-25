import mongoose from 'mongoose';

const cartSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: {
      type: Map,
      of: {
        type: Number,
        required: true,
        min: 1,
        validate: {
          validator: Number.isSafeInteger,
          message: 'Cart quantity must be a whole number.',
        },
      },
      default: () => new Map(),
    },
  },
  { timestamps: true },
);

cartSchema.index({ customerId: 1 }, { unique: true });

const Cart = mongoose.model('Cart', cartSchema);

export default Cart;
