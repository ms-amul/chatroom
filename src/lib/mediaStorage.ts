import crypto from 'crypto';
import ChatMessage from '@/models/ChatMessage';
import ChatRoomMessage from '@/models/ChatRoomMessage';
import MediaAsset from '@/models/MediaAsset';
import { deleteManyFromR2, isR2Configured } from './r2Storage';
import {
  deleteManyFromUploadThing,
  getAllUploadThingUsages,
  getUploadThingUsage,
  isUploadThingConfigured,
  purgeAllUploadThingFiles,
} from './uploadthingStorage';

export const MAX_MEDIA_BYTES = 1_048_576; // 1 MB cap fits comfortably inside MongoDB Atlas M0 512 MB free tier.
export const ROOM_MEDIA_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours max for room attachments
export const DM_MEDIA_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days for direct message attachments
export const EFFECT_MESSAGE_TTL_MS = 5 * 60 * 1000; // 5 minutes for DM special effect messages

export const ALLOWED_EFFECT_EMOJIS = [
  '❤️',
  '😘',
  '🫶',
  '💘',
  '🌹',
  '😡',
  '🤬',
  '💢',
  '🎊',
  '🥳',
  '🎉',
  '🔥',
  '⚡',
  '❄️',
  '✨',
  '😂',
  '😭',
  '😢',
  '💔',
  '🥺',
] as const;

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mp4',
  'audio/aac',
  'audio/webm',
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
]);

export function normalizeMediaMime(rawType: string): { kind: 'image' | 'audio'; mimeType: string } | null {
  const base = rawType.split(';')[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_TYPES.has(base)) return { kind: 'image', mimeType: base };
  if (ALLOWED_AUDIO_TYPES.has(base)) return { kind: 'audio', mimeType: base };
  return null;
}

export function sanitizeMediaName(rawName: string | undefined, fallback: string): string {
  const clean = (rawName || fallback).replace(/[<>\r\n\0]/g, '').trim();
  return (clean || fallback).slice(0, 80);
}

function signingSecret(): string {
  return process.env.JWT_SECRET || 'goszip-dev-media-signing-key';
}

export function signMediaParams(mediaId: string, expMs: number): string {
  return crypto.createHmac('sha256', signingSecret()).update(`${mediaId}:${expMs}`).digest('base64url');
}

export function verifySignedMediaParams(mediaId: string, expParam: string | null, sigParam: string | null): boolean {
  if (!expParam || !sigParam) return false;
  const expMs = Number(expParam);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) return false;
  const expected = signMediaParams(mediaId, expMs);
  const actualBuf = Buffer.from(sigParam);
  const expectedBuf = Buffer.from(expected);
  return actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function buildSignedMediaUrl(mediaId: string, expiresAt: Date): string {
  const expMs = expiresAt.getTime();
  const sig = signMediaParams(mediaId, expMs);
  return `/api/chat/media/${mediaId}?exp=${expMs}&sig=${encodeURIComponent(sig)}`;
}

export interface StoredMediaMeta {
  id: string;
  kind: 'image' | 'audio';
  mimeType: string;
  name: string;
  expiresAt?: Date | string | null;
  viewOnce?: boolean;
  viewOnceConsumed?: boolean;
}

export interface ClientMediaRef {
  id: string;
  kind: 'image' | 'audio';
  mimeType: string;
  name: string;
  url: string;
  expiresAt?: string;
  viewOnce?: boolean;
  viewOnceConsumed?: boolean;
}

export function hydrateMessageMedia(media?: StoredMediaMeta | null): ClientMediaRef | undefined {
  if (!media?.id || (media.kind !== 'image' && media.kind !== 'audio') || !media.mimeType) {
    return undefined;
  }
  const isViewOnce = Boolean(media.viewOnce);
  if (isViewOnce && media.viewOnceConsumed) {
    return {
      id: media.id,
      kind: media.kind,
      mimeType: media.mimeType,
      name: media.name || 'Shared media',
      url: '',
      viewOnce: true,
      viewOnceConsumed: true,
    };
  }
  const expDate = media.expiresAt ? new Date(media.expiresAt) : new Date(Date.now() + 60 * 60 * 1000);
  if (Number.isNaN(expDate.getTime()) || expDate.getTime() <= Date.now()) {
    return undefined;
  }
  return {
    id: media.id,
    kind: media.kind,
    mimeType: media.mimeType,
    name: media.name || 'Shared media',
    url: buildSignedMediaUrl(media.id, expDate),
    expiresAt: expDate.toISOString(),
    ...(isViewOnce ? { viewOnce: true, viewOnceConsumed: false } : {}),
  };
}

export async function deleteStoredMediaAssets(filter: Record<string, unknown>, detachMessages = false): Promise<void> {
  const assets = await MediaAsset.find(filter).select('_id storage r2Key remoteKey remoteAppId').lean();
  if (!assets.length) return;

  const utItems = assets
    .filter(item => item.storage === 'uploadthing' && typeof item.remoteKey === 'string' && item.remoteKey)
    .map(item => ({
      key: String(item.remoteKey),
      appId: typeof item.remoteAppId === 'string' ? item.remoteAppId : null,
    }));
  if (utItems.length) {
    await deleteManyFromUploadThing(utItems);
  }

  const r2Keys = assets
    .filter(item => item.storage === 'r2' && typeof item.r2Key === 'string' && item.r2Key)
    .map(item => String(item.r2Key));
  if (r2Keys.length) {
    await deleteManyFromR2(r2Keys);
  }

  const assetObjectIds = assets.map(item => item._id);
  await MediaAsset.deleteMany({ _id: { $in: assetObjectIds } });

  if (detachMessages) {
    const stringIds = assetObjectIds.map(id => String(id));
    await Promise.all([
      ChatMessage.updateMany({ 'media.id': { $in: stringIds } }, { $unset: { media: 1 } }),
      ChatRoomMessage.updateMany({ 'media.id': { $in: stringIds } }, { $unset: { media: 1 } }),
    ]);
  }
}

export function resolveStorageCapBytes(): number {
  const envCapMb = Number(process.env.MEDIA_STORAGE_CAP_MB);
  if (Number.isFinite(envCapMb) && envCapMb > 0) {
    return Math.floor(envCapMb * 1024 * 1024);
  }
  if (isUploadThingConfigured()) return 1800 * 1024 * 1024; // 1.8 GB rolling cap within 2 GB free tier
  if (isR2Configured()) return 9000 * 1024 * 1024; // 9 GB rolling cap within 10 GB free tier
  return 350 * 1024 * 1024; // 350 MB rolling cap within MongoDB M0 512 MB free tier
}

export async function pruneExpiredAndEnforceCap(incomingBytes: number): Promise<void> {
  const now = new Date();
  await deleteStoredMediaAssets({ expiresAt: { $lte: now } }, true);

  const capBytes = resolveStorageCapBytes();
  const [usage] = await MediaAsset.aggregate<{ totalBytes: number }>([
    { $group: { _id: null, totalBytes: { $sum: '$size' } } },
  ]);
  let usedBytes = usage?.totalBytes || 0;
  if (isUploadThingConfigured()) {
    const utUsage = await getUploadThingUsage();
    if (utUsage) usedBytes = Math.max(usedBytes, utUsage.totalBytes);
  }
  if (usedBytes + incomingBytes <= capBytes) return;

  let needed = usedBytes + incomingBytes - capBytes;
  const candidates = await MediaAsset.find({})
    .sort({ expiresAt: 1, createdAt: 1 })
    .select('_id size')
    .limit(500)
    .lean();

  const idsToEvict = [];
  for (const item of candidates) {
    if (needed <= 0) break;
    idsToEvict.push(item._id);
    needed -= Number(item.size) || 0;
  }

  if (idsToEvict.length) {
    await deleteStoredMediaAssets({ _id: { $in: idsToEvict } }, true);
  }
}

export interface AdminStorageAppUsage {
  appId: string;
  label: string;
  usedBytes: number;
  limitBytes: number;
  filesUploaded: number;
}

export interface AdminStorageSummary {
  provider: 'uploadthing' | 'r2' | 'mongo';
  usedBytes: number;
  limitBytes: number;
  capBytes: number;
  filesCount: number;
  roomFilesCount: number;
  dmFilesCount: number;
  activeAssetsBytes: number;
  apps?: AdminStorageAppUsage[];
}

export async function getAdminStorageUsage(): Promise<AdminStorageSummary> {
  const now = new Date();
  await deleteStoredMediaAssets({ expiresAt: { $lte: now } }, true);

  const [agg] = await MediaAsset.aggregate<{
    totalBytes: number;
    totalCount: number;
    roomCount: number;
    dmCount: number;
  }>([
    {
      $group: {
        _id: null,
        totalBytes: { $sum: '$size' },
        totalCount: { $sum: 1 },
        roomCount: { $sum: { $cond: [{ $ne: ['$roomId', null] }, 1, 0] } },
        dmCount: { $sum: { $cond: [{ $ne: ['$recipientId', null] }, 1, 0] } },
      },
    },
  ]);

  const activeAssetsBytes = agg?.totalBytes || 0;
  const activeCount = agg?.totalCount || 0;
  const roomFilesCount = agg?.roomCount || 0;
  const dmFilesCount = agg?.dmCount || 0;
  const capBytes = resolveStorageCapBytes();

  if (isUploadThingConfigured()) {
    const [utUsage, appUsages] = await Promise.all([getUploadThingUsage(), getAllUploadThingUsages()]);
    return {
      provider: 'uploadthing',
      usedBytes: utUsage ? utUsage.totalBytes : activeAssetsBytes,
      limitBytes: utUsage?.limitBytes || 2 * 1024 * 1024 * 1024,
      capBytes,
      filesCount: utUsage ? utUsage.filesUploaded : activeCount,
      roomFilesCount,
      dmFilesCount,
      activeAssetsBytes,
      apps: appUsages.map(app => ({
        appId: app.appId,
        label: app.label,
        usedBytes: app.appTotalBytes,
        limitBytes: app.limitBytes,
        filesUploaded: app.filesUploaded,
      })),
    };
  }

  if (isR2Configured()) {
    return {
      provider: 'r2',
      usedBytes: activeAssetsBytes,
      limitBytes: 10 * 1024 * 1024 * 1024,
      capBytes,
      filesCount: activeCount,
      roomFilesCount,
      dmFilesCount,
      activeAssetsBytes,
    };
  }

  return {
    provider: 'mongo',
    usedBytes: activeAssetsBytes,
    limitBytes: 512 * 1024 * 1024,
    capBytes,
    filesCount: activeCount,
    roomFilesCount,
    dmFilesCount,
    activeAssetsBytes,
  };
}

export async function purgeAllStoredMedia(targetAppId?: string): Promise<{ deletedAssets: number; deletedRemoteFiles: number }> {
  const filter: Record<string, unknown> = targetAppId ? { remoteAppId: targetAppId } : {};
  const existingCount = await MediaAsset.countDocuments(filter);
  await deleteStoredMediaAssets(filter, true);
  let deletedRemoteFiles = existingCount;
  if (isUploadThingConfigured()) {
    const extraDeleted = await purgeAllUploadThingFiles(targetAppId);
    deletedRemoteFiles = Math.max(existingCount, extraDeleted);
  }
  return { deletedAssets: existingCount, deletedRemoteFiles };
}
