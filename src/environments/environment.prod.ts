const isOfficialDomain =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'thetaqwatracker.com' ||
        window.location.hostname.endsWith('.thetaqwatracker.com'));

export const environment = {
    production: true,
    github: {
        pdfUri: 'raw.githubusercontent.com/ezazulhaq/library/master/taqwa_tracker',
    },
    api: {
        map: 'https://nominatim.openstreetmap.org/reverse'
    },
    apiBaseUrl: isOfficialDomain ? 'https://api.thetaqwatracker.com' : '/api',
    tajweedApiBaseUrl: 'https://api.alquran.cloud/v1'
};