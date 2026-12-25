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

export interface IpLocationDetails {
  city: string;
  region: string;
  country: string;
  latitude: string;
  longitude: string;
  organization: string;
}

function emptyLocation(): IpLocationDetails {
  return { city: '', region: '', country: '', latitude: '', longitude: '', organization: '' };
}

export function hasLocationDetails(loc?: Partial<IpLocationDetails> | null): boolean {
  if (!loc) return false;
  return Boolean(loc.city || loc.region || loc.country || loc.latitude || loc.longitude || loc.organization);
}

function isPrivateOrLocalIp(ip: string): boolean {
  return !ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|::ffff:127\.|fc|fd|fe80)/i.test(ip);
}

export async function lookupIpLocation(ip: string): Promise<IpLocationDetails | null> {
  const cleanIp = ip.trim().replace(/^\[|\]$/g, '').slice(0, 64);
  if (isPrivateOrLocalIp(cleanIp)) return null;
  const token = process.env.IPINFO_TOKEN;
  const encodedIp = encodeURIComponent(cleanIp);

  const tryIpInfo = async (url: string): Promise<IpLocationDetails | null> => {
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4500) });
      if (!response.ok) return null;
      const result = (await response.json()) as Record<string, unknown>;
      if (result.bogon) return null;
      const [latitude = '', longitude = ''] = typeof result.loc === 'string' ? result.loc.split(',') : [];
      const details: IpLocationDetails = {
        city: typeof result.city === 'string' ? result.city : '',
        region: typeof result.region === 'string' ? result.region : '',
        country: typeof result.country === 'string' ? result.country : '',
        latitude: latitude.trim(),
        longitude: longitude.trim(),
        organization:
          typeof result.org === 'string'
            ? result.org
            : typeof result.as_name === 'string'
              ? result.as_name
              : '',
      };
      return hasLocationDetails(details) ? details : null;
    } catch {
      return null;
    }
  };

  if (token) {
    const encodedToken = encodeURIComponent(token);
    const primary = await tryIpInfo(`https://ipinfo.io/${encodedIp}/json?token=${encodedToken}`);
    if (primary) return primary;
    const lite = await tryIpInfo(`https://api.ipinfo.io/lite/${encodedIp}?token=${encodedToken}`);
    if (lite) return lite;
  } else {
    const freeIpInfo = await tryIpInfo(`https://ipinfo.io/${encodedIp}/json`);
    if (freeIpInfo) return freeIpInfo;
  }

  try {
    const fallbackRes = await fetch(`https://ipwho.is/${encodedIp}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    });
    if (!fallbackRes.ok) return null;
    const data = (await fallbackRes.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country_code?: string;
      country?: string;
      latitude?: number;
      longitude?: number;
      connection?: { org?: string; isp?: string };
    };
    if (data.success === false) return null;
    const details: IpLocationDetails = {
      ...emptyLocation(),
      city: typeof data.city === 'string' ? data.city : '',
      region: typeof data.region === 'string' ? data.region : '',
      country:
        typeof data.country_code === 'string' && data.country_code
          ? data.country_code
          : typeof data.country === 'string'
            ? data.country
            : '',
      latitude: typeof data.latitude === 'number' ? String(data.latitude) : '',
      longitude: typeof data.longitude === 'number' ? String(data.longitude) : '',
      organization:
        typeof data.connection?.org === 'string' && data.connection.org
          ? data.connection.org
          : typeof data.connection?.isp === 'string'
            ? data.connection.isp
            : '',
    };
    return hasLocationDetails(details) ? details : null;
  } catch {
    return null;
  }
}
