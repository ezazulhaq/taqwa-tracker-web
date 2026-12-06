import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Tasbih } from '../../../../model/tasbih.model';

export interface CustomTasbihSubmitPayload {
  id?: string;
  name: string;
  arabicText?: string;
  translation?: string;
  targetCount: number;
}

type TargetPresetMode = '33' | '99' | '100' | 'unlimited' | 'custom';

function nonBlankValidator(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length > 0 ? null : { required: true };
}

@Component({
  selector: 'app-custom-dhikr-modal',
  imports: [ReactiveFormsModule],
  templateUrl: './custom-dhikr-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()'
  }
})
export class CustomDhikrModalComponent {
  readonly initialTasbih = input<Tasbih | null>(null);

  readonly save = output<CustomTasbihSubmitPayload>();
  readonly close = output<void>();
  readonly deleteDhikr = output<string>();

  readonly presetMode = signal<TargetPresetMode>('33');
  readonly confirmDeletePending = signal<boolean>(false);
  readonly submitAttempted = signal<boolean>(false);

  readonly form = new FormGroup({
    name: new FormControl<string>('', {
      nonNullable: true,
      validators: [nonBlankValidator, Validators.maxLength(60)]
    }),
    arabicText: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(160)]
    }),
    translation: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(160)]
    }),
    customTarget: new FormControl<number>(33, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(100000)]
    })
  });

  constructor() {
    effect(() => {
      const existing = this.initialTasbih();
      this.submitAttempted.set(false);
      this.confirmDeletePending.set(false);

      if (!existing) {
        this.form.reset({
          name: '',
          arabicText: '',
          translation: '',
          customTarget: 33
        });
        this.presetMode.set('33');
        return;
      }

      this.form.reset({
        name: existing.name,
        arabicText: existing.arabicText ?? '',
        translation: existing.translation ?? '',
        customTarget: existing.targetCount > 0 ? existing.targetCount : 33
      });

      if (existing.targetCount === 0) {
        this.presetMode.set('unlimited');
      } else if (existing.targetCount === 33) {
        this.presetMode.set('33');
      } else if (existing.targetCount === 99) {
        this.presetMode.set('99');
      } else if (existing.targetCount === 100) {
        this.presetMode.set('100');
      } else {
        this.presetMode.set('custom');
      }
    });
  }

  get isEditMode(): boolean {
    return this.initialTasbih() !== null;
  }

  get canDelete(): boolean {
    return Boolean(this.initialTasbih()?.isCustom);
  }

  onEscape(): void {
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }

  selectPreset(mode: TargetPresetMode): void {
    this.presetMode.set(mode);
    if (mode === '33' || mode === '99' || mode === '100') {
      this.form.controls.customTarget.setValue(Number(mode));
    }
  }

  requestDelete(): void {
    const targetId = this.initialTasbih()?.id;
    if (!targetId || !this.canDelete) return;

    if (!this.confirmDeletePending()) {
      this.confirmDeletePending.set(true);
      return;
    }

    this.deleteDhikr.emit(targetId);
  }

  cancelDelete(): void {
    this.confirmDeletePending.set(false);
  }

  onSubmit(): void {
    this.submitAttempted.set(true);
    const mode = this.presetMode();

    const nameControl = this.form.controls.name;
    if (nameControl.invalid) {
      nameControl.markAsTouched();
      return;
    }

    let resolvedTarget = 33;
    if (mode === 'unlimited') {
      resolvedTarget = 0;
    } else if (mode === '33' || mode === '99' || mode === '100') {
      resolvedTarget = Number(mode);
    } else {
      const customControl = this.form.controls.customTarget;
      const numeric = Math.floor(Number(customControl.value));
      if (!Number.isFinite(numeric) || numeric < 1 || numeric > 100000) {
        customControl.markAsTouched();
        return;
      }
      resolvedTarget = numeric;
    }

    const trimmedArabic = this.form.controls.arabicText.value.trim();
    const trimmedTranslation = this.form.controls.translation.value.trim();

    this.save.emit({
      id: this.initialTasbih()?.id,
      name: nameControl.value.trim(),
      arabicText: trimmedArabic.length > 0 ? trimmedArabic : undefined,
      translation: trimmedTranslation.length > 0 ? trimmedTranslation : undefined,
      targetCount: resolvedTarget
    });
  }
}
