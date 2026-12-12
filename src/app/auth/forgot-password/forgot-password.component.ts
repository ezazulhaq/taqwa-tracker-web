import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../service/auth.service';

@Component({
  selector: 'app-forgot-password',
  imports: [
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class ForgotPasswordComponent {
  forgotPasswordForm: FormGroup;
  error = signal('');
  loading = signal(false);
  submitted = signal(false);
  resetEmailSent = signal(false);
  submittedEmail = signal('');

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  constructor() {
    this.forgotPasswordForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  showEmailError(): boolean {
    const control = this.forgotPasswordForm.get('email');
    return !!(control && control.invalid && (control.touched || this.submitted()));
  }

  tryAnotherEmail(): void {
    this.resetEmailSent.set(false);
    this.error.set('');
    this.submitted.set(false);
  }

  onForgotPasswordSubmit(): void {
    this.submitted.set(true);

    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    const email = String(this.forgotPasswordForm.controls['email'].value).trim();
    this.submittedEmail.set(email);
    this.loading.set(true);
    this.error.set('');

    this.authService.forgotPassword(email).subscribe({
      next: () => {
        this.loading.set(false);
        this.resetEmailSent.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.message || 'Unable to send a reset email right now.');
      }
    });
  }
}
