import { Injectable, inject } from '@angular/core';
import { CachedResponse, NfzApiService } from '../api/nfz-api.service';
import { QueueDto, QueuesResponseDto } from '../api/nfz-dto';
import { mapQueue } from '../domain/mappers';
import { QueueItem, QueueResult } from '../domain/models';
import { FACILITY_PAGE_BUDGET, cleanFacilityTerm, expandFacilityTerm } from './facility-search';
import { withDistance } from './results';

export interface FacilityOutcome {
  results: QueueResult[];
  /** queues the API reported for all searched names */
  total: number;
  /** true when the page budget stopped before the last page */
  truncated: boolean;
  offline: boolean;
  fetchedAt: number | null;
  /** official name fragments searched in addition to the typed term ("MSWiA" → "SPRAW WEWNĘTRZNYCH…") */
  expansions: string[];
}

interface TermOutcome {
  responses: CachedResponse<QueuesResponseDto>[];
  total: number;
  truncated: boolean;
}

/**
 * Finds queues by provider name within one province (the API requires a
 * province or a benefit next to `provider`). Abbreviations in the name are also
 * searched by their official full form. No geocoding: the list is about one
 * facility, distance does not decide anything here.
 */
@Injectable({ providedIn: 'root' })
export class FacilitySearchService {
  private readonly api = inject(NfzApiService);

  async find(name: string, province: string, urgent: boolean, opts: { force?: boolean } = {}): Promise<FacilityOutcome> {
    const term = cleanFacilityTerm(name);
    const expansions = expandFacilityTerm(term);
    const caseNo: 1 | 2 = urgent ? 2 : 1;

    // The typed term must work; an expansion that fails only loses its extra results.
    const [main, ...extra] = await Promise.all([
      this.findTerm(term, province, caseNo, opts),
      ...expansions.map((e) => this.findTerm(e, province, caseNo, opts).catch(() => null)),
    ]);
    const outcomes = [main, ...extra].filter((o): o is TermOutcome => o !== null);
    const responses = outcomes.flatMap((o) => o.responses);

    const items = new Map<string, QueueItem>();
    for (const r of responses) for (const dto of dataOf(r.data)) items.set(dto.id, mapQueue(dto));
    return {
      results: [...items.values()].map((i) => withDistance(i, null, null)),
      total: outcomes.reduce((s, o) => s + o.total, 0),
      truncated: outcomes.some((o) => o.truncated),
      offline: responses.some((r) => r.offline),
      fetchedAt: Math.min(...responses.map((r) => r.fetchedAt)),
      expansions,
    };
  }

  private async findTerm(provider: string, province: string, caseNo: 1 | 2, opts: { force?: boolean }): Promise<TermOutcome> {
    const fetchPage = (page: number) => this.api.queues({ case: caseNo, provider, province, page, limit: 25 }, opts);
    const first = await fetchPage(1);
    const total = first.data.meta?.count ?? 0;
    const pages = Math.min(Math.ceil(total / 25), FACILITY_PAGE_BUDGET);
    const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(i + 2).catch(() => null)));
    return {
      responses: [first, ...rest].filter((r) => r !== null),
      total,
      truncated: total > pages * 25 || rest.some((r) => r === null),
    };
  }
}

function dataOf(res: QueuesResponseDto): QueueDto[] {
  return Array.isArray(res.data) ? res.data : [];
}
