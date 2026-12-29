import { ImageResponse } from 'next/og';

export const alt = 'ScanForge: duelos de Magic no navegador';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const MANA = ['#f4ecc8', '#5ec2e6', '#6b5b73', '#e2603f', '#4fa36b'];

/** What WhatsApp and the others show next to a link of the site. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1d140a 0%, #0b0d14 55%, #101c2b 100%)', border: '14px solid #c99a45', color: '#fbeecb' }}>
        <div style={{ display: 'flex', gap: 26, marginBottom: 44 }}>
          {MANA.map((color) => (
            <div key={color} style={{ width: 74, height: 74, borderRadius: 74, background: color, border: '5px solid rgba(255,255,255,0.35)' }} />
          ))}
        </div>
        <div style={{ fontSize: 118, fontWeight: 700, letterSpacing: -2 }}>ScanForge</div>
        <div style={{ fontSize: 44, marginTop: 14, color: '#e9dcc0' }}>Duelos de Magic no navegador, de graça</div>
      </div>
    ),
    size
  );
}
