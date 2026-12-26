import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getCurrentUser, signToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isStrongPassword } from '@/lib/password-policy';

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { currentPassword, newPassword } = await request.json();
    if (typeof currentPassword !== 'string' || !isStrongPassword(newPassword)) {
      return NextResponse.json({
        error: 'Enter your current password and a new password with 12–128 characters, uppercase and lowercase letters, a number, and a symbol.',
      }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ error: 'Choose a new password different from your current password.' }, { status: 400 });
    }

    const passwordRecord = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (!passwordRecord || !(await bcrypt.compare(currentPassword, passwordRecord.passwordHash))) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updatedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, updatedAt },
      select: { id: true, name: true, email: true, role: true },
    });

    const token = signToken({
      userId: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      name: updatedUser.name,
    });
    const response = NextResponse.json({ success: true });
    response.cookies.set('aljo_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    return response;
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Could not update password.' }, { status: 500 });
  }
}
