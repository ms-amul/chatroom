import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { dateOnly } from '@/lib/profile';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const current = await getRequestUser(request);
    if (!current) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid profile.' }, { status: 400 });
    await connectDB();
    const person = await User.findById(id).select('username role profileImage badges dateOfBirth birthdayVisible createdAt');
    if (!person) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    const isSelf = person._id.toString() === current._id.toString();
    const dob = isSelf || current.role === 'admin' || person.birthdayVisible ? dateOnly(person.dateOfBirth) : null;
    return NextResponse.json({
      success: true,
      profile: {
        id: person._id.toString(), username: person.username, role: person.role,
        profileImage: person.profileImage || '', badges: person.badges || [],
        birthday: dob ? dob.slice(5) : null,
        dateOfBirth: isSelf || current.role === 'admin' ? dob : null,
        birthdayVisible: Boolean(person.birthdayVisible),
        createdAt: person.createdAt
      }
    });
  } catch {
    return NextResponse.json({ error: 'Unable to load profile.' }, { status: 500 });
  }
}
