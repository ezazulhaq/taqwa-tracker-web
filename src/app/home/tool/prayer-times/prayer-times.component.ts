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

interface SkyStar {
  readonly id: number;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly fill: string;
  readonly group: 1 | 2 | 3 | 4;
}

const SKY_STARS: readonly SkyStar[] = [
  { id: 1, cx: 6.4, cy: 8.2, r: 1.5, fill: '#FFFFFF', group: 1 },
  { id: 2, cx: 13.8, cy: 19.4, r: 0.9, fill: '#E0F2FE', group: 2 },
  { id: 3, cx: 21.2, cy: 6.5, r: 1.8, fill: '#FEF3C7', group: 3 },
  { id: 4, cx: 27.6, cy: 27.1, r: 1.0, fill: '#FFFFFF', group: 4 },
  { id: 5, cx: 34.9, cy: 12.8, r: 1.3, fill: '#E0F2FE', group: 1 },
  { id: 6, cx: 42.1, cy: 22.3, r: 0.8, fill: '#FFFFFF', group: 2 },
  { id: 7, cx: 48.7, cy: 5.9, r: 1.6, fill: '#FEF3C7', group: 3 },
  { id: 8, cx: 56.3, cy: 17.6, r: 1.1, fill: '#FFFFFF', group: 4 },
  { id: 9, cx: 63.5, cy: 9.4, r: 1.9, fill: '#E0F2FE', group: 1 },
  { id: 10, cx: 71.2, cy: 24.8, r: 0.9, fill: '#FFFFFF', group: 2 },
  { id: 11, cx: 78.4, cy: 7.3, r: 1.4, fill: '#FEF3C7', group: 3 },
  { id: 12, cx: 86.1, cy: 18.2, r: 1.2, fill: '#FFFFFF', group: 4 },
  { id: 13, cx: 93.4, cy: 11.1, r: 1.7, fill: '#E0F2FE', group: 1 },
  { id: 14, cx: 9.7, cy: 33.6, r: 1.1, fill: '#FFFFFF', group: 2 },
  { id: 15, cx: 18.3, cy: 41.2, r: 1.5, fill: '#FEF3C7', group: 3 },
  { id: 16, cx: 24.8, cy: 52.4, r: 0.8, fill: '#FFFFFF', group: 4 },
  { id: 17, cx: 31.5, cy: 36.7, r: 1.2, fill: '#E0F2FE', group: 1 },
  { id: 18, cx: 39.2, cy: 48.9, r: 1.0, fill: '#FFFFFF', group: 2 },
  { id: 19, cx: 45.6, cy: 31.4, r: 1.7, fill: '#FFFFFF', group: 3 },
  { id: 20, cx: 53.1, cy: 43.8, r: 0.9, fill: '#E0F2FE', group: 4 },
  { id: 21, cx: 60.8, cy: 35.2, r: 1.4, fill: '#FEF3C7', group: 1 },
  { id: 22, cx: 67.9, cy: 50.6, r: 1.1, fill: '#FFFFFF', group: 2 },
  { id: 23, cx: 74.3, cy: 39.1, r: 1.6, fill: '#E0F2FE', group: 3 },
  { id: 24, cx: 82.6, cy: 46.4, r: 0.9, fill: '#FFFFFF', group: 4 },
  { id: 25, cx: 89.8, cy: 32.9, r: 1.3, fill: '#FEF3C7', group: 1 },
  { id: 26, cx: 96.1, cy: 44.5, r: 1.0, fill: '#FFFFFF', group: 2 },
  { id: 27, cx: 4.2, cy: 57.8, r: 1.2, fill: '#E0F2FE', group: 3 },
  { id: 28, cx: 15.1, cy: 64.2, r: 0.8, fill: '#FFFFFF', group: 4 },
  { id: 29, cx: 29.4, cy: 61.5, r: 1.3, fill: '#FFFFFF', group: 1 },
  { id: 30, cx: 41.8, cy: 66.9, r: 0.9, fill: '#FEF3C7', group: 2 },
  { id: 31, cx: 54.7, cy: 59.3, r: 1.2, fill: '#E0F2FE', group: 3 },
  { id: 32, cx: 69.1, cy: 65.1, r: 0.8, fill: '#FFFFFF', group: 4 },
  { id: 33, cx: 84.3, cy: 60.7, r: 1.4, fill: '#FFFFFF', group: 1 },
  { id: 34, cx: 91.7, cy: 67.8, r: 0.9, fill: '#E0F2FE', group: 2 },
  { id: 35, cx: 11.4, cy: 13.7, r: 0.7, fill: '#FFFFFF', group: 3 },
  { id: 36, cx: 36.8, cy: 21.5, r: 0.7, fill: '#E0F2FE', group: 4 },
  { id: 37, cx: 58.9, cy: 26.8, r: 0.8, fill: '#FFFFFF', group: 1 },
  { id: 38, cx: 79.6, cy: 14.9, r: 0.7, fill: '#FEF3C7', group: 2 },
  { id: 39, cx: 22.7, cy: 31.1, r: 0.8, fill: '#FFFFFF', group: 3 },
  { id: 40, cx: 65.2, cy: 19.7, r: 0.7, fill: '#E0F2FE', group: 4 }
];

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

  readonly skyStarsGroup1 = SKY_STARS.filter(star => star.group === 1);
  readonly skyStarsGroup2 = SKY_STARS.filter(star => star.group === 2);
  readonly skyStarsGroup3 = SKY_STARS.filter(star => star.group === 3);
  readonly skyStarsGroup4 = SKY_STARS.filter(star => star.group === 4);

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

  readonly horizonGlow = computed(() => {
    const o = this.opacities();
    const pos = this.celestialPositions();
    const dawnStrength = Math.min(1, o.dawn * 1.15);
    const sunsetStrength = Math.min(1, o.sunset * 1.15);
    const sunX = Number.isFinite(pos.sun.x) ? Math.max(10, Math.min(90, pos.sun.x)) : 50;

    return {
      dawn: dawnStrength,
      sunset: sunsetStrength,
      warmth: Math.max(dawnStrength, sunsetStrength),
      bloomX: sunX,
      starVisibility: Math.min(1, o.night + o.dawn * 0.35 + o.sunset * 0.2),
      birdVisibility: Math.min(1, o.day + o.dawn * 0.35 + o.sunset * 0.25),
      cloudOpacity: o.night > 0.85 ? 0.2 : Math.max(0.22, 0.9 - o.night * 0.68),
      mistOpacity: Math.min(0.9, 0.32 + dawnStrength * 0.45 + sunsetStrength * 0.45 + o.night * 0.15)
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
