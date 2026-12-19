import { signal } from '@angular/core';
import { KvStore } from '../platform/kv-store';

/** A persisted, signal-backed list. */
export class ListStore<T> {
  private readonly state = signal<T[]>([]);
  readonly items = this.state.asReadonly();
  private loaded: Promise<void> | null = null;

  constructor(
    private readonly kv: KvStore,
    private readonly key: string,
  ) {}

  load(): Promise<void> {
    this.loaded ??= this.kv.get<T[]>(this.key).then((v) => {
      if (Array.isArray(v)) this.state.set(v);
    });
    return this.loaded;
  }

  async set(items: T[]): Promise<void> {
    this.state.set(items);
    await this.kv.set(this.key, items);
  }

  async update(fn: (items: T[]) => T[]): Promise<void> {
    await this.load();
    await this.set(fn(this.state()));
  }
}
