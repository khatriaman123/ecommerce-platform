import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getAdminProducts,
  getProductById,
  getProducts,
  updateProduct,
} from '../controllers/product.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';

const router = Router();
const adminOnly = [authenticateUser, authorizeRoles('Admin')];

router.get('/', getProducts);
router.get('/admin', ...adminOnly, getAdminProducts);
router.post('/', ...adminOnly, createProduct);
router.put('/:id', ...adminOnly, updateProduct);
router.delete('/:id', ...adminOnly, deleteProduct);
router.get('/:id', getProductById);

export default router;
