import ChatMessage from '@/models/ChatMessage';
import ChatPresenceModel from '@/models/ChatPresence';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';
import { canUseAutoReply } from '@/lib/badges';
import { computeAge } from '@/lib/profile';
import {
  generateLiveBotAutoReply,
  hasAdultReplyIntent,
  isGreetingOnly,
  type LiveBotAutoReplyEngine,
} from '@/lib/liveBots/autoReplyEngine';

export type LiveBotAvailability = 'always' | 'duration' | 'daily';

interface LiveBotSchedule {
  availability: LiveBotAvailability;
  onlineUntil?: Date | string | null;
  dailyStart?: string;
  dailyEnd?: string;
  timezone?: string;
}

function parseClock(value: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function isLiveBotOnline(bot: LiveBotSchedule, now = new Date()) {
  if (bot.availability === 'always') return true;
  if (bot.availability === 'duration') {
    return Boolean(bot.onlineUntil && new Date(bot.onlineUntil).getTime() > now.getTime());
  }
  const start = parseClock(bot.dailyStart || '');
  const end = parseClock(bot.dailyEnd || '');
  if (start === null || end === null || start === end) return false;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: bot.timezone || 'UTC',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hour = Number(parts.find(part => part.type === 'hour')?.value);
    const minute = Number(parts.find(part => part.type === 'minute')?.value);
    const current = hour * 60 + minute;
    return start < end ? current >= start && current < end : current >= start || current < end;
  } catch {
    return false;
  }
}

export function getLiveBotAutoReply(message: string) {
  return generateLiveBotAutoReply(message);
}

async function getConsecutiveGreetingCount(botUserId: string, recipientId: string) {
  const expiresAt = { $gt: new Date() };
  const [recipientMessages, botMessages] = await Promise.all([
    ChatMessage.find({ senderId: recipientId, recipientId: botUserId, expiresAt, text: { $ne: '' } })
      .select('_id senderId text sentAt')
      .sort({ sentAt: -1, _id: -1 })
      .limit(12)
      .lean(),
    ChatMessage.find({ senderId: botUserId, recipientId, expiresAt, text: { $ne: '' } })
      .select('_id senderId text sentAt')
      .sort({ sentAt: -1, _id: -1 })
      .limit(12)
      .lean(),
  ]);
  const recentMessages = [...recipientMessages, ...botMessages]
    .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime() || b._id.toString().localeCompare(a._id.toString()));

  let count = 0;
  for (const recent of recentMessages) {
    if (recent.senderId.toString() === recipientId) {
      if (!isGreetingOnly(recent.text)) break;
      count = Math.min(4, count + 1);
      if (count === 4) break;
    }
  }
  return count;
}

async function isChatOpenWithRecipient(botUserId: string, recipientId: string) {
  return Boolean(await ChatPresenceModel.exists({
    userId: botUserId,
    activeConversationId: recipientId,
    expiresAt: { $gt: new Date() },
  }));
}

export async function createLiveBotAutoReply({
  botUserId,
  botUsername,
  recipientId,
  message,
}: {
  botUserId: string;
  botUsername: string;
  recipientId: string;
  message: string;
}, engine: LiveBotAutoReplyEngine = generateLiveBotAutoReply) {
  const botConfig = await LiveBot.findOne({ userId: botUserId })
    .select('autoReplyEnabled availability onlineUntil dailyStart dailyEnd timezone')
    .lean();
  const account = await User.findById(botUserId).select('role badges autoReplyEnabled').lean();
  if (!canUseAutoReply(account) || !account?.autoReplyEnabled) return null;
  if (botConfig && (!botConfig.autoReplyEnabled || !isLiveBotOnline(botConfig))) return null;
  if (await isChatOpenWithRecipient(botUserId, recipientId)) return null;

  const adultIntent = hasAdultReplyIntent(message);
  let text: string | null;
  if (adultIntent) {
    const [recipient, botProfile] = await Promise.all([
      User.findById(recipientId).select('dateOfBirth'),
      User.findById(botUserId).select('gender'),
    ]);
    if (botProfile?.gender !== 'female') return null;
    // if ((computeAge(recipient?.dateOfBirth) ?? 0) < 18 || botProfile?.gender !== 'female') return null;
    text = engine(message, { allowAdult: true, chatId: `${botUserId}:${recipientId}` });
  } else {
    const consecutiveGreetings = isGreetingOnly(message)
      ? await getConsecutiveGreetingCount(botUserId, recipientId)
      : undefined;
    text = engine(message, {
      chatId: `${botUserId}:${recipientId}`,
      ...(consecutiveGreetings === undefined ? {} : { consecutiveGreetings }),
    });
    if (!text) return null;
  }
  if (!text) return null;

  await new Promise(resolve => setTimeout(resolve, 900 + Math.floor(Math.random() * 1400)));
  if (await isChatOpenWithRecipient(botUserId, recipientId)) return null;

  const reply = await ChatMessage.create({
    senderId: botUserId,
    senderUsername: botUsername,
    recipientId,
    text,
  });
  return {
    id: reply._id.toString(),
    senderId: reply.senderId.toString(),
    recipientId: reply.recipientId.toString(),
    senderUsername: reply.senderUsername,
    text: reply.text || '',
    replyTo: null,
    sentAt: reply.sentAt.toISOString(),
  };
}
