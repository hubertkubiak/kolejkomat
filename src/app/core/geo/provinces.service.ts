import { Injectable } from '@angular/core';
import { Province } from './geo';

@Injectable({ providedIn: 'root' })
export class ProvincesService {
  private cache: Promise<Province[]> | null = null;

  list(): Promise<Province[]> {
    this.cache ??= fetch('assets/provinces.json')
      .then((r) => r.json() as Promise<Province[]>)
      .catch(() => {
        this.cache = null;
        return [];
      });
    return this.cache;
  }

  async name(code: string | null | undefined): Promise<string> {
    if (!code) return '';
    return (await this.list()).find((p) => p.code === code)?.name ?? '';
  }
}
