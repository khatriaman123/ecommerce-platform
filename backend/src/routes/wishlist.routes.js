import { Router } from 'express';
import {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} from '../controllers/wishlist.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';

const router = Router();
const customerOnly = [authenticateUser, authorizeRoles('Customer')];

router.use(...customerOnly);
router.get('/', getWishlist);
router.post('/items', addWishlistItem);
router.delete('/items/:productId', removeWishlistItem);

export default router;
