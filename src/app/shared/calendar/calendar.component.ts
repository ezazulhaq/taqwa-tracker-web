import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import moment from 'moment-hijri';
import { SalahAppService } from '../../service/salah-app.service';

interface SharedCalendarCell {
  day: number;
  hijriDay: number;
  isToday: boolean;
  isSelected: boolean;
  isFriday: boolean;
  key: string;
}

@Component({
  selector: 'app-calendar',
  imports: [],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class CalendarComponent {
  private readonly salahService = inject(SalahAppService);

  selected = input<Date | null>(null);
  showHijri = input<boolean>(true);

  dateSelected = output<Date>();
  closed = output<void>();

  private readonly initialDate = new Date();
  viewYear = signal<number>(this.initialDate.getFullYear());
  viewMonth = signal<number>(this.initialDate.getMonth());
  internalSelected = signal<Date | null>(null);
  showMonthYearPicker = signal<boolean>(false);

  readonly daysOfWeek = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  readonly monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  constructor() {
    effect(() => {
      const external = this.selected();
      if (external && !Number.isNaN(external.getTime())) {
        this.internalSelected.set(external);
        this.viewYear.set(external.getFullYear());
        this.viewMonth.set(external.getMonth());
      }
    });
  }

  readonly activeSelectedDate = computed(() => this.selected() ?? this.internalSelected());

  readonly currentMonthLabel = computed(() => this.monthNames[this.viewMonth()]);

  readonly hijriMonthSpan = computed(() => {
    const offset = this.salahService.hijriOffset();
    const startAdjusted = moment({ year: this.viewYear(), month: this.viewMonth(), day: 1 }).add(
      offset,
      'days',
    );
    const endAdjusted = moment({ year: this.viewYear(), month: this.viewMonth(), day: 1 })
      .endOf('month')
      .add(offset, 'days');

    const startMonth = startAdjusted.format('iMMMM');
    const startYear = startAdjusted.format('iYYYY');
    const endMonth = endAdjusted.format('iMMMM');
    const endYear = endAdjusted.format('iYYYY');

    if (startMonth === endMonth && startYear === endYear) {
      return `${startMonth} ${startYear} H`;
    }
    if (startYear === endYear) {
      return `${startMonth} – ${endMonth} ${endYear} H`;
    }
    return `${startMonth} ${startYear} – ${endMonth} ${endYear} H`;
  });

  readonly leadingBlanks = computed(() => {
    const firstDayOfWeek = new Date(this.viewYear(), this.viewMonth(), 1).getDay();
    return Array.from({ length: firstDayOfWeek }, (_, idx) => idx);
  });

  readonly calendarCells = computed<SharedCalendarCell[]>(() => {
    const year = this.viewYear();
    const month = this.viewMonth();
    const offset = this.salahService.hijriOffset();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDate = today.getDate();

    const activeSel = this.activeSelectedDate();
    const selYear = activeSel?.getFullYear();
    const selMonth = activeSel?.getMonth();
    const selDate = activeSel?.getDate();

    const cells: SharedCalendarCell[] = [];
    for (let day = 1; day <= totalDays; day++) {
      const gDate = new Date(year, month, day);
      const hijriAdjusted = moment(gDate).add(offset, 'days');
      const hijriDay = parseInt(hijriAdjusted.format('iD'), 10);

      cells.push({
        day,
        hijriDay,
        isToday: year === todayYear && month === todayMonth && day === todayDate,
        isSelected:
          activeSel !== null && year === selYear && month === selMonth && day === selDate,
        isFriday: gDate.getDay() === 5,
        key: `${year}-${month}-${day}`,
      });
    }

    return cells;
  });

  prevMonth(): void {
    const month = this.viewMonth();
    if (month === 0) {
      this.viewMonth.set(11);
      this.viewYear.update((y) => y - 1);
    } else {
      this.viewMonth.set(month - 1);
    }
  }

  nextMonth(): void {
    const month = this.viewMonth();
    if (month === 11) {
      this.viewMonth.set(0);
      this.viewYear.update((y) => y + 1);
    } else {
      this.viewMonth.set(month + 1);
    }
  }

  toggleMonthYearPicker(): void {
    this.showMonthYearPicker.update((open) => !open);
  }

  onMonthSelectChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.viewMonth.set(parseInt(target.value, 10));
  }

  onYearInputChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const parsed = parseInt(target.value, 10);
    if (!Number.isNaN(parsed) && parsed >= 1900 && parsed <= 2200) {
      this.viewYear.set(parsed);
    }
  }

  selectDate(day: number): void {
    const picked = new Date(this.viewYear(), this.viewMonth(), day);
    this.internalSelected.set(picked);
    this.dateSelected.emit(picked);
  }

  selectToday(): void {
    const today = new Date();
    this.viewYear.set(today.getFullYear());
    this.viewMonth.set(today.getMonth());
    this.internalSelected.set(today);
    this.dateSelected.emit(today);
  }

  closePopup(): void {
    this.closed.emit();
  }

  onEscape(): void {
    if (this.showMonthYearPicker()) {
      this.showMonthYearPicker.set(false);
    } else {
      this.closed.emit();
    }
  }
}
