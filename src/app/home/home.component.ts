import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
} from '@angular/core';
import { PrayerTimesWidgetComponent } from './prayer-times-widget/prayer-times-widget.component';
import { RecommendedAppsWidgetComponent } from './recommended-apps-widget/recommended-apps-widget.component';
import { StreakDashboardComponent } from './streak-dashboard/streak-dashboard.component';
import { ContinueReadingComponent } from './continue-reading/continue-reading.component';
import { InstallPwaComponent } from '../shared/install-pwa/install-pwa.component';
import { AuthService } from '../service/auth.service';
import { OnboardingTourService } from '../service/onboarding-tour.service';

@Component({
  selector: 'app-home',
  imports: [
    PrayerTimesWidgetComponent,
    RecommendedAppsWidgetComponent,
    ContinueReadingComponent,
    StreakDashboardComponent,
    InstallPwaComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-bg',
  },
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly onboardingTour = inject(OnboardingTourService);

  isAuthenticated = computed(() => this.authService.isAuthenticated());

  ngAfterViewInit(): void {
    this.onboardingTour.scheduleAutoStart();
  }

  ngOnDestroy(): void {
    this.onboardingTour.destroyTour(false);
  }

  startGuidedTour(): void {
    this.onboardingTour.startTour({ force: true });
  }
}
