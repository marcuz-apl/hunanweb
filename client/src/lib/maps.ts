export interface MapLinks {
  query: string;
  primaryUrl: string;
  googleUrl: string;
  appleUrl: string;
  geoUrl: string;
  isAppleDevice: boolean;
}

const COORD_RE = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

export function isAppleMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS desktop-class UA
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

/**
 * Build cross-platform navigation links for Google Maps, Apple Maps, and native GPS apps (`geo:`).
 * Accepts either a street address (e.g. "8900 48 Ave NW, Calgary, AB") or GPS coordinates ("51.0972, -114.2185").
 */
export function buildMapLinks(venueAddress: string, venueName?: string): MapLinks | null {
  const addr = venueAddress.trim();
  const name = (venueName || '').trim();
  const rawQuery = addr || name;
  if (!rawQuery) return null;

  const coordMatch = COORD_RE.exec(addr);
  const encodedQuery = encodeURIComponent(rawQuery);
  const label = encodeURIComponent(name || rawQuery);

  let googleUrl: string;
  let appleUrl: string;
  let geoUrl: string;

  if (coordMatch) {
    const lat = coordMatch[1];
    const lng = coordMatch[2];
    const ll = `${lat},${lng}`;
    googleUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ll)}`;
    appleUrl = `https://maps.apple.com/?ll=${encodeURIComponent(ll)}&q=${label}`;
    geoUrl = `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  } else {
    const combined = name && addr && !addr.toLowerCase().includes(name.toLowerCase()) ? `${name}, ${addr}` : rawQuery;
    const encodedCombined = encodeURIComponent(combined);
    googleUrl = `https://www.google.com/maps/search/?api=1&query=${encodedCombined}`;
    appleUrl = `https://maps.apple.com/?q=${encodedCombined}`;
    geoUrl = `geo:0,0?q=${encodedQuery}`;
  }

  const isAppleDevice = isAppleMobileDevice();
  const primaryUrl = isAppleDevice ? appleUrl : googleUrl;

  return {
    query: rawQuery,
    primaryUrl,
    googleUrl,
    appleUrl,
    geoUrl,
    isAppleDevice,
  };
}
