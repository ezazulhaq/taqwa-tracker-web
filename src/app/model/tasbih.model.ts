export interface Tasbih {
    id: string;
    name: string;
    count: number;
    targetCount: number; // 0 represents unlimited / open counting
    arabicText?: string;
    transliteration?: string;
    translation?: string;
    category?: string;
    rounds?: number;
    totalCount?: number;
    isCustom?: boolean;
}