import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getRazorpayConfig, verifyRazorpayPaymentSignature } from '@/lib/razorpay';
import { prisma } from '@/lib/prisma';

async function razorpayRequest(config: { keyId: string; keySecret: string }, path: string, method: 'GET' | 'POST', body?: object) {
  return fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  });
}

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

    const body = await request.json();
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
    if (
      typeof orderId !== 'string' ||
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string'
    ) {
      return NextResponse.json({ error: 'Payment verification details are incomplete.' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: { id: orderId, userId: user.id, paymentMethod: 'RAZORPAY' },
    });
    if (!order) {
      return NextResponse.json({ error: 'Payment does not match this order.' }, { status: 400 });
    }
    if (order.paymentStatus === 'PAID' && order.paymentId === razorpay_payment_id) {
      return NextResponse.json({ success: true, orderId: order.id });
    }
    if (order.paymentId !== razorpay_order_id) {
      return NextResponse.json({ error: 'Payment does not match this order.' }, { status: 400 });
    }
    if (order.status !== 'PENDING' || order.paymentStatus !== 'PENDING') {
      return NextResponse.json({ error: 'This order is not awaiting payment.' }, { status: 409 });
    }

    if (!verifyRazorpayPaymentSignature(order.paymentId, razorpay_payment_id, razorpay_signature, config.keySecret)) {
      return NextResponse.json({ error: 'Payment signature could not be verified.' }, { status: 400 });
    }

    const expectedAmount = Math.round(Number(order.totalAmount) * 100);
    const paymentResponse = await razorpayRequest(config, `/payments/${encodeURIComponent(razorpay_payment_id)}`, 'GET');
    if (!paymentResponse.ok) {
      return NextResponse.json({ error: 'Could not verify payment status yet.' }, { status: 502 });
    }
    let payment = await paymentResponse.json();
    if (
      payment.order_id !== order.paymentId ||
      payment.amount !== expectedAmount ||
      payment.currency !== 'INR'
    ) {
      return NextResponse.json({ error: 'Payment amount or order does not match.' }, { status: 400 });
    }

    if (payment.status === 'authorized') {
      const captureResponse = await razorpayRequest(
        config,
        `/payments/${encodeURIComponent(razorpay_payment_id)}/capture`,
        'POST',
        { amount: expectedAmount, currency: 'INR' },
      );
      if (captureResponse.ok) {
        payment = await captureResponse.json();
      } else {
        const refreshed = await razorpayRequest(config, `/payments/${encodeURIComponent(razorpay_payment_id)}`, 'GET');
        if (refreshed.ok) payment = await refreshed.json();
      }
    }

    if (payment.status !== 'captured') {
      return NextResponse.json({ success: false, pending: true, orderId: order.id }, { status: 202 });
    }

    const updated = await prisma.order.updateMany({
      where: {
        id: order.id,
        userId: user.id,
        paymentMethod: 'RAZORPAY',
        paymentId: order.paymentId,
        status: 'PENDING',
        paymentStatus: 'PENDING',
      },
      data: { status: 'CONFIRMED', paymentStatus: 'PAID', paymentId: razorpay_payment_id },
    });

    if (updated.count === 1) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: `Payment confirmed: #${order.orderNumber}`,
          message: `Payment for order #${order.orderNumber} was captured successfully.`,
          type: 'ORDER',
        },
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, orderId: order.id });
  } catch {
    return NextResponse.json({ error: 'Could not verify payment.' }, { status: 500 });
  }
}
