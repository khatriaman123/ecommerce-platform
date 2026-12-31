import { getJwtConfig } from './jwt.js';
import {
  getRazorpayCredentials,
  getRazorpayWebhookSecret,
} from './razorpay.js';
import { getCloudinaryCredentials } from './cloudinary.js';

const LOCAL_FRONTEND_ORIGIN = 'http://localhost:5173';

export function getFrontendOrigin(environment = process.env) {
  const configuredOrigin = environment.FRONTEND_URL?.trim();
  if (!configuredOrigin) {
    if (environment.NODE_ENV === 'production') {
      throw new Error('FRONTEND_URL must be configured in production.');
    }
    return LOCAL_FRONTEND_ORIGIN;
  }

  let url;
  try {
    url = new URL(configuredOrigin);
  } catch {
    throw new Error('FRONTEND_URL must be a valid web origin.');
  }

  if (
    !['http:', 'https:'].includes(url.protocol)
    || url.username
    || url.password
    || url.pathname !== '/'
    || url.search
    || url.hash
  ) {
    throw new Error('FRONTEND_URL must contain only an origin, without a path.');
  }
  if (environment.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new Error('FRONTEND_URL must use HTTPS in production.');
  }
  const hostname = url.hostname.toLowerCase();
  if (
    environment.NODE_ENV === 'production'
    && (
      hostname === 'localhost'
      || hostname.endsWith('.localhost')
      || hostname === '127.0.0.1'
      || hostname === '[::1]'
    )
  ) {
    throw new Error('FRONTEND_URL must be a public origin in production.');
  }
  return url.origin;
}

export function getCorsOrigin(environment = process.env) {
  const configuredOrigin = environment.FRONTEND_URL?.trim();
  if (!configuredOrigin) {
    return environment.NODE_ENV === 'production'
      ? false
      : LOCAL_FRONTEND_ORIGIN;
  }

  try {
    return new URL(configuredOrigin).origin;
  } catch {
    return false;
  }
}

export function getPort(environment = process.env) {
  const configuredPort = environment.PORT?.trim();
  if (!configuredPort) {
    if (environment.NODE_ENV === 'production') {
      throw new Error('PORT must be provided in production.');
    }
    return 5000;
  }

  const port = Number(configuredPort);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }
  return port;
}

export function getTrustProxySetting(environment = process.env) {
  return environment.NODE_ENV === 'production' ? 1 : false;
}

export function validateEnvironment(environment = process.env) {
  if (!environment.MONGODB_URI?.trim()) {
    throw new Error('MONGODB_URI must be configured.');
  }
  getJwtConfig(environment);
  const frontendOrigin = getFrontendOrigin(environment);
  const port = getPort(environment);

  const hasRazorpayConfiguration = [
    environment.RAZORPAY_KEY_ID,
    environment.RAZORPAY_KEY_SECRET,
    environment.RAZORPAY_WEBHOOK_SECRET,
  ].some((value) => typeof value === 'string' && value.trim() !== '');
  if (environment.NODE_ENV === 'production' && hasRazorpayConfiguration) {
    getRazorpayCredentials(environment);
    getRazorpayWebhookSecret(environment);
  }

  const hasCloudinaryConfiguration = [
    environment.CLOUDINARY_CLOUD_NAME,
    environment.CLOUDINARY_API_KEY,
    environment.CLOUDINARY_API_SECRET,
  ].some((value) => typeof value === 'string' && value.trim() !== '');
  if (environment.NODE_ENV === 'production' && hasCloudinaryConfiguration) {
    getCloudinaryCredentials(environment);
  }

  return { frontendOrigin, port };
}
