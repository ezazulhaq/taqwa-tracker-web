export const DAILY_OBLIGATORY_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export type DailyPrayerKey = (typeof DAILY_OBLIGATORY_PRAYERS)[number];

export type NotificationDeliveryMode =
  | 'background'
  | 'foreground-only'
  | 'ios-install-required'
  | 'unsupported'
  | 'blocked'
  | 'off';

export interface PushLocationCoords {
  latitude: number;
  longitude: number;
}

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: PushSubscriptionKeys;
  latitude: number;
  longitude: number;
  timezone: string;
  is_hanafi: boolean;
  prayers: DailyPrayerKey[];
  enabled: boolean;
  user_agent?: string;
}

export interface VapidKeyResponse {
  public_key?: string;
  publicKey?: string;
}

export interface PushTestResponse {
  sent?: boolean;
  message?: string;
}

export interface TestNotificationResult {
  ok: boolean;
  mode: 'background' | 'local' | 'error';
  message: string;
}
