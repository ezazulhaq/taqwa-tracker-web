import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TasbihService } from '../../../service/tasbih.service';
import { TitleComponent } from '../../../shared/title/title.component';

@Component({
  selector: 'app-tasbih',
  imports: [
    ReactiveFormsModule,
    TitleComponent
  ],
  templateUrl: './tasbih.component.html',
  styleUrl: './tasbih.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class TasbihComponent implements OnInit {

  private readonly VIBRATION_STORAGE_KEY = 'tasbih_vibration';
  private readonly SELECTED_ID_STORAGE_KEY = 'tasbih_selected_id';
  private readonly CIRCLE_CIRCUMFERENCE = 263.89;

  private readonly tasbihService = inject(TasbihService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly tasbihs = this.tasbihService.tasbihList;
  readonly selectedTasbihId = signal<string>('1');
  readonly selectedTasbih = computed(() => {
    const list = this.tasbihs();
    return list.find(t => t.id === this.selectedTasbihId()) ?? list[0];
  });
  readonly isVibrationEnabled = signal<boolean>(true);
  readonly isCountingComplete = computed(() => {
    const current = this.selectedTasbih();
    return !!current && current.targetCount > 0 && current.count >= current.targetCount;
  });
  readonly completionPercentage = computed(() => {
    const current = this.selectedTasbih();
    if (!current || current.targetCount <= 0) return 0;
    return Math.min(100, Math.max(0, (current.count / current.targetCount) * 100));
  });
  readonly strokeDashoffset = computed(() =>
    this.CIRCLE_CIRCUMFERENCE - (this.CIRCLE_CIRCUMFERENCE * this.completionPercentage()) / 100
  );

  readonly tasbihSelectControl = new FormControl<string>('1', { nonNullable: true });

  constructor() {
    this.tasbihSelectControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(id => this.onTasbihSelect(id));
  }

  ngOnInit(): void {
    const list = this.tasbihs();
    let initialId = list[0]?.id ?? '1';

    if (isPlatformBrowser(this.platformId)) {
      try {
        const vibrationPref = localStorage.getItem(this.VIBRATION_STORAGE_KEY);
        if (vibrationPref !== null) {
          const parsed: unknown = JSON.parse(vibrationPref);
          if (typeof parsed === 'boolean') {
            this.isVibrationEnabled.set(parsed);
          }
        }
      } catch {
        this.isVibrationEnabled.set(true);
      }

      try {
        const savedId = localStorage.getItem(this.SELECTED_ID_STORAGE_KEY);
        if (savedId && list.some(t => t.id === savedId)) {
          initialId = savedId;
        }
      } catch {
        // Ignore storage read failures
      }
    }

    this.selectedTasbihId.set(initialId);
    this.tasbihSelectControl.setValue(initialId, { emitEvent: false });
  }

  redirectToHome(): void {
    this.router.navigate(['/home']);
  }

  onTasbihSelect(id: string): void {
    if (!id) return;
    this.selectedTasbihId.set(id);
    if (this.tasbihSelectControl.value !== id) {
      this.tasbihSelectControl.setValue(id, { emitEvent: false });
    }
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(this.SELECTED_ID_STORAGE_KEY, id);
      } catch {
        // Ignore storage write failures
      }
    }
  }

  increment(): void {
    const current = this.selectedTasbih();
    if (!current || this.isCountingComplete()) return;

    this.tasbihService.incrementCount(current.id);

    const updated = this.selectedTasbih();
    if (this.isVibrationEnabled()) {
      if (updated && updated.targetCount > 0 && updated.count >= updated.targetCount) {
        this.triggerVibration([100, 50, 100]);
      } else {
        this.triggerVibration(20);
      }
    }
  }

  resetCounter(): void {
    const current = this.selectedTasbih();
    if (current) {
      this.tasbihService.resetCount(current.id);
    }
  }

  toggleVibration(): void {
    const nextValue = !this.isVibrationEnabled();
    this.isVibrationEnabled.set(nextValue);

    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(this.VIBRATION_STORAGE_KEY, JSON.stringify(nextValue));
      } catch {
        // Ignore storage write failures
      }
    }

    if (nextValue) {
      this.triggerVibration(20);
    }
  }

  getCompletionPercentage(): number {
    return this.completionPercentage();
  }

  private triggerVibration(pattern: number | number[]): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration API errors on unsupported browsers
    }
  }

}
