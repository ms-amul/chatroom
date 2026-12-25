import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin';
import { connectDB } from '@/lib/mongodb';
import { broadcastThemeUpdated } from '@/lib/realtimeHub';
import {
  isValidSidebarWeatherPreset,
  sanitizeThemeImageUrl,
  type SiteThemeConfig,
} from '@/lib/siteTheme';
import { SiteTheme, getSiteTheme } from '@/models/SiteTheme';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const admin = await getAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const theme = await getSiteTheme();
  return NextResponse.json({ theme });
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await getAdmin(request);
    if (!admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as {
      chatBgLight?: unknown;
      chatBgDark?: unknown;
      sidebarWeather?: unknown;
    } | null;

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid theme payload.' }, { status: 400 });
    }

    const lightResult = sanitizeThemeImageUrl(body.chatBgLight);
    if (!lightResult.ok) {
      return NextResponse.json({ error: `Light background: ${lightResult.error}` }, { status: 400 });
    }

    const darkResult = sanitizeThemeImageUrl(body.chatBgDark);
    if (!darkResult.ok) {
      return NextResponse.json({ error: `Dark background: ${darkResult.error}` }, { status: 400 });
    }

    const sidebarWeather = isValidSidebarWeatherPreset(body.sidebarWeather)
      ? body.sidebarWeather
      : 'none';

    await connectDB();
    const updated = await SiteTheme.findOneAndUpdate(
      { key: 'global' },
      {
        $set: {
          key: 'global',
          chatBgLight: lightResult.value,
          chatBgDark: darkResult.value,
          sidebarWeather,
        },
        $inc: { version: 1 },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    const theme: SiteThemeConfig = {
      chatBgLight: updated?.chatBgLight ?? '',
      chatBgDark: updated?.chatBgDark ?? '',
      sidebarWeather: isValidSidebarWeatherPreset(updated?.sidebarWeather)
        ? updated.sidebarWeather
        : 'none',
      version: typeof updated?.version === 'number' ? updated.version : 1,
      updatedAt: updated?.updatedAt ? new Date(updated.updatedAt).toISOString() : new Date().toISOString(),
    };

    broadcastThemeUpdated(theme);

    return NextResponse.json({ theme });
  } catch (error) {
    console.error('Admin theme update error:', error);
    return NextResponse.json({ error: 'Unable to update site theme.' }, { status: 500 });
  }
}
