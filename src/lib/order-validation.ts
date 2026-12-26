export type SupportedPaymentMethod = 'COD' | 'RAZORPAY' | 'UPI' | 'CARD' | 'NETBANKING';

const supportedPaymentMethods: SupportedPaymentMethod[] = [
  'COD',
  'RAZORPAY',
  'UPI',
  'CARD',
  'NETBANKING',
];

export function parseOrderQuantity(value: unknown): number | null {
  const quantity = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 99 ? quantity : null;
}

export function isSupportedPaymentMethod(value: unknown): value is SupportedPaymentMethod {
  return typeof value === 'string' && supportedPaymentMethods.includes(value as SupportedPaymentMethod);
}

export interface CouponRules {
  isActive: boolean;
  validUntil: Date | null;
  timesUsed: number;
  usageLimit: number | null;
  minOrderValue: number;
}

export function isCouponUsable(coupon: CouponRules, subtotal: number, now = new Date()): boolean {
  return coupon.isActive &&
    (!coupon.validUntil || coupon.validUntil >= now) &&
    (coupon.usageLimit === null || coupon.timesUsed < coupon.usageLimit) &&
    subtotal >= coupon.minOrderValue;
}

export function calculateCouponDiscount(
  subtotal: number,
  discountType: string,
  discountValue: number,
  maxDiscount: number | null,
): number {
  if (discountType !== 'PERCENTAGE') {
    return Math.max(0, discountValue);
  }

  const discount = Math.max(0, (subtotal * discountValue) / 100);
  return maxDiscount === null ? discount : Math.min(discount, maxDiscount);
}
