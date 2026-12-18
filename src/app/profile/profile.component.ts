import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../service/auth.service';
import { SessionInfo } from '../model/auth.model';
import { DeleteAccountDialogComponent } from '../shared/delete-account-dialog/delete-account-dialog.component';

function trimmedMinLengthValidator(min: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    if (!trimmed) {
      return { required: true };
    }
    if (trimmed.length < min) {
      return { minlength: { requiredLength: min, actualLength: trimmed.length } };
    }
    return null;
  };
}

export interface ParsedSessionDevice {
  label: string;
  browser: string;
  platform: string;
  icon: 'smartphone' | 'tablet' | 'desktop';
}

@Component({
  selector: 'app-profile',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    DeleteAccountDialogComponent
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class ProfileComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  user = this.authService.userMetaData;

  profileForm: FormGroup;
  usernameInput = signal<string>('');
  usernameInteracted = signal<boolean>(false);

  updateSuccess = signal<boolean>(false);
  updateError = signal<string>('');
  loading = signal<boolean>(false);
  signingOut = signal<boolean>(false);

  sessions = signal<SessionInfo[]>([]);
  sessionLoading = signal<boolean>(false);
  sessionError = signal<string>('');
  pendingRevokeSessionId = signal<string | null>(null);
  revokingSessionId = signal<string | null>(null);
  confirmRevokeAll = signal<boolean>(false);
  revokingAll = signal<boolean>(false);

  showDeleteDialog = signal<boolean>(false);
  deleteSuccess = signal<boolean>(false);

  savedUsername = computed(() => {
    const meta = this.user();
    return String(meta?.username || meta?.full_name || '').trim();
  });

  displayName = computed(() => {
    const meta = this.user();
    const candidate = String(meta?.username || meta?.full_name || '').trim();
    if (candidate) {
      return candidate;
    }
    const email = String(meta?.email || '').trim();
    if (email.includes('@')) {
      return email.split('@')[0];
    }
    return 'Taqwa Member';
  });

  memberEmail = computed(() => String(this.user()?.email || ''));
  isEmailVerified = computed(() => Boolean(this.user()?.email_verified));

  initials = computed(() => {
    const name = this.displayName().trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (name[0] || 'T').toUpperCase();
  });

  hasUnsavedChanges = computed(() => {
    const current = this.usernameInput().trim();
    return current !== this.savedUsername();
  });

  usernameValidationError = computed(() => {
    if (!this.usernameInteracted()) {
      return '';
    }
    const trimmed = this.usernameInput().trim();
    if (!trimmed) {
      return 'Full name is required.';
    }
    if (trimmed.length < 3) {
      return 'Full name must be at least 3 characters.';
    }
    return '';
  });

  constructor() {
    const initialName = this.savedUsername();
    this.profileForm = this.fb.group({
      username: [initialName, [trimmedMinLengthValidator(3)]],
      email: [{ value: this.memberEmail(), disabled: true }]
    });
    this.usernameInput.set(initialName);

    const usernameControl = this.profileForm.get('username');
    usernameControl?.valueChanges.pipe(takeUntilDestroyed()).subscribe(val => {
      this.usernameInput.set(String(val ?? ''));
      this.usernameInteracted.set(true);
      if (this.updateSuccess()) {
        this.updateSuccess.set(false);
      }
      if (this.updateError()) {
        this.updateError.set('');
      }
    });

    // Keep form synced when async user profile loads after init if user hasn't edited yet
    effect(() => {
      const email = this.memberEmail();
      const saved = this.savedUsername();
      if (this.profileForm.get('email')?.value !== email) {
        this.profileForm.get('email')?.setValue(email, { emitEvent: false });
      }
      if (!this.profileForm.dirty && this.usernameInput().trim() !== saved) {
        this.profileForm.get('username')?.setValue(saved, { emitEvent: false });
        this.usernameInput.set(saved);
      }
    });
  }

  ngOnInit(): void {
    this.loadSessions();
  }

  onUsernameBlur(): void {
    this.usernameInteracted.set(true);
    this.profileForm.get('username')?.markAsTouched();
  }

  resetProfileChanges(): void {
    const saved = this.savedUsername();
    this.profileForm.get('username')?.setValue(saved, { emitEvent: false });
    this.profileForm.markAsPristine();
    this.profileForm.markAsUntouched();
    this.usernameInput.set(saved);
    this.usernameInteracted.set(false);
    this.updateError.set('');
  }

  onSubmit(): void {
    this.usernameInteracted.set(true);
    this.profileForm.markAllAsTouched();

    if (this.profileForm.invalid || !this.hasUnsavedChanges() || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.updateSuccess.set(false);
    this.updateError.set('');

    const newUsername = String(this.profileForm.get('username')?.value ?? '').trim();

    this.authService.updateProfile({ username: newUsername }).subscribe({
      next: () => {
        this.profileForm.get('username')?.setValue(newUsername, { emitEvent: false });
        this.profileForm.markAsPristine();
        this.usernameInput.set(newUsername);
        this.usernameInteracted.set(false);
        this.updateSuccess.set(true);
        this.loading.set(false);

        setTimeout(() => {
          this.updateSuccess.set(false);
        }, 3500);
      },
      error: (err: any) => {
        this.updateError.set(err?.message || 'Failed to update profile.');
        this.loading.set(false);
      }
    });
  }

  signOut(): void {
    if (this.signingOut()) {
      return;
    }
    this.signingOut.set(true);
    this.authService
      .logout()
      .pipe(finalize(() => this.signingOut.set(false)))
      .subscribe({
        error: () => {
          // AuthService clears local state and redirects to /home in catchError
        }
      });
  }

  loadSessions(): void {
    this.sessionLoading.set(true);
    this.sessionError.set('');
    this.pendingRevokeSessionId.set(null);
    this.confirmRevokeAll.set(false);

    const currentSessionId = this.authService.getSessionId();

    this.authService.getSessions().subscribe({
      next: (sessions) => {
        const updatedSessions = (sessions || []).map(s => ({
          ...s,
          is_current: s.id === currentSessionId
        }));
        // Sort current session first, then newest
        updatedSessions.sort((a, b) => {
          if (a.is_current && !b.is_current) return -1;
          if (!a.is_current && b.is_current) return 1;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        this.sessions.set(updatedSessions);
        this.sessionLoading.set(false);
      },
      error: (err: any) => {
        this.sessionError.set(err?.message || 'Failed to load active sessions.');
        this.sessionLoading.set(false);
      }
    });
  }

  requestRevokeSession(sessionId: string): void {
    this.confirmRevokeAll.set(false);
    this.sessionError.set('');
    this.pendingRevokeSessionId.update(current => (current === sessionId ? null : sessionId));
  }

  cancelRevokeSession(): void {
    this.pendingRevokeSessionId.set(null);
  }

  confirmRevokeSession(sessionId: string): void {
    if (this.revokingSessionId()) {
      return;
    }

    const isCurrent = sessionId === this.authService.getSessionId();
    this.revokingSessionId.set(sessionId);
    this.sessionError.set('');

    this.authService.revokeSession(sessionId).subscribe({
      next: () => {
        this.revokingSessionId.set(null);
        this.pendingRevokeSessionId.set(null);
        if (isCurrent) {
          this.authService.logout().subscribe({ error: () => {} });
        } else {
          this.loadSessions();
        }
      },
      error: (err: any) => {
        this.revokingSessionId.set(null);
        this.sessionError.set(err?.message || 'Failed to revoke session.');
      }
    });
  }

  requestRevokeAllSessions(): void {
    this.pendingRevokeSessionId.set(null);
    this.sessionError.set('');
    this.confirmRevokeAll.set(true);
  }

  cancelRevokeAllSessions(): void {
    this.confirmRevokeAll.set(false);
  }

  confirmRevokeAllSessions(): void {
    if (this.revokingAll()) {
      return;
    }

    this.revokingAll.set(true);
    this.sessionError.set('');

    this.authService.revokeAllSessions().subscribe({
      next: () => {
        this.revokingAll.set(false);
        this.confirmRevokeAll.set(false);
        this.authService.logout().subscribe({ error: () => {} });
      },
      error: (err: any) => {
        this.revokingAll.set(false);
        this.sessionError.set(err?.message || 'Failed to revoke all sessions.');
      }
    });
  }

  parseSessionDevice(userAgent: string): ParsedSessionDevice {
    const ua = userAgent || '';
    const lower = ua.toLowerCase();

    let icon: 'smartphone' | 'tablet' | 'desktop' = 'desktop';
    let platform = 'Unknown device';

    if (lower.includes('iphone')) {
      icon = 'smartphone';
      platform = 'iPhone';
    } else if (lower.includes('ipad')) {
      icon = 'tablet';
      platform = 'iPad';
    } else if (lower.includes('android')) {
      icon = lower.includes('mobile') ? 'smartphone' : 'tablet';
      platform = lower.includes('mobile') ? 'Android phone' : 'Android tablet';
    } else if (lower.includes('macintosh') || lower.includes('mac os')) {
      platform = 'Mac';
    } else if (lower.includes('windows')) {
      platform = 'Windows PC';
    } else if (lower.includes('linux')) {
      platform = 'Linux PC';
    }

    let browser = '';
    if (lower.includes('edg/') || lower.includes('edge/')) {
      browser = 'Edge';
    } else if (lower.includes('opr/') || lower.includes('opera')) {
      browser = 'Opera';
    } else if (lower.includes('chrome/') || lower.includes('crios/')) {
      browser = 'Chrome';
    } else if (lower.includes('firefox/') || lower.includes('fxios/')) {
      browser = 'Firefox';
    } else if (lower.includes('safari/')) {
      browser = 'Safari';
    }

    const label = browser && platform !== 'Unknown device'
      ? `${browser} on ${platform}`
      : browser || platform;

    return { label, browser, platform, icon };
  }

  openDeleteDialog(): void {
    this.showDeleteDialog.set(true);
  }

  closeDeleteDialog(): void {
    this.showDeleteDialog.set(false);
  }

  onAccountDeleted(): void {
    this.showDeleteDialog.set(false);
    this.deleteSuccess.set(true);
  }
}
