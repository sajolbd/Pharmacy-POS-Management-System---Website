import { ImageResponse } from 'next/og';

export const alt = 'PharmaCookies Cloud — Multi-Tenant SaaS Pharmacy POS & Management Platform';
export const size = { width: 1200, height: 630 };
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
          padding: '56px 64px',
          backgroundColor: '#090E0B',
          backgroundImage:
            'radial-gradient(circle at 88% 16%, rgba(43, 201, 131, 0.28) 0%, rgba(9, 14, 11, 0) 48%), radial-gradient(circle at 12% 88%, rgba(14, 143, 91, 0.22) 0%, rgba(9, 14, 11, 0) 45%)',
          color: '#EFF6F1',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        {/* Top Brand Row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                width: 62,
                height: 62,
                borderRadius: 18,
                background: 'linear-gradient(135deg, #2BC983 0%, #0E8F5B 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="38" height="38" viewBox="0 0 64 64">
                <g transform="translate(32 32) rotate(-45) translate(-32 -32)">
                  <rect x="12" y="20" width="40" height="24" rx="12" fill="none" stroke="#FFFFFF" strokeWidth="5" />
                  <path d="M24 20 H32 V44 H24 A12 12 0 0 1 24 20 Z" fill="#FFFFFF" />
                </g>
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 34, fontWeight: 800, letterSpacing: -0.8 }}>
                <span>Pharma</span>
                <span style={{ color: '#2BC983' }}>Cookies</span>
              </div>
              <div style={{ fontSize: 16, color: '#9BB0A3', fontWeight: 600 }}>
                Cloud Pharmacy POS &amp; ERP
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: '#FFC21A',
              color: '#090E0B',
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: 0.6,
            }}
          >
            MULTI-TENANT SAAS PLATFORM
          </div>
        </div>

        {/* Center Hero Title */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 960 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: -1.8,
              color: '#F4FBF6',
            }}
          >
            Run every pharmacy branch with effortless precision.
          </div>
          <div style={{ fontSize: 25, color: '#A5B8AC', lineHeight: 1.4, fontWeight: 500 }}>
            Sub-second barcode POS, automatic FEFO expiry protection, company-bound wholesale
            purchases, prescriptions, cash registers &amp; real-time P&amp;L analytics.
          </div>
        </div>

        {/* Bottom Feature Pills + Domain */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 12 }}>
            {['FEFO Batch POS', 'Company GRN', 'Multi-Branch', 'bKash • Nagad • Card'].map((pill) => (
              <div
                key={pill}
                style={{
                  display: 'flex',
                  padding: '10px 18px',
                  borderRadius: 14,
                  backgroundColor: '#121B16',
                  border: '1px solid #24382C',
                  color: '#6EE7B7',
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                {pill}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 20,
              fontWeight: 700,
              color: '#EFF6F1',
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 999,
                backgroundColor: '#2BC983',
              }}
            />
            pharmacookies.vercel.app
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
