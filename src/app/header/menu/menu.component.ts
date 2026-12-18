import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { version } from '../../../../package.json';
import { AuthService } from '../../service/auth.service';
import { OnboardingTourService } from '../../service/onboarding-tour.service';
import { HeaderService } from '../header.service';

@Component({
  selector: 'app-menu',
  imports: [
    RouterLink,
    RouterLinkActive,
    TitleCasePipe
  ],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscapeKey()'
  }
})
export class MenuComponent {
  headerService = inject(HeaderService);
  authService = inject(AuthService);
  private readonly onboardingTour = inject(OnboardingTourService);

  userName = linkedSignal(() =>
    this.authService.isAuthenticated()
      ? (this.authService.userMetaData()?.username || 'User')
      : 'Guest User'
  );

  userInitials = computed(() => {
    const raw = (this.userName() || 'G').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return raw.slice(0, 2).toUpperCase();
  });

  protected localMenuVisible = signal(false);
  protected readonly appVersion: string = version;

  constructor() {
    effect(() => {
      this.localMenuVisible.set(this.headerService.isMenuVisible());
    });
  }

  onEscapeKey(): void {
    if (this.localMenuVisible()) {
      this.onMenuItemClick();
    }
  }

  onMenuItemClick(): void {
    this.headerService.closeMenu();
  }

  onReplayTour(): void {
    this.onboardingTour.replayFromAnywhere();
  }

  onLogOut(): void {
    this.authService.logout().subscribe({
      next: () => {
        this.onMenuItemClick();
      },
      error: (err) => {
        console.error('Logout error:', err);
      }
    });
  }
}
