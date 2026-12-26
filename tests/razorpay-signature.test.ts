import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import { verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from '../src/lib/razorpay';

describe('Razorpay signature verification', () => {
  it('verifies payment signatures against the server order id and payment id', () => {
    const secret = 'test-only-secret';
    const orderId = 'order_example';
    const paymentId = 'pay_example';
    const signature = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, signature, secret), true);
    assert.equal(verifyRazorpayPaymentSignature(orderId, 'pay_other', signature, secret), false);
    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, 'not-a-signature', secret), false);
  });

  it('verifies webhook signatures over the raw request body', () => {
    const secret = 'test-webhook-secret';
    const body = JSON.stringify({ event: 'payment.captured' });
    const signature = createHmac('sha256', secret).update(body).digest('hex');

    assert.equal(verifyRazorpayWebhookSignature(body, signature, secret), true);
    assert.equal(verifyRazorpayWebhookSignature(body + ' ', signature, secret), false);
  });
});
