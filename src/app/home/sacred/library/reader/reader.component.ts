import { ChangeDetectionStrategy, Component, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { PdfViewerComponent } from '../../../../shared/pdf-viewer/pdf-viewer.component';
import { TitleComponent } from '../../../../shared/title/title.component';
import { ReadStreakService } from '../../../../service/read-streak.service';
import { ReadItem } from '../../../streak-dashboard/streak-dashboard.model';

@Component({
  selector: 'app-reader',
  imports: [PdfViewerComponent, TitleComponent],
  templateUrl: './reader.component.html',
  styleUrl: './reader.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class ReaderComponent implements OnDestroy {

  pdfSrc!: string;
  storageKey!: string;
  initialPage = signal<number | undefined>(undefined);
  pdfTitle = signal<string>('Library Reader');
  categoryTitle = signal<string>('');

  private pdfName = '';
  private category = '';
  private currentPage = 1;
  private hasTrackedInitial = false;

  private readonly route = inject(ActivatedRoute);
  private readonly readStreakService = inject(ReadStreakService);

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.pdfName = params['pdfName'] ?? '';
      this.category = params['category'] ?? '';
      this.storageKey = params['storageKey'] ?? '';
      this.pdfTitle.set(this.formatTitle(this.pdfName) || 'Library Reader');
      this.categoryTitle.set(this.formatTitle(this.category));
      const pageParam = params['page'];
      if (pageParam) {
        this.initialPage.set(+pageParam);
        this.currentPage = +pageParam;
      }
      this.pdfSrc = `https://${environment.github.pdfUri}/${this.category}/${this.pdfName}`;

      // Track initial read (count=1) only once
      if (!this.hasTrackedInitial) {
        this.trackReading(1);
        this.hasTrackedInitial = true;
      }
    });
  }

  ngOnDestroy() {
    this.trackReading(0);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    if (this.hasTrackedInitial) {
      this.trackReading(0);
    }
  }

  private trackReading(count: number): void {
    if (!this.pdfName) return;

    const link = `/reader?pdfName=${encodeURIComponent(this.pdfName)}&category=${encodeURIComponent(this.category)}&storageKey=${encodeURIComponent(this.storageKey)}&page=${this.currentPage}`;

    let totalPage = 0;
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('islamic_library') : null;
      if (raw) {
        const items = JSON.parse(raw) as Array<{ storageKey?: string; totalPage?: number }>;
        totalPage = items.find(i => i.storageKey === this.storageKey)?.totalPage ?? 0;
      }
    } catch {
      totalPage = 0;
    }

    const progressPercent = totalPage > 0
      ? Math.max(0, Math.min(100, Math.round((this.currentPage / totalPage) * 100)))
      : undefined;

    const readItem: ReadItem = {
      type: 'library',
      title: this.formatTitle(this.pdfName),
      subtitle: this.formatTitle(this.category),
      positionLabel: totalPage > 0 ? `Page ${this.currentPage} of ${totalPage}` : `Page ${this.currentPage}`,
      progressPercent,
      link,
      timestamp: new Date().toISOString()
    };

    this.readStreakService.trackRead(count, readItem);
  }

  private formatTitle(value: string): string {
    return value
      .replace(/[-_]/g, ' ')
      .replace(/\.(pdf|PDF)$/i, '')
      .replace(/\b\w/g, char => char.toUpperCase());
  }
}
