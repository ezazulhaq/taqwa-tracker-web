import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Tasbih } from '../model/tasbih.model';
import { tasbihs } from '../home/tool/tasbih/tasbih.contant';

@Injectable({
  providedIn: 'root'
})
export class TasbihService {

  private readonly STORAGE_KEY = 'tasbih_counters';
  private readonly platformId = inject(PLATFORM_ID);

  tasbihList = signal<Tasbih[]>([]);

  constructor() {
    this.loadFromStorage();
  }

  private getClonedDefaults(): Tasbih[] {
    return tasbihs.map(item => ({ ...item }));
  }

  private isValidTasbih(item: unknown): item is Tasbih {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as Record<string, unknown>;
    return (
      typeof candidate['id'] === 'string' &&
      candidate['id'].trim().length > 0 &&
      typeof candidate['name'] === 'string' &&
      candidate['name'].trim().length > 0 &&
      typeof candidate['count'] === 'number' &&
      Number.isFinite(candidate['count']) &&
      candidate['count'] >= 0 &&
      typeof candidate['targetCount'] === 'number' &&
      Number.isFinite(candidate['targetCount']) &&
      candidate['targetCount'] >= 0
    );
  }

  private loadFromStorage(): void {
    const defaults = this.getClonedDefaults();

    if (!isPlatformBrowser(this.platformId)) {
      this.tasbihList.set(defaults);
      return;
    }

    try {
      const storedData = localStorage.getItem(this.STORAGE_KEY);
      if (storedData) {
        const parsed: unknown = JSON.parse(storedData);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .filter((item): item is Tasbih => this.isValidTasbih(item))
            .map(item => ({
              ...item,
              count: item.targetCount > 0 ? Math.min(item.count, item.targetCount) : item.count
            }));

          if (valid.length > 0) {
            this.tasbihList.set(valid);
            return;
          }
        }
      }
    } catch (error) {
      console.error('Error loading tasbihs from storage:', error);
    }

    this.tasbihList.set(defaults);
    this.saveToStorage(defaults);
  }

  private saveToStorage(items: Tasbih[]): void {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Error saving tasbihs to storage:', error);
    }
  }

  getTasbihById(id: string): Tasbih | undefined {
    return this.tasbihList().find(tasbih => tasbih.id === id);
  }

  incrementCount(id: string): void {
    let changed = false;
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id !== id) return tasbih;
      if (tasbih.targetCount > 0 && tasbih.count >= tasbih.targetCount) {
        return tasbih;
      }
      changed = true;
      return { ...tasbih, count: tasbih.count + 1 };
    });

    if (!changed) return;

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  resetCount(id: string): void {
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id === id) {
        return { ...tasbih, count: 0 };
      }
      return tasbih;
    });

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  addTasbih(tasbih: Tasbih): void {
    const updated = [...this.tasbihList(), { ...tasbih, count: Math.max(0, tasbih.count) }];
    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  updateTasbih(updatedTasbih: Tasbih): void {
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id === updatedTasbih.id) {
        return { ...updatedTasbih, count: Math.max(0, updatedTasbih.count) };
      }
      return tasbih;
    });

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  deleteTasbih(id: string): void {
    const updated = this.tasbihList().filter(tasbih => tasbih.id !== id);
    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

}
