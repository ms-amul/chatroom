interface UploadThingConfig {
  apiKey: string;
  appId: string;
  region: string;
  label: string;
}

const UPLOADTHING_API_BASE = 'https://api.uploadthing.com';
const UPLOADTHING_CLIENT_VERSION = '7.7.4';

function parseUploadThingToken(rawToken: string, index: number): UploadThingConfig | null {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('sk_')) {
    const appId = process.env.UPLOADTHING_APP_ID?.trim() || `app-${index + 1}`;
    return {
      apiKey: trimmed,
      appId,
      region: 'sea1',
      label: `App ${appId}`,
    };
  }
  try {
    const decoded = JSON.parse(Buffer.from(trimmed, 'base64').toString('utf8')) as {
      apiKey?: string;
      appId?: string;
      regions?: string[];
    };
    if (typeof decoded.apiKey === 'string' && decoded.apiKey.trim()) {
      const appId = typeof decoded.appId === 'string' && decoded.appId.trim() ? decoded.appId.trim() : `app-${index + 1}`;
      return {
        apiKey: decoded.apiKey.trim(),
        appId,
        region: Array.isArray(decoded.regions) && decoded.regions[0] ? decoded.regions[0] : 'sea1',
        label: `App ${appId}`,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function getUploadThingConfigs(): UploadThingConfig[] {
  const rawTokens: string[] = [];
  const multi = process.env.UPLOADTHING_TOKENS?.trim();
  if (multi) {
    for (const part of multi.split(/[\s,;]+/)) {
      if (part.trim()) rawTokens.push(part.trim());
    }
  }
  const single = process.env.UPLOADTHING_TOKEN?.trim();
  if (single) rawTokens.push(single);

  for (let i = 1; i <= 10; i += 1) {
    const extra = process.env[`UPLOADTHING_TOKEN_${i}`]?.trim();
    if (extra) rawTokens.push(extra);
  }

  const legacySecret = process.env.UPLOADTHING_SECRET?.trim();
  if (!rawTokens.length && legacySecret) {
    rawTokens.push(legacySecret);
  }

  const configs: UploadThingConfig[] = [];
  const seen = new Set<string>();
  rawTokens.forEach((raw, idx) => {
    const parsed = parseUploadThingToken(raw, idx);
    if (!parsed) return;
    const dedupKey = `${parsed.appId}:${parsed.apiKey}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    configs.push(parsed);
  });
  return configs;
}

export function isUploadThingConfigured(): boolean {
  return getUploadThingConfigs().length > 0;
}

export interface UploadThingUploadResult {
  key: string;
  url: string;
  appId: string;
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

export interface UploadThingAppUsage {
  appId: string;
  label: string;
  totalBytes: number;
  appTotalBytes: number;
  filesUploaded: number;
  limitBytes: number;
}

export async function getAllUploadThingUsages(): Promise<UploadThingAppUsage[]> {
  const configs = getUploadThingConfigs();
  if (!configs.length) return [];

  const results = await Promise.all(
    configs.map(async config => {
      try {
        const usage = await uploadThingApiPost<{
          totalBytes?: number;
          appTotalBytes?: number;
          filesUploaded?: number;
          limitBytes?: number;
        }>('/v6/getUsageInfo', config.apiKey, {});
        return {
          appId: config.appId,
          label: config.label,
          totalBytes: Number(usage.totalBytes) || 0,
          appTotalBytes: Number(usage.appTotalBytes) || 0,
          filesUploaded: Number(usage.filesUploaded) || 0,
          limitBytes: Number(usage.limitBytes) || 2 * 1024 * 1024 * 1024,
        };
      } catch {
        return {
          appId: config.appId,
          label: config.label,
          totalBytes: 0,
          appTotalBytes: 0,
          filesUploaded: 0,
          limitBytes: 2 * 1024 * 1024 * 1024,
        };
      }
    })
  );

  return results;
}

export async function getUploadThingUsage(): Promise<UploadThingAppUsage | null> {
  const usages = await getAllUploadThingUsages();
  if (!usages.length) return null;
  return {
    appId: usages[0].appId,
    label: usages[0].label,
    totalBytes: Math.max(...usages.map(u => u.totalBytes)),
    appTotalBytes: usages.reduce((sum, u) => sum + u.appTotalBytes, 0),
    filesUploaded: usages.reduce((sum, u) => sum + u.filesUploaded, 0),
    limitBytes: usages[0].limitBytes,
  };
}

let rrCursor = 0;

async function pickOptimalUploadConfig(): Promise<UploadThingConfig | null> {
  const configs = getUploadThingConfigs();
  if (!configs.length) return null;
  if (configs.length === 1) return configs[0];

  try {
    const usages = await getAllUploadThingUsages();
    if (usages.length === configs.length) {
      let bestIdx = 0;
      for (let i = 1; i < usages.length; i += 1) {
        if (usages[i].appTotalBytes < usages[bestIdx].appTotalBytes) {
          bestIdx = i;
        }
      }
      return configs[bestIdx];
    }
  } catch {
    // Fall back to round-robin below.
  }
  const chosen = configs[rrCursor % configs.length];
  rrCursor += 1;
  return chosen;
}

export async function uploadToUploadThing(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<UploadThingUploadResult> {
  const config = await pickOptimalUploadConfig();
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

  return { key: fileKey, url: ufsUrl, appId: config.appId };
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

async function deleteKeysWithConfig(keys: string[], config: UploadThingConfig): Promise<number> {
  let deletedTotal = 0;
  for (let i = 0; i < keys.length; i += 50) {
    const batch = keys.slice(i, i + 50);
    const res = await uploadThingApiPost<{ success?: boolean; deletedCount?: number }>('/v6/deleteFiles', config.apiKey, {
      fileKeys: batch,
    }).catch(() => null);
    if (res?.success) deletedTotal += res.deletedCount || batch.length;
  }
  return deletedTotal;
}

export async function deleteManyFromUploadThing(
  items: Array<string | { key: string; appId?: string | null }>
): Promise<number> {
  const configs = getUploadThingConfigs();
  if (!items.length || !configs.length) return 0;

  const byApp = new Map<string, string[]>();
  const untagged: string[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      if (item) untagged.push(item);
    } else if (item?.key) {
      if (item.appId) {
        const list = byApp.get(item.appId) || [];
        list.push(item.key);
        byApp.set(item.appId, list);
      } else {
        untagged.push(item.key);
      }
    }
  }

  let deletedTotal = 0;
  for (const [appId, keys] of byApp.entries()) {
    const config = configs.find(c => c.appId === appId) || configs[0];
    deletedTotal += await deleteKeysWithConfig(keys, config);
  }
  if (untagged.length) {
    for (const config of configs) {
      deletedTotal += await deleteKeysWithConfig(untagged, config);
    }
  }
  return deletedTotal;
}

async function purgeSingleConfig(config: UploadThingConfig): Promise<number> {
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
    const deleted = await deleteKeysWithConfig(keys, config);
    deletedCount += deleted;
    if (deleted === 0 || !page?.hasMore) break;
  }
  return deletedCount;
}

export async function purgeAllUploadThingFiles(targetAppId?: string): Promise<number> {
  const configs = getUploadThingConfigs();
  if (!configs.length) return 0;
  const targets = targetAppId ? configs.filter(c => c.appId === targetAppId) : configs;
  const counts = await Promise.all(targets.map(purgeSingleConfig));
  return counts.reduce((sum, n) => sum + n, 0);
}
