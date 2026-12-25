import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getJwtConfig } from '../config/jwt.js';
import User from '../models/User.js';

export async function authenticateUser(request, response, next) {
  const authorization = request.get('authorization');
  const [scheme, token, extra] = authorization?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token || extra) {
    return response.status(401).json({
      status: 'error',
      message: 'Authentication is required.',
    });
  }

  let payload;
  try {
    const { secret } = getJwtConfig();
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError
      || error instanceof jwt.NotBeforeError
    ) {
      return response.status(401).json({
        status: 'error',
        message: 'The authentication token is invalid or expired.',
      });
    }

    return next(error);
  }

  if (
    !payload
    || typeof payload === 'string'
    || typeof payload.sub !== 'string'
    || !mongoose.isValidObjectId(payload.sub)
  ) {
    return response.status(401).json({
      status: 'error',
      message: 'The authentication token is invalid or expired.',
    });
  }

  const user = await User.findById(payload.sub);

  if (!user || user.accountStatus !== 'active') {
    return response.status(401).json({
      status: 'error',
      message: 'The authentication token is invalid or expired.',
    });
  }

  request.user = user;
  return next();
}
