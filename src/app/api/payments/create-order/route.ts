import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getRazorpayConfig } from '@/lib/razorpay';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const config = getRazorpayConfig();
    if (!config) {
      return NextResponse.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
    }

    const { orderId } = await request.json();
    if (typeof orderId !== 'string' || !orderId) {
      return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      include: { items: true },
    });
    if (!order || order.paymentMethod !== 'RAZORPAY' || order.paymentStatus !== 'PENDING' || order.status !== 'PENDING') {
      return NextResponse.json({ error: 'This order cannot be paid.' }, { status: 404 });
    }
    if (order.paymentId) {
      return NextResponse.json({ error: 'A payment attempt already exists for this order. Place a new order to retry.' }, { status: 409 });
    }

    const reservation = await prisma.order.updateMany({
      where: { id: order.id, userId: user.id, status: 'PENDING', paymentStatus: 'PENDING', paymentId: null },
      data: { paymentId: 'RAZORPAY_CREATING' },
    });
    if (reservation.count !== 1) {
      return NextResponse.json({ error: 'This order already has a payment attempt.' }, { status: 409 });
    }

    try {
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(Number(order.totalAmount) * 100),
          currency: 'INR',
          receipt: order.id,
          notes: { appOrderId: order.id, orderNumber: order.orderNumber },
        }),
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error('Razorpay could not create the payment order.');
      }

      const gatewayOrder = await response.json();
      if (typeof gatewayOrder.id !== 'string' || gatewayOrder.amount !== Math.round(Number(order.totalAmount) * 100) || gatewayOrder.currency !== 'INR') {
        throw new Error('Razorpay returned an invalid payment order.');
      }

      const saved = await prisma.order.updateMany({
        where: { id: order.id, userId: user.id, paymentId: 'RAZORPAY_CREATING', paymentStatus: 'PENDING' },
        data: { paymentId: gatewayOrder.id },
      });
      if (saved.count !== 1) {
        throw new Error('Could not save the payment order.');
      }

      return NextResponse.json({
        keyId: config.keyId,
        gatewayOrderId: gatewayOrder.id,
        amount: gatewayOrder.amount,
        currency: gatewayOrder.currency,
        orderNumber: order.orderNumber,
        customer: {
          name: user.name,
          email: user.email,
          phone: user.phone || '',
        },
      });
    } catch {
      await prisma.order.updateMany({
        where: { id: order.id, userId: user.id, paymentId: 'RAZORPAY_CREATING', paymentStatus: 'PENDING' },
        data: { paymentId: null },
      }).catch(() => {});
      return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 502 });
    }
  } catch {
    return NextResponse.json({ error: 'Could not start the payment.' }, { status: 500 });
  }
}
