import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface CompletionTarget {
    title: string;
    subtitle?: string;
}

@Component({
    selector: 'app-reader-completion',
    imports: [RouterLink],
    templateUrl: './reader-completion.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReaderCompletionComponent {
    kind = input.required<'surah' | 'juz'>();
    currentLabel = input.required<string>();
    currentLabelAr = input<string>('');
    totalAyahs = input<number>(0);
    prevTarget = input<CompletionTarget | null>(null);
    nextTarget = input<CompletionTarget | null>(null);
    currentStreak = input<number>(0);
    itemsToday = input<number>(0);
    indexRoute = input.required<string>();

    goPrev = output<void>();
    goNext = output<void>();
    restartFirst = output<void>();
}
