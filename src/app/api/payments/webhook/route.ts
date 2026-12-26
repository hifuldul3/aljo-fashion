import { NextResponse } from 'next/server';
import { getRazorpayConfig, verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  const config = getRazorpayConfig();
  if (!config?.webhookSecret) {
    return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';
  if (!verifyRazorpayWebhookSignature(rawBody, signature, config.webhookSecret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event.event !== 'payment.captured') {
      return NextResponse.json({ received: true });
    }

    const payment = event.payload?.payment?.entity;
    if (
      typeof payment?.order_id !== 'string' ||
      typeof payment?.id !== 'string' ||
      payment.status !== 'captured' ||
      !Number.isInteger(payment.amount) ||
      payment.currency !== 'INR'
    ) {
      return NextResponse.json({ error: 'Invalid captured payment event.' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: {
        paymentId: payment.order_id,
        paymentMethod: 'RAZORPAY',
        status: 'PENDING',
        paymentStatus: 'PENDING',
      },
      select: { id: true, userId: true, orderNumber: true, totalAmount: true },
    });
    if (!order || Math.round(Number(order.totalAmount) * 100) !== payment.amount) {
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
