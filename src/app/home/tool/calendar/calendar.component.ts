import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import moment from 'moment-hijri';
import {
  CalendarDay,
  CalendarHighlightFilter,
  ConvertedDateResult,
  ConverterDirection,
  EventCategory,
  IslamicEvent,
  MoonPhaseInfo,
  UpcomingEventItem,
} from './calendar.model';
import { SalahAppService } from '../../../service/salah-app.service';
import { CalendarComponent } from '../../../shared/calendar/calendar.component';

@Component({
  selector: 'app-islamic-calendar',
  imports: [RouterLink, CalendarComponent],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !max-w-5xl text-left',
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class IslamicCalendarComponent implements OnInit {
  readonly salahService = inject(SalahAppService);

  private readonly todayBaseline = moment();
  private readonly initialAdjustedHijri = this.todayBaseline
    .clone()
    .add(this.salahService.hijriOffset(), 'days');

  currentDate = signal(moment());
  calendarDays = signal<CalendarDay[]>([]);
  selectedDay = signal<CalendarDay | null>(null);

  activeHighlightFilter = signal<CalendarHighlightFilter>('all');
  showQuickJump = signal<boolean>(false);
  jumpMode = signal<'gregorian' | 'hijri'>('gregorian');

  // Quick-jump selectors
  jumpGregorianMonth = signal<number>(this.todayBaseline.month()); // 0..11
  jumpGregorianYear = signal<number>(this.todayBaseline.year());
  jumpHijriMonth = signal<number>(parseInt(this.initialAdjustedHijri.format('iM'), 10)); // 1..12
  jumpHijriYear = signal<number>(parseInt(this.initialAdjustedHijri.format('iYYYY'), 10));

  // Hijri <-> Gregorian Date Converter state
  converterDirection = signal<ConverterDirection>('g2h');
  converterGregorianInput = signal<string>(this.todayBaseline.format('YYYY-MM-DD'));
  showConverterCalendar = signal<boolean>(false);
  converterHijriDay = signal<number>(parseInt(this.initialAdjustedHijri.format('iD'), 10));
  converterHijriMonth = signal<number>(parseInt(this.initialAdjustedHijri.format('iM'), 10));
  converterHijriYear = signal<number>(parseInt(this.initialAdjustedHijri.format('iYYYY'), 10));

  readonly offsetOptions = [-2, -1, 0, 1, 2];

  readonly gregorianMonths = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  readonly hijriMonths = [
    'Muharram', 'Safar', 'Rabi\' al-Awwal', 'Rabi\' al-Thani',
    'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Sha\'ban',
    'Ramadan', 'Shawwal', 'Dhul-Qi\'dah', 'Dhul-Hijjah',
  ];

  readonly hijriMonthsShort = [
    'Muh', 'Saf', 'Rab I', 'Rab II',
    'Jum I', 'Jum II', 'Raj', 'Sha',
    'Ram', 'Shaw', 'Dhu Q', 'Dhu H',
  ];

  readonly weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  readonly hijriDaysList = Array.from({ length: 30 }, (_, index) => index + 1);

  readonly islamicEvents: IslamicEvent[] = [
    { month: 1, day: 1, name: 'Islamic New Year', description: 'First day of Muharram, beginning of the Islamic calendar year', type: 'major' },
    { month: 1, day: 9, name: 'Day of Tasu\'a', description: 'Recommended Sunnah day of fasting paired with Ashura', type: 'important' },
    { month: 1, day: 10, name: 'Day of Ashura', description: 'Blessed day of fasting commemorating Prophet Musa (AS)', type: 'major' },
    { month: 3, day: 12, name: 'Mawlid al-Nabi', description: 'Birth of Prophet Muhammad (ﷺ)', type: 'major' },
    { month: 7, day: 27, name: 'Isra and Mi\'raj', description: 'The Night Journey and Ascension of Prophet Muhammad (ﷺ)', type: 'major' },
    { month: 8, day: 15, name: 'Mid-Sha\'ban', description: 'Night of seeking forgiveness and blessings', type: 'important' },
    { month: 9, day: 1, name: 'First Day of Ramadan', description: 'Beginning of the blessed month of fasting', type: 'major' },
    { month: 9, day: 15, name: 'Mid-Ramadan', description: 'Halfway through the blessed month', type: 'special' },
    { month: 9, day: 21, name: 'Last 10 Nights Begin', description: 'Start of the most blessed nights, seek Laylat al-Qadr', type: 'important' },
    { month: 9, day: 27, name: 'Laylat al-Qadr (est.)', description: 'The Night of Power, better than a thousand months', type: 'major' },
    { month: 10, day: 1, name: 'Eid al-Fitr', description: 'Festival of Breaking the Fast', type: 'major' },
    { month: 10, day: 2, name: 'Eid al-Fitr (Day 2)', description: 'Second day of Eid al-Fitr celebration', type: 'major' },
    { month: 10, day: 3, name: 'Eid al-Fitr (Day 3)', description: 'Third day of Eid al-Fitr celebration', type: 'major' },
    { month: 12, day: 1, name: 'Start of Dhul-Hijjah', description: 'Beginning of the sacred month of Hajj and the best 10 days', type: 'important' },
    { month: 12, day: 8, name: 'Day of Tarwiyah', description: 'Pilgrims proceed to Mina', type: 'special' },
    { month: 12, day: 9, name: 'Day of Arafah', description: 'The best day of the year; Sunnah fast for non-pilgrims', type: 'major' },
    { month: 12, day: 10, name: 'Eid al-Adha', description: 'Festival of Sacrifice', type: 'major' },
    { month: 12, day: 11, name: 'Tashriq Day 1', description: 'Days of Tashriq, remembrance of Allah', type: 'important' },
    { month: 12, day: 12, name: 'Tashriq Day 2', description: 'Days of Tashriq, remembrance of Allah', type: 'important' },
    { month: 12, day: 13, name: 'Tashriq Day 3', description: 'Days of Tashriq, remembrance of Allah', type: 'important' },
  ];

  private readonly islamicEventsMap = new Map<string, IslamicEvent>(
    this.islamicEvents.map((event) => [`${event.month}-${event.day}`, event]),
  );

  constructor() {
    effect(() => {
      this.salahService.hijriOffset();
      this.generateCalendar();
    });
  }

  ngOnInit(): void {
    this.generateCalendar();
  }

  readonly currentMonthName = computed(() => this.currentDate().format('MMMM YYYY'));

  readonly currentHijriMonthSpan = computed(() => {
    const offset = this.salahService.hijriOffset();
    const startAdjusted = this.currentDate().clone().startOf('month').add(offset, 'days');
    const endAdjusted = this.currentDate().clone().endOf('month').add(offset, 'days');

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

  readonly offsetLabel = computed(() => {
    const offset = this.salahService.hijriOffset();
    if (offset === 0) return 'Offset 0d';
    return offset > 0 ? `Offset +${offset}d` : `Offset ${offset}d`;
  });

  readonly isViewingCurrentMonth = computed(() => {
    const today = moment();
    return (
      this.currentDate().month() === today.month() &&
      this.currentDate().year() === today.year()
    );
  });

  readonly activeLunarContext = computed(() => {
    const selected = this.selectedDay();
    if (selected) {
      return {
        label: selected.isToday ? 'Today' : selected.gregorianDate.format('MMM D, YYYY'),
        hijriLabel: `${selected.hijriDay} ${selected.hijriMonth} ${selected.hijriYear} H`,
        moonPhase: selected.moonPhase,
      };
    }

    const offset = this.salahService.hijriOffset();
    const todayAdjusted = moment().add(offset, 'days');
    const hijriDay = parseInt(todayAdjusted.format('iD'), 10);
    const hijriMonth = todayAdjusted.format('iMMMM');
    const hijriYear = parseInt(todayAdjusted.format('iYYYY'), 10);

    return {
      label: 'Today',
      hijriLabel: `${hijriDay} ${hijriMonth} ${hijriYear} H`,
      moonPhase: this.calculateMoonPhase(hijriDay),
    };
  });

  readonly fastingSummaryThisMonth = computed(() => {
    const days = this.calendarDays().filter((day) => day.isCurrentMonth);
    const whiteDaysCount = days.filter((day) => day.isWhiteDay).length;
    const totalFastingDays = days.filter((day) => day.isSunnahFast).length;
    return { whiteDaysCount, totalFastingDays };
  });

  readonly upcomingEvents = computed<UpcomingEventItem[]>(() => {
    const offset = this.salahService.hijriOffset();
    const today = moment().startOf('day');
    const events: UpcomingEventItem[] = [];

    for (let i = 0; i <= 90; i++) {
      const checkDate = today.clone().add(i, 'days');
      const adjustedDate = checkDate.clone().add(offset, 'days');
      const hijriMonth = parseInt(adjustedDate.format('iM'), 10);
      const hijriDay = parseInt(adjustedDate.format('iD'), 10);

      const event = this.islamicEventsMap.get(`${hijriMonth}-${hijriDay}`);
      if (event) {
        events.push({
          event,
          date: checkDate,
          hijriDateLabel: `${adjustedDate.format('iD')} ${adjustedDate.format('iMMMM')} ${adjustedDate.format('iYYYY')} H`,
          daysUntil: i,
          eventBgColor: this.getEventBgColor(event.type),
          eventTextColor: this.getEventTextColor(event.type),
          eventBorderColor: this.getEventBorderColor(event.type),
          eventColor: this.getEventColor(event.type),
        });
      }
    }

    return events.slice(0, 6);
  });

  readonly converterResult = computed<ConvertedDateResult>(() => {
    const offset = this.salahService.hijriOffset();
    const direction = this.converterDirection();

    if (direction === 'g2h') {
      const raw = this.converterGregorianInput();
      const parsed = moment(raw, 'YYYY-MM-DD', true);
      if (!parsed.isValid()) {
        return {
          isValid: false,
          gregorianFormatted: 'Select a valid Gregorian date',
          hijriFormatted: '—',
          weekday: '',
          isFastingProhibited: false,
        };
      }

      const adjusted = parsed.clone().add(offset, 'days');
      const hijriDay = parseInt(adjusted.format('iD'), 10);
      const hijriMonth = parseInt(adjusted.format('iM'), 10);
      const hijriYear = parseInt(adjusted.format('iYYYY'), 10);
      const hijriMonthName = adjusted.format('iMMMM');

      const event = this.islamicEventsMap.get(`${hijriMonth}-${hijriDay}`);
      const fasting = this.evaluateSunnahFasting(parsed, hijriMonth, hijriDay);

      return {
        isValid: true,
        gregorianFormatted: parsed.format('MMMM D, YYYY'),
        hijriFormatted: `${hijriDay} ${hijriMonthName} ${hijriYear} H`,
        weekday: parsed.format('dddd'),
        targetMoment: parsed,
        event,
        fastingLabel: fasting.fastingLabel,
        isFastingProhibited: fasting.isFastingProhibited,
        moonPhase: this.calculateMoonPhase(hijriDay),
      };
    }

    const hYear = Math.max(1300, Math.min(1600, this.converterHijriYear() || 1448));
    const hMonth = Math.max(1, Math.min(12, this.converterHijriMonth() || 1));
    let hDay = Math.max(1, Math.min(30, this.converterHijriDay() || 1));

    let hijriBase = moment(`${hYear}-${hMonth}-${hDay}`, 'iYYYY-iM-iD', true);
    if (!hijriBase.isValid() && hDay === 30) {
      hDay = 29;
      hijriBase = moment(`${hYear}-${hMonth}-${hDay}`, 'iYYYY-iM-iD', true);
    }

    if (!hijriBase.isValid()) {
      return {
        isValid: false,
        gregorianFormatted: 'Enter a valid Hijri date',
        hijriFormatted: '—',
        weekday: '',
        isFastingProhibited: false,
      };
    }

    const gregorianEquivalent = hijriBase.clone().subtract(offset, 'days');
    const event = this.islamicEventsMap.get(`${hMonth}-${hDay}`);
    const fasting = this.evaluateSunnahFasting(gregorianEquivalent, hMonth, hDay);

    return {
      isValid: true,
      gregorianFormatted: gregorianEquivalent.format('MMMM D, YYYY'),
      hijriFormatted: `${hDay} ${this.hijriMonths[hMonth - 1]} ${hYear} H`,
      weekday: gregorianEquivalent.format('dddd'),
      targetMoment: gregorianEquivalent,
      event,
      fastingLabel: fasting.fastingLabel,
      isFastingProhibited: fasting.isFastingProhibited,
      moonPhase: this.calculateMoonPhase(hDay),
    };
  });

  generateCalendar(): void {
    const date = this.currentDate();
    const startOfMonth = date.clone().startOf('month');
    const endOfMonth = date.clone().endOf('month');

    const startDate = startOfMonth.clone().startOf('week');
    const endDate = endOfMonth.clone().endOf('week');

    const days: CalendarDay[] = [];
    const cursor = startDate.clone();

    while (cursor.isSameOrBefore(endDate, 'day')) {
      days.push(this.createCalendarDay(cursor, date.month()));
      cursor.add(1, 'day');
    }

    this.calendarDays.set(days);

    // Keep open day details modal synchronized if offset changes while open
    const activeSelected = this.selectedDay();
    if (activeSelected) {
      const targetKey = activeSelected.gregorianDate.format('YYYY-MM-DD');
      const updatedMatch = days.find((d) => d.gregorianDate.format('YYYY-MM-DD') === targetKey);
      if (updatedMatch) {
        this.selectedDay.set(updatedMatch);
      }
    }
  }

  private createCalendarDay(date: moment.Moment, currentMonth: number): CalendarDay {
    const offset = this.salahService.hijriOffset();
    const adjustedHijriDate = date.clone().add(offset, 'days');

    const hijriDay = parseInt(adjustedHijriDate.format('iD'), 10);
    const hijriMonthNumber = parseInt(adjustedHijriDate.format('iM'), 10);
    const hijriMonthName = adjustedHijriDate.format('iMMMM');
    const hijriMonthShort = this.hijriMonthsShort[hijriMonthNumber - 1] ?? hijriMonthName.slice(0, 4);
    const hijriYear = parseInt(adjustedHijriDate.format('iYYYY'), 10);
    const gregorianDay = date.date();

    const isCurrentMonth = date.month() === currentMonth;
    const isToday = date.isSame(moment(), 'day');
    const isFriday = date.day() === 5;

    const event = this.islamicEventsMap.get(`${hijriMonthNumber}-${hijriDay}`);
    const fasting = this.evaluateSunnahFasting(date, hijriMonthNumber, hijriDay);
    const moonPhase = this.calculateMoonPhase(hijriDay);

    return {
      gregorianDate: date.clone(),
      hijriDate: `${hijriDay} ${hijriMonthName}`,
      hijriDay,
      hijriMonth: hijriMonthName,
      hijriMonthShort,
      hijriMonthNumber,
      hijriYear,
      gregorianDay,
      isCurrentMonth,
      isToday,
      isFriday,
      hasEvent: !!event,
      eventName: event?.name,
      eventType: event?.type,
      isSunnahFast: fasting.isSunnahFast,
      isWhiteDay: fasting.isWhiteDay,
      isMonThuFast: fasting.isMonThuFast,
      isFastingProhibited: fasting.isFastingProhibited,
      fastingLabel: fasting.fastingLabel,
      fastingDescription: fasting.fastingDescription,
      moonPhase,
      eventBgColor: this.getEventBgColor(event?.type),
      eventTextColor: this.getEventTextColor(event?.type),
      eventBorderColor: this.getEventBorderColor(event?.type),
      eventColor: this.getEventColor(event?.type),
      eventDetails: event,
    };
  }

  private evaluateSunnahFasting(
    date: moment.Moment,
    hijriMonthNumber: number,
    hijriDay: number,
  ): {
    isSunnahFast: boolean;
    isWhiteDay: boolean;
    isMonThuFast: boolean;
    isFastingProhibited: boolean;
    fastingLabel?: string;
    fastingDescription?: string;
  } {
    // Days where fasting is prohibited: Eid al-Fitr (1 Shawwal), Eid al-Adha (10 Dhul-Hijjah), Tashriq (11-13 Dhul-Hijjah)
    const isEidFitr = hijriMonthNumber === 10 && hijriDay === 1;
    const isEidAdhaOrTashriq = hijriMonthNumber === 12 && hijriDay >= 10 && hijriDay <= 13;

    if (isEidFitr || isEidAdhaOrTashriq) {
      return {
        isSunnahFast: false,
        isWhiteDay: false,
        isMonThuFast: false,
        isFastingProhibited: true,
        fastingLabel: 'Fasting Prohibited',
        fastingDescription: isEidFitr
          ? 'Fasting is prohibited on Eid al-Fitr.'
          : 'Fasting is prohibited on Eid al-Adha and the Days of Tashriq.',
      };
    }

    const isArafah = hijriMonthNumber === 12 && hijriDay === 9;
    const isAshura = hijriMonthNumber === 1 && hijriDay === 10;
    const isTasua = hijriMonthNumber === 1 && hijriDay === 9;
    const isWhiteDay = hijriDay === 13 || hijriDay === 14 || hijriDay === 15;
    const dayOfWeek = date.day();
    const isMonday = dayOfWeek === 1;
    const isThursday = dayOfWeek === 4;
    const isMonThuFast = isMonday || isThursday;

    if (isArafah) {
      return {
        isSunnahFast: true,
        isWhiteDay: false,
        isMonThuFast,
        isFastingProhibited: false,
        fastingLabel: 'Arafah Fast',
        fastingDescription: 'Recommended Sunnah fast for non-pilgrims; expiates sins of the previous and coming year.',
      };
    }

    if (isAshura || isTasua) {
      return {
        isSunnahFast: true,
        isWhiteDay: false,
        isMonThuFast,
        isFastingProhibited: false,
        fastingLabel: isAshura ? 'Ashura Fast' : 'Tasu\'a Fast',
        fastingDescription: isAshura
          ? 'Blessed Sunnah fast of the 10th of Muharram.'
          : 'Recommended Sunnah fast of the 9th of Muharram paired with Ashura.',
      };
    }

    if (isWhiteDay && isMonThuFast) {
      const weekdayLabel = isMonday ? 'Mon' : 'Thu';
      return {
        isSunnahFast: true,
        isWhiteDay: true,
        isMonThuFast: true,
        isFastingProhibited: false,
        fastingLabel: `White Day · ${weekdayLabel}`,
        fastingDescription: `Ayyam al-Bid (${hijriDay}th Hijri) coinciding with the ${isMonday ? 'Monday' : 'Thursday'} Sunnah fast.`,
      };
    }

    if (isWhiteDay) {
      return {
        isSunnahFast: true,
        isWhiteDay: true,
        isMonThuFast: false,
        isFastingProhibited: false,
        fastingLabel: 'White Day',
        fastingDescription: `Ayyam al-Bid (13th, 14th, 15th of the Hijri month) — the full moon Sunnah fasts.`,
      };
    }

    if (isMonThuFast) {
      return {
        isSunnahFast: true,
        isWhiteDay: false,
        isMonThuFast: true,
        isFastingProhibited: false,
        fastingLabel: isMonday ? 'Mon Fast' : 'Thu Fast',
        fastingDescription: `Weekly Sunnah fast recommended by the Prophet (ﷺ) on Mondays and Thursdays.`,
      };
    }

    return {
      isSunnahFast: false,
      isWhiteDay: false,
      isMonThuFast: false,
      isFastingProhibited: false,
    };
  }

  private calculateMoonPhase(hijriDay: number): MoonPhaseInfo {
    const safeDay = Math.max(1, Math.min(30, hijriDay));
    const phaseFraction = Math.min(0.999, Math.max(0.001, (safeDay - 0.5) / 29.53));
    const theta = phaseFraction * 2 * Math.PI;
    const illumination = Math.round(((1 - Math.cos(theta)) / 2) * 100);
    const rx = Number((Math.abs(Math.cos(theta)) * 26).toFixed(2));
    const isWaxing = phaseFraction <= 0.5;

    let litPath: string;
    if (isWaxing) {
      const sweepFlag = phaseFraction < 0.25 ? 0 : 1;
      litPath = `M 32 6 A 26 26 0 1 1 32 58 A ${rx} 26 0 0 ${sweepFlag} 32 6 Z`;
    } else {
      const sweepFlag = phaseFraction < 0.75 ? 0 : 1;
      litPath = `M 32 6 A 26 26 0 1 0 32 58 A ${rx} 26 0 0 ${sweepFlag} 32 6 Z`;
    }

    let phaseName: string;
    if (safeDay <= 2 || safeDay >= 29) {
      phaseName = 'New Crescent';
    } else if (safeDay <= 6) {
      phaseName = 'Waxing Crescent';
    } else if (safeDay <= 8) {
      phaseName = 'First Quarter';
    } else if (safeDay <= 12) {
      phaseName = 'Waxing Gibbous';
    } else if (safeDay <= 15) {
      phaseName = 'Full Moon (Badr)';
    } else if (safeDay <= 20) {
      phaseName = 'Waning Gibbous';
    } else if (safeDay <= 23) {
      phaseName = 'Last Quarter';
    } else {
      phaseName = 'Waning Crescent';
    }

    return {
      phaseName,
      illumination,
      lunarDay: safeDay,
      isWaxing,
      isWhiteDayWindow: safeDay >= 13 && safeDay <= 15,
      litPath,
    };
  }

  previousMonth(): void {
    this.currentDate.set(this.currentDate().clone().subtract(1, 'month'));
    this.syncQuickJumpFromCurrent();
    this.generateCalendar();
  }

  nextMonth(): void {
    this.currentDate.set(this.currentDate().clone().add(1, 'month'));
    this.syncQuickJumpFromCurrent();
    this.generateCalendar();
  }

  goToToday(): void {
    this.currentDate.set(moment());
    this.syncQuickJumpFromCurrent();
    this.generateCalendar();
  }

  setHighlightFilter(filter: CalendarHighlightFilter): void {
    this.activeHighlightFilter.set(filter);
  }

  isCellDimmed(day: CalendarDay): boolean {
    const filter = this.activeHighlightFilter();
    if (filter === 'fasting') {
      return !day.isSunnahFast;
    }
    if (filter === 'events') {
      return !day.hasEvent;
    }
    return false;
  }

  setHijriOffset(offset: number): void {
    this.salahService.setHijriOffset(offset);
  }

  toggleQuickJump(): void {
    this.showQuickJump.update((open) => {
      if (!open) {
        this.syncQuickJumpFromCurrent();
      }
      return !open;
    });
  }

  setJumpMode(mode: 'gregorian' | 'hijri'): void {
    this.jumpMode.set(mode);
  }

  onJumpGregorianMonthChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.jumpGregorianMonth.set(parseInt(target.value, 10));
  }

  onJumpGregorianYearChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const year = parseInt(target.value, 10);
    if (!Number.isNaN(year)) {
      this.jumpGregorianYear.set(year);
    }
  }

  onJumpHijriMonthChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.jumpHijriMonth.set(parseInt(target.value, 10));
  }

  onJumpHijriYearChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const year = parseInt(target.value, 10);
    if (!Number.isNaN(year)) {
      this.jumpHijriYear.set(year);
    }
  }

  applyQuickJump(): void {
    if (this.jumpMode() === 'gregorian') {
      const safeYear = Math.max(1920, Math.min(2150, this.jumpGregorianYear() || moment().year()));
      const safeMonth = Math.max(0, Math.min(11, this.jumpGregorianMonth()));
      this.currentDate.set(moment({ year: safeYear, month: safeMonth, day: 1 }));
      this.generateCalendar();
      this.showQuickJump.set(false);
      return;
    }

    const safeHijriYear = Math.max(1340, Math.min(1570, this.jumpHijriYear() || 1448));
    const safeHijriMonth = Math.max(1, Math.min(12, this.jumpHijriMonth()));
    const offset = this.salahService.hijriOffset();
    const target = moment(`${safeHijriYear}-${safeHijriMonth}-1`, 'iYYYY-iM-iD', true).subtract(
      offset,
      'days',
    );
    if (target.isValid()) {
      this.currentDate.set(target);
      this.generateCalendar();
      this.showQuickJump.set(false);
    }
  }

  private syncQuickJumpFromCurrent(): void {
    const curr = this.currentDate();
    this.jumpGregorianMonth.set(curr.month());
    this.jumpGregorianYear.set(curr.year());

    const adjusted = curr.clone().add(this.salahService.hijriOffset(), 'days');
    this.jumpHijriMonth.set(parseInt(adjusted.format('iM'), 10));
    this.jumpHijriYear.set(parseInt(adjusted.format('iYYYY'), 10));
  }

  jumpToUpcomingEvent(item: UpcomingEventItem): void {
    this.currentDate.set(item.date.clone());
    this.syncQuickJumpFromCurrent();
    this.generateCalendar();

    const targetKey = item.date.format('YYYY-MM-DD');
    const matchedDay = this.calendarDays().find(
      (day) => day.gregorianDate.format('YYYY-MM-DD') === targetKey,
    );
    if (matchedDay) {
      this.selectedDay.set(matchedDay);
    }
  }

  setConverterDirection(direction: ConverterDirection): void {
    this.converterDirection.set(direction);
  }

  readonly converterSelectedDate = computed<Date | null>(() => {
    const parsed = moment(this.converterGregorianInput(), 'YYYY-MM-DD', true);
    return parsed.isValid() ? parsed.toDate() : null;
  });

  readonly converterGregorianDisplay = computed<string>(() => {
    const parsed = moment(this.converterGregorianInput(), 'YYYY-MM-DD', true);
    return parsed.isValid() ? parsed.format('MMMM D, YYYY') : 'Select Gregorian Date';
  });

  toggleConverterCalendar(): void {
    this.showConverterCalendar.update((open) => !open);
  }

  closeConverterCalendar(): void {
    this.showConverterCalendar.set(false);
  }

  onConverterPopupDateSelected(picked: Date): void {
    this.converterGregorianInput.set(moment(picked).format('YYYY-MM-DD'));
    this.showConverterCalendar.set(false);
  }

  onConverterHijriDayChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.converterHijriDay.set(parseInt(target.value, 10));
  }

  onConverterHijriMonthChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.converterHijriMonth.set(parseInt(target.value, 10));
  }

  onConverterHijriYearChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const year = parseInt(target.value, 10);
    if (!Number.isNaN(year)) {
      this.converterHijriYear.set(year);
    }
  }

  jumpToConvertedDate(): void {
    const result = this.converterResult();
    if (!result.isValid || !result.targetMoment) return;

    this.currentDate.set(result.targetMoment.clone());
    this.syncQuickJumpFromCurrent();
    this.generateCalendar();

    const targetKey = result.targetMoment.format('YYYY-MM-DD');
    const matchedDay = this.calendarDays().find(
      (day) => day.gregorianDate.format('YYYY-MM-DD') === targetKey,
    );
    if (matchedDay) {
      this.selectedDay.set(matchedDay);
    }
  }

  selectDay(day: CalendarDay): void {
    this.selectedDay.set(day);
  }

  closeModal(): void {
    this.selectedDay.set(null);
  }

  onEscapeKey(): void {
    if (this.showConverterCalendar()) {
      this.closeConverterCalendar();
    } else if (this.selectedDay()) {
      this.closeModal();
    } else if (this.showQuickJump()) {
      this.showQuickJump.set(false);
    }
  }

  getDaysUntilText(days: number): string {
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `In ${days}d`;
  }

  getEventTypeLabel(type: EventCategory): string {
    switch (type) {
      case 'major':
        return 'Major Observance';
      case 'important':
        return 'Important Date';
      case 'special':
        return 'Special Day';
    }
  }

  private getEventColor(type?: EventCategory): string {
    switch (type) {
      case 'major':
        return 'bg-amber-500';
      case 'important':
        return 'bg-emerald-500';
      case 'special':
        return 'bg-sky-500';
      default:
        return 'bg-stone-400';
    }
  }

  private getEventBorderColor(type?: EventCategory): string {
    switch (type) {
      case 'major':
        return 'border-amber-200 dark:border-amber-800/80';
      case 'important':
        return 'border-emerald-200 dark:border-emerald-800/80';
      case 'special':
        return 'border-sky-200 dark:border-sky-800/80';
      default:
        return 'border-stone-200 dark:border-slate-700';
    }
  }

  private getEventBgColor(type?: EventCategory): string {
    switch (type) {
      case 'major':
        return 'bg-amber-50/90 dark:bg-amber-950/30';
      case 'important':
        return 'bg-emerald-50/90 dark:bg-emerald-950/30';
      case 'special':
        return 'bg-sky-50/90 dark:bg-sky-950/30';
      default:
        return 'bg-stone-50 dark:bg-slate-800/50';
    }
  }

  private getEventTextColor(type?: EventCategory): string {
    switch (type) {
      case 'major':
        return 'text-amber-900 dark:text-amber-200';
      case 'important':
        return 'text-emerald-900 dark:text-emerald-200';
      case 'special':
        return 'text-sky-900 dark:text-sky-200';
      default:
        return 'text-stone-800 dark:text-slate-200';
    }
  }
}