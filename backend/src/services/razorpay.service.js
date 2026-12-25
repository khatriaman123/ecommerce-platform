import {
  createRazorpayClient,
  getRazorpayCredentials,
  toPaise,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../config/razorpay.js';

export function getPublicKeyId() {
  return getRazorpayCredentials().keyId;
}

export async function createRazorpayOrder(orderDetails) {
  return createRazorpayClient().orders.create(orderDetails);
}

export async function fetchRazorpayPayment(paymentId) {
  return createRazorpayClient().payments.fetch(paymentId);
}

export {
  toPaise,
  verifyPaymentSignature,
  verifyWebhookSignature,
};
