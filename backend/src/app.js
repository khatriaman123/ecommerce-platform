import cors from 'cors';
import express from 'express';
import authRoutes from './routes/auth.routes.js';
import cartRoutes from './routes/cart.routes.js';
import healthRoutes from './routes/health.routes.js';
import orderRoutes from './routes/order.routes.js';
import { createPaymentRouter } from './routes/payment.routes.js';
import { createPaymentController } from './controllers/payment.controller.js';
import { getCorsOrigin } from './config/environment.js';
import productRoutes from './routes/product.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/error.middleware.js';

const app = express();
const paymentController = createPaymentController();

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(cors({
  origin: getCorsOrigin(),
}));
app.post(
  '/api/payments/razorpay/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  paymentController.handleRazorpayWebhook,
);
app.use(express.json({ limit: '10kb' }));
app.use('/api/auth', authRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/orders', createPaymentRouter(paymentController));
app.use('/api/wishlist', wishlistRoutes);
app.use('/api', healthRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
