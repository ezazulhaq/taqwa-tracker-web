import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  PLATFORM_ID,
  forwardRef,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { CaptchaChallenge } from '../../model/captcha.model';
import { CaptchaService } from '../../service/captcha.service';

export type CaptchaChallengeType = 'math' | 'text';

@Component({
  selector: 'app-captcha',
  imports: [
    ReactiveFormsModule
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CaptchaComponent),
      multi: true
    }
  ],
  templateUrl: './captcha.component.html',
  styleUrl: './captcha.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CaptchaComponent implements OnInit, ControlValueAccessor {
  @Input() showTypeSelector = false;
  @Input() set challengeType(value: CaptchaChallengeType) {
    this.activeType.set(value || 'text');
  }
  get challengeType(): CaptchaChallengeType {
    return this.activeType();
  }

  @Output() verified = new EventEmitter<boolean>();

  activeType = signal<CaptchaChallengeType>('text');
  currentChallenge = signal<CaptchaChallenge | null>(null);
  isVerified = signal(false);
  hasError = signal(false);
  errorMessage = signal('');
  isVerifying = signal(false);
  hasAnswer = signal(false);

  answerControl = new FormControl('');

  private captchaService = inject(CaptchaService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  private verifyTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private onChange: (value: boolean) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.answerControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => {
        this.hasAnswer.set(String(value ?? '').trim().length > 0);
        if (this.hasError()) {
          this.hasError.set(false);
          this.errorMessage.set('');
        }
      });

    this.destroyRef.onDestroy(() => {
      this.clearTimers();
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.captchaService.currentChallenge$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(challenge => {
        this.currentChallenge.set(challenge);
      });

    this.generateNewChallenge();
  }

  writeValue(value: boolean): void {
    this.isVerified.set(!!value);
    if (!value) {
      this.answerControl.setValue('', { emitEvent: false });
      this.hasAnswer.set(false);
    }
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    if (isDisabled) {
      this.answerControl.disable({ emitEvent: false });
    } else {
      this.answerControl.enable({ emitEvent: false });
    }
  }

  setChallengeType(type: CaptchaChallengeType): void {
    if (this.activeType() === type) {
      return;
    }
    this.activeType.set(type);
    this.generateNewChallenge();
  }

  generateNewChallenge(): void {
    this.clearTimers();
    if (isPlatformBrowser(this.platformId)) {
      this.captchaService.refreshChallenge(this.activeType());
    }
    this.resetState();
  }

  refreshCaptcha(): void {
    this.generateNewChallenge();
  }

  onAnswerEnter(event: Event): void {
    event.preventDefault();
    if (!this.isVerified()) {
      this.verify();
    }
  }

  verify(): void {
    const challenge = this.currentChallenge();
    const rawAnswer = String(this.answerControl.value ?? '').trim();

    if (!challenge || !rawAnswer || this.isVerifying()) {
      return;
    }

    this.clearTimers();
    this.isVerifying.set(true);
    this.hasError.set(false);
    this.errorMessage.set('');

    this.verifyTimer = setTimeout(() => {
      const isValid = this.captchaService.verifyCaptcha({
        challengeId: challenge.id,
        answer: rawAnswer
      });

      if (isValid) {
        this.isVerified.set(true);
        this.hasError.set(false);
        this.onChange(true);
        this.verified.emit(true);
      } else {
        this.hasError.set(true);
        this.errorMessage.set('Incorrect answer — loading a fresh challenge.');
        this.isVerified.set(false);
        this.onChange(false);
        this.verified.emit(false);
        this.retryTimer = setTimeout(() => this.generateNewChallenge(), 1400);
      }

      this.isVerifying.set(false);
      this.onTouched();
    }, 350);
  }

  private resetState(): void {
    this.isVerified.set(false);
    this.hasError.set(false);
    this.errorMessage.set('');
    this.hasAnswer.set(false);
    this.answerControl.setValue('', { emitEvent: false });
    this.onChange(false);
    this.verified.emit(false);
  }

  private clearTimers(): void {
    if (this.verifyTimer) {
      clearTimeout(this.verifyTimer);
      this.verifyTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }
}
