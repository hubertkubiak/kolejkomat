import { Person, SearchQuery } from '../domain/models';
import { activePerson, cleanPersonName, forWhomLabel, newPersonId, personRef } from './people';
import { WatchesRepository } from './watches.repository';

const mama: Person = { id: 'p1', name: 'Mama', location: { name: 'Radom', coords: { lat: 51.4, lng: 21.15 }, provinceCode: '14', source: 'manual' }, radius: 25 };

describe('caregiver mode', () => {
  it('finds the active person only in caregiver mode', () => {
    expect(activePerson({ caregiver: true, people: [mama], activePersonId: 'p1' })).toBe(mama);
    expect(activePerson({ caregiver: false, people: [mama], activePersonId: 'p1' })).toBeNull();
    expect(activePerson({ caregiver: true, people: [mama], activePersonId: 'gone' })).toBeNull();
    expect(activePerson({ caregiver: true, people: [mama], activePersonId: null })).toBeNull();
  });

  it('labels things for someone else', () => {
    expect(forWhomLabel('Neurolog', personRef(mama))).toBe('Mama · Neurolog');
    expect(forWhomLabel('Neurolog', null)).toBe('Neurolog');
  });

  it('cleans names', () => {
    expect(cleanPersonName('  mama  ')).toBe('Mama');
    expect(cleanPersonName('ciocia   Basia')).toBe('Ciocia Basia');
    expect(cleanPersonName('   ')).toBeNull();
    expect(cleanPersonName('x'.repeat(40))).toHaveLength(24);
    expect(newPersonId()).not.toBe(newPersonId());
  });

  it('keeps a search for someone else as a separate watch, and the user’s ids unchanged', () => {
    const q: SearchQuery = { target: { key: 'neurolog', label: 'Neurolog', benefits: ['X'] }, location: mama.location, radius: 25, urgent: false, child: null };
    const mine = WatchesRepository.watchId(q);
    const hers = WatchesRepository.watchId({ ...q, forWhom: personRef(mama) });
    expect(hers).not.toBe(mine);
    expect(hers.startsWith(mine)).toBe(true);
    expect(WatchesRepository.watchId({ ...q, forWhom: null })).toBe(mine);
  });
});
