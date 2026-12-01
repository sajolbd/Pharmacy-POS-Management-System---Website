import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #2BC983 0%, #0E8F5B 100%)',
          borderRadius: 40,
          position: 'relative',
        }}
      >
        <svg width="108" height="108" viewBox="0 0 64 64">
          <g transform="translate(32 32) rotate(-45) translate(-32 -32)">
            <rect x="12" y="20" width="40" height="24" rx="12" fill="none" stroke="#FFFFFF" strokeWidth="5" />
            <path d="M24 20 H32 V44 H24 A12 12 0 0 1 24 20 Z" fill="#FFFFFF" />
          </g>
        </svg>
        <div
          style={{
            position: 'absolute',
            top: 22,
            right: 22,
            width: 24,
            height: 24,
            borderRadius: 999,
            background: '#FFC21A',
            border: '4px solid #090E0B',
          }}
        />
      </div>
    ),
    { ...size }
  );
}
