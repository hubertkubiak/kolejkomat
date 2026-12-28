import { buildQuery, queuesParams } from './nfz-api.service';
import { HttpError, RequestQueue, isQueueGone } from './request-queue';

describe('RequestQueue', () => {
  it('limits concurrency to 2', async () => {
    const q = new RequestQueue(2, 0, 1);
    let active = 0;
    let max = 0;
    const task = () =>
      q.run(async () => {
        active++;
        max = Math.max(max, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
        return 1;
      });
    await Promise.all([task(), task(), task(), task(), task()]);
    expect(max).toBe(2);
  });

  it('retries 429 and 5xx with backoff, not 4xx', async () => {
    const q = new RequestQueue(2, 3, 1);
    let calls = 0;
    const result = await q.run(async () => {
      calls++;
      if (calls < 3) throw new HttpError(429, 'too many');
      return 'ok';
    });
    expect(result).toBe('ok');
    expect(calls).toBe(3);

    let calls404 = 0;
    await expect(
      q.run(async () => {
        calls404++;
        throw new HttpError(404, 'nope');
      }),
    ).rejects.toThrow('nope');
    expect(calls404).toBe(1);
  });
});

describe('query building', () => {
  it('always adds format and api-version and skips empty params', () => {
    expect(buildQuery({ a: 1, b: null, c: '' })).toBe('a=1&format=json&api-version=1.4');
  });

  it('maps queue params incl. children flags', () => {
    const p = queuesParams({ case: 2, benefit: 'X', province: '07', benefitForChildren: '4_9' });
    expect(p).toMatchObject({ case: 2, benefit: 'X', province: '07', page: 1, limit: 25, benefitForChildren_4_9: 'true' });
  });

  it('searches by provider name without a benefit', () => {
    const p = queuesParams({ case: 1, provider: 'Bielański', province: '07' });
    expect(p).toMatchObject({ case: 1, provider: 'Bielański', province: '07' });
    expect(p['benefit']).toBeUndefined();
    expect(buildQuery(p)).toContain('provider=Biela%C5%84ski');
    expect(buildQuery(p)).not.toContain('benefit=');
  });
});

describe('vanished queues', () => {
  const body = { errors: [{ 'error-code': 1200051, 'error-reason': 'Nieprawidłowa wartość atrybutu id' }] };

  it('recognises NFZ "no such id" and 404', () => {
    expect(isQueueGone(new HttpError(400, 'x', body))).toBe(true);
    expect(isQueueGone(new HttpError(404, 'x'))).toBe(true);
  });

  it('does not treat other errors as a vanished queue', () => {
    expect(isQueueGone(new HttpError(400, 'x', { errors: [{ 'error-code': 1200005 }] }))).toBe(false);
    expect(isQueueGone(new HttpError(500, 'x', body))).toBe(false);
    expect(isQueueGone(new Error('offline'))).toBe(false);
  });
});
