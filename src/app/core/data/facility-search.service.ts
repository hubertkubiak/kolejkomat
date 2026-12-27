import { Injectable, inject } from '@angular/core';
import { NfzApiService } from '../api/nfz-api.service';
import { QueueDto, QueuesResponseDto } from '../api/nfz-dto';
import { mapQueue } from '../domain/mappers';
import { QueueItem, QueueResult } from '../domain/models';
import { FACILITY_PAGE_BUDGET, cleanFacilityTerm } from './facility-search';
import { withDistance } from './results';

export interface FacilityOutcome {
  results: QueueResult[];
  /** queues the API reported for the name */
  total: number;
  /** true when the page budget stopped before the last page */
  truncated: boolean;
  offline: boolean;
  fetchedAt: number | null;
}

/**
 * Finds queues by provider name within one province (the API requires a
 * province or a benefit next to `provider`). No geocoding: the list is about
 * one facility, distance does not decide anything here.
 */
@Injectable({ providedIn: 'root' })
export class FacilitySearchService {
  private readonly api = inject(NfzApiService);

  async find(name: string, province: string, urgent: boolean, opts: { force?: boolean } = {}): Promise<FacilityOutcome> {
    const provider = cleanFacilityTerm(name);
    const caseNo = urgent ? 2 : 1;
    const fetchPage = (page: number) => this.api.queues({ case: caseNo, provider, province, page, limit: 25 }, opts);

    const first = await fetchPage(1);
    const total = first.data.meta?.count ?? 0;
    const pages = Math.min(Math.ceil(total / 25), FACILITY_PAGE_BUDGET);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(i + 2).catch(() => null)),
    );
    const responses = [first, ...rest].filter((r) => r !== null);

    const items = new Map<string, QueueItem>();
    for (const r of responses) for (const dto of dataOf(r.data)) items.set(dto.id, mapQueue(dto));
    return {
      results: [...items.values()].map((i) => withDistance(i, null, null)),
      total,
      truncated: total > pages * 25 || rest.some((r) => r === null),
      offline: responses.some((r) => r.offline),
      fetchedAt: Math.min(...responses.map((r) => r.fetchedAt)),
    };
  }
}

function dataOf(res: QueuesResponseDto): QueueDto[] {
  return Array.isArray(res.data) ? res.data : [];
}
