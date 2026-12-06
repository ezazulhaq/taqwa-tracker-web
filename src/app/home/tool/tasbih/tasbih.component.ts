import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Tasbih } from '../../../model/tasbih.model';
import { TasbihService } from '../../../service/tasbih.service';
import { CustomDhikrModalComponent, CustomTasbihSubmitPayload } from './custom-dhikr-modal/custom-dhikr-modal.component';

@Component({
  selector: 'app-tasbih',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CustomDhikrModalComponent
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

  readonly targetPresets: readonly { label: string; value: number }[] = [
    { label: '33', value: 33 },
    { label: '99', value: 99 },
    { label: '100', value: 100 },
    { label: 'Unlimited', value: 0 }
  ];

  readonly tasbihs = this.tasbihService.tasbihList;
  readonly selectedTasbihId = signal<string>('1');
  readonly selectedTasbih = computed(() => {
    const list = this.tasbihs();
    return list.find(t => t.id === this.selectedTasbihId()) ?? list[0];
  });

  readonly isVibrationEnabled = signal<boolean>(true);
  readonly isCustomModalOpen = signal<boolean>(false);
  readonly editingTasbih = signal<Tasbih | null>(null);
  readonly tapFeedbackActive = signal<boolean>(false);

  readonly isUnlimitedMode = computed(() => {
    const current = this.selectedTasbih();
    return !!current && current.targetCount === 0;
  });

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

  // In unlimited mode, gently cycle the visual progress ring every 33 taps
  readonly visualRingDashoffset = computed(() => {
    const current = this.selectedTasbih();
    if (!current) return this.CIRCLE_CIRCUMFERENCE;
    if (current.targetCount > 0) return this.strokeDashoffset();
    if (current.count === 0) return this.CIRCLE_CIRCUMFERENCE;
    const mod = current.count % 33;
    const cyclePercent = mod === 0 ? 100 : (mod / 33) * 100;
    return this.CIRCLE_CIRCUMFERENCE - (this.CIRCLE_CIRCUMFERENCE * cyclePercent) / 100;
  });

  readonly roundsCompleted = computed(() => this.selectedTasbih()?.rounds ?? 0);
  readonly lifetimeCount = computed(() => {
    const current = this.selectedTasbih();
    return current?.totalCount ?? current?.count ?? 0;
  });

  readonly tasbihSelectControl = new FormControl<string>('1', { nonNullable: true });
  private feedbackTimeoutId: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.tasbihSelectControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(id => this.onTasbihSelect(id));

    this.destroyRef.onDestroy(() => {
      if (this.feedbackTimeoutId !== null) {
        clearTimeout(this.feedbackTimeoutId);
      }
    });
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
    this.persistSelectedId(id);
  }

  increment(): void {
    const current = this.selectedTasbih();
    if (!current || this.isCountingComplete()) return;

    this.tasbihService.incrementCount(current.id);
    this.triggerTapVisualFeedback();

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

  startNextRound(): void {
    const current = this.selectedTasbih();
    if (current) {
      this.tasbihService.resetCount(current.id);
      if (this.isVibrationEnabled()) {
        this.triggerVibration(20);
      }
    }
  }

  setTargetPreset(targetCount: number): void {
    const current = this.selectedTasbih();
    if (!current) return;
    this.tasbihService.setTargetCount(current.id, targetCount);
  }

  openAddCustomModal(): void {
    this.editingTasbih.set(null);
    this.isCustomModalOpen.set(true);
  }

  openEditCustomModal(tasbih: Tasbih): void {
    this.editingTasbih.set(tasbih);
    this.isCustomModalOpen.set(true);
  }

  closeCustomModal(): void {
    this.isCustomModalOpen.set(false);
    this.editingTasbih.set(null);
  }

  handleSaveCustomDhikr(payload: CustomTasbihSubmitPayload): void {
    if (payload.id) {
      const existing = this.tasbihService.getTasbihById(payload.id);
      if (existing) {
        this.tasbihService.updateTasbih({
          ...existing,
          name: payload.name,
          arabicText: payload.arabicText,
          translation: payload.translation,
          transliteration: existing.isCustom ? payload.name : existing.transliteration,
          targetCount: payload.targetCount
        });
      }
    } else {
      const created = this.tasbihService.addCustomTasbih({
        name: payload.name,
        arabicText: payload.arabicText,
        translation: payload.translation,
        transliteration: payload.name,
        targetCount: payload.targetCount
      });
      this.onTasbihSelect(created.id);
    }

    this.closeCustomModal();
  }

  handleDeleteCustomDhikr(id: string): void {
    const wasSelected = this.selectedTasbihId() === id;
    this.tasbihService.deleteTasbih(id);

    if (wasSelected) {
      const fallback = this.tasbihs()[0];
      if (fallback) {
        this.onTasbihSelect(fallback.id);
      }
    }

    this.closeCustomModal();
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

  private persistSelectedId(id: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(this.SELECTED_ID_STORAGE_KEY, id);
    } catch {
      // Ignore storage write failures
    }
  }

  private triggerTapVisualFeedback(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.tapFeedbackActive.set(true);
    if (this.feedbackTimeoutId !== null) {
      clearTimeout(this.feedbackTimeoutId);
    }
    this.feedbackTimeoutId = setTimeout(() => {
      this.tapFeedbackActive.set(false);
    }, 150);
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
