import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import {
  getProfile,
  login,
  register,
} from '../controllers/auth.controller.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { authorizeRoles } from '../middleware/authorize.middleware.js';
import { USER_ROLES } from '../models/User.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({
      status: 'error',
      message: 'Too many login attempts. Please try again later.',
    });
  },
});

router.post('/register', register);
router.post('/login', loginLimiter, login);
router.get('/me', authenticateUser, authorizeRoles(...USER_ROLES), getProfile);

export default router;
