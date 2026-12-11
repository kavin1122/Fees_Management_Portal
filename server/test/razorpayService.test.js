import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  getRazorpayClient,
  rupeesToPaise,
  verifyRazorpaySignature,
} from '../services/razorpayService.js';

test('accepts a valid Razorpay HMAC signature and rejects invalid signatures', () => {
  const orderId = 'order_test_123';
  const paymentId = 'pay_test_456';
  const secret = 'test-secret';
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, secret), true);
  assert.equal(verifyRazorpaySignature(orderId, paymentId, `${signature}invalid`, secret), false);
  assert.equal(verifyRazorpaySignature(orderId, paymentId, 'not-a-signature', secret), false);
  assert.equal(verifyRazorpaySignature(orderId, 'different-payment', signature, secret), false);
});

test('converts rupees to integer paise', () => {
  assert.equal(rupeesToPaise(125.5), 12550);
  assert.equal(rupeesToPaise(0.01), 1);
});

test('requires a Razorpay Test Mode Key ID by default', () => {
  const original = {
    mode: process.env.RAZORPAY_MODE,
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
  };
  try {
    delete process.env.RAZORPAY_MODE;
    process.env.RAZORPAY_KEY_ID = 'rzp_live_example';
    process.env.RAZORPAY_KEY_SECRET = 'test-secret';
    assert.throws(() => getRazorpayClient(), /Test mode requires a Razorpay test Key ID/);
  } finally {
    if (original.mode === undefined) delete process.env.RAZORPAY_MODE;
    else process.env.RAZORPAY_MODE = original.mode;
    if (original.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = original.keyId;
    if (original.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = original.keySecret;
  }
});
