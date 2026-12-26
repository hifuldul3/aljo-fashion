import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const idOrNumber = params.id;
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: idOrNumber }, { orderNumber: idOrNumber }],
        ...(user.role === 'ADMIN' ? {} : { userId: user.id }),
      },
      include: {
        user: { select: { name: true, email: true, phone: true } },
        items: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({
      order: {
        ...order,
        shippingAddress: typeof order.shippingAddress === 'string' ? JSON.parse(order.shippingAddress) : order.shippingAddress,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Error fetching order' }, { status: 500 });
  }
}

// Admin status & courier tracking updater
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
  }

  try {
    const orderId = params.id;
    const { status, trackingNumber, carrier, paymentStatus } = await request.json();
    const updateData = {
      ...(status && { status }),
      ...(trackingNumber !== undefined && { trackingNumber }),
      ...(carrier !== undefined && { carrier }),
      ...(paymentStatus && { paymentStatus }),
    };

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const currentOrder = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!currentOrder) {
        throw new Error('Order not found.');
      }
      if (currentOrder.status === 'CANCELLED' && status && status !== 'CANCELLED') {
        throw new Error('A cancelled order cannot be reopened through this endpoint.');
      }

      if (status === 'CANCELLED' && currentOrder.status !== 'CANCELLED') {
        const changed = await tx.order.updateMany({
          where: { id: orderId, status: currentOrder.status },
          data: updateData,
        });
        if (changed.count !== 1) {
          throw new Error('Order status changed. Please refresh and try again.');
        }

        for (const item of currentOrder.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      } else {
        await tx.order.update({
          where: { id: orderId },
          data: updateData,
        });
      }

      return tx.order.findUnique({
        where: { id: orderId },
        include: { items: true, user: true },
      });
    });

    if (!updatedOrder) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (status && updatedOrder.user) {
      await prisma.notification.create({
        data: {
          userId: updatedOrder.userId,
          title: `Order Status Update: #${updatedOrder.orderNumber}`,
          message: `Your order status has been updated to "${status}". Tracking: ${trackingNumber || 'Processing'}`,
          type: 'ORDER',
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      order: {
        ...updatedOrder,
        shippingAddress: typeof updatedOrder.shippingAddress === 'string' ? JSON.parse(updatedOrder.shippingAddress) : updatedOrder.shippingAddress,
      },
    });
  } catch (error: any) {
    const message = error.message || 'Error updating order';
    const statusCode = message.includes('not found') ? 404 : message.includes('changed') || message.includes('reopened') ? 409 : 500;
    return NextResponse.json({ error: message }, { status: statusCode });
  }
}

// Customer / User Order Cancellation Endpoint
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const orderId = params.id;
    const { cancellationReason } = await request.json();
    const existingOrder = await prisma.order.findFirst({
      where: { id: orderId, userId: user.id },
      include: { items: true },
    });

    if (!existingOrder) {
      return NextResponse.json({ error: 'Order not found or unauthorized' }, { status: 404 });
    }

    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(existingOrder.status)) {
      return NextResponse.json({
        error: `Order cannot be cancelled because it is already ${existingOrder.status}.`,
      }, { status: 400 });
    }

    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const changed = await tx.order.updateMany({
        where: {
          id: orderId,
          userId: user.id,
          status: existingOrder.status,
        },
        data: {
          status: 'CANCELLED',
          notes: cancellationReason ? `Cancelled by customer. Reason: ${cancellationReason}` : 'Cancelled by customer',
        },
      });
      if (changed.count !== 1) {
        throw new Error('Order status changed. Please refresh and try again.');
      }

      for (const item of existingOrder.items) {
        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      return tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
    });

    if (!cancelledOrder) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: `Order #${existingOrder.orderNumber} Cancelled`,
        message: `Your order #${existingOrder.orderNumber} has been cancelled and stock restored.`,
        type: 'ORDER',
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Order cancelled successfully',
      order: {
        ...cancelledOrder,
        shippingAddress: typeof cancelledOrder.shippingAddress === 'string' ? JSON.parse(cancelledOrder.shippingAddress) : cancelledOrder.shippingAddress,
      },
    });
  } catch (error: any) {
    const message = error.message || 'Error processing order cancellation';
    const statusCode = message.includes('changed') ? 409 : 500;
    return NextResponse.json({ error: message }, { status: statusCode });
  }
}
