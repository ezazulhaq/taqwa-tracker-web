import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HadithChapters, HadithDetail, HadithSource } from './hadith.model';
import { ListHomeComponent } from '../../../shared/skeleton/list-home/list-home.component';
import { BookmarkService } from '../../../service/bookmark.service';
import { AuthService } from '../../../service/auth.service';
import { HadithService } from './hadith.service';
import { SearchComponent } from './search/search.component';
import { SortButtonComponent } from '../../../shared/sort-button/sort-button.component';
import { SacredResumeBannerComponent } from '../../../shared/sacred-resume-banner/sacred-resume-banner.component';

@Component({
  selector: 'app-hadith',
  imports: [
    RouterLink,
    ListHomeComponent,
    SearchComponent,
    SortButtonComponent,
    SacredResumeBannerComponent
  ],
  templateUrl: './hadith.component.html',
  styleUrl: './hadith.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class HadithComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly hadithService = inject(HadithService);
  private readonly bookmarkService = inject(BookmarkService);

  readonly chapterList = signal<HadithChapters[]>([]);
  readonly availableSources = signal<HadithSource[]>([]);
  readonly bookMarkDetails = signal<HadithDetail[]>([]);

  readonly isLoadingChapters = signal<boolean>(true);
  readonly hasError = signal<boolean>(false);
  readonly isAscending = signal<boolean>(true);
  readonly filterQuery = signal<string>('');
  readonly isSearchOpen = signal<boolean>(false);
  readonly searchSeedQuery = signal<string>('');
  readonly isBookmarksExpanded = signal<boolean>(false);

  readonly hadithSource = computed(() => this.hadithService.hadithSource());
  readonly isAuthenticated = computed(() => this.authService.isAuthenticated());

  readonly collectionTabs = computed<string[]>(() => {
    const active = this.hadithSource();
    const names = this.availableSources().map(s => s.name);
    if (active && !names.includes(active)) {
      return [active, ...names];
    }
    return names.length > 0 ? names : [active];
  });

  readonly quickPickChapters = computed<HadithChapters[]>(() => {
    return [...this.chapterList()]
      .sort((a, b) => a.chapter_no - b.chapter_no)
      .slice(0, 4);
  });

  readonly filteredChapters = computed<HadithChapters[]>(() => {
    const q = this.filterQuery().trim().toLowerCase();
    const filtered = this.chapterList().filter(ch => {
      if (!q) return true;
      return (
        String(ch.chapter_no).includes(q) ||
        ch.chapter_name.toLowerCase().includes(q)
      );
    });
    const asc = this.isAscending();
    return [...filtered].sort((a, b) => (asc ? a.chapter_no - b.chapter_no : b.chapter_no - a.chapter_no));
  });

  constructor() {
    effect(() => {
      const source = this.hadithSource();
      this.getChaptersFromSource(source);
      this.getBookmarkedHadiths(source);
    });
  }

  ngOnInit(): void {
    this.hadithService.findActiveHadithSources().subscribe({
      next: sources => this.availableSources.set(sources),
      error: () => {
        // Fallback gracefully to active source tab
      }
    });
  }

  selectSource(sourceName: string): void {
    if (this.hadithSource() === sourceName) return;
    this.filterQuery.set('');
    this.hadithService.hadithSource.set(sourceName);
  }

  onFilterInput(event: Event): void {
    this.filterQuery.set((event.target as HTMLInputElement).value);
  }

  clearFilter(): void {
    this.filterQuery.set('');
  }

  toggleSort(): void {
    this.isAscending.update(asc => !asc);
  }

  openSearch(seed?: string): void {
    this.searchSeedQuery.set((seed ?? this.filterQuery()).trim());
    this.isSearchOpen.set(true);
  }

  closeSearch(): void {
    this.isSearchOpen.set(false);
    this.searchSeedQuery.set('');
  }

  retryLoad(): void {
    this.getChaptersFromSource(this.hadithSource());
  }

  toggleBookmarksExpanded(): void {
    this.isBookmarksExpanded.update(expanded => !expanded);
  }

  removeBookmark(bookmark: HadithDetail): void {
    this.bookmarkService.removeHadithBookmark(bookmark);
    this.getBookmarkedHadiths(this.hadithSource());
  }

  private getChaptersFromSource(sourceName: string): void {
    this.isLoadingChapters.set(true);
    this.hasError.set(false);
    this.hadithService.getHadithChaptersFromSource(sourceName).subscribe({
      next: data => {
        this.chapterList.set(data);
        this.isLoadingChapters.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoadingChapters.set(false);
      }
    });
  }

  private getBookmarkedHadiths(sourceName: string): void {
    const hadithIds: string[] = this.bookmarkService.getBookmarkedHadiths();
    if (hadithIds.length === 0) {
      this.bookMarkDetails.set([]);
      return;
    }

    this.hadithService.getHadithDetailsByIds(hadithIds).subscribe({
      next: data => {
        const hadithDetails = data
          .filter(hadith => hadith.source_name === sourceName)
          .sort((a, b) => b.hadith_no - a.hadith_no);
        this.bookMarkDetails.set(hadithDetails);
      },
      error: () => {
        // Keep current bookmarks empty on network failure without blocking chapters
      }
    });
  }
}
