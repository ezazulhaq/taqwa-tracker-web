import { signal } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of } from 'rxjs';
import { PreferenceSyncService } from './preference-sync.service';
import { AuthService } from './auth.service';
import { AppTheme, ThemeSelectorService } from './theme.service';
import { QuranService } from '../home/sacred/quran/quran.service';
import { HadithService } from '../home/sacred/hadith/hadith.service';
import { SalahAppService } from './salah-app.service';
import { NotificationService } from './notification.service';
import { User, UserPreferences } from '../model/auth.model';

describe('PreferenceSyncService', () => {
    let currentUser: ReturnType<typeof signal<User | null>>;
    let isAuthenticated: ReturnType<typeof signal<boolean>>;
    let savePreferencesSpy: jasmine.Spy;

    let currentTheme: ReturnType<typeof signal<AppTheme | undefined>>;
    let quranTranslator: ReturnType<typeof signal<string>>;
    let ayahFontSize: ReturnType<typeof signal<number>>;
    let hadithSource: ReturnType<typeof signal<string>>;
    let isHanafi: ReturnType<typeof signal<boolean>>;
    let hijriOffset: ReturnType<typeof signal<number>>;
    let userNotificationsEnabled: ReturnType<typeof signal<boolean>>;

    let service: PreferenceSyncService;

    beforeEach(() => {
        currentUser = signal<User | null>(null);
        isAuthenticated = signal<boolean>(false);
        savePreferencesSpy = jasmine.createSpy('savePreferences').and.returnValue(of({ ok: true }));

        currentTheme = signal<AppTheme | undefined>(AppTheme.LIGHT);
        quranTranslator = signal<string>('ahmedraza');
        ayahFontSize = signal<number>(36);
        hadithSource = signal<string>('bukhari');
        isHanafi = signal<boolean>(false);
        hijriOffset = signal<number>(0);
        userNotificationsEnabled = signal<boolean>(false);

        TestBed.configureTestingModule({
            providers: [
                PreferenceSyncService,
                {
                    provide: AuthService,
                    useValue: {
                        currentUser,
                        isAuthenticated,
                        savePreferences: savePreferencesSpy,
                    },
                },
                {
                    provide: ThemeSelectorService,
                    useValue: {
                        currentTheme,
                        setDarkTheme: () => currentTheme.set(AppTheme.DARK),
                        setLightTheme: () => currentTheme.set(AppTheme.LIGHT),
                        setSystemTheme: () => currentTheme.set(AppTheme.LIGHT),
                    },
                },
                {
                    provide: QuranService,
                    useValue: {
                        quranTranslator,
                        ayahFontSize,
                    },
                },
                {
                    provide: HadithService,
                    useValue: {
                        hadithSource,
                    },
                },
                {
                    provide: SalahAppService,
                    useValue: {
                        isHanafi,
                        hijriOffset,
                        setHanafiPreference: (v: boolean) => isHanafi.set(v),
                        setHijriOffset: (v: number) => hijriOffset.set(v),
                    },
                },
                {
                    provide: NotificationService,
                    useValue: {
                        userNotificationsEnabled,
                        applyRemotePreference: (v: boolean) => userNotificationsEnabled.set(v),
                    },
                },
            ],
        });

        service = TestBed.inject(PreferenceSyncService);
        service.init();
    });

    it('hydrates remote preferences once on login without echoing a save back', fakeAsync(() => {
        TestBed.flushEffects();
        expect(savePreferencesSpy).not.toHaveBeenCalled();

        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: {
                theme: AppTheme.DARK,
                translator: 'sahih',
                hadith_source: 'muslim',
                hanafi: true,
                salah_alerts: true,
                font_size: 44,
                hijri_offset: -1,
            },
        });
        TestBed.flushEffects();
        tick(1000);

        expect(currentTheme()).toBe(AppTheme.DARK);
        expect(quranTranslator()).toBe('sahih');
        expect(hadithSource()).toBe('muslim');
        expect(isHanafi()).toBeTrue();
        expect(userNotificationsEnabled()).toBeTrue();
        expect(ayahFontSize()).toBe(44);
        expect(hijriOffset()).toBe(-1);
        expect(savePreferencesSpy).not.toHaveBeenCalled();
    }));

    it('does NOT revert local Hanafi or Arabic size changes on same-user token refresh', fakeAsync(() => {
        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: { hanafi: false, font_size: 36, theme: AppTheme.LIGHT },
        });
        TestBed.flushEffects();

        // User toggles Hanafi ON and increases font size locally
        isHanafi.set(true);
        ayahFontSize.set(42);
        TestBed.flushEffects();

        // Background token refresh re-emits stale user profile for the same user ID
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: { hanafi: false, font_size: 36, theme: AppTheme.LIGHT },
        });
        TestBed.flushEffects();

        expect(isHanafi()).toBeTrue();
        expect(ayahFontSize()).toBe(42);

        tick(700);
        expect(savePreferencesSpy).toHaveBeenCalledTimes(1);
        const saved = savePreferencesSpy.calls.mostRecent().args[0] as UserPreferences;
        expect(saved.hanafi).toBeTrue();
        expect(saved.font_size).toBe(42);
    }));

    it('coalesces rapid local edits into a single debounced backend save', fakeAsync(() => {
        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: { hanafi: false, font_size: 36 },
        });
        TestBed.flushEffects();

        ayahFontSize.set(38);
        TestBed.flushEffects();
        tick(200);
        ayahFontSize.set(40);
        TestBed.flushEffects();
        tick(200);
        isHanafi.set(true);
        TestBed.flushEffects();

        expect(savePreferencesSpy).not.toHaveBeenCalled();
        tick(650);

        expect(savePreferencesSpy).toHaveBeenCalledTimes(1);
        const saved = savePreferencesSpy.calls.mostRecent().args[0] as UserPreferences;
        expect(saved.font_size).toBe(40);
        expect(saved.hanafi).toBeTrue();
    }));

    it('preserves local edits made before /user/me finishes loading (cold-start race)', fakeAsync(() => {
        TestBed.flushEffects();

        // User changes Hanafi & font size before profile arrives
        isHanafi.set(true);
        ayahFontSize.set(46);
        TestBed.flushEffects();

        // Remote profile resolves with older values
        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: { hanafi: false, font_size: 36 },
        });
        TestBed.flushEffects();

        expect(isHanafi()).toBeTrue();
        expect(ayahFontSize()).toBe(46);

        tick(650);
        expect(savePreferencesSpy).toHaveBeenCalledTimes(1);
        expect(savePreferencesSpy.calls.mostRecent().args[0].hanafi).toBeTrue();
        expect(savePreferencesSpy.calls.mostRecent().args[0].font_size).toBe(46);
    }));

    it('cancels pending auto-save on manual Save Settings and re-hydrates after logout', fakeAsync(() => {
        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-1',
            email: 'a@example.com',
            preferences: { hanafi: false, font_size: 36 },
        });
        TestBed.flushEffects();

        isHanafi.set(true);
        TestBed.flushEffects();
        service.notifyManualSave(service.buildCurrentPreferences());
        tick(1000);
        expect(savePreferencesSpy).not.toHaveBeenCalled();

        // Logout then log in as a second user
        isAuthenticated.set(false);
        currentUser.set(null);
        TestBed.flushEffects();

        isAuthenticated.set(true);
        currentUser.set({
            id: 'user-2',
            email: 'b@example.com',
            preferences: { hanafi: false, font_size: 30 },
        });
        TestBed.flushEffects();

        expect(isHanafi()).toBeFalse();
        expect(ayahFontSize()).toBe(30);
    }));
});
