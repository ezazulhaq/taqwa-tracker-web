import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Tasbih } from '../model/tasbih.model';
import { tasbihs } from '../home/tool/tasbih/tasbih.contant';

export interface CustomTasbihInput {
  name: string;
  targetCount: number;
  arabicText?: string;
  transliteration?: string;
  translation?: string;
}

@Injectable({
  providedIn: 'root'
})
export class TasbihService {

  private readonly STORAGE_KEY = 'tasbih_counters';
  private readonly BUILTIN_IDS = new Set(['1', '2', '3']);
  private readonly platformId = inject(PLATFORM_ID);

  tasbihList = signal<Tasbih[]>([]);

  constructor() {
    this.loadFromStorage();
  }

  private getClonedDefaults(): Tasbih[] {
    return tasbihs.map(item => this.normalizeTasbih(item));
  }

  private cleanOptionalText(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private normalizeTasbih(item: Tasbih): Tasbih {
    const targetCount = Math.max(0, Math.floor(item.targetCount));
    const rawCount = Math.max(0, Math.floor(item.count));
    const count = targetCount > 0 ? Math.min(rawCount, targetCount) : rawCount;
    const rawRounds = typeof item.rounds === 'number' && Number.isFinite(item.rounds)
      ? Math.max(0, Math.floor(item.rounds))
      : 0;
    const rawTotal = typeof item.totalCount === 'number' && Number.isFinite(item.totalCount)
      ? Math.max(count, Math.floor(item.totalCount))
      : count;
    const isCustom = typeof item.isCustom === 'boolean'
      ? item.isCustom
      : !this.BUILTIN_IDS.has(item.id);

    return {
      id: item.id.trim(),
      name: item.name.trim(),
      count,
      targetCount,
      arabicText: this.cleanOptionalText(item.arabicText),
      transliteration: this.cleanOptionalText(item.transliteration),
      translation: this.cleanOptionalText(item.translation),
      category: this.cleanOptionalText(item.category) ?? (isCustom ? 'custom' : 'daily'),
      rounds: rawRounds,
      totalCount: rawTotal,
      isCustom
    };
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
            .map(item => this.normalizeTasbih(item));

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

  private generateCustomId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `custom-${crypto.randomUUID()}`;
    }
    return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
      const nextCount = tasbih.count + 1;
      const nextTotalCount = (tasbih.totalCount ?? tasbih.count) + 1;
      const reachedTarget = tasbih.targetCount > 0 && nextCount === tasbih.targetCount;
      const nextRounds = (tasbih.rounds ?? 0) + (reachedTarget ? 1 : 0);

      return {
        ...tasbih,
        count: nextCount,
        totalCount: nextTotalCount,
        rounds: nextRounds
      };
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

  resetRoundsAndStats(id: string): void {
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id === id) {
        return { ...tasbih, count: 0, rounds: 0, totalCount: 0 };
      }
      return tasbih;
    });

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  setTargetCount(id: string, targetCount: number): void {
    const nextTarget = Math.max(0, Math.floor(targetCount));
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id !== id) return tasbih;
      const nextCount = nextTarget > 0 ? Math.min(tasbih.count, nextTarget) : tasbih.count;
      return {
        ...tasbih,
        targetCount: nextTarget,
        count: nextCount
      };
    });

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  addCustomTasbih(input: CustomTasbihInput): Tasbih {
    const created = this.normalizeTasbih({
      id: this.generateCustomId(),
      name: input.name,
      count: 0,
      targetCount: input.targetCount,
      arabicText: input.arabicText,
      transliteration: input.transliteration,
      translation: input.translation,
      category: 'custom',
      rounds: 0,
      totalCount: 0,
      isCustom: true
    });

    const updated = [...this.tasbihList(), created];
    this.tasbihList.set(updated);
    this.saveToStorage(updated);
    return created;
  }

  addTasbih(tasbih: Tasbih): void {
    const updated = [...this.tasbihList(), this.normalizeTasbih(tasbih)];
    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  updateTasbih(updatedTasbih: Tasbih): void {
    const updated = this.tasbihList().map(tasbih => {
      if (tasbih.id === updatedTasbih.id) {
        return this.normalizeTasbih({
          ...tasbih,
          ...updatedTasbih,
          rounds: updatedTasbih.rounds ?? tasbih.rounds,
          totalCount: updatedTasbih.totalCount ?? tasbih.totalCount,
          isCustom: updatedTasbih.isCustom ?? tasbih.isCustom
        });
      }
      return tasbih;
    });

    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

  deleteTasbih(id: string): void {
    const list = this.tasbihList();
    if (list.length <= 1) return;
    const updated = list.filter(tasbih => tasbih.id !== id);
    this.tasbihList.set(updated);
    this.saveToStorage(updated);
  }

}
