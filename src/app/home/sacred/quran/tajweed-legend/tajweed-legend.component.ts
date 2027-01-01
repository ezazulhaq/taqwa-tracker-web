import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TAJWEED_LEGEND_ITEMS } from '../tajweed.service';

@Component({
    selector: 'app-tajweed-legend',
    template: `
        <div
            class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-2xl border border-stone-200/80 dark:border-slate-700/80 bg-stone-50/90 dark:bg-slate-800/70 px-3.5 py-2 text-xs text-stone-700 dark:text-stone-300"
            role="region"
            aria-label="Tajweed color key">
            @for (item of items; track item.ruleClass) {
            <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" [class]="item.swatchClass" aria-hidden="true"></span>
                <span>{{ item.label }}</span>
            </span>
            }
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'block'
    }
})
export class TajweedLegendComponent {
    readonly items = TAJWEED_LEGEND_ITEMS;
}
