import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif|svg|avif)$/i;

export async function GET() {
  const pfpDir = path.join(process.cwd(), 'public', 'pfp');
  try {
    const entries = await readdir(pfpDir, { withFileTypes: true });
    const files = await Promise.all(entries
      .filter(entry => entry.isFile() && IMAGE_EXTENSION_RE.test(entry.name))
      .map(async entry => ({ name: entry.name, modifiedAt: (await stat(path.join(pfpDir, entry.name))).mtimeMs })));
    files.sort((a, b) => b.modifiedAt - a.modifiedAt || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    const pfps = files.map(file => `/pfp/${encodeURIComponent(file.name)}`);
    return NextResponse.json({ pfps }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch {
    return NextResponse.json({ pfps: [] }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  }
}
