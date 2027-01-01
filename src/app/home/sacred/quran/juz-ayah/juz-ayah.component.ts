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
import { Ayah, BookMarkedSurah, Juz, ReadingProgressEntry } from '../quran.model';
import { QuranService } from '../quran.service';
import { AyahSkeletonComponent } from '../../../../shared/skeleton/ayah-skeleton/ayah-skeleton.component';
import { AyahCardComponent } from '../ayah/ayah-card/ayah-card.component';
import { ReaderToolbarComponent } from '../reader-toolbar/reader-toolbar.component';
import { CompletionTarget, ReaderCompletionComponent } from '../reader-completion/reader-completion.component';
import { TajweedService } from '../tajweed.service';
import { TajweedTextComponent } from '../tajweed-text/tajweed-text.component';
import { TajweedLegendComponent } from '../tajweed-legend/tajweed-legend.component';

export interface SurahGroup {
    surah_no: number;
    surah_name: string;
    surah_name_ar: string;
    ayahs: Ayah[];
}

@Component({
    selector: 'app-juz-ayah',
    imports: [
        TitleComponent,
        AyahSkeletonComponent,
        AyahCardComponent,
        ReaderToolbarComponent,
        ReaderCompletionComponent,
        TajweedTextComponent,
        TajweedLegendComponent
    ],
    templateUrl: './juz-ayah.component.html',
    styleUrl: './juz-ayah.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'app-bg',
        '(document:keydown)': 'onDocumentKeyDown($event)'
    }
})
export class JuzAyahComponent {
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
    private surahObserver: IntersectionObserver | null = null;
    private observerTimer: ReturnType<typeof setTimeout> | null = null;
    private ayahsSub: Subscription | null = null;
    private tajweedSub: Subscription | null = null;
    private longPressTimer: ReturnType<typeof setTimeout> | null = null;
    private singleClickTimer: ReturnType<typeof setTimeout> | null = null;
    private clickCount = 0;

    private ayahIdToScrollTo = signal<number | null>(null);
    private readAyahsSet = new Set<string>();
    private lastReadSurahNo = signal<number | null>(null);
    private lastReadAyahNo = signal<number | null>(null);

    /** The surah currently in the viewport (shown in toolbar sub-strip) */
    currentSurah = signal<SurahGroup | null>(null);

    juzNumber = signal<string>('');
    juzName = signal<string>('');
    juzName_en = signal<string>('');
    surahNoParam = signal<string>('');
    ayahNoParam = signal<string>('');

    ayahs = signal<Ayah[]>([]);
    tajweedMap = signal<Record<string, string>>({});
    readonly hasTajweedData = computed(() => Object.keys(this.tajweedMap()).length > 0);
    isLoading = signal<boolean>(false);
    isToolbarOverlayOpen = signal<boolean>(false);

    // Preserve Juz reading/translation mode across Juz switches
    readonly isTranslationVisible = this.quranService.juzTranslationVisible;

    // ── Translation Popup state ────────────────────────────────
    selectedPopupAyah = signal<Ayah | null>(null);
    isPopupVisible = signal<boolean>(false);

    // ── Quick Jumper & Auto-Resume state ───────────────────────
    selectedAyahLabel = signal<string>('');
    selectedAyahKey = signal<string>('');
    progressPercent = signal<number>(0);
    resumePrompt = signal<(ReadingProgressEntry & { surahName: string }) | null>(null);

    readonly juzList = this.quranService.juzList;
    readonly translators = this.quranService.translators;
    readonly translator = computed(() => this.quranService.quranTranslator());
    readonly currentJuzId = computed(() => Number(this.juzNumber()) || 0);

    readonly currentJuzMeta = computed(() => {
        const id = this.currentJuzId();
        return this.juzList().find(j => j.juz_id === id) ?? null;
    });

    readonly displayJuzNameEn = computed(() => {
        return this.juzName_en() || this.currentJuzMeta()?.name_en || (this.currentJuzId() ? `Juz ${this.currentJuzId()}` : '');
    });

    readonly displayJuzNameAr = computed(() => {
        return this.juzName() || this.currentJuzMeta()?.name || '';
    });

    readonly activeSurahLabel = computed(() => {
        const active = this.currentSurah();
        if (!active) return null;
        return { ar: active.surah_name_ar, en: active.surah_name };
    });

    readonly prevJuz = computed<Juz | null>(() => {
        const id = this.currentJuzId();
        if (id <= 1) return null;
        return this.juzList().find(j => j.juz_id === id - 1) ?? {
            juz_id: id - 1,
            name: '',
            name_en: `Juz ${id - 1}`
        };
    });

    readonly nextJuz = computed<Juz | null>(() => {
        const id = this.currentJuzId();
        if (id < 1 || id >= 30) return null;
        return this.juzList().find(j => j.juz_id === id + 1) ?? {
            juz_id: id + 1,
            name: '',
            name_en: `Juz ${id + 1}`
        };
    });

    readonly prevCompletionTarget = computed<CompletionTarget | null>(() => {
        const prev = this.prevJuz();
        return prev ? { title: `Juz ${prev.juz_id}`, subtitle: prev.name_en } : null;
    });

    readonly nextCompletionTarget = computed<CompletionTarget | null>(() => {
        const next = this.nextJuz();
        return next ? { title: `Juz ${next.juz_id}`, subtitle: next.name_en } : null;
    });

    readonly currentStreak = computed(() => this.readStreakService.streakStats().currentStreak);

    readonly itemsToday = computed(() => {
        const stats = this.readStreakService.streakStats();
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        return stats.readingHistory.find(h => h.date === today)?.itemsRead ?? 0;
    });

    /** Ayahs grouped by surah, preserving Quran order */
    ayahsBySurah = computed<SurahGroup[]>(() => {
        const groups: SurahGroup[] = [];
        const map = new Map<number, SurahGroup>();
        for (const ayah of this.ayahs()) {
            if (!map.has(ayah.surah_no)) {
                const group: SurahGroup = {
                    surah_no: ayah.surah_no,
                    surah_name: ayah.surah_name,
                    surah_name_ar: ayah.surah_name_ar,
                    ayahs: []
                };
                map.set(ayah.surah_no, group);
                groups.push(group);
            }
            map.get(ayah.surah_no)!.ayahs.push(ayah);
        }
        return groups;
    });

    private previousJuzId = 0;

    constructor() {
        this.quranService.ensureJuzListLoaded().pipe(takeUntilDestroyed()).subscribe({
            error: () => {}
        });
        this.quranService.ensureTranslatorsLoaded().pipe(takeUntilDestroyed()).subscribe({
            error: () => {}
        });

        this.route.queryParams.pipe(takeUntilDestroyed()).subscribe(params => {
            const nextNumber = params['juzNumber'] || '';
            const nextId = Number(nextNumber) || 0;
            const changedSection = nextId !== this.previousJuzId;
            this.previousJuzId = nextId;

            this.juzNumber.set(nextNumber);
            this.juzName.set(params['juzName'] || '');
            this.juzName_en.set(params['juzName_en'] || '');
            this.surahNoParam.set(params['surahNo'] || '');
            this.ayahNoParam.set(params['ayahNo'] || '');

            if (changedSection) {
                this.readAyahsSet.clear();
                this.lastReadSurahNo.set(null);
                this.lastReadAyahNo.set(null);
                this.currentSurah.set(null);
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
            const juzNo = this.currentJuzId();
            const activeTranslator = this.translator();
            if (juzNo > 0) {
                untracked(() => this.loadJuzAyahs(juzNo, activeTranslator));
            }
        });

        effect(() => {
            const juzNo = this.currentJuzId();
            const enabled = this.quranService.tajweedEnabled();
            if (juzNo > 0 && enabled) {
                untracked(() => this.loadJuzTajweed(juzNo));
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
            if (this.prevJuz()) {
                event.preventDefault();
                this.goToPrevJuz();
            }
        } else if (event.key === 'ArrowRight') {
            if (this.nextJuz()) {
                event.preventDefault();
                this.goToNextJuz();
            }
        }
    }

    onModeChange(translationVisible: boolean): void {
        const anchorSurah = this.lastReadSurahNo() ?? Number(this.surahNoParam()) ?? null;
        const anchorAyah = this.lastReadAyahNo();
        this.quranService.juzTranslationVisible.set(translationVisible);
        this.scheduleObservers(anchorAyah ? 220 : 100);
        if (anchorSurah && anchorAyah) {
            setTimeout(() => this.scrollToAyah(anchorSurah, anchorAyah), 90);
        }
    }

    onTranslatorChange(translatorName: string): void {
        const anchorAyah = this.lastReadAyahNo();
        const anchorSurah = this.lastReadSurahNo();
        if (anchorAyah && !this.ayahIdToScrollTo()) {
            if (anchorSurah) this.surahNoParam.set(String(anchorSurah));
            this.ayahIdToScrollTo.set(anchorAyah);
        }
        this.quranService.quranTranslator.set(translatorName);
    }

    onSelectJuz(juz: Juz): void {
        if (juz.juz_id === this.currentJuzId()) return;
        this.navigateToJuz(juz);
    }

    goToPrevJuz(): void {
        const prev = this.prevJuz();
        if (prev) {
            this.navigateToJuz(prev);
        }
    }

    goToNextJuz(): void {
        const next = this.nextJuz();
        if (next) {
            this.navigateToJuz(next);
        }
    }

    restartFromFirstJuz(): void {
        const first = this.juzList().find(j => j.juz_id === 1) ?? {
            juz_id: 1,
            name: 'الم',
            name_en: 'Alif Lam Meem'
        };
        this.navigateToJuz(first);
    }

    private navigateToJuz(juz: Juz): void {
        this.router.navigate(['/quran/juz-ayah'], {
            queryParams: {
                juzNumber: juz.juz_id,
                juzName: juz.name || undefined,
                juzName_en: juz.name_en || undefined
            }
        });
    }

    selectAyah(ayah: Ayah): void {
        this.selectedAyahKey.set(`${ayah.surah_no}:${ayah.ayah_no}`);
        this.selectedAyahLabel.set(`${ayah.surah_name} : ${ayah.ayah_no}`);
        this.lastReadSurahNo.set(ayah.surah_no);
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
        this.selectedAyahLabel.set(`${saved.surahName} : ${saved.ayahNo}`);
        this.lastReadSurahNo.set(saved.surahNo);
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
        this.quranService.juzTranslationVisible.set(false);
        this.lastReadSurahNo.set(ayah.surah_no);
        this.lastReadAyahNo.set(ayah.ayah_no);
        this.scheduleObservers(220);
        setTimeout(() => {
            this.scrollToAyah(ayah.surah_no, ayah.ayah_no);
        }, 100);
    }

    navigateToTranslation(ayah: Ayah): void {
        this.quranService.juzTranslationVisible.set(true);
        this.lastReadSurahNo.set(ayah.surah_no);
        this.lastReadAyahNo.set(ayah.ayah_no);
        this.scheduleObservers(220);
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

    private loadJuzTajweed(juzNo: number): void {
        this.tajweedSub?.unsubscribe();
        this.tajweedMap.set({});
        this.tajweedSub = this.tajweedService.getJuzTajweedMap(juzNo).subscribe(map => {
            if (this.currentJuzId() === juzNo) {
                this.tajweedMap.set(map);
            }
        });
    }

    private loadJuzAyahs(juzNo: number, translator: string): void {
        this.ayahsSub?.unsubscribe();
        this.clearObservers();
        this.isLoading.set(true);

        this.ayahsSub = this.quranService.getAyahsByJuz(juzNo, translator).subscribe({
            next: (data) => {
                this.ayahs.set(data);
                this.isLoading.set(false);
                this.handleAfterDataLoad(juzNo, data);
            },
            error: (error) => {
                console.error('Error loading juz ayahs:', error);
                this.isLoading.set(false);
            }
        });
    }

    private handleAfterDataLoad(juzNo: number, data: Ayah[]): void {
        const targetAyahNo = this.ayahIdToScrollTo();
        const targetSurahNo = +this.surahNoParam();

        if (targetAyahNo !== null && data.length > 0) {
            const targetAyah = data.find(a =>
                a.ayah_no === targetAyahNo &&
                (!targetSurahNo || a.surah_no === targetSurahNo)
            );
            if (targetAyah) {
                this.selectedAyahKey.set(`${targetAyah.surah_no}:${targetAyah.ayah_no}`);
                this.selectedAyahLabel.set(`${targetAyah.surah_name} : ${targetAyah.ayah_no}`);
                this.lastReadSurahNo.set(targetAyah.surah_no);
                this.lastReadAyahNo.set(targetAyah.ayah_no);
                this.updateReadingProgress(targetAyah.surah_no, targetAyah.ayah_no, false);
                setTimeout(() => this.scrollToAyah(targetAyah.surah_no, targetAyah.ayah_no), 100);
            }
            this.ayahIdToScrollTo.set(null);
        } else if (data.length > 0) {
            const saved = this.quranService.getProgress(`juz:${juzNo}`);
            if (saved) {
                const idx = data.findIndex(a => a.surah_no === saved.surahNo && a.ayah_no === saved.ayahNo);
                if (idx > 0 && idx < data.length - 1) {
                    const matched = data[idx];
                    this.resumePrompt.set({
                        ...saved,
                        surahName: matched.surah_name
                    });
                }
            }
        }

        this.scheduleObservers(targetAyahNo !== null ? 450 : 120);
    }

    private scheduleObservers(delayMs: number): void {
        this.clearObservers();
        this.observerTimer = setTimeout(() => {
            this.setupReadingTracker();
            this.setupSurahObserver();
        }, delayMs);
    }

    private clearObservers(): void {
        if (this.observerTimer) {
            clearTimeout(this.observerTimer);
            this.observerTimer = null;
        }
        this.readingObserver?.disconnect();
        this.readingObserver = null;
        this.surahObserver?.disconnect();
        this.surahObserver = null;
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

                    const matched = this.ayahs().find(a => a.surah_no === surahNum && a.ayah_no === ayahNum);
                    this.surahNoParam.set(String(surahNum));
                    this.lastReadSurahNo.set(surahNum);
                    this.lastReadAyahNo.set(ayahNum);
                    this.selectedAyahKey.set(key);
                    this.selectedAyahLabel.set(matched ? `${matched.surah_name} : ${ayahNum}` : `Ayah ${ayahNum}`);
                    this.updateReadingProgress(surahNum, ayahNum);

                    if (!this.readAyahsSet.has(key)) {
                        this.readAyahsSet.add(key);
                        this.trackReading(surahNum, ayahNum);
                    }
                }
            },
            {
                root: null,
                rootMargin: '-96px 0px -15% 0px',
                threshold: 0.5
            }
        );

        const ayahElements = container.querySelectorAll<HTMLElement>('[data-ayah-key]');
        ayahElements.forEach(element => this.readingObserver!.observe(element));
    }

    private setupSurahObserver(): void {
        const groups = this.ayahsBySurah();
        const container = this.ayahContainer()?.nativeElement;
        if (!container || groups.length === 0) return;

        this.surahObserver?.disconnect();
        const toolbarHeight = 110;
        const headersAbove = new Set<number>();

        this.surahObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    const el = entry.target as HTMLElement;
                    const surahIndex = parseInt(el.getAttribute('data-surah-index') ?? '-1', 10);
                    if (surahIndex < 0) continue;

                    if (!entry.isIntersecting && entry.boundingClientRect.top < toolbarHeight) {
                        headersAbove.add(surahIndex);
                    } else {
                        headersAbove.delete(surahIndex);
                    }
                }

                if (headersAbove.size > 0) {
                    const maxIndex = Math.max(...headersAbove);
                    this.currentSurah.set(groups[maxIndex]);
                } else {
                    this.currentSurah.set(null);
                }
            },
            {
                root: null,
                rootMargin: `-${toolbarHeight}px 0px 0px 0px`,
                threshold: 0
            }
        );

        const headers = container.querySelectorAll<HTMLElement>('[data-surah-index]');
        headers.forEach(el => this.surahObserver!.observe(el));
    }

    private updateReadingProgress(surahNo: number, ayahNo: number, persist: boolean = true): void {
        const list = this.ayahs();
        if (list.length === 0) return;
        const index = list.findIndex(a => a.surah_no === surahNo && a.ayah_no === ayahNo);
        if (index < 0) return;

        const percent = Math.round(((index + 1) / list.length) * 100);
        this.progressPercent.set(percent);

        if (persist) {
            this.quranService.saveProgress(`juz:${this.currentJuzId()}`, {
                surahNo,
                ayahNo,
                percent,
                updatedAt: new Date().toISOString()
            });
        }
    }

    private trackReading(surahNo: number, ayahNo: number): void {
        const title = this.displayJuzNameEn();
        const nameAr = this.displayJuzNameAr();
        const link = `/quran/juz-ayah?juzNumber=${this.juzNumber()}&juzName=${encodeURIComponent(nameAr)}&juzName_en=${encodeURIComponent(title)}&surahNo=${surahNo}&ayahNo=${ayahNo}`;

        const readItem: ReadItem = {
            type: 'quran',
            title,
            subtitle: `Juz ${this.juzNumber()}`,
            positionLabel: `Surah ${surahNo} · Ayah ${ayahNo}`,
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
                top: Math.max(0, elementPosition - 145),
                behavior: 'smooth'
            });
        }
    }
}
