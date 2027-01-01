import { DestroyRef, effect, inject, Injectable, untracked } from '@angular/core';
import { AuthService } from './auth.service';
import { ThemeSelectorService, AppTheme } from './theme.service';
import { QuranService } from '../home/sacred/quran/quran.service';
import { HadithService } from '../home/sacred/hadith/hadith.service';
import { SalahAppService } from './salah-app.service';
import { NotificationService } from './notification.service';
import { UserPreferences } from '../model/auth.model';

@Injectable({
    providedIn: 'root'
})
export class PreferenceSyncService {
    private readonly authService = inject(AuthService);
    private readonly themeSelector = inject(ThemeSelectorService);
    private readonly quranService = inject(QuranService);
    private readonly hadithService = inject(HadithService);
    private readonly prayerService = inject(SalahAppService);
    private readonly notificationService = inject(NotificationService);
    private readonly destroyRef = inject(DestroyRef);

    private readonly AUTO_SAVE_DEBOUNCE_MS = 600;
    private lastSyncedUserId: string | null = null;
    private initializedLocalSnapshot = false;
    private lastSnapshotJson = '';
    private hasLocalEdits = false;
    private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

    constructor() {
        // Hydrate preferences from the backend once per authenticated user session.
        // Subsequent currentUser emissions for the same user (e.g., background token refresh
        // or profile re-fetch) must NOT overwrite local changes the user has made.
        effect(() => {
            const user = this.authService.currentUser();
            if (!user) {
                this.lastSyncedUserId = null;
                this.hasLocalEdits = false;
                this.cancelPendingAutoSave();
                return;
            }

            if (user.id === this.lastSyncedUserId) {
                return;
            }

            this.lastSyncedUserId = user.id;

            if (this.hasLocalEdits) {
                // The user changed a setting before /user/me resolved; keep their choice and sync it up.
                untracked(() => this.scheduleAutoSave(this.buildCurrentPreferences()));
                return;
            }

            if (user.preferences) {
                untracked(() => this.applyPreferences(user.preferences!));
            }
        });

        // Watch local preference signals and auto-sync changes for signed-in users so
        // toggles made in Settings, the Quran toolbar, or Prayer Times persist across reloads.
        effect(() => {
            const prefs = this.buildCurrentPreferences();
            const snapshot = JSON.stringify(prefs);

            if (!this.initializedLocalSnapshot) {
                this.initializedLocalSnapshot = true;
                this.lastSnapshotJson = snapshot;
                return;
            }

            if (snapshot === this.lastSnapshotJson) {
                return;
            }

            this.lastSnapshotJson = snapshot;
            this.hasLocalEdits = true;

            const isSignedIn = untracked(
                () => this.authService.isAuthenticated() && this.authService.currentUser() !== null
            );
            if (isSignedIn) {
                untracked(() => this.scheduleAutoSave(prefs));
            }
        });

        this.destroyRef.onDestroy(() => {
            this.cancelPendingAutoSave();
        });
    }

    buildCurrentPreferences(): UserPreferences {
        return {
            theme: this.themeSelector.currentTheme(),
            translator: this.quranService.quranTranslator(),
            hadith_source: this.hadithService.hadithSource(),
            hanafi: this.prayerService.isHanafi(),
            salah_alerts: this.notificationService.userNotificationsEnabled(),
            font_size: this.quranService.ayahFontSize(),
            hijri_offset: this.prayerService.hijriOffset()
        };
    }

    cancelPendingAutoSave(): void {
        if (this.autoSaveTimer) {
            clearTimeout(this.autoSaveTimer);
            this.autoSaveTimer = null;
        }
    }

    notifyManualSave(prefs: UserPreferences): void {
        this.cancelPendingAutoSave();
        this.lastSnapshotJson = JSON.stringify(prefs);
        this.hasLocalEdits = false;
    }

    private scheduleAutoSave(prefs: UserPreferences): void {
        this.cancelPendingAutoSave();
        this.autoSaveTimer = setTimeout(() => {
            this.autoSaveTimer = null;
            if (!this.authService.isAuthenticated() || !this.authService.currentUser()) {
                return;
            }
            this.authService.savePreferences(prefs).subscribe({
                next: () => {
                    if (JSON.stringify(this.buildCurrentPreferences()) === JSON.stringify(prefs)) {
                        this.hasLocalEdits = false;
                    }
                },
                error: () => {
                    // Keep local changes in localStorage if offline or backend save fails.
                }
            });
        }, this.AUTO_SAVE_DEBOUNCE_MS);
    }

    private applyPreferences(prefs: UserPreferences): void {
        if (!prefs) return;

        // Apply Theme
        if (prefs.theme) {
            if (prefs.theme === AppTheme.DARK) {
                this.themeSelector.setDarkTheme();
            } else if (prefs.theme === AppTheme.LIGHT) {
                this.themeSelector.setLightTheme();
            } else {
                this.themeSelector.setSystemTheme();
            }
        }

        // Apply Quran Translator
        if (prefs.translator) {
            this.quranService.quranTranslator.set(prefs.translator);
        }

        // Apply Hadith Source
        if (prefs.hadith_source) {
            this.hadithService.hadithSource.set(prefs.hadith_source);
        }

        // Apply Hanafi Preference
        if (prefs.hanafi !== undefined) {
            this.prayerService.setHanafiPreference(prefs.hanafi);
        }

        // Apply Notifications Preference
        if (prefs.salah_alerts !== undefined) {
            this.notificationService.applyRemotePreference(prefs.salah_alerts);
        }

        // Apply Font Size
        if (prefs.font_size) {
            this.quranService.ayahFontSize.set(prefs.font_size);
        }

        // Apply Hijri Offset
        if (prefs.hijri_offset !== undefined && Number.isFinite(prefs.hijri_offset)) {
            this.prayerService.setHijriOffset(Math.max(-2, Math.min(2, prefs.hijri_offset)));
        }

        // Record the hydrated snapshot so the local-watch effect does not treat remote
        // hydration as a user edit or echo a redundant save back to the server.
        this.lastSnapshotJson = JSON.stringify(this.buildCurrentPreferences());
        this.initializedLocalSnapshot = true;
    }

    /**
     * Initialize the service. This can be called in AppComponent
     * to ensure the effect is registered.
     */
    init(): void {
        // The constructor already registers the effects; calling init ensures instantiation.
    }
}
