import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ReadStreakService } from '../../service/read-streak.service';
import { QuranService } from '../sacred/quran/quran.service';
import { ReadItem } from '../streak-dashboard/streak-dashboard.model';

export interface EnrichedReadItem {
    raw: ReadItem;
    type: 'quran' | 'hadith' | 'library';
    sourceLabel: string;
    title: string;
    subtitle: string;
    isSubtitleArabic: boolean;
    positionLabel: string;
    progressPercent: number | null;
    relativeTime: string;
}

@Component({
    selector: 'app-continue-reading',
    imports: [RouterLink],
    templateUrl: './continue-reading.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ContinueReadingComponent {
    private readonly readStreakService = inject(ReadStreakService);
    private readonly quranService = inject(QuranService);
    private readonly router = inject(Router);

    readonly enrichedItems = computed<EnrichedReadItem[]>(() => {
        // React to both streak history updates and live Quran progress updates
        this.readStreakService.streakStats();
        const quranProgressMap = this.quranService.readingProgress();
        const items = this.readStreakService.getRecentReadItems(5);
        const libraryMap = this.readLibraryProgressMap();

        return items.map(item => this.enrichItem(item, quranProgressMap, libraryMap));
    });

    readonly featuredItem = computed<EnrichedReadItem | null>(() => this.enrichedItems()[0] ?? null);
    readonly recentItems = computed<EnrichedReadItem[]>(() => this.enrichedItems().slice(1));

    readonly lastReadLabel = computed(() => {
        const latest = this.featuredItem();
        if (latest) {
            return latest.relativeTime;
        }
        const lastDate = this.readStreakService.streakStats().lastReadDate;
        return lastDate ? this.formatRelativeDate(lastDate) : '';
    });

    openItem(item: ReadItem): void {
        this.router.navigateByUrl(item.link);
    }

    removeItem(item: ReadItem, event: Event): void {
        event.stopPropagation();
        this.readStreakService.removeRecentReadItem(item);
    }

    private enrichItem(
        item: ReadItem,
        quranProgressMap: Record<string, { surahNo: number; ayahNo: number; percent: number }>,
        libraryMap: Map<string, { page: number; totalPage: number }>
    ): EnrichedReadItem {
        const query = item.link.split('?')[1] ?? '';
        const params = new URLSearchParams(query);

        let positionLabel = item.positionLabel ?? '';
        let progressPercent: number | null =
            typeof item.progressPercent === 'number' && Number.isFinite(item.progressPercent)
                ? Math.max(0, Math.min(100, Math.round(item.progressPercent)))
                : null;

        if (item.type === 'quran') {
            const juzNum = params.get('juzNumber');
            const surahNum = params.get('surahNumber');
            const surahNo = params.get('surahNo');
            const ayahNo = params.get('ayahNo');

            if (juzNum) {
                const live = quranProgressMap[`juz:${juzNum}`];
                if (progressPercent === null && live) {
                    progressPercent = live.percent;
                }
                if (!positionLabel) {
                    if (surahNo && ayahNo) {
                        positionLabel = `Surah ${surahNo} · Ayah ${ayahNo}`;
                    } else if (live) {
                        positionLabel = `Surah ${live.surahNo} · Ayah ${live.ayahNo}`;
                    } else if (ayahNo) {
                        positionLabel = `Ayah ${ayahNo}`;
                    }
                }
            } else if (surahNum) {
                const live = quranProgressMap[`surah:${surahNum}`];
                if (progressPercent === null && live) {
                    progressPercent = live.percent;
                }
                if (!positionLabel) {
                    if (ayahNo) {
                        positionLabel = `Ayah ${ayahNo}`;
                    } else if (live) {
                        positionLabel = `Ayah ${live.ayahNo}`;
                    }
                }
            }
        } else if (item.type === 'hadith') {
            const hadithNo = params.get('hadithNo');
            if (!positionLabel && hadithNo) {
                positionLabel = `Hadith ${hadithNo}`;
            }
        } else if (item.type === 'library') {
            const storageKey = params.get('storageKey') ?? '';
            const pageParam = Number(params.get('page')) || 0;
            const libEntry = storageKey ? libraryMap.get(storageKey) : undefined;
            const currentPage = pageParam || libEntry?.page || 0;
            const totalPage = libEntry?.totalPage || 0;

            if (progressPercent === null && currentPage > 0 && totalPage > 0) {
                progressPercent = Math.max(0, Math.min(100, Math.round((currentPage / totalPage) * 100)));
            }
            if (!positionLabel && currentPage > 0) {
                positionLabel = totalPage > 0 ? `Page ${currentPage} of ${totalPage}` : `Page ${currentPage}`;
            }
        }

        const subtitle = item.subtitle ?? '';
        return {
            raw: item,
            type: item.type,
            sourceLabel: this.getSourceLabel(item.type),
            title: item.title,
            subtitle,
            isSubtitleArabic: this.containsArabic(subtitle),
            positionLabel,
            progressPercent,
            relativeTime: this.formatRelativeTimestamp(item.timestamp)
        };
    }

    private getSourceLabel(type: ReadItem['type']): string {
        switch (type) {
            case 'quran': return 'Quran';
            case 'hadith': return 'Hadith';
            case 'library': return 'Library';
        }
    }

    private containsArabic(value: string): boolean {
        return /[\u0600-\u06FF]/.test(value);
    }

    private formatRelativeTimestamp(isoString: string): string {
        if (!isoString) return 'Recently';
        const parsed = new Date(isoString);
        if (Number.isNaN(parsed.getTime())) return 'Recently';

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

    private formatRelativeDate(dateStr: string): string {
        const [year, month, day] = dateStr.split('-').map(Number);
        if (!year || !month || !day) return '';
        const target = new Date(year, month - 1, day);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diffDays = Math.floor((today.getTime() - target.getTime()) / 86_400_000);
        if (diffDays <= 0) return 'Today';
        if (diffDays === 1) return 'Yesterday';
        return `${diffDays}d ago`;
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
