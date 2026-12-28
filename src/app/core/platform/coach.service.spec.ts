import { TestBed } from '@angular/core/testing';
import { SettingsService } from '../data/settings.service';
import { CoachService, TIP_TEXTS, shouldShowTip } from './coach.service';

describe('first-use tips', () => {
  let coach: CoachService;
  let settings: SettingsService;
  const el = () => {
    const d = document.createElement('div');
    document.body.appendChild(d);
    return d;
  };

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    coach = TestBed.inject(CoachService);
    settings = TestBed.inject(SettingsService);
    await settings.load();
  });

  it('shows a tip only when tips are on and it was not dismissed', () => {
    expect(shouldShowTip('search', { tips: true, tipsSeen: [] })).toBe(true);
    expect(shouldShowTip('search', { tips: true, tipsSeen: ['search'] })).toBe(false);
    expect(shouldShowTip('search', { tips: false, tipsSeen: [] })).toBe(false);
  });

  it('keeps every tip short', () => {
    for (const text of Object.values(TIP_TEXTS)) expect(text.length).toBeLessThanOrEqual(100);
  });

  it('shows one tip at a time and the next one after "Rozumiem"', async () => {
    coach.offer('results-bell', el());
    coach.offer('results-call', el());
    expect(coach.current()?.id).toBe('results-bell');
    await coach.dismiss();
    expect(coach.current()?.id).toBe('results-call');
    expect(settings.settings().tipsSeen).toEqual(['results-bell']);
    await coach.dismiss();
    expect(coach.current()).toBeNull();
    coach.offer('results-bell', el());
    expect(coach.current()).toBeNull(); // already seen
  });

  it('drops waiting tips when leaving the page, without marking them seen', () => {
    coach.offer('results-bell', el());
    coach.offer('results-call', el());
    coach.leave();
    expect(coach.current()).toBeNull();
    expect(settings.settings().tipsSeen).toEqual([]);
  });

  it('turning tips on again shows them anew', async () => {
    await settings.update({ tipsSeen: ['search', 'results-bell'] });
    await coach.setEnabled(false);
    coach.offer('details-appointment', el());
    expect(coach.current()).toBeNull();
    await coach.setEnabled(true);
    expect(settings.settings().tipsSeen).toEqual([]);
    coach.offer('search', el());
    expect(coach.current()?.id).toBe('search');
  });
});
