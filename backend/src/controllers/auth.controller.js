import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/jwt.js';
import User from '../models/User.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const invalidCredentialsMessage = 'Invalid email or password.';

function getSafeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export async function register(request, response) {
  const { fullName, password } = request.body ?? {};
  const email = normalizeEmail(request.body?.email);

  if (
    typeof fullName !== 'string'
    || fullName.trim().length < 2
    || fullName.trim().length > 100
    || !emailPattern.test(email)
    || email.length > 254
    || typeof password !== 'string'
    || password.length < 8
    || Buffer.byteLength(password, 'utf8') > 72
  ) {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid full name, email, and password.',
    });
  }

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return response.status(409).json({
      status: 'error',
      message: 'An account with this email already exists.',
    });
  }

  try {
    const user = await User.create({
      fullName: fullName.trim(),
      email,
      password,
      role: 'Customer',
    });

    return response.status(201).json({
      status: 'ok',
      user: getSafeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return response.status(409).json({
        status: 'error',
        message: 'An account with this email already exists.',
      });
    }

    throw error;
  }
}

export async function login(request, response) {
  const email = normalizeEmail(request.body?.email);
  const { password } = request.body ?? {};

  if (!emailPattern.test(email) || typeof password !== 'string') {
    return response.status(400).json({
      status: 'error',
      message: 'Provide a valid email and password.',
    });
  }

  const user = await User.findOne({ email }).select('+password');
  const passwordMatches = user
    ? await user.verifyPassword(password)
    : false;

  if (
    !user
    || !passwordMatches
    || user.accountStatus !== 'active'
  ) {
    return response.status(401).json({
      status: 'error',
      message: invalidCredentialsMessage,
    });
  }

  const { secret, expiresIn } = getJwtConfig();
  const token = jwt.sign(
    { sub: user.id },
    secret,
    { algorithm: 'HS256', expiresIn },
  );

  return response.status(200).json({
    status: 'ok',
    token,
    user: getSafeUser(user),
  });
}

export function getProfile(request, response) {
  return response.status(200).json({
    status: 'ok',
    user: getSafeUser(request.user),
  });
}
