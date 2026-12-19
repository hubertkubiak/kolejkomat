export interface LatLng {
  lat: number;
  lng: number;
}

export interface Province {
  code: string;
  name: string;
  /** [minLng, minLat, maxLng, maxLat] */
  bbox: [number, number, number, number];
  /** [lat, lng] of the capital */
  center: [number, number];
}

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distance from a point to the nearest point of a lat/lng bounding box, in km. */
export function distanceToBboxKm(p: LatLng, bbox: Province['bbox']): number {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const nearest: LatLng = {
    lat: Math.min(Math.max(p.lat, minLat), maxLat),
    lng: Math.min(Math.max(p.lng, minLng), maxLng),
  };
  return haversineKm(p, nearest);
}

/** Provinces whose bounding box intersects a circle; the containing one first. */
export function provincesInRadius(center: LatLng, radiusKm: number, provinces: Province[]): Province[] {
  return provinces
    .map((p) => ({ p, d: distanceToBboxKm(center, p.bbox) }))
    .filter(({ d }) => d <= radiusKm)
    .sort((a, b) => a.d - b.d || haversineKm(center, toLatLng(a.p.center)) - haversineKm(center, toLatLng(b.p.center)))
    .map(({ p }) => p);
}

/** The province containing the point (closest capital among containing boxes). */
export function provinceAt(point: LatLng, provinces: Province[]): Province | null {
  const containing = provinces.filter((p) => distanceToBboxKm(point, p.bbox) === 0);
  const pool = containing.length ? containing : provinces;
  let best: Province | null = null;
  let bestD = Infinity;
  for (const p of pool) {
    const d = haversineKm(point, toLatLng(p.center));
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function toLatLng(pair: [number, number]): LatLng {
  return { lat: pair[0], lng: pair[1] };
}

/** Rough sanity check that a coordinate lies in/near Poland. */
export function isInPoland(p: LatLng | null | undefined): p is LatLng {
  return !!p && p.lat > 48.9 && p.lat < 55 && p.lng > 13.9 && p.lng < 24.3;
}
