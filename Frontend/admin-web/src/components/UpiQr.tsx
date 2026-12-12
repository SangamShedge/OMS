import { useMemo } from 'react';
import { qrMatrix } from '../core/qr';

/** A UPI payment link as a QR code the payer scans with any UPI app, plus the link itself for phones. */
export function UpiQr({ link, size = 176, caption }: { link: string; size?: number; caption?: string }) {
  const m = useMemo(() => { try { return qrMatrix(link); } catch { return null; } }, [link]);
  if (!m) return <a href={link}>Open in a UPI app</a>;
  const n = m.length, q = 4;
  const path = m.flatMap((row, y) => row.map((d, x) => (d ? `M${x + q} ${y + q}h1v1h-1z` : ''))).join('');
  return (
    <div className="upi-qr">
      <svg viewBox={`0 0 ${n + q * 2} ${n + q * 2}`} width={size} height={size} role="img" aria-label="UPI payment QR code" shapeRendering="crispEdges">
        <rect width="100%" height="100%" fill="#fff" /><path d={path} fill="#000" />
      </svg>
      <div className="small muted">{caption ?? 'Scan with any UPI app (GPay, PhonePe, Paytm…)'}</div>
      <a className="small" href={link}>On a phone? Open in a UPI app</a>
    </div>
  );
}
