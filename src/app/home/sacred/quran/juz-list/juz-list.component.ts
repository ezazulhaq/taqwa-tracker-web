import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ListHomeComponent } from '../../../../shared/skeleton/list-home/list-home.component';
import { QuranService } from '../quran.service';
import { Juz } from '../quran.model';
import { BookmarkListComponent } from '../../../../shared/bookmark-list/bookmark-list.component';
import { SortButtonComponent } from '../../../../shared/sort-button/sort-button.component';

const FEATURED_JUZ_IDS = [1, 15, 29, 30] as const;

@Component({
  selector: 'app-juz-list',
  imports: [
    TitleCasePipe,
    RouterLink,
    ListHomeComponent,
    SortButtonComponent,
    BookmarkListComponent
  ],
  templateUrl: './juz-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class JuzListComponent implements OnInit {
  private readonly quranService = inject(QuranService);

  private readonly rawJuzList = signal<Juz[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly hasError = signal<boolean>(false);
  readonly isAscending = signal<boolean>(true);

  readonly filterQuery = computed(() => this.quranService.homeFilterQuery());
  readonly readingProgress = computed(() => this.quranService.readingProgress());

  readonly quickPicks = computed<Juz[]>(() => {
    const all = this.rawJuzList();
    if (all.length === 0) return [];
    return FEATURED_JUZ_IDS
      .map(id => all.find(j => j.juz_id === id))
      .filter((j): j is Juz => Boolean(j));
  });

  readonly juzList = computed<Juz[]>(() => {
    const q = this.filterQuery().trim().toLowerCase();
    const list = this.rawJuzList().filter(juz => {
      if (!q) return true;
      return (
        String(juz.juz_id).includes(q) ||
        `juz ${juz.juz_id}`.includes(q) ||
        juz.name_en.toLowerCase().includes(q) ||
        juz.name.includes(q)
      );
    });
    const asc = this.isAscending();
    return [...list].sort((a, b) => (asc ? a.juz_id - b.juz_id : b.juz_id - a.juz_id));
  });

  ngOnInit(): void {
    this.loadJuzList();
  }

  loadJuzList(): void {
    this.isLoading.set(true);
    this.hasError.set(false);
    this.quranService.getAllJuz().subscribe({
      next: data => {
        this.rawJuzList.set(data);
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

  getJuzProgress(juzId: number) {
    return this.readingProgress()[`juz:${juzId}`] ?? null;
  }
}
