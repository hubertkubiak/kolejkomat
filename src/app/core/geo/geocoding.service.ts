import { Injectable, inject } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { KvStore } from '../platform/kv-store';
import { normalizePl } from '../util/text';
import { isInPoland, LatLng } from './geo';

/**
 * Native Android Geocoder (android.location.Geocoder) exposed by a small local
 * Capacitor plugin: android/app/src/main/java/.../NativeGeocoderPlugin.java
 *
 * Privacy: only addresses of medical facilities and the town the user typed are
 * geocoded. The user's own GPS position is never sent anywhere (no reverse geocoding).
 */
interface NativeGeocoderPlugin {
  geocode(options: { query: string }): Promise<{ results: LatLng[] }>;
}
const NativeGeocoder = registerPlugin<NativeGeocoderPlugin>('NativeGeocoder');

const NOMINATIM = 'https://nominatim.openstreetmap.org';

interface GeoCacheEntry {
  c: LatLng | null;
  ts: number;
}

/** Failed lookups are retried after 30 days; successful ones are kept forever. */
const NEGATIVE_TTL = 30 * 24 * 60 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class GeocodingService {
  private readonly kv = inject(KvStore);
  private readonly native = Capacitor.isNativePlatform();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly pending = new Map<string, Promise<LatLng | null>>();
  private readonly memo = new Map<string, LatLng | null>();

  private key(query: string): string {
    return 'geo:' + normalizePl(query);
  }

  /** Synchronous lookup in the in-memory part of the cache. */
  peek(query: string): LatLng | null | undefined {
    return this.memo.get(this.key(query));
  }

  async cached(query: string): Promise<LatLng | null | undefined> {
    const k = this.key(query);
    if (this.memo.has(k)) return this.memo.get(k);
    const hit = await this.kv.get<GeoCacheEntry>(k);
    if (!hit) return undefined;
    if (!hit.c && Date.now() - hit.ts > NEGATIVE_TTL) return undefined;
    this.memo.set(k, hit.c);
    return hit.c;
  }

  /** Geocodes "street number, locality" (permanently cached). */
  async geocode(query: string): Promise<LatLng | null> {
    const k = this.key(query);
    const cached = await this.cached(query);
    if (cached !== undefined) return cached;
    const existing = this.pending.get(k);
    if (existing) return existing;
    const p = this.lookup(query)
      .catch(() => null)
      .then(async (c) => {
        const valid = isInPoland(c) ? c : null;
        this.memo.set(k, valid);
        await this.kv.set<GeoCacheEntry>(k, { c: valid, ts: Date.now() });
        return valid;
      })
      .finally(() => this.pending.delete(k));
    this.pending.set(k, p);
    return p;
  }

  private async lookup(query: string): Promise<LatLng | null> {
    if (this.native) {
      const { results } = await NativeGeocoder.geocode({ query: `${query}, Polska` });
      return results[0] ?? null;
    }
    // Browser: Nominatim, strictly serialised to 1 request/second (usage policy).
    const run = async () => {
      const url = `${NOMINATIM}/search?format=json&countrycodes=pl&limit=1&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { Accept: 'application/json', 'Accept-Language': 'pl' } });
      if (!res.ok) return null;
      const list = (await res.json()) as { lat: string; lon: string }[];
      return list[0] ? { lat: parseFloat(list[0].lat), lng: parseFloat(list[0].lon) } : null;
    };
    const next = this.chain.then(run, run);
    this.chain = next.then(
      () => new Promise((r) => setTimeout(r, 1100)),
      () => new Promise((r) => setTimeout(r, 1100)),
    );
    return next;
  }

  async clear(): Promise<void> {
    this.memo.clear();
    await this.kv.deletePrefix('geo:');
  }
}
