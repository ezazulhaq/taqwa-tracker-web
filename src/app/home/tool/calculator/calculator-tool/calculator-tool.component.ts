import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../../shared/toast/toast.service';

@Component({
    selector: 'app-calculator-tool',
    imports: [],
    templateUrl: './calculator-tool.component.html',
    styleUrl: './calculator-tool.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        '(document:keydown.escape)': 'closeIfOpen()'
    }
})
export class CalculatorToolComponent {
    private readonly toastService = inject(ToastService);

    readonly isOpen = signal(false);
    readonly display = signal('0');
    readonly firstOperand = signal<number | null>(null);
    readonly operator = signal<string | null>(null);
    private readonly waitForSecondOperand = signal(false);

    toggle(): void {
        this.isOpen.update(val => !val);
    }

    closeIfOpen(): void {
        if (this.isOpen()) {
            this.isOpen.set(false);
        }
    }

    appendDigit(digit: string): void {
        if (this.waitForSecondOperand()) {
            this.display.set(digit);
            this.waitForSecondOperand.set(false);
        } else {
            const current = this.display();
            if (current.length >= 14) return;
            this.display.set(current === '0' ? digit : current + digit);
        }
    }

    appendDecimal(): void {
        if (this.waitForSecondOperand()) {
            this.display.set('0.');
            this.waitForSecondOperand.set(false);
            return;
        }
        if (!this.display().includes('.')) {
            this.display.set(this.display() + '.');
        }
    }

    backspace(): void {
        if (this.waitForSecondOperand()) return;
        const current = this.display();
        if (current.length <= 1 || (current.length === 2 && current.startsWith('-'))) {
            this.display.set('0');
        } else {
            this.display.set(current.slice(0, -1));
        }
    }

    clear(): void {
        this.display.set('0');
        this.firstOperand.set(null);
        this.operator.set(null);
        this.waitForSecondOperand.set(false);
    }

    setOperator(op: string): void {
        const inputValue = parseFloat(this.display());

        if (this.operator() && this.waitForSecondOperand()) {
            this.operator.set(op);
            return;
        }

        if (this.firstOperand() === null) {
            this.firstOperand.set(inputValue);
        } else if (this.operator()) {
            const result = this.calculateOperation(this.firstOperand()!, inputValue, this.operator()!);
            this.display.set(this.formatResult(result));
            this.firstOperand.set(result);
        }

        this.waitForSecondOperand.set(true);
        this.operator.set(op);
    }

    calculate(): void {
        const inputValue = parseFloat(this.display());
        const op = this.operator();
        const first = this.firstOperand();

        if (op && first !== null) {
            const result = this.calculateOperation(first, inputValue, op);
            this.display.set(this.formatResult(result));
            this.firstOperand.set(null);
            this.operator.set(null);
            this.waitForSecondOperand.set(false);
        }
    }

    copyResult(): void {
        const value = this.display();
        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(value).then(() => {
                this.toastService.show(`Copied ${value} to clipboard`);
            }).catch(() => {
                this.toastService.show('Could not copy value', 'error');
            });
        }
    }

    getOperatorSymbol(op: string | null): string {
        switch (op) {
            case '/': return '÷';
            case '*': return '×';
            case '-': return '−';
            case '+': return '+';
            default: return '';
        }
    }

    private formatResult(value: number): string {
        if (!Number.isFinite(value)) return '0';
        return String(Number(value.toFixed(6)));
    }

    private calculateOperation(first: number, second: number, op: string): number {
        switch (op) {
            case '+': return first + second;
            case '-': return first - second;
            case '*': return first * second;
            case '/': return second !== 0 ? first / second : 0;
            default: return second;
        }
    }
}
