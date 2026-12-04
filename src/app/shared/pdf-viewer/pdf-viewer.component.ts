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
  readonly viewerPage = signal<number>(1);
  readonly totalPages = signal<number>(0);
  readonly isLoaded = signal<boolean>(false);
  readonly isPagesReady = signal<boolean>(false);
  readonly hasError = signal<boolean>(false);
  readonly errorMessage = signal<string>('');
  readonly downloadPercent = signal<number>(0);

  private pendingRestorePage: number | null = null;
  private restoreTimerId: ReturnType<typeof setTimeout> | null = null;
  private lastTrackedSrc: string | null = null;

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
      const currentSrc = this.pdfSrc();
      if (this.lastTrackedSrc !== null && this.lastTrackedSrc !== currentSrc) {
        this.clearRestoreTimer();
        this.isLoaded.set(false);
        this.isPagesReady.set(false);
        this.hasError.set(false);
        this.errorMessage.set('');
        this.downloadPercent.set(0);
        const desired = this.resolveDesiredPage();
        this.pendingRestorePage = desired;
        this.page.set(desired);
        this.viewerPage.set(desired);
      }
      this.lastTrackedSrc = currentSrc;
    });

    effect(() => {
      const currentPage = this.page();
      this.pageInputDraft.set(String(currentPage));
      if (this.isLoaded()) {
        this.updateIslamicLibraryStorage();
      }
      this.pageChange.emit(currentPage);
    });

    effect(() => {
      const currentZoom = this.zoom();
      const currentScale = this.zoomScale();
      if (this.isLoaded()) {
        this.updateIslamicLibraryStorage(currentZoom, currentScale);
      }
    });

    effect(() => {
      this.writeStorage(this.THEME_STORAGE_KEY, this.readingTheme());
    });

    effect(() => {
      this.writeStorage(this.LAYOUT_STORAGE_KEY, this.readingLayout());
    });

    this.destroyRef.onDestroy(() => {
      this.clearRestoreTimer();
      if (isPlatformBrowser(this.platformId) && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const desiredPage = this.resolveDesiredPage();
    this.pendingRestorePage = desiredPage;
    this.page.set(desiredPage);
    this.viewerPage.set(desiredPage);

    const saved = this.getBookStorageEntry();
    if (saved?.zoom && saved.zoom >= 0.5 && saved.zoom <= 2.5) {
      this.zoom.set(saved.zoom);
    }
  }

  // ── Navigation & Page Jump ───────────────────────────────────
  nextPage(): void {
    const total = this.totalPages();
    if (total > 0 && this.page() < total) {
      this.navigateToPage(this.page() + 1);
    }
  }

  prevPage(): void {
    if (this.page() > 1) {
      this.navigateToPage(this.page() - 1);
    }
  }

  jumpBy(delta: number): void {
    this.navigateToPage(this.page() + delta);
  }

  goToPage(target: number): void {
    this.navigateToPage(target);
    this.activePanel.set(null);
  }

  onPdfPageChange(nextPage: number): void {
    if (!this.isPagesReady()) return;
    if (typeof nextPage === 'number' && !Number.isNaN(nextPage) && nextPage >= 1) {
      const total = this.totalPages();
      const clamped = total > 0 ? Math.min(total, nextPage) : nextPage;
      this.page.set(clamped);
      this.viewerPage.set(clamped);
    }
  }

  onPageInputDraft(event: Event): void {
    this.pageInputDraft.set((event.target as HTMLInputElement).value);
  }

  onPageSliderInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val) && val >= 1) {
      this.navigateToPage(val);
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
    this.clearRestoreTimer();
    const current = this.page();
    this.pendingRestorePage = current;
    this.isPagesReady.set(false);
    this.viewerPage.set(current);
    this.readingLayout.set(layout);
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
    setTimeout(() => this.safeUpdateSize(), 50);
  }

  fitToWidth(): void {
    this.zoomScale.set('page-width');
    this.zoom.set(1);
    setTimeout(() => this.safeUpdateSize(), 50);
  }

  fitToPage(): void {
    this.zoomScale.set('page-fit');
    this.zoom.set(1);
    setTimeout(() => this.safeUpdateSize(), 50);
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

    setTimeout(() => this.safeUpdateSize(), 100);
  }

  onNativeFullscreenChange(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!document.fullscreenElement && this.isFullscreen()) {
      this.isFullscreen.set(false);
      setTimeout(() => this.safeUpdateSize(), 100);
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
    this.clearRestoreTimer();
    this.hasError.set(false);
    this.errorMessage.set('');
    this.isPagesReady.set(false);
    this.totalPages.set(pdfData.numPages);

    const saved = this.getBookStorageEntry();
    const overridePage = this.initialPage();
    const desired = (overridePage && overridePage > 0) ? overridePage : (saved?.page ?? 1);
    const clampedPage = Math.max(1, Math.min(pdfData.numPages, desired));

    this.pendingRestorePage = clampedPage;
    this.page.set(clampedPage);

    const viewer = this.pdfViewerRef()?.pdfViewer as { _currentPageNumber?: number } | undefined;
    if (viewer) {
      viewer._currentPageNumber = clampedPage;
    }

    if (saved?.zoom && saved.zoom >= 0.5 && saved.zoom <= 2.5) {
      this.zoom.set(saved.zoom);
    }
    this.isLoaded.set(true);
    this.updateIslamicLibraryStorage();
  }

  onPagesInitialized(): void {
    this.clearRestoreTimer();
    const total = this.totalPages();
    const desired = this.pendingRestorePage ?? this.page();
    const targetPage = total > 0 ? Math.max(1, Math.min(total, desired)) : desired;

    const viewer = this.pdfViewerRef()?.pdfViewer as
      | {
          _pages?: unknown[];
          currentPageNumber?: number;
          scrollPageIntoView?: (opts: { pageNumber: number; ignoreDestinationZoom?: boolean }) => void;
        }
      | undefined;

    if (viewer?._pages?.length && targetPage >= 1 && targetPage <= viewer._pages.length) {
      if (viewer.currentPageNumber !== targetPage && viewer.scrollPageIntoView) {
        viewer.scrollPageIntoView({ pageNumber: targetPage, ignoreDestinationZoom: true });
      }
      this.viewerPage.set(targetPage);
    }

    // Allow ng2-pdf-viewer's updateSize() and 100ms pagechanging debounce to settle
    // before unlocking scroll-driven pageChange emissions.
    this.restoreTimerId = setTimeout(() => {
      this.pendingRestorePage = null;
      this.isPagesReady.set(true);
      this.restoreTimerId = null;
    }, 150);
  }

  onProgress(progressData: PDFProgressData): void {
    if (progressData.total > 0) {
      const pct = Math.min(100, Math.round((progressData.loaded / progressData.total) * 100));
      this.downloadPercent.set(pct);
    }
  }

  onError(event: unknown): void {
    console.error('Error loading PDF', event);
    this.clearRestoreTimer();
    this.hasError.set(true);
    this.isLoaded.set(false);
    this.isPagesReady.set(false);
    this.errorMessage.set('Unable to load this PDF document right now. Please check your connection and try again.');
  }

  retryLoad(): void {
    this.clearRestoreTimer();
    this.hasError.set(false);
    this.errorMessage.set('');
    this.isLoaded.set(false);
    this.isPagesReady.set(false);
    this.downloadPercent.set(0);
    const desired = this.resolveDesiredPage();
    this.pendingRestorePage = desired;
    this.page.set(desired);
    this.viewerPage.set(desired);
  }

  // ── Internal Navigation & Storage Helpers ────────────────────
  private navigateToPage(target: number): void {
    const total = this.totalPages();
    if (!this.isLoaded() || total <= 0) return;
    const clamped = Math.max(1, Math.min(total, Math.round(target)));
    this.clearRestoreTimer();
    this.pendingRestorePage = null;
    this.isPagesReady.set(true);
    this.page.set(clamped);
    this.viewerPage.set(clamped);
  }

  private safeUpdateSize(): void {
    if (!this.isLoaded() || !this.isPagesReady()) return;
    const cmp = this.pdfViewerRef() as unknown as
      | { _pdf?: unknown; pdfViewer?: { _pages?: unknown[] }; updateSize?: () => void }
      | undefined;
    if (cmp?._pdf && cmp.pdfViewer?._pages?.length && cmp.updateSize) {
      cmp.updateSize();
    }
  }

  private clearRestoreTimer(): void {
    if (this.restoreTimerId !== null) {
      clearTimeout(this.restoreTimerId);
      this.restoreTimerId = null;
    }
  }

  private resolveDesiredPage(): number {
    const overridePage = this.initialPage();
    if (overridePage && overridePage > 0) return overridePage;
    const saved = this.getBookStorageEntry();
    return saved?.page && saved.page > 0 ? saved.page : 1;
  }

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
