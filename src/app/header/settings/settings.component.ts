import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { HadithSource } from '../../home/sacred/hadith/hadith.model';
import { HadithService } from '../../home/sacred/hadith/hadith.service';
import { Translator } from '../../home/sacred/quran/quran.model';
import { QuranService } from '../../home/sacred/quran/quran.service';
import { HeaderService } from '../../header/header.service';
import { UserPreferences } from '../../model/auth.model';
import { AuthService } from '../../service/auth.service';
import { NotificationService } from '../../service/notification.service';
import { PreferenceSyncService } from '../../service/preference-sync.service';
import { SalahAppService } from '../../service/salah-app.service';
import { ThemeSelectorService } from '../../service/theme.service';

@Component({
  selector: 'app-settings',
  imports: [],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscapeKey()'
  }
})
export class SettingsComponent {
  private readonly headerService = inject(HeaderService);
  protected readonly authService = inject(AuthService);
  private readonly themeSelector = inject(ThemeSelectorService);
  protected readonly quranService = inject(QuranService);
  private readonly hadithService = inject(HadithService);
  protected readonly prayerService = inject(SalahAppService);
  protected readonly notificationService = inject(NotificationService);
  private readonly prefSyncService = inject(PreferenceSyncService);
  private readonly destroyRef = inject(DestroyRef);

  protected localMenuVisible = signal(false);

  isThemeDark = computed(() => this.themeSelector.currentTheme() === 'dark');

  quranTranslators = signal<Translator[]>([]);
  selectedTranslator = computed(() => this.quranService.quranTranslator());
  hadithSources = signal<string[]>([]);
  selectedSource = computed(() => this.hadithService.hadithSource());

  hijriOffsetLabel = computed(() => {
    const offset = this.prayerService.hijriOffset();
    if (offset === 0) return '0 days';
    const unit = Math.abs(offset) === 1 ? 'day' : 'days';
    return offset > 0 ? `+${offset} ${unit}` : `${offset} ${unit}`;
  });

  notificationMode = computed(() => this.notificationService.deliveryMode());

  isAlertsActive = computed(() =>
    this.notificationService.notificationsEnabled() &&
    this.notificationService.userNotificationsEnabled()
  );

  canToggleAlerts = computed(() => {
    const mode = this.notificationMode();
    return mode !== 'unsupported' && mode !== 'ios-install-required';
  });

  notificationState = computed<'background' | 'foreground' | 'blocked' | 'ios' | 'off'>(() => {
    const mode = this.notificationMode();
    if (mode === 'background') return 'background';
    if (mode === 'foreground-only') return 'foreground';
    if (mode === 'blocked') return 'blocked';
    if (mode === 'ios-install-required') return 'ios';
    return 'off';
  });

  notificationHint = computed(() => {
    const mode = this.notificationMode();
    if (mode === 'background') {
      return 'Background push active — alerts arrive even when the app is closed.';
    }
    if (mode === 'foreground-only') {
      return 'Open-app alerts active — closed-app delivery activates once the push server connects.';
    }
    if (mode === 'ios-install-required') {
      return 'On iPhone or iPad, add this app to your Home Screen first to enable prayer notifications.';
    }
    if (mode === 'unsupported') {
      return 'This browser does not support prayer notifications.';
    }
    if (mode === 'blocked') {
      return 'Blocked in browser settings — allow site notifications to turn alerts back on.';
    }
    return 'Off — enable for daily Fajr, Dhuhr, Asr, Maghrib, and Isha alerts.';
  });

  isTestingNotification = signal(false);
  testNotificationMessage = signal('');
  testNotificationSuccess = signal(false);

  isSaving = signal(false);
  saveMessage = signal('');
  saveSuccess = signal(false);

  private translatorsLoaded = false;
  private sourcesLoaded = false;
  private saveResetTimer: ReturnType<typeof setTimeout> | null = null;
  private testResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      this.localMenuVisible.set(this.headerService.isSettingsVisible());
    });

    effect(() => {
      if (this.authService.isAuthenticated()) {
        if (!this.translatorsLoaded) {
          this.loadQuranTranslators();
        }
        if (!this.sourcesLoaded) {
          this.loadHadithSources();
        }
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.saveResetTimer) {
        clearTimeout(this.saveResetTimer);
      }
      if (this.testResetTimer) {
        clearTimeout(this.testResetTimer);
      }
    });
  }

  private loadQuranTranslators(): void {
    this.translatorsLoaded = true;
    this.quranService.getQuranTranslators().subscribe({
      next: (data: Translator[]) => {
        this.quranTranslators.set(data);
      },
      error: () => {
        this.translatorsLoaded = false;
      }
    });
  }

  private loadHadithSources(): void {
    this.sourcesLoaded = true;
    this.hadithService.findActiveHadithSources().subscribe({
      next: (data: HadithSource[]) => {
        this.hadithSources.set(data.map(item => item.name));
      },
      error: () => {
        this.sourcesLoaded = false;
      }
    });
  }

  onEscapeKey(): void {
    if (this.localMenuVisible()) {
      this.onMenuItemClick();
    }
  }

  setLightTheme(): void {
    this.themeSelector.setLightTheme();
  }

  setDarkTheme(): void {
    this.themeSelector.setDarkTheme();
  }

  onMenuItemClick(): void {
    this.headerService.closeSettings();
  }

  onQuranTranslatorChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.quranService.quranTranslator.set(select.value);
  }

  onHadithSourceChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.hadithService.hadithSource.set(select.value);
  }

  stepHijriOffset(delta: number): void {
    const next = Math.max(-2, Math.min(2, this.prayerService.hijriOffset() + delta));
    this.prayerService.setHijriOffset(next);
  }

  resetHijriOffset(): void {
    this.prayerService.setHijriOffset(0);
  }

  toggleHanafi(): void {
    this.prayerService.toggleHanafi();
  }

  toggleNotifications(): void {
    if (!this.canToggleAlerts() || this.notificationService.isSyncingPush()) {
      return;
    }
    this.testNotificationMessage.set('');
    if (this.notificationService.notificationsEnabled()) {
      void this.notificationService.toggleUserNotifications();
    } else {
      void this.notificationService.requestPermission();
    }
  }

  async sendTestNotification(): Promise<void> {
    if (this.isTestingNotification()) {
      return;
    }

    if (this.testResetTimer) {
      clearTimeout(this.testResetTimer);
      this.testResetTimer = null;
    }

    this.isTestingNotification.set(true);
    this.testNotificationMessage.set('');

    try {
      const result = await this.notificationService.sendTestNotification();
      this.testNotificationSuccess.set(result.ok);
      this.testNotificationMessage.set(result.message);
      this.testResetTimer = setTimeout(() => this.testNotificationMessage.set(''), 5500);
    } finally {
      this.isTestingNotification.set(false);
    }
  }

  increaseFontSize(): void {
    this.quranService.ayahFontSize.update(size => Math.min(size + 2, 64));
  }

  decreaseFontSize(): void {
    this.quranService.ayahFontSize.update(size => Math.max(size - 2, 16));
  }

  toggleTajweed(): void {
    this.quranService.tajweedEnabled.update(enabled => !enabled);
  }

  savePreferences(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    if (this.saveResetTimer) {
      clearTimeout(this.saveResetTimer);
      this.saveResetTimer = null;
    }

    this.isSaving.set(true);
    this.saveMessage.set('');
    this.saveSuccess.set(false);

    const preferences: UserPreferences = {
      theme: this.themeSelector.currentTheme(),
      translator: this.selectedTranslator(),
      hadith_source: this.selectedSource(),
      hanafi: this.prayerService.isHanafi(),
      salah_alerts: this.notificationService.userNotificationsEnabled(),
      font_size: this.quranService.ayahFontSize(),
      hijri_offset: this.prayerService.hijriOffset()
    };

    this.prefSyncService.cancelPendingAutoSave();
    this.authService.savePreferences(preferences).subscribe({
      next: () => {
        this.prefSyncService.notifyManualSave(preferences);
        this.isSaving.set(false);
        this.saveSuccess.set(true);
        this.saveMessage.set('Settings saved to your account.');
        this.saveResetTimer = setTimeout(() => this.saveMessage.set(''), 3200);
      },
      error: (err) => {
        this.isSaving.set(false);
        this.saveSuccess.set(false);
        this.saveMessage.set('Could not save settings. Please try again.');
        console.error('Save preferences error:', err);
      }
    });
  }
}