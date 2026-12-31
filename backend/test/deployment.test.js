import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCorsOrigin,
  getFrontendOrigin,
  getPort,
  getTrustProxySetting,
  validateEnvironment,
} from '../src/config/environment.js';

const productionEnvironment = {
  NODE_ENV: 'production',
  PORT: '10000',
  MONGODB_URI: 'mongodb+srv://example.invalid/ecommerce',
  JWT_SECRET: 'placeholder-jwt-secret-value-with-32-characters',
  JWT_EXPIRES_IN: '1d',
  FRONTEND_URL: 'https://shop.example.com',
  RAZORPAY_KEY_ID: 'public-key-placeholder',
  RAZORPAY_KEY_SECRET: 'private-key-placeholder',
  RAZORPAY_WEBHOOK_SECRET: 'webhook-secret-placeholder',
};

test('deployment configuration constrains the frontend origin and port', () => {
  assert.equal(getFrontendOrigin({}), 'http://localhost:5173');
  assert.equal(getCorsOrigin({ NODE_ENV: 'production' }), false);
  assert.equal(getTrustProxySetting({}), false);
  assert.equal(getTrustProxySetting({ NODE_ENV: 'production' }), 1);
  assert.equal(
    getFrontendOrigin({
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://shop.example.com/',
    }),
    'https://shop.example.com',
  );
  assert.throws(
    () => getFrontendOrigin({
      NODE_ENV: 'production',
      FRONTEND_URL: 'http://shop.example.com',
    }),
    /HTTPS in production/,
  );
  assert.throws(
    () => getFrontendOrigin({
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://shop.example.com/path',
    }),
    /without a path/,
  );
  assert.equal(getPort({}), 5000);
  assert.equal(getPort({ PORT: '10000' }), 10000);
  assert.throws(() => getPort({ PORT: '65536' }), /valid TCP port/);
  assert.throws(
    () => getPort({ NODE_ENV: 'production' }),
    /provided in production/,
  );
});

test('production startup validates required settings without exposing values', () => {
  assert.deepEqual(validateEnvironment(productionEnvironment), {
    frontendOrigin: 'https://shop.example.com',
    port: 10000,
  });
  assert.deepEqual(validateEnvironment({
    ...productionEnvironment,
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    RAZORPAY_WEBHOOK_SECRET: '',
  }), {
    frontendOrigin: 'https://shop.example.com',
    port: 10000,
  });
  assert.deepEqual(validateEnvironment({
    ...productionEnvironment,
    CLOUDINARY_CLOUD_NAME: 'shop-images',
    CLOUDINARY_API_KEY: 'cloudinary-key',
    CLOUDINARY_API_SECRET: 'cloudinary-secret',
  }), {
    frontendOrigin: 'https://shop.example.com',
    port: 10000,
  });

  assert.throws(
    () => validateEnvironment({
      ...productionEnvironment,
      MONGODB_URI: 'private-connection-placeholder',
      RAZORPAY_WEBHOOK_SECRET: '',
    }),
    (error) => (
      error.message === 'Online payments are not configured.'
      && !error.message.includes('private-connection-placeholder')
    ),
  );
  assert.throws(
    () => validateEnvironment({
      ...productionEnvironment,
      CLOUDINARY_CLOUD_NAME: 'shop-images',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
    }),
    (error) => error.message === 'Product image uploads are not configured.',
  );
  assert.throws(
    () => validateEnvironment({
      ...productionEnvironment,
      FRONTEND_URL: '',
    }),
    /FRONTEND_URL must be configured/,
  );
});
