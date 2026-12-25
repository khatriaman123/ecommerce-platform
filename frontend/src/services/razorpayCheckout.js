const checkoutScriptUrl = 'https://checkout.razorpay.com/v1/checkout.js';
let checkoutScriptPromise;

function loadRazorpayCheckout() {
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (checkoutScriptPromise) {
    return checkoutScriptPromise;
  }

  checkoutScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = checkoutScriptUrl;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve();
      } else {
        checkoutScriptPromise = null;
        reject(new Error('Razorpay Checkout could not be initialized.'));
      }
    };
    script.onerror = () => {
      checkoutScriptPromise = null;
      script.remove();
      reject(new Error('Razorpay Checkout could not be loaded. Check your connection.'));
    };
    document.head.appendChild(script);
  });

  return checkoutScriptPromise;
}

export async function openRazorpayCheckout({
  order,
  payment,
  customer,
  phone,
}) {
  await loadRazorpayCheckout();

  return new Promise((resolve, reject) => {
    let completed = false;
    const finish = (result) => {
      if (!completed) {
        completed = true;
        resolve(result);
      }
    };

    try {
      const checkout = new window.Razorpay({
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        name: 'E-Commerce Platform',
        description: `Order ${order.orderNumber}`,
        order_id: payment.orderId,
        prefill: {
          name: customer.fullName,
          email: customer.email,
          contact: phone,
        },
        notes: { orderNumber: order.orderNumber },
        theme: { color: '#202c38' },
        handler: (result) => finish({ type: 'success', payment: result }),
        modal: {
          ondismiss: () => finish({ type: 'dismissed' }),
        },
      });

      checkout.on('payment.failed', (result) => {
        finish({
          type: 'failed',
          message: result?.error?.description
            || 'Razorpay reported that the payment did not complete.',
        });
      });
      checkout.open();
    } catch (error) {
      reject(error);
    }
  });
}
