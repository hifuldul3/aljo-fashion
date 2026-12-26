import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { calculateCouponDiscount, isCouponUsable, isSupportedPaymentMethod, parseOrderQuantity } from '@/lib/order-validation';
import { getRazorpayConfig } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    let orders;
    if (user.role === 'ADMIN') {
      orders = await prisma.order.findMany({
        include: {
          user: { select: { name: true, email: true, phone: true } },
          items: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    } else {
      orders = await prisma.order.findMany({
        where: { userId: user.id },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      });
    }

    const processedOrders = orders.map((o) => ({
      ...o,
      shippingAddress: typeof o.shippingAddress === 'string' ? JSON.parse(o.shippingAddress) : o.shippingAddress,
    }));

    return NextResponse.json({ orders: processedOrders });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Error fetching orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items, shippingAddress, paymentMethod, couponCode, notes } = body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 50 || !shippingAddress) {
      return NextResponse.json({ error: 'Order items and shipping address are required' }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Patron Account Required. Please log in or register an account before placing an order.' },
        { status: 401 }
      );
    }

    const selectedPaymentMethod = paymentMethod || 'RAZORPAY';
    if (!isSupportedPaymentMethod(selectedPaymentMethod)) {
      return NextResponse.json({ error: 'Unsupported payment method' }, { status: 400 });
    }
    if (selectedPaymentMethod === 'RAZORPAY' && !getRazorpayConfig()) {
      return NextResponse.json({ error: 'Online payments are not configured yet. Please choose Cash on Delivery.' }, { status: 503 });
    }

    let calculatedSubtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const dbProduct = await prisma.product.findUnique({
        where: { id: item.productId },
        include: { variants: true },
      });

      if (!dbProduct || !dbProduct.isActive) {
        return NextResponse.json({ error: 'A product in this order is no longer available.' }, { status: 400 });
      }

      const quantity = parseOrderQuantity(item.quantity);
      if (quantity === null) {
        return NextResponse.json({ error: 'Each item quantity must be between 1 and 99.' }, { status: 400 });
      }

      const variantId = item.variant?.id || null;
      const variant = variantId
        ? dbProduct.variants.find((candidate) => candidate.id === variantId)
        : null;
      if (variantId && !variant) {
        return NextResponse.json({ error: 'A selected product variant is invalid.' }, { status: 400 });
      }

      const trueUnitPrice = dbProduct.discountPrice !== null && dbProduct.discountPrice !== undefined
        ? Number(dbProduct.discountPrice)
        : Number(dbProduct.price);
      calculatedSubtotal += trueUnitPrice * quantity;

      validatedItems.push({
        productId: dbProduct.id,
        variantId,
        productName: dbProduct.name,
        productImage: typeof dbProduct.images === 'string' ? JSON.parse(dbProduct.images)[0] : dbProduct.images?.[0],
        size: variant?.size || 'Default',
        color: variant?.color || 'Default',
        price: trueUnitPrice,
        quantity,
      });
    }

    let calculatedDiscount = 0;
    let couponId: string | null = null;
    let couponUsageLimit: number | null = null;
    if (couponCode) {
      const normalizedCouponCode = String(couponCode).trim().toUpperCase();
      const dbCoupon = await prisma.coupon.findUnique({
        where: { code: normalizedCouponCode },
      });

      if (!dbCoupon || !isCouponUsable({
        isActive: dbCoupon.isActive,
        validUntil: dbCoupon.validUntil,
        timesUsed: dbCoupon.timesUsed,
        usageLimit: dbCoupon.usageLimit,
        minOrderValue: Number(dbCoupon.minOrderValue || 0),
      }, calculatedSubtotal)) {
        return NextResponse.json({ error: 'Coupon is invalid or no longer available.' }, { status: 400 });
      }

      couponId = dbCoupon.id;
      couponUsageLimit = dbCoupon.usageLimit;
      calculatedDiscount = calculateCouponDiscount(
        calculatedSubtotal,
        dbCoupon.discountType,
        Number(dbCoupon.discountValue),
        dbCoupon.maxDiscount === null ? null : Number(dbCoupon.maxDiscount),
      );
    }

    const calculatedShipping = calculatedSubtotal >= 2999 ? 0 : 150;
    const calculatedTotal = Math.max(0, calculatedSubtotal - calculatedDiscount + calculatedShipping);
    const orderNumber = `ALJO-${Math.floor(10000 + Math.random() * 90000)}`;

    const newOrder = await prisma.$transaction(async (tx) => {
      for (const item of validatedItems) {
        if (item.variantId) {
          const reservedVariant = await tx.productVariant.updateMany({
            where: {
              id: item.variantId,
              productId: item.productId,
              stock: { gte: item.quantity },
            },
            data: { stock: { decrement: item.quantity } },
          });
          if (reservedVariant.count !== 1) {
            throw new Error('Insufficient stock for a selected product variant.');
          }
        }

        const reservedProduct = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });
        if (reservedProduct.count !== 1) {
          throw new Error('Insufficient product stock.');
        }
      }

      if (couponId) {
        const now = new Date();
        const usedCoupon = await tx.coupon.updateMany({
          where: {
            id: couponId,
            isActive: true,
            timesUsed: couponUsageLimit === null ? undefined : { lt: couponUsageLimit },
            OR: [{ validUntil: null }, { validUntil: { gte: now } }],
          },
          data: { timesUsed: { increment: 1 } },
        });
        if (usedCoupon.count !== 1) {
          throw new Error('Coupon is no longer available.');
        }
      }

      return tx.order.create({
        data: {
          orderNumber,
          userId: user.id,
          status: selectedPaymentMethod === 'COD' ? 'CONFIRMED' : 'PENDING',
          subtotal: calculatedSubtotal,
          discountAmount: calculatedDiscount,
          shippingFee: calculatedShipping,
          totalAmount: calculatedTotal,
          paymentStatus: 'PENDING',
          paymentMethod: selectedPaymentMethod,
          paymentId: null,
          couponCode: couponCode ? String(couponCode).trim().toUpperCase() : null,
          shippingAddress: JSON.stringify(shippingAddress),
          notes: notes || null,
          items: { create: validatedItems },
        },
        include: { items: true },
      });
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Order received',
        message: `Your order #${orderNumber} has been received and is awaiting payment confirmation where applicable.`,
        type: 'ORDER',
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      order: {
        ...newOrder,
        shippingAddress: JSON.parse(newOrder.shippingAddress),
      },
    });
  } catch (error: any) {
    const message = error.message || 'Failed to place order';
    const status = message.includes('Insufficient') || message.includes('no longer available') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
