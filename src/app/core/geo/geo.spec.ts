import provinces from '../../../../public/assets/provinces.json';
import { distanceToBboxKm, haversineKm, isInPoland, Province, provinceAt, provincesInRadius } from './geo';

const P = provinces as Province[];
const WARSAW = { lat: 52.2297, lng: 21.0122 };
const KRAKOW = { lat: 50.0647, lng: 19.945 };
const LODZ = { lat: 51.7592, lng: 19.456 };

describe('geo', () => {
  it('computes haversine distance', () => {
    expect(haversineKm(WARSAW, KRAKOW)).toBeGreaterThan(245);
    expect(haversineKm(WARSAW, KRAKOW)).toBeLessThan(255);
    expect(haversineKm(WARSAW, WARSAW)).toBe(0);
  });

  it('distance to bbox is 0 inside', () => {
    const maz = P.find((p) => p.code === '07')!;
    expect(distanceToBboxKm(WARSAW, maz.bbox)).toBe(0);
    expect(distanceToBboxKm(KRAKOW, maz.bbox)).toBeGreaterThan(50);
  });

  it('finds provinces intersecting a radius, containing one first', () => {
    const small = provincesInRadius(WARSAW, 10, P).map((p) => p.code);
    expect(small[0]).toBe('07');
    const big = provincesInRadius(LODZ, 100, P).map((p) => p.code);
    expect(big[0]).toBe('05');
    expect(big).toContain('07');
    expect(big).toContain('12');
    expect(big).not.toContain('16');
  });

  it('determines province at point', () => {
    expect(provinceAt(WARSAW, P)?.code).toBe('07');
    expect(provinceAt(KRAKOW, P)?.code).toBe('06');
    expect(provinceAt({ lat: 54.352, lng: 18.646 }, P)?.code).toBe('11');
  });

  it('validates Polish coordinates', () => {
    expect(isInPoland(WARSAW)).toBe(true);
    expect(isInPoland({ lat: 0, lng: 0 })).toBe(false);
    expect(isInPoland(null)).toBe(false);
  });
});
