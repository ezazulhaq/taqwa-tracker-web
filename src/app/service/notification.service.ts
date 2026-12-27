import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { NamazTimes } from '../model/namaz-time.model';
import {
  DAILY_OBLIGATORY_PRAYERS,
  NotificationDeliveryMode,
  PushLocationCoords,
  PushSubscriptionPayload,
  PushTestResponse,
  TestNotificationResult,
  VapidKeyResponse
} from '../model/push-notification.model';
import { AuthTokenService } from './auth-token.service';

const STORAGE_KEY_ENABLED = 'userNotificationsEnabled';
const STORAGE_KEY_SYNC_HASH = 'taqwaPushSyncHash';
const NOTIFICATION_ICON = '/icons/icon-192x192.png';
const NOTIFICATION_BADGE = '/icons/icon-96x96.png';
const VAPID_RETRY_COOLDOWN_MS = 2 * 60 * 1000;

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly swPush = inject(SwPush);
  private readonly authTokenService = inject(AuthTokenService);

  private readonly apiBaseUrl = environment.apiBaseUrl;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private latestTimes: NamazTimes | null = null;
  private latestLocation: PushLocationCoords | null = null;
  private latestIsHanafi = false;
  private currentSubscription: PushSubscription | null = null;
  private cachedVapidKey: string | null = null;
  private lastVapidFailureAt = 0;
  private initializedListeners = false;
  private lastSyncedUserId: string | null = null;

  notificationsEnabled = signal<boolean>(false);
  userNotificationsEnabled = signal<boolean>(true);
  permissionStatus = signal<NotificationPermission>('default');
  pushSupported = signal<boolean>(false);
  isIosNonStandalone = signal<boolean>(false);
  swPushEnabled = signal<boolean>(false);
  pushSubscribed = signal<boolean>(false);
  isSyncingPush = signal<boolean>(false);
  pushSyncError = signal<string>('');

  deliveryMode = computed<NotificationDeliveryMode>(() => {
    if (this.isIosNonStandalone()) {
      return 'ios-install-required';
    }
    if (!this.isNotificationApiSupported()) {
      return 'unsupported';
    }
    if (this.permissionStatus() === 'denied') {
      return 'blocked';
    }
    if (!this.notificationsEnabled() || !this.userNotificationsEnabled()) {
      return 'off';
    }
    if (this.pushSubscribed()) {
      return 'background';
    }
    return 'foreground-only';
  });

  constructor() {
    this.detectEnvironment();
    this.checkPermission();
    this.loadUserPreference();
    this.initListeners();

    effect(() => {
      const userId = this.authTokenService.currentUser()?.id ?? null;
      if (userId !== this.lastSyncedUserId) {
        this.lastSyncedUserId = userId;
        if (this.notificationsEnabled() && this.userNotificationsEnabled() && this.latestLocation) {
          void this.ensurePushSubscription(false);
        }
      }
    });
  }

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof navigator !== 'undefined';
  }

  private isNotificationApiSupported(): boolean {
    return this.isBrowser() && 'Notification' in window;
  }

  private detectEnvironment(): void {
    if (!this.isBrowser()) {
      return;
    }

    const ua = navigator.userAgent || '';
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    this.isIosNonStandalone.set(isIos && !isStandalone);
    this.pushSupported.set(
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    );
    this.swPushEnabled.set(this.swPush.isEnabled);
  }

  private initListeners(): void {
    if (!this.isBrowser() || this.initializedListeners) {
      return;
    }
    this.initializedListeners = true;

    // Handle tapping a push notification delivered by ngsw-worker.js
    if (this.swPush.isEnabled) {
      this.swPush.notificationClicks.subscribe(({ notification }) => {
        const data = notification?.data as { url?: string } | undefined;
        const targetUrl = typeof data?.url === 'string' && data.url.startsWith('/')
          ? data.url
          : '/prayer-times';
        void this.router.navigateByUrl(targetUrl);
      });

      this.swPush.subscription.subscribe(subscription => {
        this.currentSubscription = subscription;
        if (!subscription) {
          this.pushSubscribed.set(false);
          return;
        }
        if (this.notificationsEnabled() && this.userNotificationsEnabled()) {
          void this.syncSubscriptionToBackend(subscription, false);
        }
      });
    }

    // Re-check browser permission and refresh foreground timers when returning to the app
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const prevGranted = this.notificationsEnabled();
        this.checkPermission();
        if (this.notificationsEnabled() && this.userNotificationsEnabled()) {
          if (this.latestTimes) {
            this.schedulePrayerNotifications(this.latestTimes);
          }
          if (!prevGranted || !this.pushSubscribed()) {
            void this.ensurePushSubscription(false);
          }
        }
      }
    });
  }

  private loadUserPreference(): void {
    if (!this.isBrowser()) {
      return;
    }
    const saved = localStorage.getItem(STORAGE_KEY_ENABLED);
    if (saved !== null) {
      this.userNotificationsEnabled.set(saved === 'true');
    }
  }

  private saveUserPreference(enabled: boolean): void {
    this.userNotificationsEnabled.set(enabled);
    if (this.isBrowser()) {
      localStorage.setItem(STORAGE_KEY_ENABLED, enabled.toString());
    }
  }

  checkPermission(): void {
    if (this.isNotificationApiSupported()) {
      this.permissionStatus.set(Notification.permission);
      this.notificationsEnabled.set(Notification.permission === 'granted');
    }
  }

  async requestPermission(): Promise<boolean> {
    if (!this.isNotificationApiSupported()) {
      console.warn('This browser does not support notifications.');
      return false;
    }

    const permission = await Notification.requestPermission();
    this.permissionStatus.set(permission);
    const isGranted = permission === 'granted';
    this.notificationsEnabled.set(isGranted);

    if (isGranted) {
      this.saveUserPreference(true);
      if (this.latestTimes) {
        this.schedulePrayerNotifications(this.latestTimes);
      }
      await this.ensurePushSubscription(true);
    }

    return isGranted;
  }

  async toggleUserNotifications(): Promise<void> {
    const newValue = !this.userNotificationsEnabled();
    this.saveUserPreference(newValue);
    this.pushSyncError.set('');

    if (newValue) {
      if (!this.notificationsEnabled()) {
        await this.requestPermission();
        return;
      }
      if (this.latestTimes) {
        this.schedulePrayerNotifications(this.latestTimes);
      }
      await this.ensurePushSubscription(true);
    } else {
      this.clearAllTimers();
      await this.unsubscribeFromPush();
    }
  }

  applyRemotePreference(enabled: boolean): void {
    this.saveUserPreference(enabled);
    if (!enabled) {
      this.clearAllTimers();
      void this.unsubscribeFromPush();
      return;
    }

    if (this.notificationsEnabled()) {
      if (this.latestTimes) {
        this.schedulePrayerNotifications(this.latestTimes);
      }
      void this.ensurePushSubscription(false);
    }
  }

  updatePrayerContext(
    location: PushLocationCoords | null,
    isHanafi: boolean,
    times: NamazTimes | null
  ): void {
    this.latestIsHanafi = isHanafi;
    if (location) {
      this.latestLocation = location;
    }
    if (times) {
      this.latestTimes = times;
      this.schedulePrayerNotifications(times);
    }

    if (this.notificationsEnabled() && this.userNotificationsEnabled() && this.latestLocation) {
      void this.ensurePushSubscription(false);
    }
  }

  schedulePrayerNotifications(times: NamazTimes): void {
    this.latestTimes = times;
    this.clearAllTimers();

    if (!this.notificationsEnabled() || !this.userNotificationsEnabled()) {
      return;
    }

    const now = Date.now();

    for (const prayerKey of DAILY_OBLIGATORY_PRAYERS) {
      const rawTime = times[prayerKey];
      if (!rawTime) continue;

      const prayerTime = new Date(rawTime);
      const delay = prayerTime.getTime() - now;

      // Only schedule future alerts within the next 24h to keep timers bounded
      if (delay > 0 && delay <= 24 * 60 * 60 * 1000) {
        const label = prayerKey.charAt(0).toUpperCase() + prayerKey.slice(1);
        const timer = setTimeout(() => {
          void this.showNotification(
            `${label} Prayer Time`,
            `It is time for ${label} prayer.`,
            {
              tag: `prayer-${prayerKey}-${prayerTime.toISOString().slice(0, 10)}`,
              url: '/prayer-times'
            }
          );
        }, delay);
        this.timers.push(timer);
      }
    }
  }

  async ensurePushSubscription(forceRefresh: boolean): Promise<boolean> {
    if (!this.isBrowser()) {
      return false;
    }
    if (!this.notificationsEnabled() || !this.userNotificationsEnabled()) {
      return false;
    }
    if (!this.pushSupported() || !this.swPush.isEnabled) {
      this.pushSubscribed.set(false);
      return false;
    }
    if (this.isSyncingPush()) {
      return this.pushSubscribed();
    }

    this.isSyncingPush.set(true);
    this.pushSyncError.set('');

    try {
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        const vapidPublicKey = await this.fetchVapidPublicKey(forceRefresh);
        if (!vapidPublicKey) {
          this.pushSubscribed.set(false);
          return false;
        }
        subscription = await this.swPush.requestSubscription({
          serverPublicKey: vapidPublicKey
        });
      }

      this.currentSubscription = subscription;
      return await this.syncSubscriptionToBackend(subscription, forceRefresh);
    } catch (error) {
      this.pushSubscribed.set(false);
      const message = error instanceof Error ? error.message : 'Background push setup failed.';
      this.pushSyncError.set(message);
      return false;
    } finally {
      this.isSyncingPush.set(false);
    }
  }

  private async fetchVapidPublicKey(forceRefresh: boolean): Promise<string | null> {
    if (this.cachedVapidKey && !forceRefresh) {
      return this.cachedVapidKey;
    }
    if (!forceRefresh && Date.now() - this.lastVapidFailureAt < VAPID_RETRY_COOLDOWN_MS) {
      return null;
    }

    try {
      const response = await firstValueFrom(
        this.http.get<VapidKeyResponse>(`${this.apiBaseUrl}/push/vapid-public-key`)
      );
      const key = (response?.public_key || response?.publicKey || '').trim();
      if (!key) {
        this.lastVapidFailureAt = Date.now();
        return null;
      }
      this.cachedVapidKey = key;
      this.lastVapidFailureAt = 0;
      return key;
    } catch {
      this.lastVapidFailureAt = Date.now();
      return null;
    }
  }

  private buildSubscriptionPayload(subscription: PushSubscription): PushSubscriptionPayload | null {
    const json = subscription.toJSON();
    const endpoint = subscription.endpoint;
    const p256dh = json.keys?.['p256dh'];
    const auth = json.keys?.['auth'];

    if (!endpoint || !p256dh || !auth || !this.latestLocation) {
      return null;
    }

    const timezone = this.resolveTimezone();

    return {
      endpoint,
      keys: { p256dh, auth },
      latitude: Number(this.latestLocation.latitude.toFixed(4)),
      longitude: Number(this.latestLocation.longitude.toFixed(4)),
      timezone,
      is_hanafi: this.latestIsHanafi,
      prayers: [...DAILY_OBLIGATORY_PRAYERS],
      enabled: this.userNotificationsEnabled(),
      user_agent: this.isBrowser() ? navigator.userAgent : undefined
    };
  }

  private computeSyncHash(payload: PushSubscriptionPayload): string {
    const userId = this.authTokenService.currentUser()?.id ?? 'guest';
    return JSON.stringify({
      endpoint: payload.endpoint,
      lat: payload.latitude.toFixed(3),
      lon: payload.longitude.toFixed(3),
      tz: payload.timezone,
      hanafi: payload.is_hanafi,
      enabled: payload.enabled,
      prayers: payload.prayers,
      userId
    });
  }

  private async syncSubscriptionToBackend(
    subscription: PushSubscription,
    forceRefresh: boolean
  ): Promise<boolean> {
    if (!this.latestLocation) {
      // Subscription exists locally; will sync as soon as coordinates are available
      return false;
    }

    const payload = this.buildSubscriptionPayload(subscription);
    if (!payload) {
      return false;
    }

    const syncHash = this.computeSyncHash(payload);
    const previousHash = this.isBrowser() ? localStorage.getItem(STORAGE_KEY_SYNC_HASH) : null;

    if (!forceRefresh && previousHash === syncHash && this.pushSubscribed()) {
      return true;
    }

    try {
      await firstValueFrom(
        this.http.post(`${this.apiBaseUrl}/push/subscriptions`, payload)
      );
      if (this.isBrowser()) {
        localStorage.setItem(STORAGE_KEY_SYNC_HASH, syncHash);
      }
      this.pushSubscribed.set(true);
      this.pushSyncError.set('');
      return true;
    } catch {
      this.pushSubscribed.set(false);
      return false;
    }
  }

  private async unsubscribeFromPush(): Promise<void> {
    if (!this.isBrowser()) {
      return;
    }

    const endpoint = this.currentSubscription?.endpoint ?? null;
    try {
      if (endpoint) {
        await firstValueFrom(
          this.http.request('DELETE', `${this.apiBaseUrl}/push/subscriptions`, {
            body: { endpoint }
          })
        );
      }
    } catch {
      // Ignore upstream errors when turning off locally
    }

    try {
      if (this.swPush.isEnabled) {
        await this.swPush.unsubscribe();
      } else if (this.currentSubscription) {
        await this.currentSubscription.unsubscribe();
      }
    } catch {
      // No active subscription to unsubscribe
    }

    this.currentSubscription = null;
    this.pushSubscribed.set(false);
    this.pushSyncError.set('');
    localStorage.removeItem(STORAGE_KEY_SYNC_HASH);
  }

  async sendTestNotification(): Promise<TestNotificationResult> {
    if (this.isIosNonStandalone()) {
      return {
        ok: false,
        mode: 'error',
        message: 'Add this app to your iPhone Home Screen first to receive alerts.'
      };
    }

    if (!this.isNotificationApiSupported()) {
      return {
        ok: false,
        mode: 'error',
        message: 'Notifications are not supported in this browser.'
      };
    }

    if (!this.notificationsEnabled()) {
      const granted = await this.requestPermission();
      if (!granted) {
        return {
          ok: false,
          mode: 'error',
          message: 'Please allow notifications in your browser settings first.'
        };
      }
    }

    if (this.pushSubscribed() && this.currentSubscription?.endpoint) {
      try {
        const res = await firstValueFrom(
          this.http.post<PushTestResponse>(`${this.apiBaseUrl}/push/test`, {
            endpoint: this.currentSubscription.endpoint
          })
        );
        return {
          ok: true,
          mode: 'background',
          message: res?.message || 'Test push sent! It should arrive shortly.'
        };
      } catch {
        // Fall through to local notification verification
      }
    }

    const shown = await this.showNotification(
      'Prayer Alert Test',
      'Notifications are working on this device. Background alerts activate once push sync connects.',
      { tag: 'taqwa-prayer-test', url: '/prayer-times' },
      true
    );

    if (!shown) {
      return {
        ok: false,
        mode: 'error',
        message: 'Could not display a test notification on this device.'
      };
    }

    return {
      ok: true,
      mode: 'local',
      message: 'Local test alert sent. Closed-app delivery activates once the push server is connected.'
    };
  }

  async showNotification(
    title: string,
    body: string,
    options?: { tag?: string; url?: string },
    ignoreUserToggle = false
  ): Promise<boolean> {
    if (!this.isNotificationApiSupported()) {
      return false;
    }
    if (!this.notificationsEnabled()) {
      return false;
    }
    if (!ignoreUserToggle && !this.userNotificationsEnabled()) {
      return false;
    }

    const notificationOptions: NotificationOptions = {
      body,
      icon: NOTIFICATION_ICON,
      badge: NOTIFICATION_BADGE,
      tag: options?.tag,
      data: { url: options?.url || '/prayer-times' }
    };

    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) {
          await registration.showNotification(title, notificationOptions);
          return true;
        }
      }
      new Notification(title, notificationOptions);
      return true;
    } catch (error) {
      console.warn('Unable to display notification:', error);
      return false;
    }
  }

  private resolveTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  clearAllTimers(): void {
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers = [];
  }
}
