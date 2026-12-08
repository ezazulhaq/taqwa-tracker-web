import { Injectable, PLATFORM_ID, signal, computed, effect, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { map, catchError, of, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
    AssetCategory,
    Currency,
    Liabilities,
    NisabStandard,
    ZakatState,
    ZakatContribution,
    ContributionCreate,
    ContributionSummary,
    ContributionListResponse
} from '../home/tool/calculator/calculator.model';
import { AuthService } from './auth.service';

@Injectable({
    providedIn: 'root'
})
export class ZakatService {
    private readonly STORAGE_KEY = 'taqwa_tracker_zakat_state';
    private readonly RATES_CACHE_KEY = 'taqwa_tracker_nisab_rates';
    private readonly GOLD_RATES_CACHE_KEY = 'taqwa_tracker_gold_nisab_rates';
    private readonly NISAB_STANDARD_KEY = 'taqwa_tracker_nisab_standard';
    private readonly httpClient = inject(HttpClient);
    private readonly platformId = inject(PLATFORM_ID);
    private readonly isBrowser = isPlatformBrowser(this.platformId);

    readonly currencies: Currency[] = [
        { code: 'INR', symbol: '₹', name: 'Indian Rupee', nisabDefault: 85000, goldNisabDefault: 680000 },
        { code: 'USD', symbol: '$', name: 'US Dollar', nisabDefault: 5000, goldNisabDefault: 8200 },
        { code: 'EUR', symbol: '€', name: 'Euro', nisabDefault: 4500, goldNisabDefault: 7500 },
        { code: 'GBP', symbol: '£', name: 'British Pound', nisabDefault: 3800, goldNisabDefault: 6400 },
        { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', nisabDefault: 18000, goldNisabDefault: 30000 },
        { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', nisabDefault: 18500, goldNisabDefault: 30800 },
        { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', nisabDefault: 1400000, goldNisabDefault: 2300000 },
        { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', nisabDefault: 22000, goldNisabDefault: 36000 },
        { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', nisabDefault: 78000000, goldNisabDefault: 130000000 },
        { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', nisabDefault: 550000, goldNisabDefault: 950000 }
    ];

    private readonly defaultAssetCategories: AssetCategory[] = [
        { id: 'cash', name: 'Cash in Hand & Banks', amount: 0, enabled: true },
        { id: 'gold', name: 'Gold & Silver', amount: 0, enabled: true },
        { id: 'stocks', name: 'Stocks & Shares', amount: 0, enabled: true },
        { id: 'pf', name: 'Provident Fund (PF)', amount: 0, enabled: true },
        { id: 'nps', name: 'National Pension System (NPS)', amount: 0, enabled: true },
        { id: 'business', name: 'Business Assets', amount: 0, enabled: true },
        { id: 'property', name: 'Investment Property', amount: 0, enabled: true },
        { id: 'rental', name: 'Rental Income', amount: 0, enabled: true },
        { id: 'crypto', name: 'Cryptocurrency', amount: 0, enabled: true },
        { id: 'loans', name: 'Money Owed to You', amount: 0, enabled: true },
        { id: 'other', name: 'Other Assets', amount: 0, enabled: true }
    ];

    private readonly defaultLiabilities: Liabilities = {
        debts: 0,
        loans: 0,
        bills: 0
    };

    // State Signals
    assetCategories = signal<AssetCategory[]>(this.defaultAssetCategories);
    liabilities = signal<Liabilities>(this.defaultLiabilities);
    selectedCurrencyCode = signal<string>(this.currencies[0].code);
    nisabStandard = signal<NisabStandard>('silver');
    liveSilverRates = signal<Record<string, number> | null>(null);
    liveGoldRates = signal<Record<string, number> | null>(null);

    private readonly authService = inject(AuthService);

    // Contribution State Signals
    contributions = signal<ZakatContribution[]>([]);
    contributionSummary = signal<ContributionSummary | null>(null);

    // Derived Signals
    selectedCurrency = computed(() =>
        this.currencies.find(c => c.code === this.selectedCurrencyCode()) || this.currencies[0]
    );

    selectedLocale = computed(() => {
        const mapping: Record<string, string> = {
            'INR': 'en-IN',
            'USD': 'en-US',
            'EUR': 'de-DE',
            'GBP': 'en-GB',
            'AED': 'ar-AE',
            'SAR': 'ar-SA',
            'PKR': 'en-PK',
            'MYR': 'ms-MY',
            'IDR': 'id-ID',
            'BDT': 'bn-BD'
        };
        return mapping[this.selectedCurrencyCode()] || 'en-US';
    });

    silverNisabAmount = computed(() => {
        const rates = this.liveSilverRates();
        const curr = this.selectedCurrency();
        const key = curr.code.toLowerCase();
        if (rates && rates[key]) {
            const pricePerGram = rates[key] / 31.1034768;
            return pricePerGram * 612.36;
        }
        return curr.nisabDefault;
    });

    goldNisabAmount = computed(() => {
        const rates = this.liveGoldRates();
        const curr = this.selectedCurrency();
        const key = curr.code.toLowerCase();
        if (rates && rates[key]) {
            const pricePerGram = rates[key] / 31.1034768;
            return pricePerGram * 87.48;
        }
        return curr.goldNisabDefault;
    });

    isLiveNisabActive = computed(() => {
        const codeKey = this.selectedCurrency().code.toLowerCase();
        if (this.nisabStandard() === 'gold') {
            return Boolean(this.liveGoldRates()?.[codeKey]);
        }
        return Boolean(this.liveSilverRates()?.[codeKey]);
    });

    nisabAmount = computed(() =>
        this.nisabStandard() === 'gold' ? this.goldNisabAmount() : this.silverNisabAmount()
    );

    totalAssets = computed(() =>
        this.assetCategories()
            .filter(cat => cat.enabled)
            .reduce((sum, cat) => sum + (cat.amount || 0), 0)
    );

    totalLiabilities = computed(() => {
        const l = this.liabilities();
        return (l.debts || 0) + (l.loans || 0) + (l.bills || 0);
    });

    netAssets = computed(() => this.totalAssets() - this.totalLiabilities());

    isZakatDue = computed(() => this.netAssets() >= this.nisabAmount());

    zakatAmount = computed(() => {
        if (!this.isZakatDue()) return 0;
        return (this.netAssets() * 2.5) / 100;
    });

    constructor() {
        this.loadFromStorage();
        this.fetchLiveNisabRates();

        // Load from backend if authenticated
        effect(() => {
            if (this.authService.isAuthenticated()) {
                this.fetchFromBackend();
                this.loadContributions();
                this.loadContributionSummary();
            }
        });

        // Auto-save on state changes
        effect(() => {
            const state: ZakatState = {
                assetCategories: this.assetCategories(),
                liabilities: this.liabilities(),
                selectedCurrencyCode: this.selectedCurrencyCode()
            };
            this.saveToStorage(state);
        });
    }

    private fetchLiveNisabRates(): void {
        if (!this.isBrowser) return;

        this.loadOrFetchMetalRates(
            this.RATES_CACHE_KEY,
            'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xag.json',
            'xag',
            this.liveSilverRates
        );
        this.loadOrFetchMetalRates(
            this.GOLD_RATES_CACHE_KEY,
            'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
            'xau',
            this.liveGoldRates
        );
    }

    private loadOrFetchMetalRates(
        cacheKey: string,
        url: string,
        metalKey: 'xag' | 'xau',
        targetSignal: ReturnType<typeof signal<Record<string, number> | null>>
    ): void {
        try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) {
                const parsed = JSON.parse(cached);
                const now = Date.now();
                if (parsed.timestamp && (now - parsed.timestamp < 24 * 60 * 60 * 1000) && parsed.rates) {
                    targetSignal.set(parsed.rates);
                    return;
                }
            }
        } catch (e) {
            console.error('Error parsing cached rates:', e);
        }

        fetch(url)
            .then(res => {
                if (!res.ok) throw new Error('Failed to fetch rates');
                return res.json();
            })
            .then(response => {
                const rates = response?.[metalKey];
                if (rates) {
                    targetSignal.set(rates);
                    try {
                        localStorage.setItem(cacheKey, JSON.stringify({
                            timestamp: Date.now(),
                            rates
                        }));
                    } catch {
                        // Ignore storage quota errors
                    }
                }
            })
            .catch(error => {
                console.error(`Error fetching live ${metalKey} nisab rates:`, error);
            });
    }

    private fetchFromBackend(): void {
        this.httpClient.get<ZakatState>(`${environment.apiBaseUrl}/calculator/zakat/latest`)
            .pipe(
                catchError((error: any) => {
                    // If 404, it just means no calculation saved yet, so we can ignore it
                    if (error.status !== 404) {
                        console.error('Error fetching latest calculation:', error);
                    }
                    return of(null);
                })
            )
            .subscribe(state => {
                if (state) {
                    this.updateStateFromData(state);
                }
            });
    }

    private loadFromStorage(): void {
        if (!this.isBrowser) return;

        try {
            const savedStandard = localStorage.getItem(this.NISAB_STANDARD_KEY);
            if (savedStandard === 'gold' || savedStandard === 'silver') {
                this.nisabStandard.set(savedStandard);
            }
            const storedData = localStorage.getItem(this.STORAGE_KEY);
            if (storedData) {
                const state: ZakatState = JSON.parse(storedData);
                this.updateStateFromData(state);
            }
        } catch (error) {
            console.error('Error loading Zakat state from storage:', error);
        }
    }

    private updateStateFromData(state: ZakatState): void {
        // Merge stored asset categories with defaults to ensure new fields (like PF/NPS) appear
        if (state.assetCategories) {
            const mergedAssets = this.defaultAssetCategories.map(defaultCat => {
                const storedCat = state.assetCategories.find(sc => sc.id === defaultCat.id);
                return storedCat ? { ...defaultCat, amount: storedCat.amount, enabled: storedCat.enabled } : defaultCat;
            });
            this.assetCategories.set(mergedAssets);
        } else {
            this.assetCategories.set(this.defaultAssetCategories);
        }

        this.liabilities.set(state.liabilities || this.defaultLiabilities);
        this.selectedCurrencyCode.set(state.selectedCurrencyCode || this.currencies[0].code);
    }

    private saveToStorage(state: ZakatState): void {
        if (!this.isBrowser) return;

        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
        } catch (error) {
            console.error('Error saving Zakat state to storage:', error);
        }
    }

    updateAssetAmount(id: string, amount: number): void {
        this.assetCategories.update(categories =>
            categories.map(cat => cat.id === id ? { ...cat, amount } : cat)
        );
    }

    toggleAssetEnabled(id: string, enabled: boolean): void {
        this.assetCategories.update(categories =>
            categories.map(cat => cat.id === id ? { ...cat, enabled } : cat)
        );
    }

    updateLiabilities(liabilities: Partial<Liabilities>): void {
        this.liabilities.update(l => ({ ...l, ...liabilities }));
    }

    setCurrency(code: string): void {
        this.selectedCurrencyCode.set(code);
    }

    setNisabStandard(standard: NisabStandard): void {
        this.nisabStandard.set(standard);
        if (!this.isBrowser) return;
        try {
            localStorage.setItem(this.NISAB_STANDARD_KEY, standard);
        } catch {
            // Ignore storage errors
        }
    }

    resetCalculator(): void {
        this.assetCategories.set(this.defaultAssetCategories.map(cat => ({ ...cat, amount: 0, enabled: true })));
        this.liabilities.set(this.defaultLiabilities);
        // Keep currency as is or reset to default? Usually keep currency is better.
    }

    saveCalculationToBackend(): Observable<boolean> {
        const state: ZakatState = {
            assetCategories: this.assetCategories(),
            liabilities: this.liabilities(),
            selectedCurrencyCode: this.selectedCurrencyCode()
        };

        return this.httpClient.post<{ message: string, id: string }>(`${environment.apiBaseUrl}/calculator/zakat/save`, state)
            .pipe(
                map(() => true),
                catchError(error => {
                    console.error('Error saving calculation:', error);
                    return of(false);
                })
            );
    }

    // Contribution Methods
    addContribution(contribution: ContributionCreate): Observable<boolean> {
        return this.httpClient.post<ZakatContribution>(`${environment.apiBaseUrl}/calculator/zakat/contributions`, contribution)
            .pipe(
                tap(() => {
                    // Refresh contributions and summary after adding
                    this.loadContributions();
                    this.loadContributionSummary();
                }),
                map(() => true),
                catchError(error => {
                    console.error('Error adding contribution:', error);
                    return of(false);
                })
            );
    }

    loadContributions(page: number = 1, pageSize: number = 20): void {
        this.httpClient.get<ContributionListResponse>(
            `${environment.apiBaseUrl}/calculator/zakat/contributions?page=${page}&page_size=${pageSize}`
        )
            .pipe(
                catchError(error => {
                    console.error('Error loading contributions:', error);
                    return of({ contributions: [], total_count: 0, page: 1, page_size: 20, total_pages: 0 });
                })
            )
            .subscribe(response => {
                // Convert date strings to Date objects
                const contributions = response.contributions.map(c => ({
                    ...c,
                    contribution_date: new Date(c.contribution_date),
                    created_at: new Date(c.created_at)
                }));
                this.contributions.set(contributions);
            });
    }

    loadContributionSummary(): void {
        this.httpClient.get<ContributionSummary>(`${environment.apiBaseUrl}/calculator/zakat/contributions/summary`)
            .pipe(
                catchError(error => {
                    console.error('Error loading contribution summary:', error);
                    return of(null);
                })
            )
            .subscribe(summary => {
                if (summary && summary.last_contribution_date) {
                    summary.last_contribution_date = new Date(summary.last_contribution_date);
                }
                this.contributionSummary.set(summary);
            });
    }

    reverseContribution(contributionId: string, notes?: string): Observable<boolean> {
        const payload = notes ? { notes } : {};
        return this.httpClient.post<ZakatContribution>(
            `${environment.apiBaseUrl}/calculator/zakat/contributions/${contributionId}/reverse`,
            payload
        )
            .pipe(
                tap(() => {
                    // Reload contributions and summary after successful reversal
                    this.loadContributions();
                    this.loadContributionSummary();
                }),
                map(() => true),
                catchError(error => {
                    console.error('Error reversing contribution:', error);
                    return of(false);
                })
            );
    }

    resetContributions(): Observable<boolean> {
        return this.httpClient.delete<{ message: string, deleted_count: number }>(
            `${environment.apiBaseUrl}/calculator/zakat/contributions`
        ).pipe(
            tap(() => {
                // Reload contributions and summary after successful reset
                this.loadContributions();
                this.loadContributionSummary();
            }),
            map(() => true),
            catchError(error => {
                console.error('Error resetting contributions:', error);
                return of(false);
            })
        );
    }
}
