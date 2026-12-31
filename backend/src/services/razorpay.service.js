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

export async function createOrder(orderDetails) {
  return createRazorpayClient().orders.create(orderDetails);
}

export async function fetchPayment(paymentId) {
  return createRazorpayClient().payments.fetch(paymentId);
}

export const createRazorpayOrder = createOrder;
export const fetchRazorpayPayment = fetchPayment;

export {
  toPaise,
  verifyPaymentSignature,
  verifyWebhookSignature,
};
