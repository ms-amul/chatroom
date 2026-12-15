import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { verifySignedMediaParams } from '@/lib/mediaStorage';
import { connectDB } from '@/lib/mongodb';
import { getFromR2, isR2Configured } from '@/lib/r2Storage';
import { getFromUploadThing, isUploadThingConfigured } from '@/lib/uploadthingStorage';
import MediaAsset from '@/models/MediaAsset';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

function toNodeBuffer(raw: unknown): Buffer {
  if (Buffer.isBuffer(raw)) return raw;
  if (raw instanceof Uint8Array) return Buffer.from(raw);
  if (raw instanceof ArrayBuffer) return Buffer.from(new Uint8Array(raw));
  if (raw && typeof raw === 'object' && 'buffer' in raw) {
    const inner = (raw as { buffer: unknown }).buffer;
    if (inner instanceof Uint8Array) return Buffer.from(inner);
    if (inner instanceof ArrayBuffer) return Buffer.from(new Uint8Array(inner));
  }
  return Buffer.alloc(0);
}

function proxyRemoteStream(remoteResponse: Response, fallbackMimeType: string, baseHeaders: Record<string, string>) {
  if (remoteResponse.status === 404) {
    return NextResponse.json({ error: 'Expired or not found' }, { status: 404 });
  }
  if (!remoteResponse.ok && remoteResponse.status !== 206) {
    return NextResponse.json({ error: 'Unable to load media.' }, { status: 502 });
  }
  const streamHeaders: Record<string, string> = {
    ...baseHeaders,
    'Content-Type': fallbackMimeType || remoteResponse.headers.get('content-type') || 'application/octet-stream',
  };
  const contentLength = remoteResponse.headers.get('content-length');
  const contentRange = remoteResponse.headers.get('content-range');
  if (contentLength) streamHeaders['Content-Length'] = contentLength;
  if (contentRange) streamHeaders['Content-Range'] = contentRange;
  return new NextResponse(remoteResponse.body, {
    status: remoteResponse.status === 206 ? 206 : 200,
    headers: streamHeaders,
  });
}

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    if (!verifySignedMediaParams(id, searchParams.get('exp'), searchParams.get('sig'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const asset = await MediaAsset.findOne({ _id: id, expiresAt: { $gt: new Date() } }).select(
      'mimeType storage r2Key remoteUrl data viewOnce expiresAt'
    );
    if (!asset) {
      return NextResponse.json({ error: 'Expired or not found' }, { status: 404 });
    }

    const etag = `"media-${id}"`;
    const ttlSeconds = Math.max(60, Math.min(259200, Math.floor((new Date(asset.expiresAt).getTime() - Date.now()) / 1000)));
    const cacheControl = asset.viewOnce
      ? 'no-store, no-cache, must-revalidate, private'
      : `private, max-age=${ttlSeconds}, immutable`;

    if (!asset.viewOnce && request.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': cacheControl,
        },
      });
    }

    const rangeHeader = request.headers.get('range');
    const baseHeaders: Record<string, string> = {
      'Content-Type': asset.mimeType || 'application/octet-stream',
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
      ...(!asset.viewOnce ? { ETag: etag } : {}),
      'X-Content-Type-Options': 'nosniff',
    };

    if (asset.storage === 'uploadthing' && asset.remoteUrl) {
      if (!isUploadThingConfigured()) {
        return NextResponse.json({ error: 'Media storage is temporarily unavailable.' }, { status: 503 });
      }
      const utResponse = await getFromUploadThing(asset.remoteUrl, rangeHeader);
      return proxyRemoteStream(utResponse, asset.mimeType, baseHeaders);
    }

    if (asset.storage === 'r2' && asset.r2Key) {
      if (!isR2Configured()) {
        return NextResponse.json({ error: 'Media storage is temporarily unavailable.' }, { status: 503 });
      }
      const r2Response = await getFromR2(asset.r2Key, rangeHeader);
      return proxyRemoteStream(r2Response, asset.mimeType, baseHeaders);
    }

    const buffer = toNodeBuffer(asset.data);
    const total = buffer.length;

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [rawStart, rawEnd] = rangeHeader.slice(6).split('-');
      const start = rawStart ? Number(rawStart) : 0;
      const end = rawEnd ? Math.min(Number(rawEnd), total - 1) : total - 1;
      if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end >= start && end < total) {
        const chunk = new Uint8Array(buffer.subarray(start, end + 1));
        return new NextResponse(chunk, {
          status: 206,
          headers: {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': String(chunk.byteLength),
          },
        });
      }
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(total),
      },
    });
  } catch (error) {
    console.error('Chatroom media stream error:', error);
    return NextResponse.json({ error: 'Unable to load media.' }, { status: 500 });
  }
}
