import crypto from 'crypto';
import Razorpay from 'razorpay';

export const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const mode = process.env.RAZORPAY_MODE || 'test';

  if (!keyId || !keySecret) {
    const error = new Error('Razorpay credentials are not configured.');
    error.statusCode = 503;
    throw error;
  }

  if (!['test', 'live'].includes(mode)) {
    const error = new Error('RAZORPAY_MODE must be either "test" or "live".');
    error.statusCode = 500;
    throw error;
  }

  if (mode === 'test' && !keyId.startsWith('rzp_test_')) {
    const error = new Error('Test mode requires a Razorpay test Key ID.');
    error.statusCode = 503;
    throw error;
  }

  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
};

export const verifyRazorpaySignature = (orderId, paymentId, signature, keySecret) => {
  if (![orderId, paymentId, signature, keySecret].every((value) => typeof value === 'string')) {
    return false;
  }
  if (!/^[a-f\d]{64}$/i.test(signature)) return false;

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();

  let received;
  try {
    received = Buffer.from(signature, 'hex');
  } catch {
    return false;
  }

  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};

export const rupeesToPaise = (amount) => Math.round(Number(amount) * 100);
