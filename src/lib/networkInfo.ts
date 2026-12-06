import type { NextRequest } from 'next/server';

export interface RequestNetworkInfo {
  ip: string;
  city?: string;
  region?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
}

export function getRequestNetworkInfo(request: NextRequest): RequestNetworkInfo {
  const headers = request.headers;
  const rawIp = (headers.get('x-vercel-forwarded-for')
    || headers.get('cf-connecting-ip')
    || headers.get('x-real-ip')
    || headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || '').split(',')[0].trim();
  const readLocationHeader = (name: string) => {
    const value = headers.get(name);
    if (!value) return undefined;
    try { return decodeURIComponent(value); } catch { return value; }
  };
  return {
    ip: rawIp.replace(/^\[|\]$/g, '').slice(0, 64),
    city: readLocationHeader('x-vercel-ip-city'),
    region: readLocationHeader('x-vercel-ip-country-region'),
    country: readLocationHeader('x-vercel-ip-country'),
    latitude: headers.get('x-vercel-ip-latitude') || undefined,
    longitude: headers.get('x-vercel-ip-longitude') || undefined
  };
}

export async function lookupIpLocation(ip: string) {
  const token = process.env.IPINFO_TOKEN;
  if (!token || !ip || /^(127\.|10\.|192\.168\.|::1|::ffff:127\.|fc|fd|fe80)/i.test(ip)) return null;
  try {
    const response = await fetch('https://ipinfo.io/' + encodeURIComponent(ip) + '/json?token=' + encodeURIComponent(token), {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500)
    });
    let result: Record<string, unknown>;
    if (response.ok) {
      result = await response.json();
    } else {
      const liteResponse = await fetch('https://api.ipinfo.io/lite/' + encodeURIComponent(ip) + '?token=' + encodeURIComponent(token), {
        cache: 'no-store',
        signal: AbortSignal.timeout(4500)
      });
      if (!liteResponse.ok) return null;
      result = await liteResponse.json();
    }
    const [latitude, longitude] = typeof result.loc === 'string' ? result.loc.split(',') : [];
    return {
      city: typeof result.city === 'string' ? result.city : undefined,
      region: typeof result.region === 'string' ? result.region : undefined,
      country: typeof result.country === 'string' ? result.country : undefined,
      latitude,
      longitude,
      organization: typeof result.org === 'string' ? result.org : typeof result.as_name === 'string' ? result.as_name : undefined
    };
  } catch {
    return null;
  }
}
