import { SECURITY_CONFIG } from './security.config';
import { environment } from '../../environments/environment';

describe('SECURITY_CONFIG', () => {
    it('allows the Tajweed API origin in CSP connect-src and ALLOWED_DOMAINS', () => {
        const tajweedOrigin = new URL(environment.tajweedApiBaseUrl).origin;
        const tajweedHostname = new URL(environment.tajweedApiBaseUrl).hostname;

        expect(SECURITY_CONFIG.CSP_DIRECTIVES['connect-src'] as readonly string[]).toContain(tajweedOrigin);
        expect(SECURITY_CONFIG.ALLOWED_DOMAINS as readonly string[]).toContain(tajweedHostname);
    });
});
