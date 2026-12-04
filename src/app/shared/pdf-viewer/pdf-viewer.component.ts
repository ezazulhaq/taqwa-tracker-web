import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  PLATFORM_ID,
  signal,
  viewChild
} from '@angular/core';
import { PDFDocumentProxy, PDFProgressData, PdfViewerComponent as Ng2PdfViewerComponent, PdfViewerModule } from 'ng2-pdf-viewer';
import { IslamicLibrary } from '../../model/islamic-library.model';

export type PdfReaderTheme = 'day' | 'sepia' | 'night';
export type PdfReaderLayout = 'scroll' | 'single';
type ActivePanel = 'jump' | 'display' | null;

@Component({
  selector: 'app-pdf-viewer',
  imports: [PdfViewerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown)': 'onDocumentKeyDown($event)',
    '(document:fullscreenchange)': 'onNativeFullscreenChange()'
  }
})
export class PdfViewerComponent implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  private readonly THEME_STORAGE_KEY = 'taqwa_pdf_reader_theme';
  private readonly LAYOUT_STORAGE_KEY = 'taqwa_pdf_reader_layout';

  pdfSrc = input.required<string>();
  storageKey = input.required<string>();
  initialPage = input<number | undefined>(undefined);
  bookTitle = input<string>('');

  pageChange = output<number>();

  readonly readerShell = viewChild<ElementRef<HTMLElement>>('readerShell');
  readonly toolbarRoot = viewChild<ElementRef<HTMLElement>>('toolbarRoot');
  readonly pdfViewerRef = viewChild<Ng2PdfViewerComponent>('pdfViewerRef');
  readonly jumpPageInput = viewChild<ElementRef<HTMLInputElement>>('jumpPageInput');

  readonly page = signal<number>(1);
  readonly totalPages = signal<number>(0);
  readonly isLoaded = signal<boolean>(false);
  readonly hasError = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly downloadPercent = signal<number>(0);

  readonly zoom = signal<number>(1);
  readonly zoomScale = signal<'page-width' | 'page-fit'>('page-width');
  readonly readingLayout = signal<PdfReaderLayout>(this.readStoredLayout());
  readonly readingTheme = signal<PdfReaderTheme>(this.readStoredTheme());
  readonly isFullscreen = signal<boolean>(false);

  readonly activePanel = signal<ActivePanel>(null);
  readonly pageInputDraft = signal<string>('1');
  readonly zoomPresets = [0.75, 1, 1.25, 1.5] as const;

  readonly isContinuousScroll = computed(() => this.readingLayout() === 'scroll');
  readonly isJumpOpen = computed(() => this.activePanel() === 'jump');
  readonly isDisplayOpen = computed(() => this.activePanel() === 'display');
  readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  readonly progressPercent = computed(() => {
    const total = this.totalPages();
    if (total <= 0) return 0;
    const clamped = Math.max(1, Math.min(total, this.page()));
    return Math.round((clamped / total) * 100);
  });

  readonly isFitWidthDefault = computed(
    () => this.zoomScale() === 'page-width' && Math.abs(this.zoom() - 1) < 0.01
  );

  constructor() {
    effect(() => {
      const currentPage = this.page();
      this.pageInputDraft.set(String(currentPage));
      this.updateIslamicLibraryStorage();
      this.pageChange.emit(currentPage);
    });

    effect(() => {
      const currentZoom = this.zoom();
      const currentScale = this.zoomScale();
      this.updateIslamicLibraryStorage(currentZoom, currentScale);
    });

    effect(() => {
      this.writeStorage(this.THEME_STORAGE_KEY, this.readingTheme());
    });

    effect(() => {
      this.writeStorage(this.LAYOUT_STORAGE_KEY, this.readingLayout());
    });

    this.destroyRef.onDestroy(() => {
      if (isPlatformBrowser(this.platformId) && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const overridePage = this.initialPage();
    const saved = this.getBookStorageEntry();

    if (overridePage && overridePage > 0) {
      this.page.set(overridePage);
    } else if (saved?.page && saved.page > 0) {
      this.page.set(saved.page);
    }

    if (saved?.zoom && saved.zoom >= 0.5 && saved.zoom <= 2.5) {
      this.zoom.set(saved.zoom);
    }
  }

  // ── Navigation & Page Jump ───────────────────────────────────
  nextPage(): void {
    const total = this.totalPages();
    if (total > 0 && this.page() < total) {
      this.page.update(v => v + 1);
    }
  }

  prevPage(): void {
    if (this.page() > 1) {
      this.page.update(v => v - 1);
    }
  }

  jumpBy(delta: number): void {
    const total = this.totalPages();
    if (total <= 0) return;
    const next = Math.max(1, Math.min(total, this.page() + delta));
    this.page.set(next);
  }

  goToPage(target: number): void {
    const total = this.totalPages();
    if (total <= 0) return;
    const clamped = Math.max(1, Math.min(total, Math.round(target)));
    this.page.set(clamped);
    this.activePanel.set(null);
  }

  onPdfPageChange(nextPage: number): void {
    if (typeof nextPage === 'number' && !Number.isNaN(nextPage) && nextPage >= 1) {
      this.page.set(nextPage);
    }
  }

  onPageInputDraft(event: Event): void {
    this.pageInputDraft.set((event.target as HTMLInputElement).value);
  }

  onPageSliderInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val) && val >= 1) {
      this.page.set(val);
    }
  }

  submitPageJump(event: Event): void {
    event.preventDefault();
    const parsed = parseInt(this.pageInputDraft(), 10);
    if (!Number.isNaN(parsed)) {
      this.goToPage(parsed);
    } else {
      this.pageInputDraft.set(String(this.page()));
    }
  }

  // ── Layout & Display Controls ────────────────────────────────
  setLayout(layout: PdfReaderLayout): void {
    if (this.readingLayout() === layout) return;
    this.readingLayout.set(layout);
    setTimeout(() => this.pdfViewerRef()?.updateSize(), 80);
  }

  setTheme(theme: PdfReaderTheme): void {
    this.readingTheme.set(theme);
  }

  zoomIn(): void {
    this.zoomScale.set('page-width');
    this.zoom.update(v => Math.min(2.5, Math.round((v + 0.15) * 100) / 100));
  }

  zoomOut(): void {
    this.zoomScale.set('page-width');
    this.zoom.update(v => Math.max(0.5, Math.round((v - 0.15) * 100) / 100));
  }

  applyZoomPreset(preset: number): void {
    this.zoomScale.set('page-width');
    this.zoom.set(preset);
    setTimeout(() => this.pdfViewerRef()?.updateSize(), 50);
  }

  fitToWidth(): void {
    this.zoomScale.set('page-width');
    this.zoom.set(1);
    setTimeout(() => this.pdfViewerRef()?.updateSize(), 50);
  }

  fitToPage(): void {
    this.zoomScale.set('page-fit');
    this.zoom.set(1);
    setTimeout(() => this.pdfViewerRef()?.updateSize(), 50);
  }

  toggleFullscreen(): void {
    const next = !this.isFullscreen();
    this.isFullscreen.set(next);
    this.activePanel.set(null);

    if (isPlatformBrowser(this.platformId)) {
      if (next) {
        const hostEl = this.readerShell()?.nativeElement;
        if (hostEl?.requestFullscreen) {
          hostEl.requestFullscreen().catch(() => {});
        }
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    setTimeout(() => this.pdfViewerRef()?.updateSize(), 100);
  }

  onNativeFullscreenChange(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!document.fullscreenElement && this.isFullscreen()) {
      this.isFullscreen.set(false);
      setTimeout(() => this.pdfViewerRef()?.updateSize(), 100);
    }
  }

  // ── Panels & Keyboard Shortcuts ──────────────────────────────
  togglePanel(panel: Exclude<ActivePanel, null>): void {
    const next = this.activePanel() === panel ? null : panel;
    this.activePanel.set(next);
    if (next === 'jump') {
      this.pageInputDraft.set(String(this.page()));
      setTimeout(() => this.jumpPageInput()?.nativeElement.select(), 25);
    }
  }

  closePanels(): void {
    this.activePanel.set(null);
  }

  onDocumentClick(event: Event): void {
    const root = this.toolbarRoot()?.nativeElement;
    if (root && !root.contains(event.target as Node)) {
      this.closePanels();
    }
  }

  onDocumentKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.activePanel() !== null) {
        this.closePanels();
        return;
      }
      if (this.isFullscreen()) {
        this.toggleFullscreen();
        return;
      }
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;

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

    if (this.activePanel() !== null) return;

    if (event.key === 'ArrowLeft') {
      if (this.page() > 1) {
        event.preventDefault();
        this.prevPage();
      }
    } else if (event.key === 'ArrowRight') {
      if (this.totalPages() > 0 && this.page() < this.totalPages()) {
        event.preventDefault();
        this.nextPage();
      }
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.zoomIn();
    } else if (event.key === '-') {
      event.preventDefault();
      this.zoomOut();
    } else if (event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      this.toggleFullscreen();
    }
  }

  // ── PDF Lifecycle Handlers ───────────────────────────────────
  afterLoadComplete(pdfData: PDFDocumentProxy): void {
    this.hasError.set(false);
    this.errorMessage.set('');
    this.totalPages.set(pdfData.numPages);

    const saved = this.getBookStorageEntry();
    const overridePage = this.initialPage();
    const desired = (overridePage && overridePage > 0) ? overridePage : (saved?.page ?? 1);
    const clampedPage = Math.max(1, Math.min(pdfData.numPages, desired));

    this.page.set(clampedPage);
    if (saved?.zoom && saved.zoom >= 0.5 && saved.zoom <= 2.5) {
      this.zoom.set(saved.zoom);
    }
    this.isLoaded.set(true);
    this.updateIslamicLibraryStorage();
  }

  onProgress(progressData: PDFProgressData): void {
    if (progressData.total > 0) {
      const pct = Math.min(100, Math.round((progressData.loaded / progressData.total) * 100));
      this.downloadPercent.set(pct);
    }
  }

  onError(event: unknown): void {
    console.error('Error loading PDF', event);
    this.hasError.set(true);
    this.isLoaded.set(false);
    this.errorMessage.set('Unable to load this PDF document right now. Please check your connection and try again.');
  }

  retryLoad(): void {
    this.hasError.set(false);
    this.errorMessage.set('');
    this.isLoaded.set(false);
    this.downloadPercent.set(0);
    // Force pdf-viewer reload via brief microtask toggle of source binding
    const current = this.pdfViewerRef();
    if (current) {
      current.clear();
    }
    // Re-trigger change detection cleanly
    this.zoom.update(z => z);
  }

  // ── Storage Helpers ──────────────────────────────────────────
  private getIslamicLibraryFromLocalStorage(): IslamicLibrary[] | null {
    try {
      if (!isPlatformBrowser(this.platformId)) return null;
      const libraryJson = localStorage.getItem('islamic_library');
      return libraryJson ? (JSON.parse(libraryJson) as IslamicLibrary[]) : null;
    } catch {
      return null;
    }
  }

  private getBookStorageEntry(): IslamicLibrary | null {
    const list = this.getIslamicLibraryFromLocalStorage();
    const key = this.storageKey();
    if (!list || !key) return null;
    return list.find(item => item.storageKey === key) ?? null;
  }

  private updateIslamicLibraryStorage(zoomVal?: number, _scale?: 'page-width' | 'page-fit'): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const key = this.storageKey();
    if (!key) return;

    const list = this.getIslamicLibraryFromLocalStorage();
    if (!list) return;

    const nextZoom = zoomVal ?? this.zoom();
    const updated = list.map(item => {
      if (item.storageKey === key) {
        return {
          ...item,
          page: this.page(),
          totalPage: this.totalPages() || item.totalPage,
          zoom: nextZoom
        };
      }
      return item;
    });

    this.writeStorage('islamic_library', JSON.stringify(updated));
  }

  private readStoredTheme(): PdfReaderTheme {
    const val = this.readStorage(this.THEME_STORAGE_KEY);
    if (val === 'day' || val === 'sepia' || val === 'night') return val;
    return 'day';
  }

  private readStoredLayout(): PdfReaderLayout {
    const val = this.readStorage(this.LAYOUT_STORAGE_KEY);
    if (val === 'scroll' || val === 'single') return val;
    return 'scroll';
  }

  private readStorage(key: string): string | null {
    try {
      return isPlatformBrowser(this.platformId) ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem(key, value);
      }
    } catch {
      // Ignore quota/storage errors
    }
  }
}
