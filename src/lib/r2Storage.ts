import crypto from 'crypto';

interface R2Config {
  endpoint: string;
  host: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucket = process.env.R2_BUCKET_NAME?.trim() || '';
  const customEndpoint = process.env.R2_ENDPOINT?.trim() || '';

  if ((!accountId && !customEndpoint) || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  const rawEndpoint = customEndpoint || `https://${accountId}.r2.cloudflarestorage.com`;
  const endpoint = rawEndpoint.replace(/\/+$/, '');
  let host = '';
  try {
    host = new URL(endpoint).host;
  } catch {
    return null;
  }

  return {
    endpoint,
    host,
    bucket,
    accessKeyId,
    secretAccessKey,
    region: process.env.R2_REGION?.trim() || 'auto',
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

function encodeRfc3986(segment: string): string {
  return encodeURIComponent(segment).replace(/[!'()*]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Path(bucket: string, key: string): string {
  const cleanKey = key.replace(/^\/+/, '');
  const parts = [bucket, ...cleanKey.split('/').filter(Boolean)];
  return `/${parts.map(encodeRfc3986).join('/')}`;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

async function signedR2Fetch(
  method: 'GET' | 'PUT' | 'DELETE',
  key: string,
  options?: { body?: Buffer; contentType?: string; range?: string | null }
): Promise<Response> {
  const config = getR2Config();
  if (!config) {
    throw new Error('Cloudflare R2 storage is not configured.');
  }

  const now = new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const amzDate = iso;
  const dateStamp = iso.slice(0, 8);
  const canonicalUri = encodeS3Path(config.bucket, key);
  const payloadHash = sha256Hex(options?.body ?? '');

  const headerPairs: Array<[string, string]> = [
    ...(options?.contentType ? [['content-type', options.contentType] as [string, string]] : []),
    ['host', config.host],
    ...(options?.range ? [['range', options.range] as [string, string]] : []),
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = headerPairs.map(([k]) => k).join(';');
  const canonicalRequest = `${method}\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, config.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (options?.contentType) fetchHeaders['content-type'] = options.contentType;
  if (options?.range) fetchHeaders.range = options.range;

  return fetch(`${config.endpoint}${canonicalUri}`, {
    method,
    headers: fetchHeaders,
    body: options?.body ? new Uint8Array(options.body) : undefined,
    cache: 'no-store',
  });
}

export async function uploadToR2(key: string, body: Buffer, contentType: string): Promise<void> {
  const response = await signedR2Fetch('PUT', key, { body, contentType });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Cloudflare R2 upload failed (${response.status}): ${text.slice(0, 180)}`);
  }
}

export async function getFromR2(key: string, range?: string | null): Promise<Response> {
  return signedR2Fetch('GET', key, { range });
}

export async function deleteFromR2(key: string): Promise<void> {
  if (!key || !isR2Configured()) return;
  const response = await signedR2Fetch('DELETE', key);
  if (!response.ok && response.status !== 404) {
    console.warn(`Cloudflare R2 delete failed (${response.status}) for key: ${key}`);
  }
}

export async function deleteManyFromR2(keys: string[]): Promise<void> {
  const cleanKeys = keys.filter(Boolean);
  if (!cleanKeys.length || !isR2Configured()) return;
  for (let i = 0; i < cleanKeys.length; i += 10) {
    await Promise.allSettled(cleanKeys.slice(i, i + 10).map(key => deleteFromR2(key)));
  }
}
