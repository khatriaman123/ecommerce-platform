import { Router } from 'express';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';
import { createPaymentController } from '../controllers/payment.controller.js';

export function createPaymentRouter(controller = createPaymentController()) {
  const router = Router();
  const customerOnly = [authenticateUser, authorizeRoles('Customer')];

  router.post('/razorpay', ...customerOnly, controller.createRazorpayOrder);
  router.post(
    '/razorpay/verify',
    ...customerOnly,
    controller.verifyRazorpayPayment,
  );
  router.post(
    '/:id/razorpay/retry',
    ...customerOnly,
    controller.retryRazorpayPayment,
  );

  return router;
}

export default createPaymentRouter();
