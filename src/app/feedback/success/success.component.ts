import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface FeedbackReceipt {
  id: string;
  message: string;
  emailSent: boolean;
  category: string;
  email: string;
}

@Component({
  selector: 'app-success',
  imports: [RouterLink],
  templateUrl: './success.component.html',
  styleUrl: './success.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SuccessComponent {
  receipt = input.required<FeedbackReceipt>();
  submitAnother = output<void>();

  copied = signal(false);

  onSubmitAnother(): void {
    this.submitAnother.emit();
  }

  copyReferenceId(): void {
    const id = this.receipt().id;
    if (!id || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    navigator.clipboard.writeText(id).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    }).catch(() => {});
  }
}
