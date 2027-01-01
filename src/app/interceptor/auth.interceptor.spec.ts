import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthTokenService } from '../service/auth-token.service';
import { environment } from '../../environments/environment';

describe('authInterceptor', () => {
    let http: HttpClient;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withInterceptors([authInterceptor])),
                provideHttpClientTesting(),
                {
                    provide: AuthTokenService,
                    useValue: {
                        isAuthenticated: () => true,
                        getValidAccessToken: () => 'test-jwt-token',
                        clearAuthState: jasmine.createSpy('clearAuthState'),
                    },
                },
            ],
        });
        http = TestBed.inject(HttpClient);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('attaches Authorization header to backend API requests', () => {
        http.get(`${environment.apiBaseUrl}/quran/surahs`).subscribe();
        const req = httpMock.expectOne(`${environment.apiBaseUrl}/quran/surahs`);
        expect(req.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
        req.flush([]);
    });

    it('does NOT attach Authorization header to third-party APIs like AlQuran Cloud', () => {
        const externalUrl = `${environment.tajweedApiBaseUrl}/surah/1/quran-tajweed`;
        http.get(externalUrl).subscribe();
        const req = httpMock.expectOne(externalUrl);
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({ data: { ayahs: [] } });
    });

    it('does NOT attach Authorization header to lookalike prefix paths', () => {
        const lookalikeUrl = `${environment.apiBaseUrl}-other/resource`;
        http.get(lookalikeUrl).subscribe();
        const req = httpMock.expectOne(lookalikeUrl);
        expect(req.request.headers.has('Authorization')).toBeFalse();
        req.flush({});
    });
});
