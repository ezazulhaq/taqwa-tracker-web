import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IslamicLibrary } from '../../../model/islamic-library.model';
import { ReplaceUnderlinePipe } from '../../../pipes/replace-underline.pipe';
import { LibraryService } from './library.service';
import { SacredResumeBannerComponent } from '../../../shared/sacred-resume-banner/sacred-resume-banner.component';

interface CategoryTab {
  key: string;
  count: number;
}

export interface LibraryBookView extends IslamicLibrary {
  currentPage: number;
  totalPageCount: number;
  progressPercent: number | null;
  isStarted: boolean;
}

@Component({
  selector: 'app-library',
  imports: [
    TitleCasePipe,
    ReplaceUnderlinePipe,
    RouterLink,
    SacredResumeBannerComponent
  ],
  templateUrl: './library.component.html',
  styleUrl: './library.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class LibraryComponent implements OnInit {
  private readonly libraryService = inject(LibraryService);

  readonly islamicLibrary = signal<IslamicLibrary[]>([]);
  readonly localProgressMap = signal<Map<string, { page: number; totalPage: number }>>(new Map());
  readonly isLoading = signal<boolean>(true);
  readonly hasError = signal<boolean>(false);

  readonly selectedCategory = signal<string>('all');
  readonly filterQuery = signal<string>('');
  readonly onlyInProgress = signal<boolean>(false);

  readonly enrichedBooks = computed<LibraryBookView[]>(() => {
    const progressMap = this.localProgressMap();
    return this.islamicLibrary().map(book => {
      const saved = book.storageKey ? progressMap.get(book.storageKey) : undefined;
      const currentPage = saved?.page || book.page || 1;
      const totalPageCount = saved?.totalPage || book.totalPage || 0;
      const progressPercent =
        totalPageCount > 0 && currentPage > 0
          ? Math.max(0, Math.min(100, Math.round((currentPage / totalPageCount) * 100)))
          : null;
      const isStarted = currentPage > 1 || (progressPercent !== null && progressPercent > 0);

      return {
        ...book,
        page: currentPage,
        currentPage,
        totalPageCount,
        progressPercent,
        isStarted
      };
    });
  });

  readonly categoryTabs = computed<CategoryTab[]>(() => {
    const counts = new Map<string, number>();
    for (const book of this.enrichedBooks()) {
      counts.set(book.category, (counts.get(book.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([key, count]) => ({ key, count }));
  });

  readonly startedBooksCount = computed(
    () => this.enrichedBooks().filter(book => book.isStarted).length
  );

  readonly quickPickBooks = computed<LibraryBookView[]>(() => {
    const books = this.enrichedBooks();
    if (books.length === 0) return [];

    const started = books.filter(b => b.isStarted);
    if (started.length > 0) {
      return started.slice(0, 4);
    }

    // Curate 1 starter book per category (up to 4) when none have been started yet
    const picks: LibraryBookView[] = [];
    const seenCategories = new Set<string>();
    for (const book of books) {
      if (!seenCategories.has(book.category)) {
        seenCategories.add(book.category);
        picks.push(book);
        if (picks.length >= 4) break;
      }
    }
    return picks;
  });

  readonly filteredBooks = computed<LibraryBookView[]>(() => {
    const category = this.selectedCategory();
    const q = this.filterQuery().trim().toLowerCase();
    const inProgressOnly = this.onlyInProgress();

    return this.enrichedBooks().filter(book => {
      if (category !== 'all' && book.category !== category) {
        return false;
      }
      if (inProgressOnly && !book.isStarted) {
        return false;
      }
      if (!q) return true;

      const cleanCategory = book.category.replace(/_/g, ' ').toLowerCase();
      return (
        book.name.toLowerCase().includes(q) ||
        cleanCategory.includes(q)
      );
    });
  });

  readonly isDefaultBrowseView = computed(
    () => this.selectedCategory() === 'all' && !this.filterQuery().trim() && !this.onlyInProgress()
  );

  ngOnInit(): void {
    this.refreshLocalProgress();
    this.loadLibrary();
  }

  loadLibrary(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.libraryService.getIslamicLibrary().subscribe({
      next: data => {
        this.refreshLocalProgress();
        this.islamicLibrary.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  onFilterInput(event: Event): void {
    this.filterQuery.set((event.target as HTMLInputElement).value);
  }

  clearFilter(): void {
    this.filterQuery.set('');
  }

  toggleInProgressFilter(): void {
    this.onlyInProgress.update(v => !v);
  }

  resetAllFilters(): void {
    this.selectedCategory.set('all');
    this.filterQuery.set('');
    this.onlyInProgress.set(false);
  }

  private refreshLocalProgress(): void {
    const map = new Map<string, { page: number; totalPage: number }>();
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('islamic_library') : null;
      if (raw) {
        const list = JSON.parse(raw) as Array<{ storageKey?: string; page?: number; totalPage?: number }>;
        for (const item of list) {
          if (item.storageKey) {
            map.set(item.storageKey, {
              page: item.page ?? 1,
              totalPage: item.totalPage ?? 0
            });
          }
        }
      }
    } catch {
      // Ignore storage parsing errors
    }
    this.localProgressMap.set(map);
  }
}
