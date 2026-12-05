import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { ReadStreakService } from '../../service/read-streak.service';
import { QuranService } from '../../home/sacred/quran/quran.service';
import { ReadItem } from '../../home/streak-dashboard/streak-dashboard.model';

interface EnrichedModuleResume {
  raw: ReadItem;
  title: string;
  subtitle: string;
  isSubtitleArabic: boolean;
  positionLabel: string;
  progressPercent: number | null;
  relativeTime: string;
}

@Component({
  selector: 'app-sacred-resume-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (resumeItem(); as item) {
    <section
      aria-label="Resume last session"
      class="bg-white dark:bg-slate-800/95 border border-stone-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-sm text-left">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-slate-400">
            <span class="font-semibold text-emerald-700 dark:text-emerald-400">Pick up where you left off</span>
            @if (item.relativeTime) {
            <span aria-hidden="true">·</span>
            <span>{{ item.relativeTime }}</span>
            }
          </div>

          <div class="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 class="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
              {{ item.title }}
            </h2>
            @if (item.subtitle) {
            <span
              [class]="item.isSubtitleArabic
                ? 'font-indopak text-lg text-emerald-700 dark:text-emerald-300'
                : 'text-sm text-stone-600 dark:text-slate-300 truncate'">
              {{ item.subtitle }}
            </span>
            }
          </div>

          @if (item.positionLabel || item.progressPercent !== null) {
          <div class="mt-1.5 flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-slate-300 tabular-nums">
            @if (item.positionLabel) {
            <span>{{ item.positionLabel }}</span>
            }
            @if (item.positionLabel && item.progressPercent !== null) {
            <span aria-hidden="true" class="text-stone-400 dark:text-slate-500">·</span>
            }
            @if (item.progressPercent !== null) {
            <span class="text-emerald-700 dark:text-emerald-400 font-semibold">{{ item.progressPercent }}% complete</span>
            }
          </div>
          }

          @if (item.progressPercent !== null) {
          <div
            class="mt-2.5 h-1.5 w-full max-w-md rounded-full bg-stone-100 dark:bg-slate-700 overflow-hidden"
            role="progressbar"
            [attr.aria-valuenow]="item.progressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Reading progress">
            <div
              class="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-[width] duration-300"
              [style.width.%]="item.progressPercent"></div>
          </div>
          }
        </div>

        <button
          type="button"
          (click)="openResume(item.raw)"
          class="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500/40">
          <span>Resume</span>
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
    }
  `
})
export class SacredResumeBannerComponent {
  private readonly readStreakService = inject(ReadStreakService);
  private readonly quranService = inject(QuranService);
  private readonly router = inject(Router);

  moduleType = input.required<'quran' | 'hadith' | 'library'>();

  readonly resumeItem = computed<EnrichedModuleResume | null>(() => {
    this.readStreakService.streakStats();
    const type = this.moduleType();
    const recent = this.readStreakService.getRecentReadItems(25);
    const match = recent.find(item => item.type === type);
    if (!match) return null;

    const quranMap = this.quranService.readingProgress();
    const libraryMap = type === 'library' ? this.readLibraryProgressMap() : new Map<string, { page: number; totalPage: number }>();

    const query = match.link.split('?')[1] ?? '';
    const params = new URLSearchParams(query);

    let positionLabel = match.positionLabel ?? '';
    let progressPercent: number | null =
      typeof match.progressPercent === 'number' && Number.isFinite(match.progressPercent)
        ? Math.max(0, Math.min(100, Math.round(match.progressPercent)))
        : null;

    if (type === 'quran') {
      const juzNum = params.get('juzNumber');
      const surahNum = params.get('surahNumber');
      const surahNo = params.get('surahNo');
      const ayahNo = params.get('ayahNo');

      if (juzNum) {
        const live = quranMap[`juz:${juzNum}`];
        if (progressPercent === null && live) progressPercent = live.percent;
        if (!positionLabel) {
          if (surahNo && ayahNo) positionLabel = `Surah ${surahNo} · Ayah ${ayahNo}`;
          else if (live) positionLabel = `Surah ${live.surahNo} · Ayah ${live.ayahNo}`;
          else if (ayahNo) positionLabel = `Ayah ${ayahNo}`;
        }
      } else if (surahNum) {
        const live = quranMap[`surah:${surahNum}`];
        if (progressPercent === null && live) progressPercent = live.percent;
        if (!positionLabel) {
          if (ayahNo) positionLabel = `Ayah ${ayahNo}`;
          else if (live) positionLabel = `Ayah ${live.ayahNo}`;
        }
      }
    } else if (type === 'hadith') {
      const hadithNo = params.get('hadithNo');
      if (!positionLabel && hadithNo) {
        positionLabel = `Hadith ${hadithNo}`;
      }
    } else if (type === 'library') {
      const storageKey = params.get('storageKey') ?? '';
      const pageParam = Number(params.get('page')) || 0;
      const libEntry = storageKey ? libraryMap.get(storageKey) : undefined;
      const currentPage = libEntry?.page || pageParam || 0;
      const totalPage = libEntry?.totalPage || 0;

      if (currentPage > 0 && totalPage > 0) {
        progressPercent = Math.max(0, Math.min(100, Math.round((currentPage / totalPage) * 100)));
        positionLabel = `Page ${currentPage} of ${totalPage}`;
      } else if (!positionLabel && currentPage > 0) {
        positionLabel = `Page ${currentPage}`;
      }
    }

    const subtitle = match.subtitle ?? '';
    return {
      raw: match,
      title: match.title,
      subtitle,
      isSubtitleArabic: /[\u0600-\u06FF]/.test(subtitle),
      positionLabel,
      progressPercent,
      relativeTime: this.formatRelativeTimestamp(match.timestamp)
    };
  });

  openResume(item: ReadItem): void {
    this.router.navigateByUrl(item.link);
  }

  private formatRelativeTimestamp(isoString: string): string {
    if (!isoString) return '';
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return '';

    const diffMs = Date.now() - parsed.getTime();
    if (diffMs < 60_000) return 'Just now';

    const diffMins = Math.floor(diffMs / 60_000);
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMs / 3_600_000);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffMs / 86_400_000);
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;

    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  private readLibraryProgressMap(): Map<string, { page: number; totalPage: number }> {
    const map = new Map<string, { page: number; totalPage: number }>();
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('islamic_library') : null;
      if (!raw) return map;
      const list = JSON.parse(raw) as Array<{ storageKey?: string; page?: number; totalPage?: number }>;
      for (const entry of list) {
        if (entry.storageKey) {
          map.set(entry.storageKey, {
            page: entry.page ?? 0,
            totalPage: entry.totalPage ?? 0
          });
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return map;
  }
}
