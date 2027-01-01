import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    input,
    output,
    signal,
    viewChild
} from '@angular/core';
import { Ayah, Juz, Surah, Translator } from '../quran.model';

type ActivePanel = 'switcher' | 'ayah' | 'settings' | null;

@Component({
    selector: 'app-reader-toolbar',
    imports: [],
    templateUrl: './reader-toolbar.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'sticky top-0 z-30 block w-full mb-4 px-3 sm:px-4 pt-1.5',
        '(document:click)': 'onDocumentClick($event)',
        '(document:keydown.escape)': 'closeAllPanels()'
    }
})
export class ReaderToolbarComponent {
    modeContext = input.required<'surah' | 'juz'>();
    currentId = input.required<number>();
    currentTitle = input<string>('');
    currentSubtitle = input<string>('');
    surahs = input<Surah[]>([]);
    juzList = input<Juz[]>([]);
    ayahs = input<Ayah[]>([]);
    isTranslationVisible = input.required<boolean>();
    selectedAyahLabel = input<string>('');
    selectedAyahKey = input<string>('');
    progressPercent = input<number>(0);
    currentAyahNo = input<number | null>(null);
    translators = input<Translator[]>([]);
    selectedTranslator = input<string>('ahmedraza');
    fontSize = input<number>(36);
    tajweedEnabled = input<boolean>(true);
    canGoPrev = input<boolean>(false);
    canGoNext = input<boolean>(false);
    activeSurahLabel = input<{ ar: string; en: string } | null>(null);

    modeChange = output<boolean>();
    selectSurah = output<Surah>();
    selectJuz = output<Juz>();
    selectAyah = output<Ayah>();
    prevSection = output<void>();
    nextSection = output<void>();
    translatorChange = output<string>();
    fontIncrease = output<void>();
    fontDecrease = output<void>();
    tajweedToggle = output<boolean>();
    overlayStateChange = output<boolean>();

    readonly toolbarRoot = viewChild<ElementRef<HTMLElement>>('toolbarRoot');
    readonly switcherInput = viewChild<ElementRef<HTMLInputElement>>('switcherInput');
    readonly ayahSearchInput = viewChild<ElementRef<HTMLInputElement>>('ayahSearchInput');

    activePanel = signal<ActivePanel>(null);
    switcherQuery = signal<string>('');
    ayahQuery = signal<string>('');

    isSwitcherOpen = computed(() => this.activePanel() === 'switcher');
    isAyahMenuOpen = computed(() => this.activePanel() === 'ayah');
    isSettingsOpen = computed(() => this.activePanel() === 'settings');

    clampedProgress = computed(() => {
        const value = Math.round(this.progressPercent());
        return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
    });

    switcherDisplayTitle = computed(() => {
        const id = this.currentId();
        const title = this.currentTitle().trim();
        if (this.modeContext() === 'surah') {
            return title ? `${id}. ${title}` : `Surah ${id || ''}`.trim();
        }
        return title ? `Juz ${id} · ${title}` : `Juz ${id || ''}`.trim();
    });

    ayahTriggerLabel = computed(() => {
        if (this.selectedAyahLabel()) {
            return this.selectedAyahLabel();
        }
        const current = this.currentAyahNo();
        if (current) {
            return `Ayah ${current}`;
        }
        return 'Ayah';
    });

    filteredSurahs = computed(() => {
        const q = this.switcherQuery().trim().toLowerCase();
        const list = this.surahs();
        if (!q) return list;
        return list.filter(s =>
            String(s.surah_id).includes(q) ||
            s.name_transliteration.toLowerCase().includes(q) ||
            s.name_en.toLowerCase().includes(q) ||
            s.name.includes(q)
        );
    });

    filteredJuzList = computed(() => {
        const q = this.switcherQuery().trim().toLowerCase();
        const list = this.juzList();
        if (!q) return list;
        return list.filter(j =>
            String(j.juz_id).includes(q) ||
            j.name_en.toLowerCase().includes(q) ||
            j.name.includes(q)
        );
    });

    filteredAyahs = computed(() => {
        const q = this.ayahQuery().trim().toLowerCase();
        const list = this.ayahs();
        if (!q) return list;
        return list.filter(a =>
            String(a.ayah_no).includes(q) ||
            a.surah_name.toLowerCase().includes(q) ||
            `${a.surah_no}:${a.ayah_no}`.includes(q)
        );
    });

    constructor() {
        effect(() => {
            this.overlayStateChange.emit(this.activePanel() !== null);
        });
    }

    onSetMode(translationVisible: boolean): void {
        if (this.isTranslationVisible() !== translationVisible) {
            this.modeChange.emit(translationVisible);
        }
    }

    togglePanel(panel: Exclude<ActivePanel, null>): void {
        const next = this.activePanel() === panel ? null : panel;
        this.activePanel.set(next);

        if (next === 'switcher') {
            this.switcherQuery.set('');
            setTimeout(() => this.switcherInput()?.nativeElement.focus(), 20);
        } else if (next === 'ayah') {
            this.ayahQuery.set('');
            setTimeout(() => this.ayahSearchInput()?.nativeElement.focus(), 20);
        }
    }

    closeAllPanels(): void {
        if (this.activePanel() !== null) {
            this.activePanel.set(null);
        }
    }

    onDocumentClick(event: Event): void {
        const root = this.toolbarRoot()?.nativeElement;
        if (root && !root.contains(event.target as Node)) {
            this.closeAllPanels();
        }
    }

    onPickSurah(surah: Surah): void {
        this.closeAllPanels();
        this.selectSurah.emit(surah);
    }

    onPickJuz(juz: Juz): void {
        this.closeAllPanels();
        this.selectJuz.emit(juz);
    }

    onPickAyah(ayah: Ayah): void {
        this.closeAllPanels();
        this.selectAyah.emit(ayah);
    }

    onPrevClick(): void {
        if (!this.canGoPrev()) return;
        this.closeAllPanels();
        this.prevSection.emit();
    }

    onNextClick(): void {
        if (!this.canGoNext()) return;
        this.closeAllPanels();
        this.nextSection.emit();
    }

    onTranslatorSelect(event: Event): void {
        const value = (event.target as HTMLSelectElement).value;
        if (value) {
            this.translatorChange.emit(value);
        }
    }
}
