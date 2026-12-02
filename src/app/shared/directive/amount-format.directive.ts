import { Directive, ElementRef, effect, forwardRef, inject, input, output } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Directive({
    selector: '[appAmountFormat]',
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => AmountFormatDirective),
            multi: true
        }
    ],
    host: {
        '(input)': 'onInput($event)',
        '(blur)': 'onBlur()',
        '(focus)': 'onFocus()'
    }
})
export class AmountFormatDirective implements ControlValueAccessor {
    readonly currencyCode = input<string>('USD', { alias: 'appAmountFormat' });
    readonly amountValue = input<number | undefined>(undefined);
    readonly amountChange = output<number>();

    private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
    private onChange: (value: number) => void = () => {};
    private onTouched: () => void = () => {};
    private innerValue = 0;
    private isFocused = false;

    constructor() {
        effect(() => {
            const code = this.currencyCode();
            const boundValue = this.amountValue();
            if (boundValue !== undefined) {
                const previousValue = this.innerValue;
                this.innerValue = boundValue || 0;
                if (!this.isFocused && code) {
                    this.formatValue();
                } else if (this.innerValue === 0 && previousValue !== 0) {
                    this.formatValue();
                }
            } else if (!this.isFocused && code) {
                this.formatValue();
            }
        });
    }

    onInput(event: Event): void {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;

        // Allow digits and at most one decimal point
        const cleaned = target.value.replace(/[^0-9.]/g, '');
        const parts = cleaned.split('.');
        const normalized = parts.length > 1
            ? `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`
            : cleaned;

        if (target.value !== normalized) {
            target.value = normalized;
        }

        const parsed = parseFloat(normalized);
        const numericValue = Number.isFinite(parsed) ? parsed : 0;
        this.innerValue = numericValue;
        this.onChange(numericValue);
        this.amountChange.emit(numericValue);
    }

    onBlur(): void {
        this.isFocused = false;
        this.onTouched();
        this.formatValue();
    }

    onFocus(): void {
        this.isFocused = true;
        this.el.nativeElement.value = this.innerValue === 0 ? '' : this.innerValue.toString();
    }

    writeValue(value: number): void {
        this.innerValue = value || 0;
        if (!this.isFocused) {
            this.formatValue();
        }
    }

    registerOnChange(fn: (value: number) => void): void {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    setDisabledState(isDisabled: boolean): void {
        this.el.nativeElement.disabled = isDisabled;
    }

    private formatValue(): void {
        if (this.innerValue === 0) {
            this.el.nativeElement.value = '';
        } else {
            const locale = this.getLocaleByCurrency(this.currencyCode());
            this.el.nativeElement.value = new Intl.NumberFormat(locale, {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2
            }).format(this.innerValue);
        }
    }

    private getLocaleByCurrency(code: string): string {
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
        return mapping[code] || 'en-US';
    }
}
