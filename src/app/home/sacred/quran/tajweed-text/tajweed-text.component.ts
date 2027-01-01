import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TajweedService } from '../tajweed.service';

@Component({
    selector: 'app-tajweed-text',
    template: `@for (seg of segments(); track $index) {@if (seg.ruleClass) {<span [class]="seg.ruleClass">{{ seg.text }}</span>} @else {{{ seg.text }}}}`,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'inline'
    }
})
export class TajweedTextComponent {
    private readonly tajweedService = inject(TajweedService);

    readonly text = input.required<string>();
    readonly taggedText = input<string | undefined>(undefined);
    readonly enabled = input<boolean>(true);

    readonly segments = computed(() =>
        this.tajweedService.getSegments(this.text(), this.taggedText(), this.enabled())
    );
}
