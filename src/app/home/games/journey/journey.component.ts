import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  Choice,
  Journey,
  JourneyEra,
  JourneyHistoryStep,
  JourneyProgressRecord,
  JourneyState,
} from './journey.model';
import { PROPHET_JOURNEYS } from './journey.data';

export type JourneyStatusFilter = 'all' | 'in_progress' | 'completed' | 'unstarted';

export interface EraOption {
  id: JourneyEra | 'all';
  label: string;
}

export interface StatusOption {
  id: JourneyStatusFilter;
  label: string;
}

const STORAGE_KEY = 'taqwa_prophet_journeys_progress_v1';

@Component({
  selector: 'app-journey',
  imports: [RouterLink],
  templateUrl: './journey.component.html',
  styleUrl: './journey.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg !max-w-5xl text-left',
  },
})
export class JourneyComponent implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);

  readonly journeys = signal<Journey[]>(PROPHET_JOURNEYS);
  readonly progressMap = signal<Record<string, JourneyProgressRecord>>({});

  readonly searchQuery = signal<string>('');
  readonly selectedEra = signal<JourneyEra | 'all'>('all');
  readonly statusFilter = signal<JourneyStatusFilter>('all');

  readonly eraOptions: EraOption[] = [
    { id: 'all', label: 'All Eras' },
    { id: 'early', label: 'Early Messengers' },
    { id: 'patriarchs', label: 'Abrahamic Lineage' },
    { id: 'kingdoms', label: 'Kingdoms & Trials' },
    { id: 'final', label: 'Final Messenger' },
  ];

  readonly statusOptions: StatusOption[] = [
    { id: 'all', label: 'All' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'completed', label: 'Completed' },
    { id: 'unstarted', label: 'Not Started' },
  ];

  readonly gameState = signal<JourneyState>({
    currentJourneyId: null,
    currentSceneId: 'start',
    wisdomPoints: 0,
    hasVisited: ['start'],
    historyStack: [],
    isFinished: false,
  });

  readonly feedbackMessage = signal<string | null>(null);

  readonly maxWisdomByJourney = computed<Record<string, number>>(() => {
    const totals: Record<string, number> = {};
    for (const j of this.journeys()) {
      totals[j.id] = j.scenes.reduce((sum, scene) => {
        if (!scene.choices.length) return sum;
        const bestChoice = scene.choices.reduce(
          (max, choice) => Math.max(max, choice.wisdomAdded || 0),
          0
        );
        return sum + bestChoice;
      }, 0);
    }
    return totals;
  });

  readonly totalCompletedCount = computed(() =>
    this.journeys().filter((j) => this.progressMap()[j.id]?.completed).length
  );

  readonly totalBestWisdom = computed(() =>
    this.journeys().reduce(
      (sum, j) => sum + (this.progressMap()[j.id]?.bestScore || 0),
      0
    )
  );

  readonly inProgressCount = computed(() =>
    this.journeys().filter((j) => this.isJourneyInProgress(j.id)).length
  );

  readonly filteredJourneys = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const era = this.selectedEra();
    const status = this.statusFilter();

    return this.journeys().filter((journey) => {
      if (era !== 'all' && journey.era !== era) {
        return false;
      }

      if (status !== 'all') {
        const completed = Boolean(this.progressMap()[journey.id]?.completed);
        const inProgress = this.isJourneyInProgress(journey.id);

        if (status === 'completed' && !completed) return false;
        if (status === 'in_progress' && !inProgress) return false;
        if (status === 'unstarted' && (completed || inProgress)) return false;
      }

      if (!query) return true;

      const haystack = [
        journey.prophetName,
        journey.title,
        journey.description,
        this.getEraLabel(journey.era),
        ...journey.scenes.map((s) => `${s.title} ${s.quranRef || ''}`),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  });

  readonly currentJourney = computed(() => {
    const id = this.gameState().currentJourneyId;
    if (!id) return null;
    return this.journeys().find((j) => j.id === id) || null;
  });

  readonly currentScene = computed(() => {
    const journey = this.currentJourney();
    if (!journey) return null;
    const sceneId = this.gameState().currentSceneId;
    return journey.scenes.find((s) => s.id === sceneId) || journey.scenes[0] || null;
  });

  readonly currentSceneIndex = computed(() => {
    const journey = this.currentJourney();
    const scene = this.currentScene();
    if (!journey || !scene) return 1;
    const idx = journey.scenes.findIndex((s) => s.id === scene.id);
    return idx >= 0 ? idx + 1 : 1;
  });

  readonly totalScenesCount = computed(() => this.currentJourney()?.scenes.length || 0);

  readonly sceneProgressPercent = computed(() => {
    if (this.gameState().isFinished) return 100;
    const total = this.totalScenesCount();
    if (total <= 0) return 0;
    return Math.min(100, Math.round((this.currentSceneIndex() / total) * 100));
  });

  readonly isLastScene = computed(() => {
    const scene = this.currentScene();
    return scene ? scene.choices.length === 0 : false;
  });

  readonly canStepBack = computed(
    () => this.gameState().historyStack.length > 0 && !this.gameState().isFinished
  );

  readonly currentMaxWisdom = computed(() => {
    const j = this.currentJourney();
    if (!j) return 0;
    return this.maxWisdomByJourney()[j.id] || 0;
  });

  readonly wisdomPercentage = computed(() => {
    const max = this.currentMaxWisdom();
    if (max <= 0) return 100;
    return Math.min(100, Math.round((this.gameState().wisdomPoints / max) * 100));
  });

  readonly wisdomTierLabel = computed(() => {
    const pct = this.wisdomPercentage();
    if (pct >= 90) return 'Prophetic Insight';
    if (pct >= 70) return 'Steadfast Seeker';
    if (pct >= 45) return 'Reflective Traveler';
    return 'Humble Learner';
  });

  readonly nextSuggestedJourney = computed(() => {
    const current = this.currentJourney();
    const list = this.journeys();
    if (!current || !list.length) return null;

    const currentIdx = list.findIndex((j) => j.id === current.id);
    const orderedAfter = [
      ...list.slice(currentIdx + 1),
      ...list.slice(0, currentIdx),
    ];

    return (
      orderedAfter.find((j) => !this.progressMap()[j.id]?.completed) ||
      orderedAfter[0] ||
      null
    );
  });

  ngOnInit(): void {
    this.loadProgressFromStorage();
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedEra.set('all');
    this.statusFilter.set('all');
  }

  selectEra(era: JourneyEra | 'all'): void {
    this.selectedEra.set(era);
  }

  selectStatusFilter(status: JourneyStatusFilter): void {
    this.statusFilter.set(status);
  }

  isJourneyInProgress(journeyId: string): boolean {
    const record = this.progressMap()[journeyId];
    if (!record || record.isFinished) return false;
    return record.historyStack.length > 0 || record.currentSceneId !== 'start';
  }

  getSavedSceneNumber(journey: Journey): number {
    const record = this.progressMap()[journey.id];
    if (!record) return 1;
    const idx = journey.scenes.findIndex((s) => s.id === record.currentSceneId);
    return idx >= 0 ? idx + 1 : 1;
  }

  getEraLabel(era: JourneyEra): string {
    switch (era) {
      case 'early':
        return 'Early Messengers';
      case 'patriarchs':
        return 'Abrahamic Lineage';
      case 'kingdoms':
        return 'Kingdoms & Trials';
      case 'final':
        return 'Final Messenger';
    }
  }

  startOrResumeJourney(journeyId: string, forceFresh = false): void {
    const journey = this.journeys().find((j) => j.id === journeyId);
    if (!journey) return;

    const existing = this.progressMap()[journeyId];
    const canResume = !forceFresh && this.isJourneyInProgress(journeyId) && existing;

    this.feedbackMessage.set(null);

    if (canResume) {
      const validScene = journey.scenes.some((s) => s.id === existing.currentSceneId);
      this.gameState.set({
        currentJourneyId: journeyId,
        currentSceneId: validScene ? existing.currentSceneId : 'start',
        wisdomPoints: existing.wisdomPoints || 0,
        hasVisited: existing.hasVisited?.length ? existing.hasVisited : ['start'],
        historyStack: existing.historyStack || [],
        isFinished: false,
      });
    } else {
      const initialState: JourneyState = {
        currentJourneyId: journeyId,
        currentSceneId: 'start',
        wisdomPoints: 0,
        hasVisited: ['start'],
        historyStack: [],
        isFinished: false,
      };
      this.gameState.set(initialState);
      this.persistActiveJourneyProgress(initialState, false);
    }

    this.scrollToTopSmooth();
  }

  makeChoice(choice: Choice): void {
    const state = this.gameState();
    const journey = this.currentJourney();
    if (state.isFinished || !journey) return;

    const snapshot: JourneyHistoryStep = {
      sceneId: state.currentSceneId,
      wisdomPoints: state.wisdomPoints,
      feedbackMessage: this.feedbackMessage(),
    };

    const targetExists = journey.scenes.some((s) => s.id === choice.nextSceneId);
    const shouldAutoFinish = choice.nextSceneId === 'finish' && !targetExists;

    this.feedbackMessage.set(choice.feedback || null);

    const nextVisited = state.hasVisited.includes(choice.nextSceneId)
      ? state.hasVisited
      : [...state.hasVisited, choice.nextSceneId];

    const nextState: JourneyState = {
      ...state,
      currentSceneId: targetExists ? choice.nextSceneId : state.currentSceneId,
      wisdomPoints: state.wisdomPoints + (choice.wisdomAdded || 0),
      hasVisited: nextVisited,
      historyStack: [...state.historyStack, snapshot],
      isFinished: shouldAutoFinish,
    };

    this.gameState.set(nextState);
    this.persistActiveJourneyProgress(nextState, shouldAutoFinish);
    this.scrollToTopSmooth();
  }

  stepBack(): void {
    const state = this.gameState();
    if (state.isFinished || state.historyStack.length === 0) return;

    const stackCopy = [...state.historyStack];
    const previous = stackCopy.pop()!;

    this.feedbackMessage.set(previous.feedbackMessage);

    const restoredState: JourneyState = {
      ...state,
      currentSceneId: previous.sceneId,
      wisdomPoints: previous.wisdomPoints,
      historyStack: stackCopy,
      isFinished: false,
    };

    this.gameState.set(restoredState);
    this.persistActiveJourneyProgress(restoredState, false);
    this.scrollToTopSmooth();
  }

  completeCurrentJourney(): void {
    const state = this.gameState();
    if (!state.currentJourneyId) return;

    this.feedbackMessage.set(null);

    const finishedState: JourneyState = {
      ...state,
      isFinished: true,
    };

    this.gameState.set(finishedState);
    this.persistActiveJourneyProgress(finishedState, true);
    this.scrollToTopSmooth();
  }

  dismissFeedback(): void {
    this.feedbackMessage.set(null);
  }

  backToSelection(): void {
    this.feedbackMessage.set(null);
    this.gameState.set({
      currentJourneyId: null,
      currentSceneId: 'start',
      wisdomPoints: 0,
      hasVisited: ['start'],
      historyStack: [],
      isFinished: false,
    });
    this.scrollToTopSmooth();
  }

  getIconBoxClass(theme?: string): string {
    switch (theme) {
      case 'emerald':
      case 'green':
      case 'primary':
        return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30';
      case 'amber':
      case 'gold':
        return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30';
      case 'rose':
      case 'red':
      case 'pink':
        return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30';
      case 'orange':
        return 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30';
      case 'indigo':
      case 'purple':
        return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30';
      case 'blue':
      case 'cyan':
        return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30';
      default:
        return 'bg-stone-100 dark:bg-slate-800 border-stone-200 dark:border-slate-700';
    }
  }

  getAccentTextClass(theme?: string): string {
    switch (theme) {
      case 'emerald':
      case 'green':
      case 'primary':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'amber':
      case 'gold':
        return 'text-amber-700 dark:text-amber-400';
      case 'rose':
      case 'red':
      case 'pink':
        return 'text-rose-700 dark:text-rose-400';
      case 'orange':
        return 'text-orange-700 dark:text-orange-400';
      case 'indigo':
      case 'purple':
        return 'text-indigo-700 dark:text-indigo-400';
      case 'blue':
      case 'cyan':
        return 'text-sky-700 dark:text-sky-400';
      default:
        return 'text-emerald-700 dark:text-emerald-400';
    }
  }

  private loadProgressFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, JourneyProgressRecord>;
      if (parsed && typeof parsed === 'object') {
        this.progressMap.set(parsed);
      }
    } catch {
      // Ignore corrupted local storage state safely
    }
  }

  private persistActiveJourneyProgress(state: JourneyState, markCompleted: boolean): void {
    const id = state.currentJourneyId;
    if (!id) return;

    this.progressMap.update((current) => {
      const prev = current[id];
      const bestScore = markCompleted
        ? Math.max(prev?.bestScore || 0, state.wisdomPoints)
        : prev?.bestScore || 0;

      const updated: JourneyProgressRecord = {
        currentSceneId: markCompleted ? 'start' : state.currentSceneId,
        wisdomPoints: state.wisdomPoints,
        hasVisited: markCompleted ? ['start'] : state.hasVisited,
        historyStack: markCompleted ? [] : state.historyStack,
        isFinished: markCompleted,
        completed: Boolean(prev?.completed || markCompleted),
        bestScore,
        lastPlayedAt: new Date().toISOString(),
      };

      const nextMap = { ...current, [id]: updated };
      this.saveProgressToStorage(nextMap);
      return nextMap;
    });
  }

  private saveProgressToStorage(map: Record<string, JourneyProgressRecord>): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  private scrollToTopSmooth(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
