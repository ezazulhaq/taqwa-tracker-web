import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { TajweedClass, TajweedLegendItem, TajweedSegment } from './quran.model';

interface AlQuranCloudAyah {
    numberInSurah: number;
    text: string;
    surah?: {
        number: number;
    };
}

interface AlQuranCloudResponse {
    data?: {
        ayahs?: AlQuranCloudAyah[];
    };
}

/**
 * 4-color Tajweed mapping matching the classic IndoPak color-coded Mushaf:
 * - Orange (tj-ghunnah): Ghunnah (g)
 * - Green (tj-idgham): All Idgham — with ghunnah (a), shafawi (w), without ghunnah (u)
 * - Blue (tj-ikhfa): Ikhfa (f)
 * - Pink/Magenta (tj-qalqalah): Qalqalah (q), Iqlab (i), Ikhfa Shafawi (c)
 */
export const TAJWEED_RULE_CLASS_MAP: Readonly<Record<string, TajweedClass>> = {
    g: 'tj-ghunnah',
    a: 'tj-idgham',
    w: 'tj-idgham',
    u: 'tj-idgham',
    f: 'tj-ikhfa',
    q: 'tj-qalqalah',
    i: 'tj-qalqalah',
    c: 'tj-qalqalah',
};

export const TAJWEED_LEGEND_ITEMS: readonly TajweedLegendItem[] = [
    { label: 'Ghunnah', ruleClass: 'tj-ghunnah', swatchClass: 'bg-[#c2410c] dark:bg-[#fb923c]' },
    { label: 'Idgham', ruleClass: 'tj-idgham', swatchClass: 'bg-[#15803d] dark:bg-[#4ade80]' },
    { label: 'Ikhfa', ruleClass: 'tj-ikhfa', swatchClass: 'bg-[#0369a1] dark:bg-[#38bdf8]' },
    { label: 'Qalqalah · Iqlab · Ikhfa Shafawi', ruleClass: 'tj-qalqalah', swatchClass: 'bg-[#be185d] dark:bg-[#f472b6]' },
];

const TAG_OPEN_REGEX = /^\[([a-z]+)(?::\d+)?\[/;

function isArabicBaseLetter(ch: string): boolean {
    const code = ch.charCodeAt(0);
    return (
        (code >= 0x0621 && code <= 0x063a) ||
        (code >= 0x0641 && code <= 0x064a) ||
        code === 0x0671 || // Alef Wasla
        code === 0x06cc || // Farsi Yeh
        code === 0x06a9    // Keheh
    );
}

function normalizeArabicBase(ch: string): string {
    switch (ch) {
        case 'ٱ':
        case 'أ':
        case 'إ':
        case 'آ':
        case 'ء':
        case 'ؤ':
        case 'ئ':
            return 'ا';
        case 'ى':
        case 'ي':
        case 'ی':
            return 'ي';
        case 'ة':
        case 'ه':
        case 'ہ':
            return 'ه';
        default:
            return ch;
    }
}

export function parseTajweedTags(taggedText: string): { plain: string; classes: (TajweedClass | null)[] } {
    const chars: string[] = [];
    const classes: (TajweedClass | null)[] = [];
    const stack: (TajweedClass | null)[] = [];

    let i = 0;
    const len = taggedText.length;

    while (i < len) {
        if (taggedText[i] === '[') {
            const match = TAG_OPEN_REGEX.exec(taggedText.slice(i));
            if (match) {
                stack.push(TAJWEED_RULE_CLASS_MAP[match[1]] ?? null);
                i += match[0].length;
                continue;
            }
        }

        if (taggedText[i] === ']' && stack.length > 0) {
            stack.pop();
            i += 1;
            continue;
        }

        let activeClass: TajweedClass | null = null;
        for (let s = stack.length - 1; s >= 0; s--) {
            if (stack[s]) {
                activeClass = stack[s];
                break;
            }
        }

        chars.push(taggedText[i]);
        classes.push(activeClass);
        i += 1;
    }

    return { plain: chars.join(''), classes };
}

/**
 * Aligns AlQuran Cloud `quran-tajweed` rule spans onto the exact Uthmani
 * `arabic_text` returned by `api.thetaqwatracker.com` using normalized Arabic
 * base consonants. Always preserves `apiText` verbatim.
 */
export function alignTajweedToText(apiText: string, taggedText: string | undefined | null): TajweedSegment[] {
    if (!apiText) {
        return [];
    }
    if (!taggedText) {
        return [{ text: apiText, ruleClass: null }];
    }

    const { plain, classes } = parseTajweedTags(taggedText);
    const tjBases: { ch: string; ruleClass: TajweedClass | null }[] = [];

    for (let i = 0; i < plain.length; i++) {
        const ch = plain[i];
        if (isArabicBaseLetter(ch)) {
            tjBases.push({ ch: normalizeArabicBase(ch), ruleClass: classes[i] });
        }
    }

    const charClasses: (TajweedClass | null)[] = new Array(apiText.length).fill(null);
    let tjCursor = 0;

    for (let i = 0; i < apiText.length; i++) {
        const ch = apiText[i];
        if (!isArabicBaseLetter(ch)) {
            continue;
        }

        const norm = normalizeArabicBase(ch);
        let matchedIdx = -1;
        const limit = Math.min(tjCursor + 4, tjBases.length);
        for (let k = tjCursor; k < limit; k++) {
            if (tjBases[k].ch === norm) {
                matchedIdx = k;
                break;
            }
        }

        if (matchedIdx !== -1) {
            const ruleClass = tjBases[matchedIdx].ruleClass;
            tjCursor = matchedIdx + 1;

            if (ruleClass) {
                charClasses[i] = ruleClass;
                let p = i + 1;
                while (p < apiText.length && !isArabicBaseLetter(apiText[p]) && apiText[p] !== ' ') {
                    charClasses[p] = ruleClass;
                    p += 1;
                }
            }
        }
    }

    const segments: TajweedSegment[] = [];
    let currentClass: TajweedClass | null = charClasses[0];
    let buffer = apiText[0];

    for (let i = 1; i < apiText.length; i++) {
        const nextClass = charClasses[i];
        if (nextClass !== currentClass) {
            segments.push({ text: buffer, ruleClass: currentClass });
            currentClass = nextClass;
            buffer = apiText[i];
        } else {
            buffer += apiText[i];
        }
    }

    segments.push({ text: buffer, ruleClass: currentClass });
    return segments;
}

@Injectable({
    providedIn: 'root'
})
export class TajweedService {
    private readonly http = inject(HttpClient);
    private readonly baseUrl = environment.tajweedApiBaseUrl;

    private readonly cache = new Map<string, Record<string, string>>();
    private readonly inFlight = new Map<string, Observable<Record<string, string>>>();

    getSurahTajweedMap(surahNo: number): Observable<Record<string, string>> {
        if (!surahNo || surahNo < 1 || surahNo > 114) {
            return of({});
        }
        return this.fetchMap(`surah:${surahNo}`, `${this.baseUrl}/surah/${surahNo}/quran-tajweed`, (ayah) => {
            return `${surahNo}:${ayah.numberInSurah}`;
        });
    }

    getJuzTajweedMap(juzId: number): Observable<Record<string, string>> {
        if (!juzId || juzId < 1 || juzId > 30) {
            return of({});
        }
        return this.fetchMap(`juz:${juzId}`, `${this.baseUrl}/juz/${juzId}/quran-tajweed`, (ayah) => {
            const sNo = ayah.surah?.number;
            return sNo ? `${sNo}:${ayah.numberInSurah}` : null;
        });
    }

    getSegments(apiText: string, taggedText: string | undefined | null, enabled: boolean): TajweedSegment[] {
        if (!enabled || !taggedText) {
            return apiText ? [{ text: apiText, ruleClass: null }] : [];
        }
        return alignTajweedToText(apiText, taggedText);
    }

    private fetchMap(
        cacheKey: string,
        url: string,
        keyBuilder: (ayah: AlQuranCloudAyah) => string | null
    ): Observable<Record<string, string>> {
        const cached = this.cache.get(cacheKey);
        if (cached) {
            return of(cached);
        }

        const existing = this.inFlight.get(cacheKey);
        if (existing) {
            return existing;
        }

        const request$ = this.http.get<AlQuranCloudResponse>(url).pipe(
            map(response => {
                const ayahs = response?.data?.ayahs ?? [];
                const result: Record<string, string> = {};
                for (const ayah of ayahs) {
                    const key = keyBuilder(ayah);
                    if (key && typeof ayah.text === 'string') {
                        result[key] = ayah.text;
                    }
                }
                return result;
            }),
            tap(result => {
                if (Object.keys(result).length > 0) {
                    this.cache.set(cacheKey, result);
                }
                this.inFlight.delete(cacheKey);
            }),
            catchError(() => {
                this.inFlight.delete(cacheKey);
                return of({});
            }),
            shareReplay(1)
        );

        this.inFlight.set(cacheKey, request$);
        return request$;
    }
}
