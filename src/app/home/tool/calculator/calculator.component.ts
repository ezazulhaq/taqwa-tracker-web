import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ZakatService } from '../../../service/zakat.service';
import { AuthService } from '../../../service/auth.service';
import { HeaderService } from '../../../header/header.service';
import { ToastService } from '../../../shared/toast/toast.service';
import { AmountFormatDirective } from '../../../shared/directive/amount-format.directive';
import { CalculatorToolComponent } from './calculator-tool/calculator-tool.component';
import { PopupComponent } from '../../../shared/popup/popup.component';
import { AssetCategory, Liabilities, NisabStandard } from './calculator.model';

export type CalculatorTab = 'assets' | 'liabilities' | 'summary';
export type AssetFilterMode = 'all' | 'entered';

interface LiabilityField {
  readonly key: keyof Liabilities;
  readonly id: string;
  readonly label: string;
  readonly hint: string;
}

interface AssetGroupDef {
  readonly id: 'cash_metals' | 'investments' | 'business_property';
  readonly label: string;
  readonly barClass: string;
  readonly dotClass: string;
  readonly ids: readonly string[];
}

export interface AssetGroupView {
  readonly id: string;
  readonly label: string;
  readonly subtotal: number;
  readonly items: readonly AssetCategory[];
}

export interface WealthBreakdownItem {
  readonly id: string;
  readonly label: string;
  readonly barClass: string;
  readonly dotClass: string;
  readonly amount: number;
  readonly percent: number;
}

const ASSET_GROUP_DEFS: readonly AssetGroupDef[] = [
  {
    id: 'cash_metals',
    label: 'Cash & Precious Metals',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
    dotClass: 'bg-emerald-600 dark:bg-emerald-500',
    ids: ['cash', 'gold']
  },
  {
    id: 'investments',
    label: 'Investments & Retirement',
    barClass: 'bg-teal-600 dark:bg-teal-400',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
    ids: ['stocks', 'pf', 'nps', 'crypto']
  },
  {
    id: 'business_property',
    label: 'Business, Property & Receivables',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    ids: ['business', 'property', 'rental', 'loans', 'other']
  }
];

@Component({
  selector: 'app-calculator',
  imports: [
    AmountFormatDirective,
    CalculatorToolComponent,
    RouterLink,
    PopupComponent
  ],
  templateUrl: './calculator.component.html',
  styleUrl: './calculator.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !max-w-5xl text-left'
  }
})
export class CalculatorComponent {
  readonly zakatService = inject(ZakatService);
  readonly authService = inject(AuthService);
  private readonly headerService = inject(HeaderService);
  private readonly toastService = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly resetPopup = viewChild<PopupComponent>('resetPopup');
  readonly summarySection = viewChild<ElementRef<HTMLElement>>('summarySection');

  readonly isMobileNavVisible = computed(
    () => this.headerService.isHeaderVisible() && !this.headerService.isMobileNavHidden()
  );

  readonly activeTab = signal<CalculatorTab>('assets');
  readonly assetFilter = signal<AssetFilterMode>('all');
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

  readonly visibleAssetGroups = computed<readonly AssetGroupView[]>(() => {
    const categories = this.zakatService.assetCategories();
    const filter = this.assetFilter();

    return ASSET_GROUP_DEFS
      .map(def => {
        const groupItems = def.ids
          .map(id => categories.find(c => c.id === id))
          .filter((c): c is AssetCategory => Boolean(c));

        const subtotal = groupItems
          .filter(c => c.enabled)
          .reduce((sum, c) => sum + (c.amount || 0), 0);

        const visibleItems = filter === 'entered'
          ? groupItems.filter(c => c.enabled && c.amount > 0)
          : groupItems;

        return {
          id: def.id,
          label: def.label,
          subtotal,
          items: visibleItems
        };
      })
      .filter(group => group.items.length > 0);
  });

  readonly wealthBreakdown = computed<readonly WealthBreakdownItem[]>(() => {
    const categories = this.zakatService.assetCategories();
    const total = this.zakatService.totalAssets();

    return ASSET_GROUP_DEFS.map(def => {
      const amount = def.ids
        .map(id => categories.find(c => c.id === id))
        .filter((c): c is AssetCategory => Boolean(c && c.enabled))
        .reduce((sum, c) => sum + (c.amount || 0), 0);

      const percent = total > 0 ? Math.round((amount / total) * 100) : 0;

      return {
        id: def.id,
        label: def.label,
        barClass: def.barClass,
        dotClass: def.dotClass,
        amount,
        percent
      };
    });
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

  readonly nisabStandardLabel = computed(() =>
    this.zakatService.nisabStandard() === 'gold' ? '87.48g Gold' : '612.36g Silver'
  );

  readonly contributionProgressPercent = computed(() => {
    const summary = this.zakatService.contributionSummary();
    if (!summary || summary.total_zakat_due <= 0) return 0;
    return Math.min(100, Math.round((summary.total_contributed / summary.total_zakat_due) * 100));
  });

  readonly reportDateLabel = computed(() =>
    new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(new Date())
  );

  getAssetHint(id: string): string {
    return this.assetHints[id] ?? '';
  }

  setActiveTab(tab: CalculatorTab): void {
    this.activeTab.set(tab);
  }

  jumpToSummary(): void {
    this.activeTab.set('summary');
    if (!this.isBrowser) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    requestAnimationFrame(() => {
      this.summarySection()?.nativeElement.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    });
  }

  setAssetFilter(filter: AssetFilterMode): void {
    this.assetFilter.set(filter);
  }

  setNisabStandard(standard: NisabStandard): void {
    this.zakatService.setNisabStandard(standard);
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

  copySummaryReport(): void {
    if (!this.isBrowser || !navigator.clipboard?.writeText) {
      this.toastService.show('Clipboard is unavailable in this browser.', 'error');
      return;
    }

    const sym = this.zakatService.selectedCurrency().symbol;
    const code = this.zakatService.selectedCurrency().code;
    const standard = this.nisabStandardLabel();
    const rateSource = this.zakatService.isLiveNisabActive() ? 'Live rate' : 'Standard rate';

    const assetLines = this.zakatService.assetCategories()
      .filter(c => c.enabled && c.amount > 0)
      .map(c => `  - ${c.name}: ${sym} ${this.formatCurrency(c.amount)}`);

    const liab = this.zakatService.liabilities();
    const liabilityLines = [
      liab.debts > 0 ? `  - Outstanding Debts: ${sym} ${this.formatCurrency(liab.debts)}` : null,
      liab.loans > 0 ? `  - Loans to Repay: ${sym} ${this.formatCurrency(liab.loans)}` : null,
      liab.bills > 0 ? `  - Immediate Bills Due: ${sym} ${this.formatCurrency(liab.bills)}` : null
    ].filter((line): line is string => Boolean(line));

    const lines: string[] = [
      `Zakat Calculation Summary (${this.reportDateLabel()})`,
      `Currency: ${code} · Nisab Standard: ${standard} (${rateSource})`,
      `Nisab Threshold: ${sym} ${this.formatCurrency(this.zakatService.nisabAmount())}`,
      '',
      `Total Zakatable Assets: ${sym} ${this.formatCurrency(this.zakatService.totalAssets())}`,
      ...(assetLines.length > 0 ? assetLines : ['  - No asset amounts entered']),
      '',
      `Total Liabilities: ${sym} ${this.formatCurrency(this.zakatService.totalLiabilities())}`,
      ...(liabilityLines.length > 0 ? liabilityLines : ['  - No liabilities deducted']),
      '',
      `Net Zakatable Wealth: ${sym} ${this.formatCurrency(this.zakatService.netAssets())}`,
      this.zakatService.isZakatDue()
        ? `Estimated Zakat Due (2.5%): ${sym} ${this.formatCurrency(this.zakatService.zakatAmount())}`
        : `Estimated Zakat Due: ${sym} 0 (Below Nisab by ${sym} ${this.formatCurrency(this.amountToReachNisab())})`
    ];

    const summary = this.zakatService.contributionSummary();
    if (this.authService.isAuthenticated() && summary) {
      lines.push(
        '',
        `Contributions Paid: ${sym} ${this.formatCurrency(summary.total_contributed)}`,
        `Remaining Balance: ${sym} ${this.formatCurrency(Math.max(0, summary.remaining_balance))}`
      );
    }

    navigator.clipboard.writeText(lines.join('\n'))
      .then(() => this.toastService.show('Zakat summary copied to clipboard!'))
      .catch(() => this.toastService.show('Failed to copy Zakat summary.', 'error'));
  }

  printReport(): void {
    if (!this.isBrowser || typeof window === 'undefined') return;
    window.print();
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
