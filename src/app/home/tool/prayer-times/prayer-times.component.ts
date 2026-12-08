import { DatePipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import moment from 'moment-hijri';
import { NamazTimes } from '../../../model/namaz-time.model';
import { OpenStreetMapResponse } from '../../../model/open-stream-map.model';
import { NotificationService } from '../../../service/notification.service';
import { SalahAppService } from '../../../service/salah-app.service';
import { CalendarComponent } from '../../../shared/calendar/calendar.component';
import { PrayerTimeInfo } from './prayer-times.model';
import { RakatComponent } from './rakat/rakat.component';
import { rakats } from './rakat/rakat.contant';

interface NextPrayerHero {
  readonly key: string;
  readonly label: string;
  readonly time: Date;
  readonly countdown: string;
  readonly isTomorrow: boolean;
}

@Component({
  selector: 'app-prayer-times',
  imports: [DatePipe, RouterLink, CalendarComponent, RakatComponent],
  templateUrl: './prayer-times.component.html',
  styleUrl: './prayer-times.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !bg-transparent dark:!bg-transparent relative isolate overflow-hidden'
  }
})
export class PrayerTimesComponent implements OnInit {
  private readonly prayerService = inject(SalahAppService);
  protected readonly notificationService = inject(NotificationService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly address = signal<string>('');
  readonly isLoadingAddress = signal<boolean>(true);
  readonly isCalendarVisible = signal<boolean>(false);
  readonly selectedDate = signal<Date>(new Date());
  readonly haveLocationAccess = signal<boolean>(true);
  readonly prayerName = signal<string>('');
  readonly currentTime = signal<Date>(new Date());

  private readonly todayPrayerTimes = signal<NamazTimes | null>(null);
  private readonly tomorrowPrayerTimes = signal<NamazTimes | null>(null);
  private readonly selectedPrayerTimes = signal<NamazTimes | null>(null);
  readonly isLoadingTimes = signal<boolean>(true);
  readonly locationError = toSignal(this.prayerService.error$, { initialValue: null });

  readonly isHanafi = computed(() => this.prayerService.isHanafi());
  readonly calculationMethodLabel = computed(() =>
    this.isHanafi() ? 'Hanafi · Moonsighting Committee' : 'Standard · Muslim World League'
  );
  readonly calculationShortLabel = computed(() =>
    this.isHanafi() ? 'Hanafi' : 'Standard'
  );

  readonly hijriDateLabel = computed(() => {
    const offset = this.prayerService.hijriOffset();
    const adjusted = moment(this.selectedDate()).add(offset, 'days');
    return `${adjusted.format('iD iMMMM, iYYYY')} AH`;
  });

  readonly isTodaySelected = computed(() => {
    const selected = this.selectedDate();
    const now = this.currentTime();
    return (
      selected.getFullYear() === now.getFullYear() &&
      selected.getMonth() === now.getMonth() &&
      selected.getDate() === now.getDate()
    );
  });

  // Calculates continuous opacities for the 4 sky layers based on today's dynamic prayer times
  readonly opacities = computed(() => {
    const time = this.currentTime();
    const hourFloat = this.getDecimalHours(time);
    const prayers = this.todayPrayerTimes();

    const sunrise = prayers ? this.getDecimalHours(prayers.sunrise) : 6;
    const sunset = prayers ? this.getDecimalHours(prayers.maghrib) : 18;
    const transitionDuration = 1.5;

    let night = 0;
    let dawn = 0;
    let day = 0;
    let sunsetOpacity = 0;

    if (hourFloat < sunrise - transitionDuration) {
      night = 1;
    } else if (hourFloat < sunrise) {
      const progress = (hourFloat - (sunrise - transitionDuration)) / transitionDuration;
      night = 1 - progress;
      dawn = progress;
    } else if (hourFloat < sunrise + transitionDuration) {
      const progress = (hourFloat - sunrise) / transitionDuration;
      dawn = 1 - progress;
      day = progress;
    } else if (hourFloat < sunset - transitionDuration) {
      day = 1;
    } else if (hourFloat < sunset) {
      const progress = (hourFloat - (sunset - transitionDuration)) / transitionDuration;
      day = 1 - progress;
      sunsetOpacity = progress;
    } else if (hourFloat < sunset + transitionDuration) {
      const progress = (hourFloat - sunset) / transitionDuration;
      sunsetOpacity = 1 - progress;
      night = progress;
    } else {
      night = 1;
    }

    return { night, dawn, day, sunset: sunsetOpacity };
  });

  readonly skyPhaseLabel = computed(() => {
    const o = this.opacities();
    if (o.dawn >= o.day && o.dawn >= o.night && o.dawn >= o.sunset) return 'Dawn Sky';
    if (o.sunset >= o.day && o.sunset >= o.night && o.sunset >= o.dawn) return 'Sunset Glow';
    if (o.day >= o.night) return 'Daylight';
    return 'Night Sky';
  });

  // Calculates the positions and opacities of the sun and moon along an arc
  readonly celestialPositions = computed(() => {
    const time = this.currentTime();
    const hourFloat = this.getDecimalHours(time);
    const prayers = this.todayPrayerTimes();

    const sunrise = prayers ? this.getDecimalHours(prayers.sunrise) : 6;
    const sunset = prayers ? this.getDecimalHours(prayers.maghrib) : 18;

    let sunX = 50;
    let sunY = 110;
    let sunOpacity = 0;

    if (hourFloat >= sunrise && hourFloat <= sunset) {
      const progress = (hourFloat - sunrise) / (sunset - sunrise);
      sunX = progress * 100;
      sunY = 400 * Math.pow(progress - 0.5, 2) + 10;
      sunOpacity = 1;
    } else if (hourFloat >= sunrise - 0.5 && hourFloat < sunrise) {
      sunX = 0;
      sunY = 110;
      sunOpacity = (hourFloat - (sunrise - 0.5)) * 2;
    } else if (hourFloat > sunset && hourFloat <= sunset + 0.5) {
      sunX = 100;
      sunY = 110;
      sunOpacity = 1 - (hourFloat - sunset) * 2;
    }

    let moonX = 50;
    let moonY = 110;
    let moonOpacity = 0;

    const moonStart = sunset;
    const moonEnd = sunrise + 24;
    const moonCurrent = hourFloat < sunset ? hourFloat + 24 : hourFloat;

    if (moonCurrent >= moonStart && moonCurrent <= moonEnd) {
      const progress = (moonCurrent - moonStart) / (moonEnd - moonStart);
      moonX = progress * 100;
      moonY = 400 * Math.pow(progress - 0.5, 2) + 10;
      moonOpacity = 1;
    } else if (moonCurrent >= moonStart - 0.5 && moonCurrent < moonStart) {
      moonX = 0;
      moonY = 110;
      moonOpacity = (moonCurrent - (moonStart - 0.5)) * 2;
    } else if (moonCurrent > moonEnd && moonCurrent <= moonEnd + 0.5) {
      moonX = 100;
      moonY = 110;
      moonOpacity = 1 - (moonCurrent - moonEnd) * 2;
    }

    return {
      sun: { x: sunX, y: sunY, opacity: sunOpacity },
      moon: { x: moonX, y: moonY, opacity: moonOpacity }
    };
  });

  readonly prayerRows = computed<PrayerTimeInfo[]>(() => {
    const times = this.selectedPrayerTimes();
    if (!times) return [];

    const now = this.currentTime();
    const isToday = this.isTodaySelected();

    const sorted: PrayerTimeInfo[] = Object.entries(times)
      .map(([key, value]): PrayerTimeInfo => {
        const resolvedKey = value.getDay() === 5 && key === 'dhuhr' ? 'jummah' : key;
        return {
          key: resolvedKey,
          label: this.formatPrayerLabel(resolvedKey),
          value: new Date(value),
          isCurrent: false,
          isNext: false,
          isInteractive: resolvedKey !== 'sunrise',
          rakatSummary: this.getRakatSummary(resolvedKey)
        };
      })
      .sort((a, b) => a.value.getTime() - b.value.getTime());

    if (isToday && sorted.length > 0) {
      const nextIndex = sorted.findIndex(item => item.value.getTime() > now.getTime());
      const currentIndex = nextIndex === -1
        ? sorted.length - 1
        : nextIndex === 0
          ? sorted.length - 1
          : nextIndex - 1;

      sorted[currentIndex] = { ...sorted[currentIndex], isCurrent: true };
      if (nextIndex !== -1) {
        sorted[nextIndex] = { ...sorted[nextIndex], isNext: true };
      }
    }

    return sorted;
  });

  readonly currentPrayerLabel = computed<string>(() => {
    const times = this.todayPrayerTimes();
    if (!times) return '';
    const now = this.currentTime();
    const sorted = this.sortDayEntries(times);
    const nextIndex = sorted.findIndex(item => item.value.getTime() > now.getTime());
    const currentIndex = nextIndex === -1
      ? sorted.length - 1
      : nextIndex === 0
        ? sorted.length - 1
        : nextIndex - 1;
    return this.formatPrayerLabel(sorted[currentIndex].key);
  });

  readonly nextPrayerHero = computed<NextPrayerHero | null>(() => {
    const times = this.todayPrayerTimes();
    if (!times) return null;

    const now = this.currentTime();
    const sorted = this.sortDayEntries(times);
    const nextEntry = sorted.find(item => item.value.getTime() > now.getTime());

    if (nextEntry) {
      return {
        key: nextEntry.key,
        label: this.formatPrayerLabel(nextEntry.key),
        time: nextEntry.value,
        countdown: this.formatCountdown(nextEntry.value.getTime() - now.getTime()),
        isTomorrow: false
      };
    }

    const tomorrow = this.tomorrowPrayerTimes();
    const fallbackFajr = new Date(times.fajr);
    fallbackFajr.setDate(fallbackFajr.getDate() + 1);
    const tomorrowFajr = tomorrow ? new Date(tomorrow.fajr) : fallbackFajr;

    return {
      key: 'fajr',
      label: 'Fajr',
      time: tomorrowFajr,
      countdown: this.formatCountdown(tomorrowFajr.getTime() - now.getTime()),
      isTomorrow: true
    };
  });

  constructor() {
    effect(() => {
      if (this.locationError() || !this.haveLocationAccess()) {
        this.isLoadingTimes.set(false);
        this.isLoadingAddress.set(false);
      }
    });

    effect((onCleanup) => {
      const date = this.selectedDate();
      const hanafi = this.prayerService.isHanafi();
      this.isLoadingTimes.set(!this.locationError() && this.haveLocationAccess());

      const sub = this.prayerService.getPrayerTimes(date, hanafi).subscribe({
        next: (times) => {
          this.selectedPrayerTimes.set(times);
          if (times !== null) {
            this.isLoadingTimes.set(false);
          }
        },
        error: () => {
          this.isLoadingTimes.set(false);
        }
      });

      onCleanup(() => sub.unsubscribe());
    });

    effect((onCleanup) => {
      const hanafi = this.prayerService.isHanafi();
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const subToday = this.prayerService.getPrayerTimes(today, hanafi).subscribe(times => {
        this.todayPrayerTimes.set(times);
      });
      const subTomorrow = this.prayerService.getPrayerTimes(tomorrow, hanafi).subscribe(times => {
        this.tomorrowPrayerTimes.set(times);
      });

      onCleanup(() => {
        subToday.unsubscribe();
        subTomorrow.unsubscribe();
      });
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      const intervalId = setInterval(() => {
        this.currentTime.set(new Date());
      }, 1000);
      this.destroyRef.onDestroy(() => clearInterval(intervalId));

      this.checkLocationPermission();
    }

    this.fetchAddress();
  }

  refreshLocation(): void {
    this.isLoadingAddress.set(true);
    this.prayerService.getLocation();
    if (isPlatformBrowser(this.platformId)) {
      this.checkLocationPermission();
    }
    this.fetchAddress();
  }

  private checkLocationPermission(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.haveLocationAccess.set(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => this.haveLocationAccess.set(true),
      () => this.haveLocationAccess.set(false)
    );
  }

  fetchAddress(): void {
    this.isLoadingAddress.set(true);
    this.prayerService.getAddress().subscribe({
      next: (response: OpenStreetMapResponse | null) => {
        this.address.set(response ? response.display_name : '');
        this.isLoadingAddress.set(false);
      },
      error: () => {
        this.address.set('');
        this.isLoadingAddress.set(false);
      }
    });
  }

  changeSelectedDate(direction: 'previous' | 'next'): void {
    const newDate = new Date(this.selectedDate());
    newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
    this.selectedDate.set(newDate);
  }

  onDateSelected(newDate: Date): void {
    this.isCalendarVisible.set(false);
    this.selectedDate.set(newDate);
  }

  jumpToToday(): void {
    this.isCalendarVisible.set(false);
    this.selectedDate.set(new Date());
  }

  toggleCalculationMethod(): void {
    this.prayerService.toggleHanafi();
  }

  openRakatModal(prayer: PrayerTimeInfo): void {
    if (!prayer.isInteractive) return;
    this.prayerName.set(prayer.key);
  }

  closeRakatModal(): void {
    this.prayerName.set('');
  }

  private getDecimalHours(date: Date): number {
    return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  }

  private sortDayEntries(times: NamazTimes): { key: string; value: Date }[] {
    return Object.entries(times)
      .map(([key, value]) => ({
        key: value.getDay() === 5 && key === 'dhuhr' ? 'jummah' : key,
        value: new Date(value)
      }))
      .sort((a, b) => a.value.getTime() - b.value.getTime());
  }

  private formatPrayerLabel(key: string): string {
    switch (key) {
      case 'jummah': return "Jumu'ah";
      case 'fajr': return 'Fajr';
      case 'sunrise': return 'Sunrise';
      case 'dhuhr': return 'Dhuhr';
      case 'asr': return 'Asr';
      case 'maghrib': return 'Maghrib';
      case 'isha': return 'Isha';
      case 'tahajjud': return 'Tahajjud';
      default: return key;
    }
  }

  private getRakatSummary(key: string): string {
    if (key === 'sunrise') return 'Solar rise · Non-prayer window';
    const entry = rakats.find(r => r.name === key);
    if (!entry) return '';

    const parts: string[] = [];
    if (entry.before_fard.sunnah && entry.before_fard.sunnah !== 0) {
      parts.push(`${entry.before_fard.sunnah} Sunnah`);
    }
    if (entry.fard && entry.fard !== 0) {
      parts.push(`${entry.fard} Fard`);
    }
    if (entry.after_fard.sunnah && entry.after_fard.sunnah !== 0) {
      parts.push(`${entry.after_fard.sunnah} Sunnah`);
    }
    if (entry.after_fard.nafl && entry.after_fard.nafl !== 0) {
      parts.push(`${entry.after_fard.nafl} Nafl`);
    }
    if (entry.after_fard.wajib && entry.after_fard.wajib !== 0) {
      parts.push(`${entry.after_fard.wajib} Wajib`);
    }
    return parts.join(' · ');
  }

  private formatCountdown(diffMs: number): string {
    const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (val: number) => String(val).padStart(2, '0');

    if (hours > 0) {
      return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
    }
    return `${minutes}m ${pad(seconds)}s`;
  }
}
