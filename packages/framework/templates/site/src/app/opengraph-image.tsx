import { ImageResponse } from 'next/og';
import { SITE } from '@/lib/site';

export const alt = SITE.name;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// A plain card until the mockup has a real one.
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 80,
        background: '#fff',
        color: '#111',
      }}
    >
      <div style={{ fontSize: 88 }}>{SITE.name}</div>
      <div style={{ fontSize: 36, marginTop: 24 }}>{SITE.description}</div>
    </div>,
    size,
  );
}
