import { connectDB } from '@/lib/mongodb';
import { deleteUsersAndChats } from '@/lib/deleteUserData';
import { GUEST_INACTIVITY_LIMIT_MS } from '@/lib/guestAccountPolicy';
import User from '@/models/User';

const GUEST_CLEANUP_BATCH_SIZE = 100;
const MAX_GUEST_CLEANUP_BATCHES = 20;

export async function deleteInactiveGuestAccounts(now = new Date()) {
  await connectDB();
  const cutoff = new Date(now.getTime() - GUEST_INACTIVITY_LIMIT_MS);
  let deletedCount = 0;

  for (let batch = 0; batch < MAX_GUEST_CLEANUP_BATCHES; batch += 1) {
    const expiredGuests = await User.find({
      isGuest: true,
      $or: [
        { lastActive: { $lte: cutoff } },
        { lastActive: null, createdAt: { $lte: cutoff } },
      ],
    })
      .select('_id')
      .sort({ lastActive: 1 })
      .limit(GUEST_CLEANUP_BATCH_SIZE)
      .lean();
    if (!expiredGuests.length) break;

    deletedCount += await deleteUsersAndChats(expiredGuests.map(guest => guest._id.toString()));
  }

  return deletedCount;
}
