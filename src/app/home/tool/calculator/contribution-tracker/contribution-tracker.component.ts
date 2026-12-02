import { ChangeDetectionStrategy, Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ZakatService } from '../../../../service/zakat.service';
import { TitleComponent } from '../../../../shared/title/title.component';
import { PopupComponent } from '../../../../shared/popup/popup.component';
import { ToastService } from '../../../../shared/toast/toast.service';
import { ContributionCreate } from '../calculator.model';

@Component({
    selector: 'app-contribution-tracker',
    imports: [
        ReactiveFormsModule,
        RouterLink,
        TitleComponent,
        PopupComponent
    ],
    templateUrl: './contribution-tracker.component.html',
    styleUrl: './contribution-tracker.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'app-bg'
    }
})
export class ContributionTrackerComponent implements OnInit {
    private readonly fb = inject(FormBuilder);
    private readonly toastService = inject(ToastService);
    readonly zakatService = inject(ZakatService);

    contributionForm!: FormGroup;
    readonly isSubmitting = signal(false);
    readonly submitSuccess = signal(false);
    readonly reversingId = signal<string | null>(null);
    readonly currentPage = signal(1);
    readonly pageSize = 20;

    readonly confirmPopup = viewChild<PopupComponent>('confirmPopup');
    readonly addPopup = viewChild<PopupComponent>('addPopup');
    readonly resetPopup = viewChild<PopupComponent>('resetPopup');
    readonly pendingReversal = signal<{ id: string; amount: number; date: Date } | null>(null);
    readonly isResetting = signal(false);

    readonly Math = Math;

    ngOnInit(): void {
        this.initForm();
        this.loadData();
    }

    private initForm(): void {
        this.contributionForm = this.fb.group({
            amount: [null, [Validators.required, Validators.min(0.01)]],
            contribution_date: [new Date().toISOString().split('T')[0], Validators.required],
            notes: ['', Validators.maxLength(500)]
        });
    }

    private loadData(): void {
        this.zakatService.loadContributions(this.currentPage(), this.pageSize);
        this.zakatService.loadContributionSummary();
    }

    openAddPopup(): void {
        this.contributionForm.reset({
            amount: null,
            contribution_date: new Date().toISOString().split('T')[0],
            notes: ''
        });
        this.submitSuccess.set(false);
        this.addPopup()?.show();
    }

    onSubmit(): void {
        if (this.contributionForm.valid && !this.isSubmitting()) {
            this.isSubmitting.set(true);
            this.submitSuccess.set(false);

            const formValue = this.contributionForm.value;
            const contribution: ContributionCreate = {
                amount: parseFloat(formValue.amount),
                contribution_date: new Date(formValue.contribution_date),
                notes: formValue.notes || undefined
            };

            this.zakatService.addContribution(contribution).subscribe({
                next: (success) => {
                    this.isSubmitting.set(false);
                    if (success) {
                        this.submitSuccess.set(true);
                        this.contributionForm.reset({
                            amount: null,
                            contribution_date: new Date().toISOString().split('T')[0],
                            notes: ''
                        });
                        this.addPopup()?.close();
                        this.toastService.show('Contribution recorded successfully!');
                        setTimeout(() => this.submitSuccess.set(false), 3000);
                    } else {
                        this.toastService.show('Failed to record contribution.', 'error');
                    }
                },
                error: () => {
                    this.isSubmitting.set(false);
                    this.toastService.show('An error occurred while recording contribution.', 'error');
                }
            });
        }
    }

    formatCurrency(amount: number): string {
        const currency = this.zakatService.selectedCurrency();
        const locale = this.zakatService.selectedLocale();
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency.code,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    }

    formatDate(date: Date | null): string {
        if (!date) return 'N/A';
        return new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        }).format(date);
    }

    getProgressPercentage(): number {
        const summary = this.zakatService.contributionSummary();
        if (!summary || summary.total_zakat_due === 0) return 0;
        return Math.min((summary.total_contributed / summary.total_zakat_due) * 100, 100);
    }

    loadPage(page: number): void {
        this.currentPage.set(page);
        this.zakatService.loadContributions(page, this.pageSize);
    }

    reverseContribution(contributionId: string, amount: number, date: Date): void {
        this.pendingReversal.set({ id: contributionId, amount, date });
        this.confirmPopup()?.show();
    }

    confirmReverse(): void {
        const reversal = this.pendingReversal();
        if (!reversal) return;

        this.reversingId.set(reversal.id);
        this.confirmPopup()?.close();

        this.zakatService.reverseContribution(reversal.id).subscribe({
            next: (success) => {
                this.reversingId.set(null);
                if (success) {
                    this.toastService.show('Contribution reversed.');
                } else {
                    this.toastService.show('Failed to reverse contribution. Please try again.', 'error');
                }
            },
            error: () => {
                this.reversingId.set(null);
                this.toastService.show('An error occurred while reversing the contribution.', 'error');
            }
        });
    }

    cancelReverse(): void {
        this.pendingReversal.set(null);
        this.confirmPopup()?.close();
    }

    isReversing(contributionId: string): boolean {
        return this.reversingId() === contributionId;
    }

    openResetPopup(): void {
        this.resetPopup()?.show();
    }

    cancelReset(): void {
        this.resetPopup()?.close();
    }

    confirmReset(): void {
        this.isResetting.set(true);
        this.resetPopup()?.close();

        this.zakatService.resetContributions().subscribe({
            next: (success) => {
                this.isResetting.set(false);
                if (success) {
                    this.toastService.show('Contribution history reset successfully.');
                } else {
                    this.toastService.show('Failed to reset contribution history. Please try again.', 'error');
                }
            },
            error: () => {
                this.isResetting.set(false);
                this.toastService.show('An error occurred while resetting the contribution history.', 'error');
            }
        });
    }
}
