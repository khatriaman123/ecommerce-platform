import { Router } from 'express';
import {
  deleteProduct,
  getAdminProducts,
  getProductById,
  getProducts,
} from '../controllers/product.controller.js';
import { createProductController } from '../controllers/product.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';
import { parseProductImageUpload } from '../middleware/productImageUpload.middleware.js';

const adminOnly = [authenticateUser, authorizeRoles('Admin')];

export function createProductRouter(imageService) {
  const router = Router();
  const productController = createProductController(imageService);

  router.get('/', getProducts);
  router.get('/admin', ...adminOnly, getAdminProducts);
  router.post(
    '/',
    ...adminOnly,
    parseProductImageUpload,
    productController.createProduct,
  );
  router.put(
    '/:id',
    ...adminOnly,
    parseProductImageUpload,
    productController.updateProduct,
  );
  router.delete('/:id', ...adminOnly, deleteProduct);
  router.get('/:id', getProductById);

  return router;
}

export default createProductRouter();
