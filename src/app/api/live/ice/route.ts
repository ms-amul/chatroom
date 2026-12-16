import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const iceServers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];
  let hasTurn = false;

  const cfTokenId = process.env.CLOUDFLARE_TURN_TOKEN_ID?.trim();
  const cfApiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim();
  if (cfTokenId && cfApiToken) {
    try {
      const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${cfTokenId}/credentials/generate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfApiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ttl: 3600 }),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { iceServers?: RTCIceServer | RTCIceServer[] };
        const list = Array.isArray(data.iceServers) ? data.iceServers : data.iceServers ? [data.iceServers] : [];
        if (list.length > 0) {
          iceServers.push(...list);
          hasTurn = true;
        }
      }
    } catch {
      // Fall back to static/other TURN or STUN if Cloudflare TURN API is unreachable.
    }
  }

  const meteredDomain = process.env.METERED_TURN_DOMAIN?.trim();
  const meteredKey = process.env.METERED_TURN_API_KEY?.trim();
  if (!hasTurn && meteredDomain && meteredKey) {
    try {
      const res = await fetch(
        `https://${meteredDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredKey)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const list = (await res.json()) as RTCIceServer[];
        if (Array.isArray(list) && list.length > 0) {
          iceServers.push(...list);
          hasTurn = true;
        }
      }
    } catch {
      // Fall back to static TURN or STUN.
    }
  }

  const turnUrl = (process.env.TURN_URL || process.env.NEXT_PUBLIC_TURN_URL)?.trim();
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl.split(',').map(u => u.trim()).filter(Boolean),
      username: (process.env.TURN_USERNAME || process.env.NEXT_PUBLIC_TURN_USERNAME)?.trim() || undefined,
      credential: (process.env.TURN_CREDENTIAL || process.env.NEXT_PUBLIC_TURN_CREDENTIAL)?.trim() || undefined,
    });
    hasTurn = true;
  }

  return NextResponse.json({ iceServers, hasTurn });
}
