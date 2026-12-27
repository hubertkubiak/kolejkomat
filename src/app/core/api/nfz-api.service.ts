import { Injectable, inject } from '@angular/core';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { KvStore } from '../platform/kv-store';
import { ManyPlacesResponseDto, NameDictionaryDto, QueueResponseDto, QueuesResponseDto, VersionDto } from './nfz-dto';
import { HttpError, OfflineError, RequestQueue } from './request-queue';

export const NFZ_API_BASE = 'https://apinfz.nfz.gov.pl/app-itl-api-pcus';
/** Same-origin path proxied to NFZ_API_BASE by `ng serve` (proxy.conf.json). */
export const NFZ_WEB_PROXY = '/nfz-api';
export const APP_USER_AGENT = 'Kolejkomat/1.0 (Android; unofficial NFZ waiting times app)';

export const QUEUES_TTL_MS = 12 * 60 * 60 * 1000;
export const DICTIONARY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type Params = Record<string, string | number | boolean | null | undefined>;

export interface CachedResponse<T> {
  data: T;
  fromCache: boolean;
  /** epoch ms when the data was fetched from the API */
  fetchedAt: number;
  /** true when served from cache because the network failed */
  offline: boolean;
}

interface CacheEntry<T> {
  ts: number;
  data: T;
}

export interface QueuesParams {
  case: 1 | 2;
  /** NFZ benefit name; the API needs `benefit` or `province`. */
  benefit?: string;
  /** Part of the provider name, matched case-insensitively but with diacritics. */
  provider?: string;
  province?: string | null;
  locality?: string;
  page?: number;
  limit?: number;
  benefitForChildren?: '0_3' | '4_9' | '10_15' | '16_18' | null;
}

/** Builds a query string with the mandatory format/api-version parameters. */
export function buildQuery(params: Params): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') continue;
    sp.set(k, String(v));
  }
  sp.set('format', 'json');
  sp.set('api-version', '1.4');
  return sp.toString();
}

export function queuesParams(p: QueuesParams): Params {
  const params: Params = {
    case: p.case,
    benefit: p.benefit?.slice(0, 250),
    provider: p.provider?.slice(0, 100),
    province: p.province ?? undefined,
    locality: p.locality,
    page: p.page ?? 1,
    limit: Math.min(25, p.limit ?? 25),
  };
  if (p.benefitForChildren) params[`benefitForChildren_${p.benefitForChildren}`] = 'true';
  return params;
}

@Injectable({ providedIn: 'root' })
export class NfzApiService {
  private readonly kv = inject(KvStore);
  private readonly requests = new RequestQueue(2, 3, 600);
  private readonly inflight = new Map<string, Promise<unknown>>();
  readonly native = Capacitor.isNativePlatform();

  /** Raw GET, no cache. Path like "/queues". */
  async get<T>(path: string, params: Params = {}): Promise<T> {
    const qs = buildQuery(params);
    const key = `${path}?${qs}`;
    const existing = this.inflight.get(key);
    if (existing) return existing as Promise<T>;
    const p = this.requests.run(() => this.request<T>(path, qs)).finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  private async request<T>(path: string, qs: string): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new OfflineError();
    if (this.native) {
      // Native HTTP: no CORS, no WebView cookies; Incapsula accepts it with a proper UA.
      let res;
      try {
        res = await CapacitorHttp.get({
          url: `${NFZ_API_BASE}${path}?${qs}`,
          headers: { Accept: 'application/json', 'User-Agent': APP_USER_AGENT },
          connectTimeout: 15000,
          readTimeout: 20000,
        });
      } catch (e) {
        throw new OfflineError(String(e));
      }
      const data = typeof res.data === 'string' ? safeJson(res.data) : res.data;
      if (res.status >= 400) throw new HttpError(res.status, errorReason(data) ?? `HTTP ${res.status}`, data);
      return data as T;
    }
    let res: Response;
    try {
      res = await fetch(`${NFZ_WEB_PROXY}${path}?${qs}`, { headers: { Accept: 'application/json' } });
    } catch (e) {
      throw new OfflineError(String(e));
    }
    const text = await res.text();
    const data = safeJson(text);
    if (!res.ok) throw new HttpError(res.status, errorReason(data) ?? `HTTP ${res.status}`, data);
    if (data === undefined) throw new HttpError(502, 'Niepoprawna odpowiedź serwera NFZ');
    return data as T;
  }

  /**
   * Cache-first GET: fresh cache (younger than ttl) is returned without network;
   * on network failure stale cache is returned with `offline: true`.
   */
  async cached<T>(path: string, params: Params, ttlMs: number, opts: { force?: boolean } = {}): Promise<CachedResponse<T>> {
    const key = `http:${path}?${buildQuery(params)}`;
    const hit = await this.kv.get<CacheEntry<T>>(key);
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (hit && (isOffline || (!opts.force && Date.now() - hit.ts < ttlMs))) {
      return { data: hit.data, fromCache: true, fetchedAt: hit.ts, offline: isOffline };
    }
    try {
      const data = await this.get<T>(path, params);
      const ts = Date.now();
      await this.kv.set<CacheEntry<T>>(key, { ts, data });
      return { data, fromCache: false, fetchedAt: ts, offline: false };
    } catch (err) {
      if (hit && (err instanceof OfflineError || (err instanceof HttpError && err.status >= 500))) {
        return { data: hit.data, fromCache: true, fetchedAt: hit.ts, offline: true };
      }
      throw err;
    }
  }

  queues(p: QueuesParams, opts: { force?: boolean } = {}): Promise<CachedResponse<QueuesResponseDto>> {
    return this.cached<QueuesResponseDto>('/queues', queuesParams(p), QUEUES_TTL_MS, opts);
  }

  queue(id: string, opts: { force?: boolean } = {}): Promise<CachedResponse<QueueResponseDto>> {
    return this.cached<QueueResponseDto>(`/queues/${encodeURIComponent(id)}`, {}, QUEUES_TTL_MS, opts);
  }

  manyPlaces(id: string): Promise<CachedResponse<ManyPlacesResponseDto>> {
    return this.cached<ManyPlacesResponseDto>(`/many-places/${encodeURIComponent(id)}`, {}, QUEUES_TTL_MS);
  }

  benefits(name: string, page = 1): Promise<NameDictionaryDto> {
    return this.get<NameDictionaryDto>('/dictionaries/benefits', { name, page, limit: 25 });
  }

  localities(name: string, province?: string): Promise<CachedResponse<NameDictionaryDto>> {
    return this.cached<NameDictionaryDto>('/dictionaries/localities', { name, province, limit: 25 }, DICTIONARY_TTL_MS);
  }

  version(): Promise<VersionDto> {
    return this.get<VersionDto>('/version');
  }

  async clearCache(): Promise<number> {
    return this.kv.deletePrefix('http:');
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function errorReason(data: unknown): string | undefined {
  const errors = (data as { errors?: { 'error-reason'?: string }[] } | undefined)?.errors;
  return errors?.[0]?.['error-reason'];
}
