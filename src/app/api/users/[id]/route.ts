import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { hasAdminAccess } from '@/lib/badges';
import { connectDB } from '@/lib/mongodb';
import { computeAge, dateOnly } from '@/lib/profile';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await getRequestUser(request);
    if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid profile.' }, { status: 400 });
    await connectDB();
    const person = await User.findById(id).select('username role profileImage gender status badges dateOfBirth createdAt');
    if (!person) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const isSelf = person._id.toString() === current._id.toString();
    const dob = dateOnly(person.dateOfBirth);
    return NextResponse.json({
      success: true,
      profile: {
        id: person._id.toString(), username: person.username, role: person.role,
        profileImage: person.profileImage || '', gender: person.gender || '', status: person.status || 'free', badges: person.badges || [],
        birthday: dob ? dob.slice(5) : null,
        age: computeAge(person.dateOfBirth),
        dateOfBirth: isSelf || hasAdminAccess(current) ? dob : null,
        createdAt: person.createdAt
      }
    });
  } catch {
    return NextResponse.json({ error: 'Unable to load profile.' }, { status: 500 });
  }
}
