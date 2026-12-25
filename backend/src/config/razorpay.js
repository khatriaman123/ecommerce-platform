import Razorpay from 'razorpay';
import { createHmac, timingSafeEqual } from 'node:crypto';

export class RazorpayConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RazorpayConfigurationError';
    this.status = 503;
  }
}

function requiredEnvironmentValue(name, environment = process.env) {
  const value = environment[name]?.trim();
  if (!value) {
    throw new RazorpayConfigurationError('Online payments are not configured.');
  }
  return value;
}

export function getRazorpayCredentials(environment = process.env) {
  return {
    keyId: requiredEnvironmentValue('RAZORPAY_KEY_ID', environment),
    keySecret: requiredEnvironmentValue('RAZORPAY_KEY_SECRET', environment),
  };
}

export function getRazorpayWebhookSecret(environment = process.env) {
  return requiredEnvironmentValue('RAZORPAY_WEBHOOK_SECRET', environment);
}

export function createRazorpayClient() {
  const { keyId, keySecret } = getRazorpayCredentials();
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export function toPaise(amountInRupees) {
  if (!Number.isFinite(amountInRupees) || amountInRupees <= 0) {
    throw new RangeError('The order total must be greater than zero.');
  }

  const amountInPaise = Math.round(
    (amountInRupees + Number.EPSILON) * 100,
  );
  if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
    throw new RangeError('The order total is outside the supported payment range.');
  }
  return amountInPaise;
}

function matchesSha256Hmac(secret, message, signature) {
  if (
    typeof signature !== 'string'
    || !/^[a-f\d]{64}$/i.test(signature)
  ) {
    return false;
  }

  const expected = createHmac('sha256', secret)
    .update(message)
    .digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length
    && timingSafeEqual(received, expected);
}

export function verifyPaymentSignature(orderId, paymentId, signature) {
  const { keySecret } = getRazorpayCredentials();
  return matchesSha256Hmac(
    keySecret,
    `${orderId}|${paymentId}`,
    signature,
  );
}

export function verifyWebhookSignature(rawBody, signature) {
  const secret = getRazorpayWebhookSecret();
  if (!Buffer.isBuffer(rawBody)) {
    return false;
  }
  return matchesSha256Hmac(secret, rawBody, signature);
}
