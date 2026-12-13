import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../service/auth.service';
import { CaptchaComponent } from '../shared/captcha/captcha.component';
import { FeedbackResponse } from './feedback.model';
import { FeedbackService } from './feedback.service';
import { FeedbackReceipt, SuccessComponent } from './success/success.component';

function trimmedMinLengthValidator(min: number) {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '');
    if (!raw.trim()) {
      return null;
    }
    return raw.trim().length >= min ? null : { minlength: { requiredLength: min, actualLength: raw.trim().length } };
  };
}

export type FeedbackCategoryId = 'General' | 'Bug' | 'Feature' | 'Question';

export interface FeedbackCategoryOption {
  id: FeedbackCategoryId;
  label: string;
  description: string;
  placeholder: string;
  hint: string;
}

const FEEDBACK_CATEGORIES: FeedbackCategoryOption[] = [
  {
    id: 'General',
    label: 'General',
    description: 'Thoughts & suggestions',
    placeholder: 'Share what you appreciate or how we can improve your experience...',
    hint: 'All comments about Taqwa Tracker are welcome.'
  },
  {
    id: 'Bug',
    label: 'Bug Report',
    description: 'Something broken',
    placeholder: 'Describe what happened, what you expected, and which screen you were on...',
    hint: 'Tip: Mention your device, browser, or calculation mode if relevant.'
  },
  {
    id: 'Feature',
    label: 'Feature Idea',
    description: 'Suggest enhancements',
    placeholder: 'Describe the tool, view, or improvement you would like to see added...',
    hint: 'Tip: Tell us how this would help your daily worship routine.'
  },
  {
    id: 'Question',
    label: 'Question',
    description: 'Need a quick answer',
    placeholder: 'Ask your question about prayer times, Quran tools, or account sync...',
    hint: 'Make sure your email above is one we can reply to.'
  }
];

@Component({
  selector: 'app-feedback',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SuccessComponent,
    CaptchaComponent
  ],
  templateUrl: './feedback.component.html',
  styleUrl: './feedback.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class FeedbackComponent {
  readonly categories = FEEDBACK_CATEGORIES;
  readonly minContentLength = 10;

  feedbackForm: FormGroup;
  isSubmitting = signal(false);
  submitted = signal(false);
  submitError = signal<string | null>(null);
  captchaVerified = signal(false);
  receipt = signal<FeedbackReceipt | null>(null);

  selectedCategory = signal<FeedbackCategoryId>('General');
  contentLength = signal(0);
  accountEmail = signal('');

  activeCategoryMeta = computed(() =>
    this.categories.find(c => c.id === this.selectedCategory()) ?? this.categories[0]
  );

  remainingChars = computed(() => Math.max(0, this.minContentLength - this.contentLength()));
  minCharsMet = computed(() => this.contentLength() >= this.minContentLength);
  progressPercent = computed(() =>
    Math.min(100, Math.round((this.contentLength() / this.minContentLength) * 100))
  );
  hasAccountEmail = computed(() => !!this.accountEmail());

  private fb = inject(FormBuilder);
  private feedbackService = inject(FeedbackService);
  private authService = inject(AuthService);

  constructor() {
    const userEmail = this.authService.currentUser()?.email ?? '';
    this.accountEmail.set(userEmail);

    this.feedbackForm = this.fb.group({
      category: ['General', [Validators.required]],
      email: [userEmail, [Validators.required, Validators.email]],
      content: ['', [Validators.required, trimmedMinLengthValidator(this.minContentLength)]]
    });

    this.feedbackForm.controls['content'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => {
        this.contentLength.set(String(value ?? '').trim().length);
      });

    this.feedbackForm.controls['category'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => {
        if (value) {
          this.selectedCategory.set(value as FeedbackCategoryId);
        }
      });
  }

  selectCategory(categoryId: FeedbackCategoryId): void {
    this.selectedCategory.set(categoryId);
    this.feedbackForm.controls['category'].setValue(categoryId);
  }

  onCaptchaVerified(isVerified: boolean): void {
    this.captchaVerified.set(isVerified);
    if (isVerified && this.submitError() === 'Please complete the human verification step before sending.') {
      this.submitError.set(null);
    }
  }

  showFieldError(fieldName: 'email' | 'content'): boolean {
    const control = this.feedbackForm.get(fieldName);
    return !!(control && control.invalid && (control.touched || this.submitted()));
  }

  onSubmitAnother(): void {
    this.receipt.set(null);
    this.submitted.set(false);
    this.submitError.set(null);
    this.captchaVerified.set(false);
    this.contentLength.set(0);

    const userEmail = this.authService.currentUser()?.email ?? '';
    this.accountEmail.set(userEmail);
    this.selectedCategory.set('General');
    this.feedbackForm.reset({
      category: 'General',
      email: userEmail,
      content: ''
    });
  }

  onSubmit(): void {
    this.submitted.set(true);

    if (this.feedbackForm.invalid) {
      this.feedbackForm.markAllAsTouched();
      return;
    }

    if (!this.captchaVerified()) {
      this.submitError.set('Please complete the human verification step before sending.');
      return;
    }

    const categoryId = (this.feedbackForm.controls['category'].value || 'General') as FeedbackCategoryId;
    const categoryMeta = this.categories.find(c => c.id === categoryId) ?? this.categories[0];
    const email = String(this.feedbackForm.controls['email'].value).trim();
    const content = String(this.feedbackForm.controls['content'].value).trim();

    this.isSubmitting.set(true);
    this.submitError.set(null);

    this.feedbackService
      .submitFeedback({
        category: categoryId,
        email,
        content
      })
      .subscribe({
        next: (response: FeedbackResponse) => {
          this.isSubmitting.set(false);
          this.receipt.set({
            id: response?.id || '',
            message: response?.message || 'Thank you for your feedback.',
            emailSent: !!response?.email_sent,
            category: categoryMeta.label,
            email
          });
          this.captchaVerified.set(false);
          this.submitted.set(false);
          this.contentLength.set(0);
          this.feedbackForm.reset({
            category: 'General',
            email: this.authService.currentUser()?.email ?? '',
            content: ''
          });
        },
        error: (err) => {
          const detail = typeof err?.error?.detail === 'string' ? err.error.detail : '';
          this.submitError.set(detail || err?.message || 'Unable to send your feedback right now. Please try again.');
          this.isSubmitting.set(false);
        }
      });
  }
}
