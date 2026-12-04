import { Injectable, signal } from "@angular/core";
import { ReadActivity, StreakStats, ReadItem } from "../home/streak-dashboard/streak-dashboard.model";

@Injectable({
    providedIn: 'root'
})
export class ReadStreakService {
    private readonly STORAGE_KEY = 'taqwa_tracker_reading_streak';

    // Signals for reactive updates
    streakStats = signal<StreakStats>(this.loadStreakData());

    constructor() {
        this.initializeStreak();
    }

    /**
     * Initialize streak on service creation
     */
    private initializeStreak(): void {
        const stats = this.loadStreakData();
        this.updateCurrentStreak(stats);
        this.streakStats.set(stats);
    }

    /**
     * Load streak data from localStorage
     */
    private loadStreakData(): StreakStats {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            if (data) {
                return JSON.parse(data);
            }
        } catch (error) {
            console.error('Error loading streak data:', error);
        }

        // Return default stats if no data exists
        return {
            currentStreak: 0,
            longestStreak: 0,
            totalDaysRead: 0,
            totalItemsRead: 0,
            lastReadDate: null,
            readingHistory: []
        };
    }

    /**
     * Save streak data to localStorage
     */
    private saveStreakData(stats: StreakStats): void {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(stats));
            // Update signal with a shallow copy to ensure reactivity triggers
            this.streakStats.set({ ...stats });
        } catch (error) {
            console.error('Error saving streak data:', error);
        }
    }

    /**
     * Get today's date in YYYY-MM-DD format
     */
    private getTodayDate(): string {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    /**
     * Calculate difference in days between two dates
     */
    private getDaysDifference(date1: string, date2: string): number {
        const d1 = new Date(date1);
        const d2 = new Date(date2);
        const diffTime = Math.abs(d2.getTime() - d1.getTime());
        return Math.floor(diffTime / (1000 * 60 * 60 * 24));
    }

    /**
     * Update current streak based on last read date
     */
    private updateCurrentStreak(stats: StreakStats): void {
        if (!stats.lastReadDate) {
            stats.currentStreak = 0;
            return;
        }

        const today = this.getTodayDate();
        const daysSinceLastRead = this.getDaysDifference(stats.lastReadDate, today);

        // If more than 1 day has passed, reset streak
        if (daysSinceLastRead > 1) {
            stats.currentStreak = 0;
        }
    }

    /**
     * Track reading (Ayah or Hadith)
     */
    trackRead(count: number = 1, readItem?: ReadItem): void {
        // Use in-memory signal for performance
        const stats = this.streakStats();
        const today = this.getTodayDate();

        // Update or create today's activity
        const todayActivity = this.getTodaysActivity(stats, today);
        todayActivity.itemsRead += count;

        // Add read item if provided
        if (readItem) {
            this.updateRecentItems(stats, readItem);
        }

        // Update totals
        stats.totalItemsRead += count;

        // Update streak if it's a new day
        if (stats.lastReadDate !== today) {
            this.incrementStreak(stats, today);
        }

        this.saveStreakData(stats);
    }

    /**
     * Get or create today's activity
     */
    private getTodaysActivity(stats: StreakStats, today: string): ReadActivity {
        let todayActivity = stats.readingHistory.find(a => a.date === today);

        if (!todayActivity) {
            todayActivity = {
                date: today,
                itemsRead: 0,
                recentItems: []
            };
            stats.readingHistory.push(todayActivity);

            // Keep only last 90 days of history
            if (stats.readingHistory.length > 90) {
                stats.readingHistory = stats.readingHistory.slice(-90);
            }
        }

        return todayActivity;
    }

    /**
     * Increment streak counter
     */
    private incrementStreak(stats: StreakStats, today: string): void {
        const lastReadDate = stats.lastReadDate;

        if (!lastReadDate) {
            // First time reading
            stats.currentStreak = 1;
            stats.totalDaysRead = 1;
        } else {
            const daysDiff = this.getDaysDifference(lastReadDate, today);

            if (daysDiff === 1) {
                // Consecutive day
                stats.currentStreak += 1;
                stats.totalDaysRead += 1;
            } else if (daysDiff > 1) {
                // Streak broken, restart
                stats.currentStreak = 1;
                stats.totalDaysRead += 1;
            }
            // If daysDiff === 0, same day, don't increment
        }

        // Update longest streak
        if (stats.currentStreak > stats.longestStreak) {
            stats.longestStreak = stats.currentStreak;
        }

        stats.lastReadDate = today;
    }

    /**
     * Get reading activity for last N days
     */
    getRecentActivity(days: number = 7): ReadActivity[] {
        const stats = this.streakStats();
        return stats.readingHistory.slice(-days);
    }

    /**
     * Reset all streak data (for testing or user request)
     */
    resetStreak(): void {
        const defaultStats: StreakStats = {
            currentStreak: 0,
            longestStreak: 0,
            totalDaysRead: 0,
            totalItemsRead: 0,
            lastReadDate: null,
            readingHistory: []
        };
        this.saveStreakData(defaultStats);
    }

    /**
     * Update recent items across all days, keeping only the latest entry per reading resource
     */
    private updateRecentItems(stats: StreakStats, newItem: ReadItem): void {
        const newKey = this.getItemIdentity(newItem);

        // Remove any existing item representing the same resource across all days
        stats.readingHistory.forEach(activity => {
            if (activity.recentItems) {
                activity.recentItems = activity.recentItems.filter(
                    item => this.getItemIdentity(item) !== newKey
                );
            }
        });

        // Add new item to today's activity
        const today = this.getTodayDate();
        const todayActivity = this.getTodaysActivity(stats, today);
        todayActivity.recentItems = todayActivity.recentItems || [];
        todayActivity.recentItems.unshift(newItem);

        // Keep only last 20 items per day
        if (todayActivity.recentItems.length > 20) {
            todayActivity.recentItems = todayActivity.recentItems.slice(0, 20);
        }
    }

    /**
     * Remove a single item from recent reading history without altering streak totals
     */
    removeRecentReadItem(targetItem: ReadItem): void {
        const stats = this.streakStats();
        const targetKey = this.getItemIdentity(targetItem);

        let changed = false;
        stats.readingHistory.forEach(activity => {
            if (activity.recentItems && activity.recentItems.length > 0) {
                const next = activity.recentItems.filter(
                    item => item.link !== targetItem.link && this.getItemIdentity(item) !== targetKey
                );
                if (next.length !== activity.recentItems.length) {
                    activity.recentItems = next;
                    changed = true;
                }
            }
        });

        if (changed) {
            this.saveStreakData(stats);
        }
    }

    /**
     * Canonical key for matching updates/removals of the same Surah, Juz, Chapter, or Book
     */
    private getItemIdentity(item: ReadItem): string {
        const basePath = item.link.split('?')[0];
        const query = item.link.split('?')[1] ?? '';
        const params = new URLSearchParams(query);

        if (item.type === 'quran') {
            if (params.has('juzNumber')) {
                return `quran:juz:${params.get('juzNumber')}`;
            }
            if (params.has('surahNumber')) {
                return `quran:surah:${params.get('surahNumber')}`;
            }
        } else if (item.type === 'hadith' && params.has('id')) {
            return `hadith:chapter:${params.get('id')}`;
        } else if (item.type === 'library') {
            const key = params.get('storageKey') || params.get('pdfName');
            if (key) {
                return `library:${key}`;
            }
        }

        return `${item.type}:${basePath}:${item.title}:${item.subtitle ?? ''}`;
    }

    /**
     * Get recent read items across all days (deduplicated, newest first)
     */
    getRecentReadItems(limit: number = 10): ReadItem[] {
        const stats = this.streakStats();
        const allItems: ReadItem[] = [];
        const seenKeys = new Set<string>();

        // Get items from recent days, newest first
        const sortedHistory = [...stats.readingHistory]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        for (const activity of sortedHistory) {
            if (activity.recentItems) {
                for (const item of activity.recentItems) {
                    const key = this.getItemIdentity(item);
                    if (!seenKeys.has(key)) {
                        seenKeys.add(key);
                        allItems.push(item);
                        if (allItems.length >= limit) {
                            return allItems;
                        }
                    }
                }
            }
        }

        return allItems.slice(0, limit);
    }

    /**
     * Get current streak stats
     */
    getStreakStats(): StreakStats {
        return this.streakStats();
    }
}