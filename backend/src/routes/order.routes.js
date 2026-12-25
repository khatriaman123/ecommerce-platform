import { Router } from 'express';
import {
  cancelMyOrder,
  getManagedOrder,
  getManagedOrders,
  getMyOrder,
  getMyOrders,
  placeOrder,
  updateManagedOrderStatus,
} from '../controllers/order.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';

const router = Router();
const customerOnly = [authenticateUser, authorizeRoles('Customer')];
const staffOnly = [authenticateUser, authorizeRoles('Admin', 'Sales Person')];

router.post('/', ...customerOnly, placeOrder);
router.get('/my', ...customerOnly, getMyOrders);
router.get('/my/:id', ...customerOnly, getMyOrder);
router.patch('/my/:id/cancel', ...customerOnly, cancelMyOrder);
router.get('/manage', ...staffOnly, getManagedOrders);
router.get('/manage/:id', ...staffOnly, getManagedOrder);
router.patch('/manage/:id/status', ...staffOnly, updateManagedOrderStatus);

export default router;
