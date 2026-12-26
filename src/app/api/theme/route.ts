import { NextRequest, NextResponse } from 'next/server';
import { getSiteTheme } from '@/models/SiteTheme';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const theme = await getSiteTheme();
    const etag = `"theme-v${theme.version}"`;
    const ifNoneMatch = request.headers.get('if-none-match');
    if (ifNoneMatch && ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      });
    }

    return NextResponse.json(
      { theme },
      {
        headers: {
          ETag: etag,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch (error) {
    console.error('Theme fetch error:', error);
    return NextResponse.json({ error: 'Unable to load site theme.' }, { status: 500 });
  }
}
