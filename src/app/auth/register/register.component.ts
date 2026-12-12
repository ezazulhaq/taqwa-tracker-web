import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RegisterCredentials } from '../../model/auth.model';
import { AuthService } from '../../service/auth.service';
import { evaluatePassword, passwordsMatchValidator, strongPasswordValidator } from '../password-rules';

@Component({
  selector: 'app-register',
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class RegisterComponent {
  registerForm: FormGroup;
  error = signal('');
  loading = signal(false);
  submitted = signal(false);
  showPassword = signal(false);
  showConfirmPassword = signal(false);
  passwordValue = signal('');
  confirmPasswordValue = signal('');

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
  private router = inject(Router);

  constructor() {
    this.registerForm = this.fb.group(
      {
        username: ['', [Validators.required, Validators.minLength(3)]],
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, strongPasswordValidator()]],
        confirmPassword: ['', [Validators.required]]
      },
      {
        validators: passwordsMatchValidator
      }
    );

    this.registerForm.controls['password'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => this.passwordValue.set(String(value ?? '')));

    this.registerForm.controls['confirmPassword'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => this.confirmPasswordValue.set(String(value ?? '')));
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(visible => !visible);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update(visible => !visible);
  }

  showFieldError(fieldName: 'username' | 'email' | 'password' | 'confirmPassword'): boolean {
    const control = this.registerForm.get(fieldName);
    if (!control) {
      return false;
    }
    const interacted = control.touched || this.submitted();
    if (fieldName === 'confirmPassword') {
      return interacted && (control.invalid || !!this.registerForm.errors?.['passwordMismatch']);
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

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const credentials: RegisterCredentials = {
      username: String(this.registerForm.controls['username'].value).trim(),
      email: String(this.registerForm.controls['email'].value).trim(),
      password: String(this.registerForm.controls['password'].value)
    };

    this.authService.register(credentials).subscribe({
      next: () => {
        this.router.navigate(['/home']);
      },
      error: (err) => {
        this.error.set(err?.message || 'Unable to create your account right now.');
        this.loading.set(false);
      }
    });
  }
}
