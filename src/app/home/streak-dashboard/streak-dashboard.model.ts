export interface ReadItem {
    type: 'quran' | 'hadith' | 'library';
    title: string;
    subtitle?: string;
    positionLabel?: string;
    progressPercent?: number;
    link: string;
    timestamp: string;
}

export interface ReadActivity {
    date: string; // Format: YYYY-MM-DD
    itemsRead: number;
    recentItems: ReadItem[];
}

export interface StreakStats {
    currentStreak: number;
    longestStreak: number;
    totalDaysRead: number;
    totalItemsRead: number;
    lastReadDate: string | null;
    readingHistory: ReadActivity[];
}
