import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Driver, DriveStep } from 'driver.js';
import { AuthService } from './auth.service';
import { HeaderService } from '../header/header.service';

@Injectable({
  providedIn: 'root',
})
export class OnboardingTourService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly headerService = inject(HeaderService);

  private readonly storageKey = 'showIntro';
  private activeDriver: Driver | null = null;
  private startTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private driverCssPromise: Promise<void> | null = null;
  private startRequestId = 0;

  readonly isTourActive = signal<boolean>(false);

  shouldAutoStart(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    return localStorage.getItem(this.storageKey) !== 'false';
  }

  markTourDismissed(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    localStorage.setItem(this.storageKey, 'false');
  }

  scheduleAutoStart(delayMs = 450): void {
    if (!isPlatformBrowser(this.platformId) || !this.shouldAutoStart()) {
      return;
    }
    this.clearPendingStart();
    this.startTimeoutId = setTimeout(() => {
      this.startTimeoutId = null;
      if (this.shouldAutoStart() && this.router.url.startsWith('/home')) {
        void this.startTour();
      }
    }, delayMs);
  }

  async startTour(options?: { force?: boolean }): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    if (!options?.force && !this.shouldAutoStart()) {
      return;
    }

    this.clearPendingStart();
    this.destroyTour(false);
    const requestId = ++this.startRequestId;

    // Ensure nav overlays don't obscure targets and bottom mobile bar is visible
    this.headerService.closeMenu();
    this.headerService.closeSettings();
    this.headerService.isHeaderVisible.set(true);

    const [{ driver }] = await Promise.all([
      import('driver.js'),
      this.ensureTourStylesLoaded(),
    ]);

    if (requestId !== this.startRequestId || !this.router.url.startsWith('/home')) {
      return;
    }

    const steps = this.buildSteps();
    if (steps.length === 0) {
      return;
    }

    const totalSteps = steps.length;
    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const driverInstance = driver({
      showProgress: true,
      progressText: '{{current}} of {{total}}',
      animate: !isReducedMotion,
      smoothScroll: !isReducedMotion,
      allowClose: true,
      stagePadding: 8,
      stageRadius: 16,
      popoverOffset: 14,
      overlayOpacity: 0.62,
      overlayColor: '#020617',
      disableActiveInteraction: true,
      skipMissingElement: true,
      popoverClass: 'taqwa-driver-popover',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Done',
      closeBtnLabel: 'Close tour',
      steps,
      onPopoverRender: (popover, opts) => {
        const currentIdx = opts.state.activeIndex ?? 0;
        const isLastStep = currentIdx >= totalSteps - 1;

        if (!isLastStep && !popover.footerButtons.querySelector('.taqwa-skip-btn')) {
          const skipBtn = this.document.createElement('button');
          skipBtn.type = 'button';
          skipBtn.textContent = 'Skip';
          skipBtn.className = 'taqwa-skip-btn driver-popover-footer-btn';
          skipBtn.setAttribute('aria-label', 'Skip onboarding tour');
          skipBtn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.markTourDismissed();
            opts.driver.destroy();
          });
          popover.footerButtons.prepend(skipBtn);
        }
      },
      onDestroyed: () => {
        this.isTourActive.set(false);
        this.activeDriver = null;
        this.markTourDismissed();
      },
    });

    this.activeDriver = driverInstance;
    this.isTourActive.set(true);
    driverInstance.drive(0);
  }

  private ensureTourStylesLoaded(): Promise<void> {
    if (this.driverCssPromise) {
      return this.driverCssPromise;
    }

    const existingLink = this.document.querySelector('link[data-driver-tour-css="true"]');
    if (existingLink) {
      this.driverCssPromise = Promise.resolve();
      return this.driverCssPromise;
    }

    this.driverCssPromise = new Promise<void>((resolve) => {
      const link = this.document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'driver-tour.css';
      link.dataset['driverTourCss'] = 'true';
      link.onload = () => resolve();
      link.onerror = () => resolve();
      this.document.head.appendChild(link);
    });

    return this.driverCssPromise;
  }

  replayFromAnywhere(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.headerService.closeMenu();
    this.headerService.closeSettings();

    if (this.router.url.startsWith('/home')) {
      this.startTour({ force: true });
      return;
    }

    this.router.navigate(['/home']).then((navigated) => {
      if (navigated) {
        this.clearPendingStart();
        this.startTimeoutId = setTimeout(() => {
          this.startTimeoutId = null;
          this.startTour({ force: true });
        }, 320);
      }
    });
  }

  destroyTour(persistDismissal = false): void {
    this.startRequestId++;
    this.clearPendingStart();
    if (this.activeDriver) {
      const current = this.activeDriver;
      this.activeDriver = null;
      if (persistDismissal) {
        this.markTourDismissed();
      }
      if (current.isActive()) {
        current.destroy();
      }
    }
    this.isTourActive.set(false);
  }

  private clearPendingStart(): void {
    if (this.startTimeoutId !== null) {
      clearTimeout(this.startTimeoutId);
      this.startTimeoutId = null;
    }
  }

  private isElementVisible(selector: string): boolean {
    const el = this.document.querySelector(selector);
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  private buildSteps(): DriveStep[] {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    const navSide = isDesktop ? 'right' : 'top';
    const isAuthed = this.authService.isAuthenticated();

    const candidateSteps: Array<DriveStep & { requiredSelector?: string }> = [
      {
        popover: {
          title: 'Assalamualaikum · Welcome',
          description:
            'Your daily Islamic companion for prayer schedules, sacred reading, habit streaks, and reflection. Take a quick guided tour or skip anytime.',
          align: 'center',
        },
      },
      {
        element: '#tour-prayer-times',
        requiredSelector: '#tour-prayer-times',
        popover: {
          title: 'Live Prayer Times & Countdown',
          description:
            'See your next prayer countdown, current Hijri date, and daily prayer cards at a glance. Tap any card to open the full Salah timing sky view.',
          side: 'bottom',
          align: 'center',
        },
      },
      {
        element: '#tour-recommended-apps',
        requiredSelector: '#tour-recommended-apps',
        popover: {
          title: 'Quick Tools & Apps',
          description:
            'Launch Qur’ān, Hadith, Kaaba Compass, Zakat Calculator, Islamic Calendar, Tasbih, or browse All Apps in one tap.',
          side: isDesktop ? 'left' : 'bottom',
          align: 'center',
        },
      },
      {
        element: '#tour-continue-reading',
        requiredSelector: '#tour-continue-reading',
        popover: {
          title: 'Continue Reading',
          description:
            'Your most recent Qur’ān Surah, Hadith chapter, and Islamic Library book appear here so you can resume smoothly.',
          side: 'top',
          align: 'center',
        },
      },
      {
        element: '#tour-reading-streak',
        requiredSelector: '#tour-reading-streak',
        popover: {
          title: 'Reading Streak Dashboard',
          description:
            'Build steady spiritual habits with page-tracked reading streaks and daily consistency milestones.',
          side: 'top',
          align: 'center',
        },
      },
      {
        element: '#tour-nav-settings',
        requiredSelector: '#tour-nav-settings',
        onHighlightStarted: () => {
          this.headerService.isHeaderVisible.set(true);
        },
        popover: {
          title: 'Settings & Calculation Preferences',
          description:
            'Switch between light and dark themes, fine-tune your local Hijri day offset (-2 to +2), or choose Hanafi vs. Standard prayer calculations.',
          side: navSide,
          align: 'center',
        },
      },
      {
        element: '#tour-nav-ai-auth',
        requiredSelector: '#tour-nav-ai-auth',
        onHighlightStarted: () => {
          this.headerService.isHeaderVisible.set(true);
        },
        popover: isAuthed
          ? {
              title: 'AI Islamic Guidance',
              description:
                'Ask spiritual and devotional questions in the AI Chatbot, while your streaks and Zakat records stay synced to your account.',
              side: navSide,
              align: 'center',
            }
          : {
              title: 'Unlock AI Guidance & Cloud Sync',
              description:
                'Sign in anytime to unlock the AI Islamic Chatbot, cross-device reading streaks, and Zakat contribution tracking.',
              side: navSide,
              align: 'center',
            },
      },
      {
        element: '#tour-nav-menu',
        requiredSelector: '#tour-nav-menu',
        onHighlightStarted: () => {
          this.headerService.isHeaderVisible.set(true);
        },
        popover: {
          title: 'Menu & Tour Replay',
          description:
            'Open the Menu for your profile, feedback, and Guided Tour replay—or click the Tour button on the Home header whenever you want a refresher.',
          side: navSide,
          align: 'center',
        },
      },
    ];

    return candidateSteps
      .filter((step) => !step.requiredSelector || this.isElementVisible(step.requiredSelector))
      .map(({ requiredSelector: _ignored, ...driveStep }) => driveStep);
  }
}
