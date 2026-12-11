export type JourneyEra = 'early' | 'patriarchs' | 'kingdoms' | 'final';

export interface Choice {
    text: string;
    nextSceneId: string;
    wisdomAdded?: number;
    feedback?: string;
}

export interface Scene {
    id: string;
    title: string;
    text: string;
    choices: Choice[];
    themeColor?: string;
    imageHint?: string;
    quranRef?: string;
    moralLesson?: string;
}

export interface Journey {
    id: string;
    prophetName: string;
    title: string;
    description: string;
    icon: string;
    themeColor: string;
    era: JourneyEra;
    keyLessons: string[];
    scenes: Scene[];
}

export interface JourneyHistoryStep {
    sceneId: string;
    wisdomPoints: number;
    feedbackMessage: string | null;
}

export interface JourneyState {
    currentJourneyId: string | null;
    currentSceneId: string;
    wisdomPoints: number;
    hasVisited: string[];
    historyStack: JourneyHistoryStep[];
    isFinished: boolean;
}

export interface JourneyProgressRecord {
    currentSceneId: string;
    wisdomPoints: number;
    hasVisited: string[];
    historyStack: JourneyHistoryStep[];
    isFinished: boolean;
    completed: boolean;
    bestScore: number;
    lastPlayedAt: string;
}
