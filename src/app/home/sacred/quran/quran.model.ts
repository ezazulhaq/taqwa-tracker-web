export interface Surah {
    surah_id: number;
    name: string;
    name_transliteration: string;
    name_en: string;
    total_ayas: number;
    type: string;
    order_revealed: number;
    rukus: number;
}

export interface Juz {
    juz_id: number;
    name: string;
    name_en: string;
}

export interface Ayah {
    surah_no: number;
    surah_name_ar: string;
    surah_name: string;
    ayah_no: number;
    arabic_text: string;
    translation_text: string;
    transliteration_text?: string;
    translator_name: string;
}


export interface Translator {
    name: string;
    full_name: string;
}

export interface BookMarkedSurah {
    surah_id: number;
    ayah_id: number;
    type?: 'surah' | 'juz'; // Context where the bookmark was made
    juz_id?: number; // Juz ID if type is 'juz'
}

export type ReaderMode = 'read' | 'translation';

export interface ReadingProgressEntry {
    surahNo: number;
    ayahNo: number;
    percent: number;
    updatedAt: string;
}

export type QuranReaderProgressMap = Record<string, ReadingProgressEntry>;

export type TajweedClass = 'tj-ghunnah' | 'tj-idgham' | 'tj-ikhfa' | 'tj-qalqalah';

export interface TajweedSegment {
    text: string;
    ruleClass: TajweedClass | null;
}

export interface TajweedLegendItem {
    label: string;
    ruleClass: TajweedClass;
    swatchClass: string;
}