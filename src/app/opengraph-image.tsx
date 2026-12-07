import { ImageResponse } from 'next/og';
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/site';

export const alt = `${SITE_NAME} — Live Community Chat Rooms & Direct Messaging`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'radial-gradient(circle at 78% 18%, #2b1d12 0%, #0f1216 42%, #090b0e 100%)',
          color: '#f3eee8',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(135deg, #ffe0a8 0%, #edaa68 58%, #d9844d 100%)',
              color: '#29170d',
              fontSize: '28px',
              fontWeight: 700,
            }}
          >
            G
          </div>
          <div style={{ display: 'flex', fontSize: '34px', fontWeight: 700, letterSpacing: '-0.03em' }}>
            <span>Gos</span>
            <span style={{ color: '#f0b97a', fontStyle: 'italic' }}>Zip</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '940px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#e2ad77',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '999px',
                background: '#82b99b',
              }}
            />
            <span>Live Community Spaces</span>
          </div>
          <div
            style={{
              fontSize: '64px',
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: '-0.04em',
              color: '#f5efe7',
            }}
          >
            Good people. Good conversation.
          </div>
          <div
            style={{
              fontSize: '24px',
              lineHeight: 1.45,
              color: '#b8b0a5',
            }}
          >
            {SITE_DESCRIPTION}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
            paddingTop: '24px',
            fontSize: '18px',
            color: '#9b9389',
          }}
        >
          <span>Community Rooms · Direct Messages · Live Presence</span>
          <span style={{ color: '#e8bd8d' }}>goszip.vercel.app</span>
        </div>
      </div>
    ),
    size
  );
}
