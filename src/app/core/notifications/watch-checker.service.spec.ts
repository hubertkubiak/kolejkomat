import { TestBed } from '@angular/core/testing';
import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { SearchService } from '../data/search.service';
import { SettingsService } from '../data/settings.service';
import { WatchesRepository } from '../data/watches.repository';
import { mapQueue } from '../domain/mappers';
import { QueueResult, SearchQuery } from '../domain/models';
import { KvStore } from '../platform/kv-store';
import { parsePcus } from '../util/pcus';
import { BackgroundSyncService } from './background-sync.service';
import { NotificationPayload, NotificationsService } from './notifications.service';
import { WatchCheckerService } from './watch-checker.service';

class MemoryKv {
  private m = new Map<string, unknown>();
  async get<T>(k: string) {
    return this.m.get(k) as T | undefined;
  }
  async set<T>(k: string, v: T) {
    this.m.set(k, v);
  }
  async delete(k: string) {
    this.m.delete(k);
  }
}

function result(id: string, days: number): QueueResult {
  return { ...mapQueue({ ...SAMPLE_QUEUE, id }), wait: parsePcus(`${days} dni`), distanceKm: 3 };
}

const query: SearchQuery = {
  target: { key: 'kardiolog', label: 'Kardiolog', benefits: ['ODDZIAŁ KARDIOLOGICZNY'] },
  location: { name: 'Warszawa', coords: { lat: 52.23, lng: 21.01 }, provinceCode: '07', source: 'manual' },
  radius: 25,
  urgent: false,
  child: null,
};

describe('WatchCheckerService', () => {
  let sent: NotificationPayload[];
  let current: QueueResult[];
  let checker: WatchCheckerService;
  let repo: WatchesRepository;

  beforeEach(() => {
    sent = [];
    current = [result('a', 18), result('b', 40)];
    TestBed.configureTestingModule({
      providers: [
        { provide: KvStore, useClass: MemoryKv },
        {
          provide: SearchService,
          useValue: {
            execute: async () => ({ results: current, offline: false, fetchedAt: Date.now(), truncated: false, totalAvailable: current.length }),
            queue: async (id: string) => ({ item: { ...mapQueue({ ...SAMPLE_QUEUE, id }), wait: parsePcus('12 dni') }, offline: false, fetchedAt: Date.now() }),
          },
        },
        { provide: NotificationsService, useValue: { notify: async (p: NotificationPayload) => (sent.push(p), true) } },
        { provide: BackgroundSyncService, useValue: { sync: async () => undefined, pullState: async () => null } },
      ],
    });
    checker = TestBed.inject(WatchCheckerService);
    repo = TestBed.inject(WatchesRepository);
    void TestBed.inject(SettingsService);
  });

  it('stays quiet when nothing changed', async () => {
    const w = await repo.addSearch(query, null);
    await checker.checkSearch(w); // first check only stores the baseline
    await checker.checkSearch(repo.searches()[0]);
    expect(sent.length).toBe(0);
    expect(repo.searches()[0].last?.days).toBe(18);
  });

  it('debug "simulate drop" on a watched search produces a notification (acceptance)', async () => {
    const w = await repo.addSearch(query, null);
    await checker.checkSearch(w);
    await checker.simulateDrop(repo.searches()[0]);
    expect(sent.length).toBe(1);
    expect(sent[0].body).toContain('Kardiolog w okolicy: Warszawa: teraz ok. 18 dni');
    expect(sent[0].route).toBe('/place/a');
  });

  it('notifies on a real drop and keeps previous snapshot for the arrow', async () => {
    current = [result('a', 45)];
    const w = await repo.addSearch(query, null);
    await checker.checkSearch(w);
    current = [result('a', 18)];
    await checker.checkSearch(repo.searches()[0]);
    expect(sent.length).toBe(1);
    expect(repo.searches()[0].previous?.days).toBe(45);
    expect(repo.searches()[0].last?.days).toBe(18);
  });

  it('notifies for a watched place when its forecast drops', async () => {
    const item = { ...mapQueue(SAMPLE_QUEUE), wait: parsePcus('40 dni') };
    await repo.togglePlace(item);
    await checker.checkPlace(repo.places()[0]);
    expect(sent.length).toBe(1);
    expect(sent[0].body).toContain('teraz ok. 12 dni (było 40)');
  });
});
