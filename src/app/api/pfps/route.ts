import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif|svg|avif)$/i;

export async function GET() {
  const pfpDir = path.join(process.cwd(), 'public', 'pfp');
  try {
    const entries = await readdir(pfpDir, { withFileTypes: true });
    const pfps = entries
      .filter(entry => entry.isFile() && IMAGE_EXTENSION_RE.test(entry.name))
      .map(entry => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map(name => `/pfp/${encodeURIComponent(name)}`);
    return NextResponse.json({ pfps });
  } catch {
    return NextResponse.json({ pfps: [] });
  }
}
