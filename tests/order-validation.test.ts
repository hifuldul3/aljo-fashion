import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateCouponDiscount,
  isCouponUsable,
  isSupportedPaymentMethod,
  parseOrderQuantity,
} from '../src/lib/order-validation';

describe('order validation', () => {
  it('accepts only integer quantities from 1 through 99', () => {
    assert.equal(parseOrderQuantity(1), 1);
    assert.equal(parseOrderQuantity('12'), 12);
    assert.equal(parseOrderQuantity(0), null);
    assert.equal(parseOrderQuantity(100), null);
    assert.equal(parseOrderQuantity('1.5'), null);
    assert.equal(parseOrderQuantity('invalid'), null);
  });

  it('accepts only supported payment methods', () => {
    assert.equal(isSupportedPaymentMethod('COD'), true);
    assert.equal(isSupportedPaymentMethod('RAZORPAY'), true);
    assert.equal(isSupportedPaymentMethod('UPI'), false);
    assert.equal(isSupportedPaymentMethod('CASH'), false);
    assert.equal(isSupportedPaymentMethod(null), false);
  });

  it('rejects inactive, expired, exhausted, and below-minimum coupons', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const base = {
      isActive: true,
      validUntil: null,
      timesUsed: 0,
      usageLimit: 10,
      minOrderValue: 500,
    };
    assert.equal(isCouponUsable(base, 500, now), true);
    assert.equal(isCouponUsable({ ...base, isActive: false }, 500, now), false);
    assert.equal(isCouponUsable({ ...base, validUntil: new Date('2025-12-31T23:59:59Z') }, 500, now), false);
    assert.equal(isCouponUsable({ ...base, timesUsed: 10 }, 500, now), false);
    assert.equal(isCouponUsable(base, 499, now), false);
  });

  it('caps percentage discounts and prevents negative fixed discounts', () => {
    assert.equal(calculateCouponDiscount(1000, 'PERCENTAGE', 20, 150), 150);
    assert.equal(calculateCouponDiscount(1000, 'FIXED', 250, null), 250);
    assert.equal(calculateCouponDiscount(1000, 'FIXED', -5, null), 0);
  });
});
