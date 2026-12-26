import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES } from '../utils/productValidation.js';

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000,
    },
    price: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
    },
    category: {
      type: String,
      required: true,
      enum: PRODUCT_CATEGORIES,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
      match: /^https:\/\/.+/i,
    },
    imagePublicId: {
      type: String,
      default: null,
      trim: true,
    },
    stockQuantity: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Stock quantity must be a whole number.',
      },
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  { timestamps: true },
);

productSchema.index({ isActive: 1, category: 1, price: 1 });
productSchema.index({ name: 'text' });

const Product = mongoose.model('Product', productSchema);

export default Product;
