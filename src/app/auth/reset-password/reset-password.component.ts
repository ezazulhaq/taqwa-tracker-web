import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../service/auth.service';
import { evaluatePassword, passwordsMatchValidator, strongPasswordValidator } from '../password-rules';

@Component({
  selector: 'app-reset-password',
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class ResetPasswordComponent {
  resetPasswordForm: FormGroup;
  error = signal('');
  loading = signal(false);
  submitted = signal(false);
  passwordUpdated = signal(false);
  showPassword = signal(false);
  showConfirmPassword = signal(false);
  token = signal('');
  passwordValue = signal('');
  confirmPasswordValue = signal('');

  tokenMissing = computed(() => !this.token());
  passwordEval = computed(() => evaluatePassword(this.passwordValue()));
  passwordsMatch = computed(() =>
    this.confirmPasswordValue().length > 0 &&
    this.passwordValue() === this.confirmPasswordValue()
  );
  passwordsMismatchLive = computed(() =>
    this.confirmPasswordValue().length > 0 &&
    this.passwordValue() !== this.confirmPasswordValue()
  );

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);

  constructor() {
    this.resetPasswordForm = this.fb.group(
      {
        password: ['', [Validators.required, strongPasswordValidator()]],
        confirmPassword: ['', [Validators.required]]
      },
      { validators: passwordsMatchValidator }
    );

    this.route.queryParams
      .pipe(takeUntilDestroyed())
      .subscribe(params => {
        const tokenValue = String(params['token'] ?? '').trim();
        this.token.set(tokenValue);
        if (!tokenValue) {
          this.error.set('This password reset link is missing or has expired.');
        } else if (this.error() === 'This password reset link is missing or has expired.') {
          this.error.set('');
        }
      });

    this.resetPasswordForm.controls['password'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => this.passwordValue.set(String(value ?? '')));

    this.resetPasswordForm.controls['confirmPassword'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => this.confirmPasswordValue.set(String(value ?? '')));
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(visible => !visible);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update(visible => !visible);
  }

  showFieldError(fieldName: 'password' | 'confirmPassword'): boolean {
    const control = this.resetPasswordForm.get(fieldName);
    if (!control) {
      return false;
    }
    const interacted = control.touched || this.submitted();
    if (fieldName === 'confirmPassword') {
      return interacted && (control.invalid || !!this.resetPasswordForm.errors?.['passwordMismatch']);
    }
    return interacted && control.invalid;
  }

  strengthBarClass(segmentIndex: number): string {
    const score = this.passwordEval().score;
    if (score === 0 || segmentIndex > score) {
      return 'h-1.5 rounded-full bg-stone-200 dark:bg-slate-700 transition-colors duration-200';
    }
    if (score === 1) {
      return 'h-1.5 rounded-full bg-rose-500 transition-colors duration-200';
    }
    if (score === 2) {
      return 'h-1.5 rounded-full bg-amber-500 transition-colors duration-200';
    }
    if (score === 3) {
      return 'h-1.5 rounded-full bg-teal-500 transition-colors duration-200';
    }
    return 'h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-500 transition-colors duration-200';
  }

  strengthTextClass(): string {
    const score = this.passwordEval().score;
    if (score <= 1) return 'text-rose-600 dark:text-rose-400';
    if (score === 2) return 'text-amber-600 dark:text-amber-400';
    if (score === 3) return 'text-teal-600 dark:text-teal-400';
    return 'text-emerald-700 dark:text-emerald-400';
  }

  onSubmit(): void {
    this.submitted.set(true);

    if (this.tokenMissing()) {
      return;
    }

    if (this.resetPasswordForm.invalid) {
      this.resetPasswordForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const newPassword = String(this.resetPasswordForm.controls['password'].value);

    this.authService.resetPassword(this.token(), newPassword).subscribe({
      next: () => {
        this.loading.set(false);
        this.passwordUpdated.set(true);
      },
      error: (err) => {
        this.error.set(err?.message || 'Failed to update password. Please try requesting a new reset link.');
        this.loading.set(false);
      }
    });
  }
}
