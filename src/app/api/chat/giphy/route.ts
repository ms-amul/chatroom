import { NextRequest, NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface GiphyImageVariant {
  url?: string;
  width?: string;
  height?: string;
}

interface GiphyApiGif {
  id?: string;
  title?: string;
  images?: {
    fixed_width_small?: GiphyImageVariant;
    preview_gif?: GiphyImageVariant;
    fixed_width_downsampled?: GiphyImageVariant;
    fixed_width?: GiphyImageVariant;
    downsized_medium?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
}

export interface GiphyGifResult {
  id: string;
  title: string;
  previewUrl: string;
  url: string;
  width: number;
  height: number;
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getRequestUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = process.env.GIPHY_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: 'Giphy is not configured.' }, { status: 503 });
    }

    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('type') === 'stickers' ? 'stickers' : 'gifs';
    const query = (searchParams.get('q') || '').trim().slice(0, 100);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '24', 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 36) : 24;
    const rawOffset = Number.parseInt(searchParams.get('offset') || '0', 10);
    const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;

    const endpoint = query
      ? `https://api.giphy.com/v1/${kind}/search`
      : `https://api.giphy.com/v1/${kind}/trending`;

    const params = new URLSearchParams({
      api_key: apiKey,
      limit: String(limit),
      offset: String(offset),
      rating: 'pg-13',
      bundle: 'messaging_non_clips',
    });
    if (query) {
      params.set('q', query);
      params.set('lang', 'en');
    }

    const response = await fetch(`${endpoint}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to load GIFs from Giphy.' }, { status: 502 });
    }

    const data = (await response.json()) as {
      data?: GiphyApiGif[];
      pagination?: { total_count?: number; count?: number; offset?: number };
    };

    const gifs: GiphyGifResult[] = (data.data || [])
      .map(item => {
        const preview =
          item.images?.fixed_width_small?.url ||
          item.images?.preview_gif?.url ||
          item.images?.fixed_width_downsampled?.url ||
          item.images?.fixed_width?.url ||
          item.images?.downsized_medium?.url ||
          item.images?.original?.url ||
          '';
        const full =
          item.images?.fixed_width?.url ||
          item.images?.fixed_width_downsampled?.url ||
          item.images?.downsized_medium?.url ||
          item.images?.original?.url ||
          preview;
        const width = Number.parseInt(
          item.images?.fixed_width?.width ||
            item.images?.fixed_width_small?.width ||
            item.images?.fixed_width_downsampled?.width ||
            '200',
          10
        );
        const height = Number.parseInt(
          item.images?.fixed_width?.height ||
            item.images?.fixed_width_small?.height ||
            item.images?.fixed_width_downsampled?.height ||
            '200',
          10
        );
        if (!item.id || !preview || !full) return null;
        return {
          id: item.id,
          title: item.title?.trim() || 'GIF',
          previewUrl: preview,
          url: full,
          width: Number.isFinite(width) && width > 0 ? width : 200,
          height: Number.isFinite(height) && height > 0 ? height : 200,
        };
      })
      .filter((item): item is GiphyGifResult => Boolean(item));

    return NextResponse.json(
      {
        gifs,
        totalCount: data.pagination?.total_count ?? gifs.length,
        offset: data.pagination?.offset ?? offset,
      },
      {
        headers: {
          'Cache-Control': 'private, max-age=30',
        },
      }
    );
  } catch (error) {
    console.error('Giphy fetch failed:', error);
    return NextResponse.json({ error: 'Unable to reach Giphy right now.' }, { status: 500 });
  }
}
