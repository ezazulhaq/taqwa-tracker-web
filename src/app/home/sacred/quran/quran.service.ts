import { Injectable, effect, inject, signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, of } from "rxjs";
import { catchError, map, shareReplay, tap } from "rxjs/operators";
import { Surah, Ayah, Translator, Juz, ReadingProgressEntry, QuranReaderProgressMap } from "./quran.model";
import { environment } from "../../../../environments/environment";

@Injectable({
    providedIn: 'root'
})
export class QuranService {
    private readonly http = inject(HttpClient);
    private readonly API_BASE_URL = environment.apiBaseUrl;
    private readonly PROGRESS_STORAGE_KEY = 'taqwa_tracker_quran_progress';
    private readonly SURAH_MODE_KEY = 'quranSurahTranslationVisible';
    private readonly JUZ_MODE_KEY = 'quranJuzTranslationVisible';
    private readonly TAJWEED_MODE_KEY = 'quranTajweedEnabled';

    quranTranslator = signal<string>(this.readStorage('quranTranslator') || 'ahmedraza');
    ayahFontSize = signal<number>(Number(this.readStorage('ayahFontSize')) || 36);

    surahTranslationVisible = signal<boolean>(this.readBooleanStorage(this.SURAH_MODE_KEY, true));
    juzTranslationVisible = signal<boolean>(this.readBooleanStorage(this.JUZ_MODE_KEY, false));
    tajweedEnabled = signal<boolean>(this.readBooleanStorage(this.TAJWEED_MODE_KEY, true));

    readonly surahs = signal<Surah[]>([]);
    readonly juzList = signal<Juz[]>([]);
    readonly translators = signal<Translator[]>([]);
    readonly readingProgress = signal<QuranReaderProgressMap>(this.loadProgressMap());
    readonly homeFilterQuery = signal<string>('');
    readonly searchOverlayRequest = signal<{ query: string; nonce: number } | null>(null);

    requestAyahSearch(query: string = ''): void {
        this.searchOverlayRequest.set({ query, nonce: Date.now() });
    }

    private surahsRequest$: Observable<Surah[]> | null = null;
    private juzRequest$: Observable<Juz[]> | null = null;
    private translatorsRequest$: Observable<Translator[]> | null = null;

    constructor() {
        effect(() => {
            this.writeStorage('quranTranslator', this.quranTranslator());
        });
        effect(() => {
            this.writeStorage('ayahFontSize', this.ayahFontSize().toString());
        });
        effect(() => {
            this.writeStorage(this.SURAH_MODE_KEY, String(this.surahTranslationVisible()));
        });
        effect(() => {
            this.writeStorage(this.JUZ_MODE_KEY, String(this.juzTranslationVisible()));
        });
        effect(() => {
            this.writeStorage(this.TAJWEED_MODE_KEY, String(this.tajweedEnabled()));
        });
    }

    getAllSurahs(): Observable<Surah[]> {
        return this.ensureSurahsLoaded();
    }

    ensureSurahsLoaded(): Observable<Surah[]> {
        const cached = this.surahs();
        if (cached.length > 0) {
            return of(cached);
        }
        if (!this.surahsRequest$) {
            this.surahsRequest$ = this.http.get<Surah[]>(`${this.API_BASE_URL}/quran/surahs`).pipe(
                map(list => [...list].sort((a, b) => a.surah_id - b.surah_id)),
                tap(list => this.surahs.set(list)),
                catchError(err => {
                    this.surahsRequest$ = null;
                    throw err;
                }),
                shareReplay(1)
            );
        }
        return this.surahsRequest$;
    }

    getAllJuz(): Observable<Juz[]> {
        return this.ensureJuzListLoaded();
    }

    ensureJuzListLoaded(): Observable<Juz[]> {
        const cached = this.juzList();
        if (cached.length > 0) {
            return of(cached);
        }
        if (!this.juzRequest$) {
            this.juzRequest$ = this.http.get<Juz[]>(`${this.API_BASE_URL}/quran/juz`).pipe(
                map(list => [...list].sort((a, b) => a.juz_id - b.juz_id)),
                tap(list => this.juzList.set(list)),
                catchError(err => {
                    this.juzRequest$ = null;
                    throw err;
                }),
                shareReplay(1)
            );
        }
        return this.juzRequest$;
    }

    getAllAyahs(surahNo: number, translator: string): Observable<Ayah[]> {
        return this.http.get<Ayah[]>(`${this.API_BASE_URL}/quran/ayahs?surah_no=${surahNo}&translator=${encodeURIComponent(translator)}`);
    }

    getAyahsByJuz(juzId: number, translator: string): Observable<Ayah[]> {
        return this.http.get<Ayah[]>(`${this.API_BASE_URL}/quran/juz/${juzId}/ayahs?translator=${encodeURIComponent(translator)}`);
    }

    getQuranTranslators(languageCode: string = 'en', activeOnly: boolean = true): Observable<Translator[]> {
        if (languageCode === 'en' && activeOnly) {
            return this.ensureTranslatorsLoaded();
        }
        return this.http.get<Translator[]>(`${this.API_BASE_URL}/quran/translators?language_code=${languageCode}&active_only=${activeOnly}`)
            .pipe(map(translators => translators.map(t => ({ name: t.name, full_name: t.full_name }))));
    }

    ensureTranslatorsLoaded(): Observable<Translator[]> {
        const cached = this.translators();
        if (cached.length > 0) {
            return of(cached);
        }
        if (!this.translatorsRequest$) {
            this.translatorsRequest$ = this.http
                .get<Translator[]>(`${this.API_BASE_URL}/quran/translators?language_code=en&active_only=true`)
                .pipe(
                    map(list => list.map(t => ({ name: t.name, full_name: t.full_name }))),
                    tap(list => this.translators.set(list)),
                    catchError(() => {
                        this.translatorsRequest$ = null;
                        return of([]);
                    }),
                    shareReplay(1)
                );
        }
        return this.translatorsRequest$;
    }

    searchQuran(query: string, topK: number = 10, translator?: string): Observable<Ayah[]> {
        const selectedTranslator = translator || this.quranTranslator();
        return this.http.get<Ayah[]>(`${this.API_BASE_URL}/quran/search?query=${encodeURIComponent(query)}&top_k=${topK}&translator=${encodeURIComponent(selectedTranslator)}`);
    }

    increaseFontSize(): void {
        this.ayahFontSize.update(size => Math.min(size + 2, 64));
    }

    decreaseFontSize(): void {
        this.ayahFontSize.update(size => Math.max(size - 2, 16));
    }

    getProgress(key: string): ReadingProgressEntry | null {
        return this.readingProgress()[key] ?? null;
    }

    saveProgress(key: string, entry: ReadingProgressEntry): void {
        this.readingProgress.update(current => {
            const next: QuranReaderProgressMap = {
                ...current,
                [key]: entry
            };
            this.writeStorage(this.PROGRESS_STORAGE_KEY, JSON.stringify(next));
            return next;
        });
    }

    private loadProgressMap(): QuranReaderProgressMap {
        try {
            const raw = this.readStorage(this.PROGRESS_STORAGE_KEY);
            if (raw) {
                return JSON.parse(raw) as QuranReaderProgressMap;
            }
        } catch {
            // Ignore malformed local storage
        }
        return {};
    }

    private readStorage(key: string): string | null {
        try {
            return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
        } catch {
            return null;
        }
    }

    private writeStorage(key: string, value: string): void {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(key, value);
            }
        } catch {
            // Ignore storage write errors
        }
    }

    private readBooleanStorage(key: string, fallback: boolean): boolean {
        const raw = this.readStorage(key);
        if (raw === 'true') return true;
        if (raw === 'false') return false;
        return fallback;
    }
}