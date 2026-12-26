import { NextResponse } from 'next/server';
import { getRazorpayConfig, verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const config = getRazorpayConfig();
  if (!config) {
    return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';
  if (!verifyRazorpayWebhookSignature(rawBody, signature, config.webhookSecret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event.event !== 'payment.captured' && event.event !== 'payment.authorized') {
      return NextResponse.json({ received: true });
    }

    let payment = event.payload?.payment?.entity;
    if (
      typeof payment?.order_id !== 'string' ||
      typeof payment?.id !== 'string' ||
      !['authorized', 'captured'].includes(payment.status) ||
      !Number.isInteger(payment.amount) ||
      payment.currency !== 'INR'
    ) {
      return NextResponse.json({ error: 'Invalid payment event.' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: {
        paymentId: payment.order_id,
        paymentMethod: 'RAZORPAY',
        status: 'PENDING',
        paymentStatus: 'PENDING',
      },
      select: { id: true, userId: true, orderNumber: true, totalAmount: true, paymentId: true },
    });
    if (!order) {
      return NextResponse.json({ received: true });
    }

    const expectedAmount = Math.round(Number(order.totalAmount) * 100);
    if (expectedAmount !== payment.amount) {
      return NextResponse.json({ received: true });
    }

    if (payment.status === 'authorized') {
      const authHeader = `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`;
      const capture = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(payment.id)}/capture`, {
        method: 'POST',
        headers: { Authorization: authHeader, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: expectedAmount, currency: 'INR' }),
        cache: 'no-store',
      });
      if (capture.ok) {
        payment = await capture.json();
      } else {
        const refreshed = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(payment.id)}`, {
          headers: { Authorization: authHeader },
          cache: 'no-store',
        });
        if (!refreshed.ok) return NextResponse.json({ received: true });
        payment = await refreshed.json();
      }
    }

    if (
      payment.status !== 'captured' ||
      payment.order_id !== order.paymentId ||
      payment.amount !== expectedAmount ||
      payment.currency !== 'INR'
    ) {
      return NextResponse.json({ received: true });
    }

    const updated = await prisma.order.updateMany({
      where: {
        id: order.id,
        paymentId: payment.order_id,
        paymentMethod: 'RAZORPAY',
        status: 'PENDING',
        paymentStatus: 'PENDING',
      },
      data: { status: 'CONFIRMED', paymentStatus: 'PAID', paymentId: payment.id },
    });
    if (updated.count === 1) {
      await prisma.notification.create({
        data: {
          userId: order.userId,
          title: `Payment confirmed: #${order.orderNumber}`,
          message: `Payment for order #${order.orderNumber} was captured successfully.`,
          type: 'ORDER',
        },
      }).catch(() => {});
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }
}
