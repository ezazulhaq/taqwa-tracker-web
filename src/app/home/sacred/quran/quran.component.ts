import { ChangeDetectionStrategy, Component, computed, effect, inject, OnDestroy, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { QuranService } from './quran.service';
import { SearchComponent } from './search/search.component';
import { SacredResumeBannerComponent } from '../../../shared/sacred-resume-banner/sacred-resume-banner.component';

@Component({
  selector: 'app-quran',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    SearchComponent,
    SacredResumeBannerComponent
  ],
  templateUrl: './quran.component.html',
  styleUrl: './quran.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class QuranComponent implements OnDestroy {
  private readonly quranService = inject(QuranService);

  readonly isSearchOpen = signal<boolean>(false);
  readonly searchSeedQuery = signal<string>('');
  readonly filterQuery = computed(() => this.quranService.homeFilterQuery());

  private lastHandledNonce = 0;

  constructor() {
    effect(() => {
      const req = this.quranService.searchOverlayRequest();
      if (req && req.nonce !== this.lastHandledNonce) {
        this.lastHandledNonce = req.nonce;
        this.searchSeedQuery.set(req.query);
        this.isSearchOpen.set(true);
      }
    });
  }

  ngOnDestroy(): void {
    this.quranService.homeFilterQuery.set('');
  }

  onFilterInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.quranService.homeFilterQuery.set(val);
  }

  clearFilter(): void {
    this.quranService.homeFilterQuery.set('');
  }

  openSearch(): void {
    this.searchSeedQuery.set(this.filterQuery().trim());
    this.isSearchOpen.set(true);
  }

  closeSearch(): void {
    this.isSearchOpen.set(false);
    this.searchSeedQuery.set('');
  }
}
