import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search } from 'lucide-react';
import { TextField } from './Field';
import { useToast } from './Toast';
import { round6 } from '../core/validate';
import { MAP_TRAFFIC_TILE_URL } from '../config/appConfig';
import './geo.css';

const INDIA: L.LatLngExpression = [20.5937, 78.9629];
const pin = L.divIcon({ className: 'geo-pin', html: '<span></span>', iconSize: [30, 40], iconAnchor: [15, 40] });

const valid = (lat: string, lng: string) => {
  const a = Number(lat), b = Number(lng);
  return lat.trim() !== '' && lng.trim() !== '' && !Number.isNaN(a) && !Number.isNaN(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180;
};

/**
 * Latitude / longitude with a map, working BOTH ways:
 *  - click the map or drag the pin  -> the two boxes fill in
 *  - type or paste in the boxes     -> the pin moves
 * Also: search a place, or use the browser's current location.
 * `radius` (optional) draws the allowed circle used for attendance.
 */
export function GeoFields({ latitude, longitude, onChange, radius, onRadius, errors = {}, disabled = false, height = 280 }: {
  latitude: string; longitude: string; onChange: (lat: string, lng: string) => void;
  radius?: string; onRadius?: (v: string) => void;
  errors?: { latitude?: string; longitude?: string; radius?: string }; disabled?: boolean; height?: number;
}) {
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const circle = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const locked = useRef(disabled);
  locked.current = disabled;
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (la: number, lo: number) => onChangeRef.current(String(round6(la)), String(round6(lo)));

  // create the map once
  useEffect(() => {
    if (!box.current) return;
    // no "Leaflet" flag/link; the data credit (OpenStreetMap / Esri) stays because the tile licences require it
    const m = L.map(box.current, { center: INDIA, zoom: 4, scrollWheelZoom: false, attributionControl: false });
    L.control.attribution({ prefix: false }).addTo(m);
    const street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
    const imagery = () => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery © Esri' });
    const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 });
    const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © OpenTopoMap' });
    const bases: Record<string, L.Layer> = {
      Street: street,
      Satellite: imagery(),
      Hybrid: L.layerGroup([imagery(), labels]),
      Terrain: terrain,
    };
    street.addTo(m);
    const overlays: Record<string, L.Layer> = {};
    if (MAP_TRAFFIC_TILE_URL) overlays.Traffic = L.tileLayer(MAP_TRAFFIC_TILE_URL, { maxZoom: 19, opacity: 0.9, attribution: 'Traffic © provider' });
    L.control.layers(bases, overlays, { position: 'topright', collapsed: true }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => { if (!locked.current) set(e.latlng.lat, e.latlng.lng); });
    map.current = m;
    const t = window.setTimeout(() => m.invalidateSize(), 250); // inside a dialog the size is known late
    return () => { window.clearTimeout(t); m.remove(); map.current = null; marker.current = null; circle.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // boxes -> pin
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!valid(latitude, longitude)) {
      marker.current?.remove(); marker.current = null;
      circle.current?.remove(); circle.current = null;
      return;
    }
    const ll = L.latLng(Number(latitude), Number(longitude));
    if (!marker.current) {
      marker.current = L.marker(ll, { icon: pin, draggable: !disabled }).addTo(m);
      marker.current.on('dragend', () => { const p = marker.current!.getLatLng(); set(p.lat, p.lng); });
      m.setView(ll, 15);
    } else if (!marker.current.getLatLng().equals(ll, 1e-7)) {
      marker.current.setLatLng(ll);
      if (!m.getBounds().contains(ll)) m.setView(ll, Math.max(m.getZoom(), 14));
    }
    marker.current.dragging?.[disabled ? 'disable' : 'enable']();
    const r = Number(radius);
    if (radius && r > 0) {
      const col = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#3b6cf6';
      if (!circle.current) circle.current = L.circle(ll, { radius: r, color: col, weight: 2, fillOpacity: 0.12 }).addTo(m);
      else { circle.current.setLatLng(ll); circle.current.setRadius(r); }
    } else { circle.current?.remove(); circle.current = null; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude, radius, disabled]);

  async function search() {
    if (!q.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q.trim())}`);
      const rows = (await res.json()) as { lat: string; lon: string }[];
      if (!rows.length) toast.err('No place found. Try a fuller address.');
      else set(Number(rows[0].lat), Number(rows[0].lon));
    } catch { toast.err('Place search is not reachable right now. Click the map instead.'); }
    setBusy(false);
  }
  function locate() {
    if (!navigator.geolocation) { toast.err('This browser cannot share its location.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => set(p.coords.latitude, p.coords.longitude),
      () => toast.err('Location permission was denied.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="geo stack">
      {!disabled && (
        <div className="geo-search">
          <input className="input" placeholder="Search a place or address" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} aria-label="Search a place" />
          <button type="button" className="btn" disabled={busy} onClick={search}><Search size={16} /> Find</button>
          <button type="button" className="btn" onClick={locate}><Crosshair size={16} /> My location</button>
        </div>
      )}
      <div ref={box} className="geo-map" style={{ height }} />
      {!disabled && <span className="hint small muted">Click the map or drag the pin to set the point. You can also type the numbers.</span>}
      <div className="geo-grid">
        <TextField label="Latitude" kind="signed-decimal" value={latitude} onChange={(v) => onChange(v, longitude)} error={errors.latitude} disabled={disabled} placeholder="e.g. 18.5204" />
        <TextField label="Longitude" kind="signed-decimal" value={longitude} onChange={(v) => onChange(latitude, v)} error={errors.longitude} disabled={disabled} placeholder="e.g. 73.8567" />
        {onRadius && <TextField label="Allowed radius (m)" kind="digits" maxLength={5} value={radius ?? ''} onChange={onRadius} error={errors.radius} disabled={disabled} placeholder="e.g. 150" />}
      </div>
    </div>
  );
}
