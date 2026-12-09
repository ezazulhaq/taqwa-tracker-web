import { Moment } from 'moment-hijri';

export type EventCategory = 'major' | 'important' | 'special';
export type CalendarHighlightFilter = 'all' | 'fasting' | 'events';
export type ConverterDirection = 'g2h' | 'h2g';

export interface MoonPhaseInfo {
  phaseName: string;
  illumination: number;
  lunarDay: number;
  isWaxing: boolean;
  isWhiteDayWindow: boolean;
  litPath: string;
}

export interface IslamicEvent {
  month: number;
  day: number;
  name: string;
  description: string;
  type: EventCategory;
}

export interface CalendarDay {
  gregorianDate: Moment;
  hijriDate: string;
  hijriDay: number;
  hijriMonth: string;
  hijriMonthShort: string;
  hijriMonthNumber: number;
  hijriYear: number;
  gregorianDay: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isFriday: boolean;
  hasEvent: boolean;
  eventName?: string;
  eventType?: EventCategory;
  isSunnahFast: boolean;
  isWhiteDay: boolean;
  isMonThuFast: boolean;
  isFastingProhibited: boolean;
  fastingLabel?: string;
  fastingDescription?: string;
  moonPhase: MoonPhaseInfo;
  // Pre-computed display classes
  eventBgColor: string;
  eventTextColor: string;
  eventBorderColor: string;
  eventColor: string;
  eventDetails?: IslamicEvent;
}

export interface UpcomingEventItem {
  event: IslamicEvent;
  date: Moment;
  hijriDateLabel: string;
  daysUntil: number;
  eventBgColor: string;
  eventTextColor: string;
  eventBorderColor: string;
  eventColor: string;
}

export interface ConvertedDateResult {
  isValid: boolean;
  gregorianFormatted: string;
  hijriFormatted: string;
  weekday: string;
  targetMoment?: Moment;
  event?: IslamicEvent;
  fastingLabel?: string;
  isFastingProhibited: boolean;
  moonPhase?: MoonPhaseInfo;
}
