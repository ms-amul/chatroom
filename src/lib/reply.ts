export interface ReplyQuote {
  id: string;
  senderUsername: string;
  text: string;
}

export function sanitizeReplyTo(value: unknown): ReplyQuote | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
  const senderUsername = typeof raw.senderUsername === 'string' ? raw.senderUsername.trim().slice(0, 40) : '';
  const text = typeof raw.text === 'string' ? raw.text.trim().slice(0, 160) : '';
  if (!id || !senderUsername) return null;
  return { id, senderUsername, text: text || 'Attachment' };
}
