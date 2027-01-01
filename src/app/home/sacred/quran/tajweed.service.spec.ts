import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TajweedService, alignTajweedToText, parseTajweedTags } from './tajweed.service';
import { TajweedClass } from './quran.model';
import { environment } from '../../../../environments/environment';

describe('Tajweed parsing and alignment', () => {
    it('strips AlQuran Cloud markup and maps nested tags cleanly', () => {
        const tagged = 'وَمِنَ [h:30[ٱ][l[ل][g[نّ]َاسِ م[a:31[َن ي]َقُولُ';
        const parsed = parseTajweedTags(tagged);

        expect(parsed.plain).toBe('وَمِنَ ٱلنَّاسِ مَن يَقُولُ');
        expect(parsed.plain).not.toContain('[');
        expect(parsed.plain).not.toContain(']');
        expect(parsed.classes[parsed.plain.indexOf('ن', 8)]).toBe('tj-ghunnah');
        expect(parsed.classes[parsed.plain.indexOf('ي')]).toBe('tj-idgham');
    });

    it('preserves exact backend text and aligns 4-color rules on Surah Al-Baqarah 2:5-8', () => {
        const samples: { api: string; tj: string; expectedClasses: TajweedClass[] }[] = [
            {
                api: 'أُو۟لَٰٓئِكَ عَلَىٰ هُدًۭى مِّن رَّبِّهِمْ ۖ وَأُو۟لَٰٓئِكَ هُمُ ٱلْمُفْلِحُونَ',
                tj: 'أُ[s[وْ]لَ[o[ـٰٓ]ئِكَ عَلَىٰ هُ[a:21[دًى م]ّ[u:22[ِن ر]َّبِّهِمْ‌ۖ وَأُ[s[وْ]لَ[o[ـٰٓ]ئِكَ هُمُ [h:23[ٱ]لْمُفْلِح[p[ُو]نَ',
                expectedClasses: ['tj-idgham'],
            },
            {
                api: 'إِنَّ ٱلَّذِينَ كَفَرُوا۟ سَوَآءٌ عَلَيْهِمْ ءَأَنذَرْتَهُمْ أَمْ لَمْ تُنذِرْهُمْ لَا يُؤْمِنُونَ',
                tj: 'إِ[g[نّ]َ [h:24[ٱ]لَّذِينَ كَفَرُو[s[اْ] سَو[o[َا]ٓءٌ عَلَيْهِمْ ءَأَ[f:25[نذ]َرْتَهُمْ أَمْ لَمْ تُ[f:26[نذ]ِرْهُمْ لَا يُؤْمِن[p[ُو]نَ',
                expectedClasses: ['tj-ghunnah', 'tj-ikhfa'],
            },
            {
                api: 'خَتَمَ ٱللَّهُ عَلَىٰ قُلُوبِهِمْ وَعَلَىٰ سَمْعِهِمْ ۖ وَعَلَىٰٓ أَبْصَٰرِهِمْ غِشَٰوَةٌۭ ۖ وَلَهُمْ عَذَابٌ عَظِيمٌۭ',
                tj: 'خَتَمَ [h:27[ٱ]للَّهُ عَلَىٰ قُلُوبِهِمْ وَعَلَىٰ سَمْعِهِمْ‌ۖ وَعَلَ[o[ىٰٓ] أَ[q:28[بْ]صَ[n[ـٰ]رِهِمْ غِشَ[n[ـٰ]وَ[a:29[ةٌ‌ۖ و]َلَهُمْ عَذَابٌ عَظ[p[ِي]مٌ',
                expectedClasses: ['tj-qalqalah', 'tj-idgham'],
            },
            {
                api: 'وَمِنَ ٱلنَّاسِ مَن يَقُولُ ءَامَنَّا بِٱللَّهِ وَبِٱلْيَوْمِ ٱلْءَاخِرِ وَمَا هُم بِمُؤْمِنِينَ',
                tj: 'وَمِنَ [h:30[ٱ][l[ل][g[نّ]َاسِ م[a:31[َن ي]َقُولُ ءَامَ[g[نّ]َا بِ[h:32[ٱ]للَّهِ وَبِ[h:33[ٱ]لْيَوْمِ [h:34[ٱ]لْأَخِرِ وَمَا ه[c:35[ُم ب]ِمُؤْمِن[p[ِي]نَ',
                expectedClasses: ['tj-ghunnah', 'tj-idgham', 'tj-qalqalah'],
            },
        ];

        for (const sample of samples) {
            const segments = alignTajweedToText(sample.api, sample.tj);
            expect(segments.map(s => s.text).join('')).toBe(sample.api);

            const presentClasses = new Set(segments.map(s => s.ruleClass).filter(Boolean));
            for (const expected of sample.expectedClasses) {
                expect(presentClasses.has(expected)).toBeTrue();
            }
        }
    });

    it('maps Iqlab (i), Ikhfa Shafawi (c), Qalqalah (q) to tj-qalqalah and all Idgham (a/w/u) to tj-idgham', () => {
        const api = 'فِى قُلُوبِهِم مَّرَضٌۭ فَزَادَهُمُ ٱللَّهُ مَرَضًۭا ۖ وَلَهُمْ عَذَابٌ أَلِيمٌۢ بِمَا كَانُوا۟ يَكْذِبُونَ';
        const tj = 'فِى قُلُوبِه[w:39[ِم م]َّرَ[f:40[ضٌ ف]َزَادَهُمُ [h:41[ٱ]للَّهُ مَرَ[a:42[ضًا‌ۖ و]َلَهُمْ عَذَابٌ أَلِي[i:43[مُۢ ب]ِمَا كَانُو[s[اْ] يَكْذِب[p[ُو]نَ';
        const segments = alignTajweedToText(api, tj);

        expect(segments.map(s => s.text).join('')).toBe(api);
        const classes = new Set(segments.map(s => s.ruleClass).filter(Boolean));
        expect(classes.has('tj-idgham')).toBeTrue();
        expect(classes.has('tj-ikhfa')).toBeTrue();
        expect(classes.has('tj-qalqalah')).toBeTrue();
    });

    it('returns plain text safely when taggedText is missing or Tajweed is disabled', () => {
        expect(alignTajweedToText('', 'abc')).toEqual([]);
        expect(alignTajweedToText('بِسْمِ', null)).toEqual([{ text: 'بِسْمِ', ruleClass: null }]);
    });
});

describe('TajweedService', () => {
    let service: TajweedService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(TajweedService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('fetches and caches Surah Tajweed maps', () => {
        let firstResult: Record<string, string> = {};
        let secondResult: Record<string, string> = {};

        service.getSurahTajweedMap(1).subscribe(res => (firstResult = res));

        const req = httpMock.expectOne(`${environment.tajweedApiBaseUrl}/surah/1/quran-tajweed`);
        expect(req.request.method).toBe('GET');
        req.flush({
            data: {
                ayahs: [{ numberInSurah: 1, text: 'بِسْمِ [h:1[ٱ]للَّهِ' }],
            },
        });

        expect(firstResult['1:1']).toBe('بِسْمِ [h:1[ٱ]للَّهِ');

        // Second call should hit cache without another HTTP request
        service.getSurahTajweedMap(1).subscribe(res => (secondResult = res));
        expect(secondResult['1:1']).toBe('بِسْمِ [h:1[ٱ]للَّهِ');
    });

    it('maps Juz responses using surah.number:numberInSurah keys', () => {
        let result: Record<string, string> = {};
        service.getJuzTajweedMap(1).subscribe(res => (result = res));

        const req = httpMock.expectOne(`${environment.tajweedApiBaseUrl}/juz/1/quran-tajweed`);
        req.flush({
            data: {
                ayahs: [
                    { numberInSurah: 5, surah: { number: 2 }, text: 'هُ[a:21[دًى م]ِّن' },
                ],
            },
        });

        expect(result['2:5']).toBe('هُ[a:21[دًى م]ِّن');
    });

    it('falls back to empty map on HTTP error without poisoning cache', () => {
        let fallbackResult: Record<string, string> = { sentinel: 'x' };
        service.getSurahTajweedMap(2).subscribe(res => (fallbackResult = res));

        const failReq = httpMock.expectOne(`${environment.tajweedApiBaseUrl}/surah/2/quran-tajweed`);
        failReq.flush('Offline', { status: 503, statusText: 'Service Unavailable' });
        expect(fallbackResult).toEqual({});

        // Retry should make a fresh request
        let retryResult: Record<string, string> = {};
        service.getSurahTajweedMap(2).subscribe(res => (retryResult = res));
        const retryReq = httpMock.expectOne(`${environment.tajweedApiBaseUrl}/surah/2/quran-tajweed`);
        retryReq.flush({ data: { ayahs: [{ numberInSurah: 1, text: 'ا[m[لٓ][m[مٓ]' }] } });
        expect(retryResult['2:1']).toBe('ا[m[لٓ][m[مٓ]');
    });

    it('returns unhighlighted text when disabled', () => {
        const segs = service.getSegments('إِنَّ', 'إِ[g[نّ]َ', false);
        expect(segs).toEqual([{ text: 'إِنَّ', ruleClass: null }]);
    });
});
