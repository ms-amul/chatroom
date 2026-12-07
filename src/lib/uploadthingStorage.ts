interface UploadThingConfig {
  apiKey: string;
  appId: string;
  region: string;
}

const UPLOADTHING_API_BASE = 'https://api.uploadthing.com';
const UPLOADTHING_CLIENT_VERSION = '7.7.4';

function getUploadThingConfig(): UploadThingConfig | null {
  const rawToken = process.env.UPLOADTHING_TOKEN?.trim() || '';
  if (rawToken) {
    if (rawToken.startsWith('sk_')) {
      return {
        apiKey: rawToken,
        appId: process.env.UPLOADTHING_APP_ID?.trim() || '',
        region: 'sea1',
      };
    }
    try {
      const decoded = JSON.parse(Buffer.from(rawToken, 'base64').toString('utf8')) as {
        apiKey?: string;
        appId?: string;
        regions?: string[];
      };
      if (typeof decoded.apiKey === 'string' && decoded.apiKey.trim()) {
        return {
          apiKey: decoded.apiKey.trim(),
          appId: typeof decoded.appId === 'string' ? decoded.appId.trim() : '',
          region: Array.isArray(decoded.regions) && decoded.regions[0] ? decoded.regions[0] : 'sea1',
        };
      }
    } catch {
      return null;
    }
  }

  const legacySecret = process.env.UPLOADTHING_SECRET?.trim() || '';
  if (legacySecret) {
    return {
      apiKey: legacySecret,
      appId: process.env.UPLOADTHING_APP_ID?.trim() || '',
      region: 'sea1',
    };
  }

  return null;
}

export function isUploadThingConfigured(): boolean {
  return getUploadThingConfig() !== null;
}

export interface UploadThingUploadResult {
  key: string;
  url: string;
}

async function uploadThingApiPost<T>(pathname: string, apiKey: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${UPLOADTHING_API_BASE}${pathname}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-uploadthing-api-key': apiKey,
      'x-uploadthing-version': UPLOADTHING_CLIENT_VERSION,
      'x-uploadthing-be-adapter': 'fetch',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`UploadThing ${pathname} failed (${response.status}): ${errText.slice(0, 180)}`);
  }

  return (await response.json()) as T;
}

export async function uploadToUploadThing(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<UploadThingUploadResult> {
  const config = getUploadThingConfig();
  if (!config) {
    throw new Error('UploadThing is not configured.');
  }

  const prepared = await uploadThingApiPost<{
    url?: string;
    key?: string;
    fileKey?: string;
    ufsUrl?: string;
  }>('/v7/prepareUpload', config.apiKey, {
    fileName,
    fileSize: buffer.length,
    fileType: mimeType,
    acl: 'public-read',
  });

  const ingestUrl = prepared.url;
  const fileKey = prepared.key || prepared.fileKey;
  if (!ingestUrl || !fileKey) {
    throw new Error('UploadThing returned an invalid upload target.');
  }

  const formData = new FormData();
  formData.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), fileName);

  const ingestResponse = await fetch(ingestUrl, {
    method: 'PUT',
    headers: {
      Range: 'bytes=0-',
      'x-uploadthing-version': UPLOADTHING_CLIENT_VERSION,
    },
    body: formData,
    cache: 'no-store',
  });

  if (!ingestResponse.ok) {
    const errText = await ingestResponse.text().catch(() => '');
    throw new Error(`UploadThing upload failed (${ingestResponse.status}): ${errText.slice(0, 180)}`);
  }

  const uploaded = (await ingestResponse.json().catch(() => ({}))) as { ufsUrl?: string };
  const ufsUrl =
    uploaded.ufsUrl ||
    prepared.ufsUrl ||
    (config.appId ? `https://${config.appId}.ufs.sh/f/${fileKey}` : `https://utfs.io/f/${fileKey}`);

  return { key: fileKey, url: ufsUrl };
}

export async function getFromUploadThing(url: string, range?: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (range) headers.range = range;
  return fetch(url, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });
}

export async function deleteManyFromUploadThing(fileKeys: string[]): Promise<number> {
  const cleanKeys = fileKeys.filter(Boolean);
  const config = getUploadThingConfig();
  if (!cleanKeys.length || !config) return 0;

  let deletedTotal = 0;
  for (let i = 0; i < cleanKeys.length; i += 50) {
    const batch = cleanKeys.slice(i, i + 50);
    const res = await uploadThingApiPost<{ success?: boolean; deletedCount?: number }>('/v6/deleteFiles', config.apiKey, {
      fileKeys: batch,
    }).catch(() => null);
    if (res?.success) deletedTotal += res.deletedCount || batch.length;
  }
  return deletedTotal;
}

export interface UploadThingUsageInfo {
  totalBytes: number;
  appTotalBytes: number;
  filesUploaded: number;
  limitBytes: number;
}

export async function getUploadThingUsage(): Promise<UploadThingUsageInfo | null> {
  const config = getUploadThingConfig();
  if (!config) return null;
  try {
    const usage = await uploadThingApiPost<{
      totalBytes?: number;
      appTotalBytes?: number;
      filesUploaded?: number;
      limitBytes?: number;
    }>('/v6/getUsageInfo', config.apiKey, {});
    return {
      totalBytes: Number(usage.totalBytes) || 0,
      appTotalBytes: Number(usage.appTotalBytes) || 0,
      filesUploaded: Number(usage.filesUploaded) || 0,
      limitBytes: Number(usage.limitBytes) || 2 * 1024 * 1024 * 1024,
    };
  } catch {
    return null;
  }
}

export async function purgeAllUploadThingFiles(): Promise<number> {
  const config = getUploadThingConfig();
  if (!config) return 0;

  let deletedCount = 0;
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    const page = await uploadThingApiPost<{
      files?: Array<{ key?: string }>;
      hasMore?: boolean;
    }>('/v6/listFiles', config.apiKey, { limit: 500, offset: 0 }).catch(() => null);
    const files = page?.files || [];
    if (!files.length) break;
    const keys = files.map(file => file.key || '').filter(Boolean);
    if (!keys.length) break;
    const deleted = await deleteManyFromUploadThing(keys);
    deletedCount += deleted;
    if (deleted === 0 || !page?.hasMore) break;
  }
  return deletedCount;
}
