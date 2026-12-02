import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TitleComponent } from '../../../shared/title/title.component';
import { ZakatService } from '../../../service/zakat.service';
import { AuthService } from '../../../service/auth.service';
import { ToastService } from '../../../shared/toast/toast.service';
import { AmountFormatDirective } from '../../../shared/directive/amount-format.directive';
import { CalculatorToolComponent } from './calculator-tool/calculator-tool.component';
import { PopupComponent } from '../../../shared/popup/popup.component';
import { Liabilities } from './calculator.model';

export type CalculatorTab = 'assets' | 'liabilities' | 'summary';

interface LiabilityField {
  readonly key: keyof Liabilities;
  readonly id: string;
  readonly label: string;
  readonly hint: string;
}

@Component({
  selector: 'app-calculator',
  imports: [
    TitleComponent,
    AmountFormatDirective,
    CalculatorToolComponent,
    RouterLink,
    PopupComponent
  ],
  templateUrl: './calculator.component.html',
  styleUrl: './calculator.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg'
  }
})
export class CalculatorComponent {
  readonly zakatService = inject(ZakatService);
  readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly resetPopup = viewChild<PopupComponent>('resetPopup');

  readonly activeTab = signal<CalculatorTab>('assets');
  readonly isSaving = signal(false);
  readonly isResetting = signal(false);
  readonly showZakatGuide = signal(false);

  private readonly assetHints: Readonly<Record<string, string>> = {
    cash: 'Savings, checking accounts & cash at home',
    gold: 'Current market value of jewelry, coins & bullion',
    stocks: 'Zakatable shares, ETFs & mutual funds',
    pf: 'Accessible or vested Provident Fund balance',
    nps: 'Zakatable National Pension System portion',
    business: 'Inventory, trade goods & business cash',
    property: 'Real estate held strictly for resale',
    rental: 'Net saved rental income held for a lunar year',
    crypto: 'Market value of digital assets & tokens',
    loans: 'Strong receivables expected to be repaid',
    other: 'Any other qualifying zakatable wealth'
  };

  readonly liabilityFields: readonly LiabilityField[] = [
    {
      key: 'debts',
      id: 'liability-debts',
      label: 'Outstanding Debts',
      hint: 'Credit card balances & personal debts due now'
    },
    {
      key: 'loans',
      id: 'liability-loans',
      label: 'Loans to Repay',
      hint: 'Short-term loan payments due within the year'
    },
    {
      key: 'bills',
      id: 'liability-bills',
      label: 'Immediate Bills Due',
      hint: 'Rent, utilities, taxes & urgent obligations'
    }
  ];

  readonly enabledAssetsCount = computed(() =>
    this.zakatService.assetCategories().filter(c => c.enabled).length
  );

  readonly enteredAssetsCount = computed(() =>
    this.zakatService.assetCategories().filter(c => c.enabled && c.amount > 0).length
  );

  readonly enteredLiabilitiesCount = computed(() => {
    const l = this.zakatService.liabilities();
    return [l.debts, l.loans, l.bills].filter(v => v > 0).length;
  });

  readonly nisabProgressPercent = computed(() => {
    const nisab = this.zakatService.nisabAmount();
    if (nisab <= 0) return 0;
    const net = Math.max(0, this.zakatService.netAssets());
    return Math.min(100, Math.round((net / nisab) * 100));
  });

  readonly amountToReachNisab = computed(() =>
    Math.max(0, this.zakatService.nisabAmount() - Math.max(0, this.zakatService.netAssets()))
  );

  getAssetHint(id: string): string {
    return this.assetHints[id] ?? '';
  }

  setActiveTab(tab: CalculatorTab): void {
    this.activeTab.set(tab);
  }

  toggleZakatGuide(): void {
    this.showZakatGuide.update(v => !v);
  }

  onCurrencyChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    if (target?.value) {
      this.zakatService.setCurrency(target.value);
    }
  }

  onToggleAsset(id: string, currentEnabled: boolean): void {
    this.zakatService.toggleAssetEnabled(id, !currentEnabled);
  }

  onLiabilityChange(key: keyof Liabilities, value: number): void {
    this.zakatService.updateLiabilities({ [key]: value });
  }

  clearAsset(id: string): void {
    this.zakatService.updateAssetAmount(id, 0);
  }

  clearLiability(key: keyof Liabilities): void {
    this.zakatService.updateLiabilities({ [key]: 0 });
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat(this.zakatService.selectedLocale(), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(value);
  }

  save(): void {
    if (!this.authService.isAuthenticated()) return;

    this.isSaving.set(true);
    this.zakatService.saveCalculationToBackend().subscribe({
      next: (success) => {
        this.isSaving.set(false);
        if (success) {
          this.toastService.show('Calculation saved successfully!');
        } else {
          this.toastService.show('Failed to save calculation.', 'error');
        }
      },
      error: () => {
        this.isSaving.set(false);
        this.toastService.show('An error occurred while saving.', 'error');
      }
    });
  }

  openResetPopup(): void {
    this.resetPopup()?.show();
  }

  cancelReset(): void {
    this.resetPopup()?.close();
  }

  confirmReset(): void {
    this.zakatService.resetCalculator();

    if (this.authService.isAuthenticated()) {
      this.isResetting.set(true);
      this.zakatService.resetContributions().subscribe({
        next: (success) => {
          this.isResetting.set(false);
          this.resetPopup()?.close();
          if (success) {
            this.toastService.show('Calculator and contribution history reset successfully!');
          } else {
            this.toastService.show('Calculator reset, but failed to delete history.', 'error');
          }
        },
        error: () => {
          this.isResetting.set(false);
          this.resetPopup()?.close();
          this.toastService.show('Calculator reset, but an error occurred deleting history.', 'error');
        }
      });
    } else {
      this.resetPopup()?.close();
      this.toastService.show('Calculator reset successfully!');
    }
  }
}
