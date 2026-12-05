import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ListHomeComponent } from '../../../../shared/skeleton/list-home/list-home.component';
import { QuranService } from '../quran.service';
import { Surah } from '../quran.model';
import { SortButtonComponent } from '../../../../shared/sort-button/sort-button.component';
import { BookmarkListComponent } from '../../../../shared/bookmark-list/bookmark-list.component';

const FEATURED_SURAH_IDS = [1, 18, 36, 55, 67] as const;

@Component({
  selector: 'app-surah-list',
  imports: [
    TitleCasePipe,
    RouterLink,
    ListHomeComponent,
    SortButtonComponent,
    BookmarkListComponent
  ],
  templateUrl: './surah-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SurahListComponent implements OnInit {
  private readonly quranService = inject(QuranService);

  private readonly rawSurahs = signal<Surah[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly hasError = signal<boolean>(false);
  readonly isAscending = signal<boolean>(true);

  readonly filterQuery = computed(() => this.quranService.homeFilterQuery());
  readonly readingProgress = computed(() => this.quranService.readingProgress());

  readonly quickPicks = computed<Surah[]>(() => {
    const all = this.rawSurahs();
    if (all.length === 0) return [];
    return FEATURED_SURAH_IDS
      .map(id => all.find(s => s.surah_id === id))
      .filter((s): s is Surah => Boolean(s));
  });

  readonly filteredSurahs = computed<Surah[]>(() => {
    const q = this.filterQuery().trim().toLowerCase();
    const list = this.rawSurahs().filter(surah => {
      if (!q) return true;
      return (
        String(surah.surah_id).includes(q) ||
        surah.name_transliteration.toLowerCase().includes(q) ||
        surah.name_en.toLowerCase().includes(q) ||
        surah.name.includes(q)
      );
    });

    const asc = this.isAscending();
    return [...list].sort((a, b) => (asc ? a.surah_id - b.surah_id : b.surah_id - a.surah_id));
  });

  ngOnInit(): void {
    this.loadSurahs();
  }

  loadSurahs(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.quranService.getAllSurahs().subscribe({
      next: data => {
        this.rawSurahs.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  toggleSort(): void {
    this.isAscending.update(asc => !asc);
  }

  clearFilter(): void {
    this.quranService.homeFilterQuery.set('');
  }

  searchAyahsForFilter(): void {
    this.quranService.requestAyahSearch(this.filterQuery().trim());
  }

  getSurahProgress(surahId: number) {
    return this.readingProgress()[`surah:${surahId}`] ?? null;
  }
}
