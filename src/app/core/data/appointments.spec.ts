import { SAMPLE_QUEUE } from '../../../testing/fixtures';
import { mapQueue } from '../domain/mappers';
import { Appointment, otherQueueForSameBenefit } from './appointments.repository';

const NOW = new Date('2026-12-29T10:00:00');

function appt(queueId: string, benefit: string, date: string, forWhom: { id: string; name: string } | null = null): Appointment {
  const item = mapQueue({ ...SAMPLE_QUEUE, id: queueId, attributes: { ...SAMPLE_QUEUE.attributes, benefit } });
  return { queueId, date, time: null, note: '', item, notificationId: 1, createdAt: 0, ...(forWhom ? { forWhom } : {}) };
}

describe('one queue per benefit', () => {
  const mine = appt('a', 'PORADNIA OKULISTYCZNA', '2027-02-10');

  it('finds another upcoming visit for the same benefit and person', () => {
    expect(otherQueueForSameBenefit([mine], appt('b', 'PORADNIA OKULISTYCZNA', '2027-01-05'), NOW)?.queueId).toBe('a');
  });

  it('ignores the same place, other benefits, other people and past visits', () => {
    expect(otherQueueForSameBenefit([mine], appt('a', 'PORADNIA OKULISTYCZNA', '2027-03-01'), NOW)).toBeNull();
    expect(otherQueueForSameBenefit([mine], appt('b', 'PORADNIA NEUROLOGICZNA', '2027-01-05'), NOW)).toBeNull();
    expect(otherQueueForSameBenefit([mine], appt('b', 'PORADNIA OKULISTYCZNA', '2027-01-05', { id: 'p1', name: 'Mama' }), NOW)).toBeNull();
    expect(otherQueueForSameBenefit([appt('a', 'PORADNIA OKULISTYCZNA', '2026-12-01')], appt('b', 'PORADNIA OKULISTYCZNA', '2027-01-05'), NOW)).toBeNull();
  });
});
