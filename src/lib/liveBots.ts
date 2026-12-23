import ChatMessage from '@/models/ChatMessage';
import LiveBot from '@/models/LiveBot';
import User from '@/models/User';
import { computeAge } from '@/lib/profile';
import { generateLiveBotAutoReply, hasAdultReplyIntent, type LiveBotAutoReplyEngine } from '@/lib/liveBots/autoReplyEngine';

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
    // --- TEMP: testing only, restore before deploying ---
  // const adultIntent = hasAdultReplyIntent(message);
  // let text: string | null;
  // if (adultIntent) {
  //   const [recipient, botProfile, botConfig] = await Promise.all([
  //     User.findById(recipientId).select('dateOfBirth allowAdultBotReplies'),
  //     User.findById(botUserId).select('gender'),
  //     LiveBot.findOne({ userId: botUserId })
  //       .select('autoReplyEnabled availability onlineUntil dailyStart dailyEnd timezone')
  //       .lean(),
  //   ]);
  //   if (
  //     !recipient?.allowAdultBotReplies ||
  //     (computeAge(recipient.dateOfBirth) ?? 0) < 18 ||
  //     botProfile?.gender !== 'female' ||
  //     !botConfig?.autoReplyEnabled ||
  //     !isLiveBotOnline(botConfig)
  //   ) return null;
  //   text = engine(message, { allowAdult: true, chatId: `${botUserId}:${recipientId}` });
  // } else {
  //   text = engine(message);
  //   if (!text) return null;
  // }
  // if (!text) return null;
  //
  // if (!adultIntent) {
  //   const botConfig = await LiveBot.findOne({ userId: botUserId })
  //     .select('autoReplyEnabled availability onlineUntil dailyStart dailyEnd timezone')
  //     .lean();
  //   if (!botConfig?.autoReplyEnabled || !isLiveBotOnline(botConfig)) return null;
  // }

  const text = engine(message);
  if (!text) return null;
  await new Promise(resolve => setTimeout(resolve, 900 + Math.floor(Math.random() * 1400)));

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
