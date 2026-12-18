import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../service/auth.service';

@Component({
  selector: 'app-delete-account-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './delete-account-dialog.component.html',
  styleUrl: './delete-account-dialog.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscapeKey()'
  }
})
export class DeleteAccountDialogComponent {
  deleteForm: FormGroup;
  loading = signal<boolean>(false);
  error = signal<string>('');
  showPassword = signal<boolean>(false);

  onClose = output<void>();
  onDeleted = output<void>();

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  constructor() {
    this.deleteForm = this.fb.group({
      password: ['', [Validators.required]]
    });
  }

  onEscapeKey(): void {
    if (!this.loading()) {
      this.close();
    }
  }

  onBackdropClick(): void {
    if (!this.loading()) {
      this.close();
    }
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(visible => !visible);
  }

  close(): void {
    if (!this.loading()) {
      this.onClose.emit();
    }
  }

  confirmDelete(): void {
    if (this.deleteForm.invalid) {
      this.deleteForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    const password = String(this.deleteForm.get('password')?.value || '');

    this.authService.deleteAccount(password).subscribe({
      next: () => {
        this.loading.set(false);
        this.onDeleted.emit();
      },
      error: (err: any) => {
        this.loading.set(false);
        this.error.set(err?.message || 'Failed to delete account');
      }
    });
  }
}
