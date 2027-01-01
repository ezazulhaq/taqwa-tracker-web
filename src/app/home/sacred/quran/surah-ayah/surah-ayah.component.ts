import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    effect,
    ElementRef,
    inject,
    NgZone,
    signal,
    untracked,
    viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { BookmarkService } from '../../../../service/bookmark.service';
import { TitleComponent } from '../../../../shared/title/title.component';
import { ReadStreakService } from '../../../../service/read-streak.service';
import { ReadItem } from '../../../streak-dashboard/streak-dashboard.model';
import { Ayah, BookMarkedSurah, ReadingProgressEntry, Surah } from '../quran.model';
import { QuranService } from '../quran.service';
import { AyahSkeletonComponent } from '../../../../shared/skeleton/ayah-skeleton/ayah-skeleton.component';
import { AyahCardComponent } from '../ayah/ayah-card/ayah-card.component';
import { ReaderToolbarComponent } from '../reader-toolbar/reader-toolbar.component';
import { CompletionTarget, ReaderCompletionComponent } from '../reader-completion/reader-completion.component';
import { TajweedService } from '../tajweed.service';
import { TajweedTextComponent } from '../tajweed-text/tajweed-text.component';
import { TajweedLegendComponent } from '../tajweed-legend/tajweed-legend.component';

@Component({
    selector: 'app-surah-ayah',
    imports: [
        TitleComponent,
        AyahSkeletonComponent,
        AyahCardComponent,
        ReaderToolbarComponent,
        ReaderCompletionComponent,
        TajweedTextComponent,
        TajweedLegendComponent
    ],
    templateUrl: './surah-ayah.component.html',
    styleUrl: './surah-ayah.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'app-bg',
        '(document:keydown)': 'onDocumentKeyDown($event)'
    }
})
export class SurahAyahComponent {
    private readonly readStreakService = inject(ReadStreakService);
    protected readonly quranService = inject(QuranService);
    private readonly tajweedService = inject(TajweedService);
    private readonly bookmarkService = inject(BookmarkService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly ngZone = inject(NgZone);
    private readonly destroyRef = inject(DestroyRef);

    readonly ayahContainer = viewChild<ElementRef<HTMLElement>>('ayahContainer');

    private readingObserver: IntersectionObserver | null = null;
    private observerTimer: ReturnType<typeof setTimeout> | null = null;
    private ayahsSub: Subscription | null = null;
    private tajweedSub: Subscription | null = null;
    private longPressTimer: ReturnType<typeof setTimeout> | null = null;
    private singleClickTimer: ReturnType<typeof setTimeout> | null = null;
    private clickCount = 0;

    private ayahIdToScrollTo = signal<number | null>(null);
    private readAyahsSet = new Set<string>();
    private lastReadAyahNo = signal<number | null>(null);

    surahNumber = signal<string>('');
    surahName = signal<string>('');
    surahName_ar = signal<string>('');
    ayahNoParam = signal<string>('');

    ayahs = signal<Ayah[]>([]);
    tajweedMap = signal<Record<string, string>>({});
    readonly hasTajweedData = computed(() => Object.keys(this.tajweedMap()).length > 0);
    isLoading = signal<boolean>(false);
    isToolbarOverlayOpen = signal<boolean>(false);

    // Preserve Surah reading/translation mode across Surah switches
    readonly isTranslationVisible = this.quranService.surahTranslationVisible;

    // ── Translation Popup state ────────────────────────────────
    selectedPopupAyah = signal<Ayah | null>(null);
    isPopupVisible = signal<boolean>(false);

    // ── Quick Jumper & Auto-Resume state ───────────────────────
    selectedAyahLabel = signal<string>('');
    selectedAyahKey = signal<string>('');
    progressPercent = signal<number>(0);
    resumePrompt = signal<ReadingProgressEntry | null>(null);

    readonly surahs = this.quranService.surahs;
    readonly translators = this.quranService.translators;
    readonly translator = computed(() => this.quranService.quranTranslator());
    readonly currentSurahId = computed(() => Number(this.surahNumber()) || 0);

    readonly currentSurahMeta = computed(() => {
        const id = this.currentSurahId();
        return this.surahs().find(s => s.surah_id === id) ?? null;
    });

    readonly displaySurahName = computed(() => {
        const fromMeta = this.currentSurahMeta()?.name_transliteration;
        return this.surahName() || fromMeta || (this.currentSurahId() ? `Surah ${this.currentSurahId()}` : '');
    });

    readonly displaySurahNameAr = computed(() => {
        return this.surahName_ar() || this.currentSurahMeta()?.name || '';
    });

    readonly prevSurah = computed<Surah | null>(() => {
        const id = this.currentSurahId();
        if (id <= 1) return null;
        return this.surahs().find(s => s.surah_id === id - 1) ?? {
            surah_id: id - 1,
            name: '',
            name_transliteration: `Surah ${id - 1}`,
            name_en: '',
            total_ayas: 0,
            type: '',
            order_revealed: 0,
            rukus: 0
        };
    });

    readonly nextSurah = computed<Surah | null>(() => {
        const id = this.currentSurahId();
        if (id < 1 || id >= 114) return null;
        return this.surahs().find(s => s.surah_id === id + 1) ?? {
            surah_id: id + 1,
            name: '',
            name_transliteration: `Surah ${id + 1}`,
            name_en: '',
            total_ayas: 0,
            type: '',
            order_revealed: 0,
            rukus: 0
        };
    });

    readonly prevCompletionTarget = computed<CompletionTarget | null>(() => {
        const prev = this.prevSurah();
        return prev ? { title: prev.name_transliteration, subtitle: prev.name_en } : null;
    });

    readonly nextCompletionTarget = computed<CompletionTarget | null>(() => {
        const next = this.nextSurah();
        return next ? { title: next.name_transliteration, subtitle: next.name_en } : null;
    });

    readonly currentStreak = computed(() => this.readStreakService.streakStats().currentStreak);

    readonly itemsToday = computed(() => {
        const stats = this.readStreakService.streakStats();
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        return stats.readingHistory.find(h => h.date === today)?.itemsRead ?? 0;
    });

    private previousSurahId = 0;

    constructor() {
        this.quranService.ensureSurahsLoaded().pipe(takeUntilDestroyed()).subscribe({
            error: () => {}
        });
        this.quranService.ensureTranslatorsLoaded().pipe(takeUntilDestroyed()).subscribe({
            error: () => {}
        });

        this.route.queryParams.pipe(takeUntilDestroyed()).subscribe(params => {
            const nextNumber = params['surahNumber'] || '';
            const nextId = Number(nextNumber) || 0;
            const changedSection = nextId !== this.previousSurahId;
            this.previousSurahId = nextId;

            this.surahNumber.set(nextNumber);
            this.surahName.set(params['surahName'] || '');
            this.surahName_ar.set(params['surahName_ar'] || '');
            this.ayahNoParam.set(params['ayahNo'] || '');

            if (changedSection) {
                this.readAyahsSet.clear();
                this.lastReadAyahNo.set(null);
                this.selectedAyahLabel.set('');
                this.selectedAyahKey.set('');
                this.progressPercent.set(0);
                this.resumePrompt.set(null);
                this.selectedPopupAyah.set(null);
                this.isPopupVisible.set(false);
                if (!params['ayahNo'] && typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                }
            }

            if (params['ayahNo']) {
                this.ayahIdToScrollTo.set(+params['ayahNo']);
            } else {
                this.ayahIdToScrollTo.set(null);
            }
        });

        effect(() => {
            const surahNo = this.currentSurahId();
            const activeTranslator = this.translator();
            if (surahNo > 0) {
                untracked(() => this.loadSurahAyahs(surahNo, activeTranslator));
            }
        });

        effect(() => {
            const surahNo = this.currentSurahId();
            const enabled = this.quranService.tajweedEnabled();
            if (surahNo > 0 && enabled) {
                untracked(() => this.loadSurahTajweed(surahNo));
            }
        });

        this.destroyRef.onDestroy(() => {
            this.clearObservers();
            this.ayahsSub?.unsubscribe();
            this.tajweedSub?.unsubscribe();
            if (this.longPressTimer) clearTimeout(this.longPressTimer);
            if (this.singleClickTimer) clearTimeout(this.singleClickTimer);
        });
    }

    onDocumentKeyDown(event: KeyboardEvent): void {
        if (event.key === 'Escape' && this.isPopupVisible()) {
            this.closePopup();
            return;
        }

        if (
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey ||
            this.isToolbarOverlayOpen() ||
            this.isPopupVisible()
        ) {
            return;
        }

        const target = event.target as HTMLElement | null;
        if (
            target &&
            (target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable)
        ) {
            return;
        }

        if (event.key === 'ArrowLeft') {
            if (this.prevSurah()) {
                event.preventDefault();
                this.goToPrevSurah();
            }
        } else if (event.key === 'ArrowRight') {
            if (this.nextSurah()) {
                event.preventDefault();
                this.goToNextSurah();
            }
        }
    }

    onModeChange(translationVisible: boolean): void {
        const anchorAyah = this.lastReadAyahNo();
        this.quranService.surahTranslationVisible.set(translationVisible);
        this.scheduleObservers(anchorAyah ? 200 : 80);
        if (anchorAyah) {
            setTimeout(() => this.scrollToAyah(this.currentSurahId(), anchorAyah), 90);
        }
    }

    onTranslatorChange(translatorName: string): void {
        const anchor = this.lastReadAyahNo();
        if (anchor && !this.ayahIdToScrollTo()) {
            this.ayahIdToScrollTo.set(anchor);
        }
        this.quranService.quranTranslator.set(translatorName);
    }

    onSelectSurah(surah: Surah): void {
        if (surah.surah_id === this.currentSurahId()) return;
        this.navigateToSurah(surah);
    }

    goToPrevSurah(): void {
        const prev = this.prevSurah();
        if (prev) {
            this.navigateToSurah(prev);
        }
    }

    goToNextSurah(): void {
        const next = this.nextSurah();
        if (next) {
            this.navigateToSurah(next);
        }
    }

    restartFromFirstSurah(): void {
        const first = this.surahs().find(s => s.surah_id === 1) ?? {
            surah_id: 1,
            name: 'الفاتحة',
            name_transliteration: 'Al-Fatihah',
            name_en: 'The Opening',
            total_ayas: 7,
            type: 'Meccan',
            order_revealed: 5,
            rukus: 1
        };
        this.navigateToSurah(first);
    }

    private navigateToSurah(surah: Surah): void {
        this.router.navigate(['/quran/surah-ayah'], {
            queryParams: {
                surahNumber: surah.surah_id,
                surahName: surah.name_transliteration || undefined,
                surahName_ar: surah.name || undefined
            }
        });
    }

    selectAyah(ayah: Ayah): void {
        this.selectedAyahKey.set(`${ayah.surah_no}:${ayah.ayah_no}`);
        this.selectedAyahLabel.set(`Ayah ${ayah.ayah_no}`);
        this.lastReadAyahNo.set(ayah.ayah_no);
        this.resumePrompt.set(null);
        this.updateReadingProgress(ayah.surah_no, ayah.ayah_no);
        this.scrollToAyah(ayah.surah_no, ayah.ayah_no);
    }

    resumeSavedAyah(): void {
        const saved = this.resumePrompt();
        if (!saved) return;
        this.resumePrompt.set(null);
        this.selectedAyahKey.set(`${saved.surahNo}:${saved.ayahNo}`);
        this.selectedAyahLabel.set(`Ayah ${saved.ayahNo}`);
        this.lastReadAyahNo.set(saved.ayahNo);
        this.progressPercent.set(saved.percent);
        this.scrollToAyah(saved.surahNo, saved.ayahNo);
    }

    dismissResumePrompt(): void {
        this.resumePrompt.set(null);
    }

    // ── Translation Popup handlers ─────────────────────────────
    onAyahClick(ayah: Ayah, event: Event): void {
        event.preventDefault();
        event.stopPropagation();

        this.clickCount++;
        if (this.clickCount === 1) {
            this.singleClickTimer = setTimeout(() => {
                this.clickCount = 0;
                this.navigateToTranslation(ayah);
            }, 250);
        } else if (this.clickCount === 2) {
            if (this.singleClickTimer) {
                clearTimeout(this.singleClickTimer);
                this.singleClickTimer = null;
            }
            this.clickCount = 0;
            this.showTranslationPopup(ayah, event);
        }
    }

    showTranslationPopup(ayah: Ayah, event: Event): void {
        event.preventDefault();
        event.stopPropagation();
        this.selectedPopupAyah.set(ayah);
        this.isPopupVisible.set(true);
    }

    closePopup(): void {
        this.isPopupVisible.set(false);
        setTimeout(() => this.selectedPopupAyah.set(null), 300);
    }

    closePopupOnBackdrop(event: MouseEvent): void {
        if ((event.target as HTMLElement).classList.contains('popup-backdrop')) {
            this.closePopup();
        }
    }

    onAyahTouchStart(ayah: Ayah, event: TouchEvent): void {
        this.longPressTimer = setTimeout(() => {
            this.ngZone.run(() => this.showTranslationPopup(ayah, event));
        }, 600);
    }

    onAyahTouchEnd(): void {
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
    }

    navigateToReading(ayah: Ayah): void {
        this.quranService.surahTranslationVisible.set(false);
        this.lastReadAyahNo.set(ayah.ayah_no);
        this.scheduleObservers(200);
        setTimeout(() => {
            this.scrollToAyah(ayah.surah_no, ayah.ayah_no);
        }, 100);
    }

    navigateToTranslation(ayah: Ayah): void {
        this.quranService.surahTranslationVisible.set(true);
        this.lastReadAyahNo.set(ayah.ayah_no);
        this.scheduleObservers(200);
        setTimeout(() => {
            this.scrollToAyah(ayah.surah_no, ayah.ayah_no);
        }, 100);
    }

    toggleBookmark(bookMarkedSurah: BookMarkedSurah): void {
        this.bookmarkService.toggleBookmarkAyah(bookMarkedSurah);
    }

    onTajweedToggle(enabled: boolean): void {
        this.quranService.tajweedEnabled.set(enabled);
    }

    private loadSurahTajweed(surahNo: number): void {
        this.tajweedSub?.unsubscribe();
        this.tajweedMap.set({});
        this.tajweedSub = this.tajweedService.getSurahTajweedMap(surahNo).subscribe(map => {
            if (this.currentSurahId() === surahNo) {
                this.tajweedMap.set(map);
            }
        });
    }

    private loadSurahAyahs(surahNo: number, translator: string): void {
        this.ayahsSub?.unsubscribe();
        this.clearObservers();
        this.isLoading.set(true);

        this.ayahsSub = this.quranService.getAllAyahs(surahNo, translator).subscribe({
            next: (data) => {
                this.ayahs.set(data);
                this.isLoading.set(false);
                this.handleAfterDataLoad(surahNo, data);
            },
            error: (error) => {
                console.error('Error loading surah ayahs:', error);
                this.isLoading.set(false);
            }
        });
    }

    private handleAfterDataLoad(surahNo: number, data: Ayah[]): void {
        const targetAyahNo = this.ayahIdToScrollTo();
        if (targetAyahNo !== null && data.length > 0) {
            const targetAyah = data.find(a => a.ayah_no === targetAyahNo);
            if (targetAyah) {
                this.selectedAyahKey.set(`${targetAyah.surah_no}:${targetAyah.ayah_no}`);
                this.selectedAyahLabel.set(`Ayah ${targetAyah.ayah_no}`);
                this.lastReadAyahNo.set(targetAyah.ayah_no);
                this.updateReadingProgress(targetAyah.surah_no, targetAyah.ayah_no, false);
                setTimeout(() => this.scrollToAyah(targetAyah.surah_no, targetAyah.ayah_no), 100);
            }
            this.ayahIdToScrollTo.set(null);
        } else if (data.length > 0) {
            const saved = this.quranService.getProgress(`surah:${surahNo}`);
            if (saved && saved.ayahNo > 1 && saved.ayahNo < data.length) {
                this.resumePrompt.set(saved);
            }
        }

        this.scheduleObservers(targetAyahNo !== null ? 450 : 120);
    }

    private scheduleObservers(delayMs: number): void {
        this.clearObservers();
        this.observerTimer = setTimeout(() => {
            this.setupReadingTracker();
        }, delayMs);
    }

    private clearObservers(): void {
        if (this.observerTimer) {
            clearTimeout(this.observerTimer);
            this.observerTimer = null;
        }
        this.readingObserver?.disconnect();
        this.readingObserver = null;
    }

    private setupReadingTracker(): void {
        const container = this.ayahContainer()?.nativeElement;
        if (!container || this.ayahs().length === 0) return;

        this.readingObserver?.disconnect();
        this.readingObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    const el = entry.target as HTMLElement;
                    const key = el.dataset['ayahKey'];
                    if (!key) continue;

                    const [surahStr, ayahStr] = key.split(':');
                    const surahNum = Number(surahStr);
                    const ayahNum = Number(ayahStr);
                    if (!surahNum || !ayahNum) continue;

                    this.lastReadAyahNo.set(ayahNum);
                    this.selectedAyahKey.set(key);
                    this.selectedAyahLabel.set(`Ayah ${ayahNum}`);
                    this.updateReadingProgress(surahNum, ayahNum);

                    if (!this.readAyahsSet.has(key)) {
                        this.readAyahsSet.add(key);
                        this.trackReading(ayahNum);
                    }
                }
            },
            {
                root: null,
                rootMargin: '-72px 0px -15% 0px',
                threshold: 0.5
            }
        );

        const ayahElements = container.querySelectorAll<HTMLElement>('[data-ayah-key]');
        ayahElements.forEach(element => this.readingObserver!.observe(element));
    }

    private updateReadingProgress(surahNo: number, ayahNo: number, persist: boolean = true): void {
        const list = this.ayahs();
        if (list.length === 0) return;
        const index = list.findIndex(a => a.surah_no === surahNo && a.ayah_no === ayahNo);
        if (index < 0) return;

        const percent = Math.round(((index + 1) / list.length) * 100);
        this.progressPercent.set(percent);

        if (persist) {
            this.quranService.saveProgress(`surah:${this.currentSurahId()}`, {
                surahNo,
                ayahNo,
                percent,
                updatedAt: new Date().toISOString()
            });
        }
    }

    private trackReading(ayahNo: number): void {
        const name = this.displaySurahName();
        const nameAr = this.displaySurahNameAr();
        const link = `/quran/surah-ayah?surahNumber=${this.surahNumber()}&surahName=${encodeURIComponent(name)}&surahName_ar=${encodeURIComponent(nameAr)}&ayahNo=${ayahNo}`;

        const readItem: ReadItem = {
            type: 'quran',
            title: name,
            subtitle: `Surah ${this.surahNumber()}`,
            positionLabel: `Ayah ${ayahNo}`,
            progressPercent: this.progressPercent(),
            link,
            timestamp: new Date().toISOString()
        };
        this.readStreakService.trackRead(1, readItem);
    }

    private scrollToAyah(surahNo: number, ayahNo: number | null): void {
        if (!ayahNo) return;
        const container = this.ayahContainer()?.nativeElement;
        if (!container) return;

        const elementId = `ayah-${surahNo}-${ayahNo}`;
        const ayahElement = container.querySelector(`#${elementId}`);
        if (ayahElement) {
            const elementPosition = ayahElement.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: Math.max(0, elementPosition - 130),
                behavior: 'smooth'
            });
        }
    }
}
