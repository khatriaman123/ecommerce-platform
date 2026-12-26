import multer from 'multer';
import {
  MAX_PRODUCT_IMAGE_SIZE,
  PRODUCT_IMAGE_MIME_TYPES,
} from '../utils/productImage.js';

const parseMultipartUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_SIZE,
    files: 1,
    fields: 1,
    fieldSize: 10 * 1024,
  },
  fileFilter(_request, file, callback) {
    if (!PRODUCT_IMAGE_MIME_TYPES.has(file.mimetype)) {
      callback(new Error('Unsupported product image type.'));
      return;
    }
    callback(null, true);
  },
}).single('image');

export function parseProductImageUpload(request, response, next) {
  if (!request.is('multipart/form-data')) {
    return next();
  }

  return parseMultipartUpload(request, response, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const isTooLarge = error.code === 'LIMIT_FILE_SIZE'
        || error.code === 'LIMIT_FIELD_VALUE';
      return response.status(isTooLarge ? 413 : 400).json({
        status: 'error',
        message: isTooLarge
          ? 'Product image uploads must be 5 MB or smaller.'
          : 'Upload one product image with valid product details.',
      });
    }

    if (error.message === 'Unsupported product image type.') {
      return response.status(400).json({
        status: 'error',
        message: 'Upload a JPEG, PNG, GIF, WebP, or AVIF image.',
      });
    }

    return next(error);
  });
}
