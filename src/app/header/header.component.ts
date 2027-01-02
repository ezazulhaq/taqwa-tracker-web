import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  viewChild
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HeaderService } from './header.service';
import { AuthService } from '../service/auth.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeaderComponent implements OnInit, OnDestroy {

  readonly headerService = inject(HeaderService);
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly navBar = viewChild<ElementRef<HTMLElement>>('navBar');

  private lastScrollTop = 0;
  private readonly scrollThreshold = 12; // Minimum scroll distance to trigger hide/show
  private rafId: number | null = null;
  private readonly handleScroll = (): void => {
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.updateHeaderVisibility();
    });
  };

  // Get signal from service
  isHeaderVisible = this.headerService.isHeaderVisible;

  isAuthenticated = computed(() => this.authService.isAuthenticated());

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.lastScrollTop = this.getClampedScrollTop();
    this.ngZone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.handleScroll, { passive: true });
    });
  }

  ngOnDestroy(): void {
    if (!this.isBrowser) return;
    window.removeEventListener('scroll', this.handleScroll);
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getClampedScrollTop(): number {
    const rawY = window.scrollY || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(rawY, maxScroll));
  }

  private updateHeaderVisibility(): void {
    const currentScrollTop = this.getClampedScrollTop();
    const hideStartOffset = this.navBar()?.nativeElement.offsetHeight || 64;

    // Always show bottom nav near the top of the page
    if (currentScrollTop <= hideStartOffset) {
      this.lastScrollTop = currentScrollTop;
      this.setVisibility(true);
      return;
    }

    const scrollDifference = Math.abs(currentScrollTop - this.lastScrollTop);

    // Only trigger if scroll distance is above threshold
    if (scrollDifference > this.scrollThreshold) {
      const shouldShow = currentScrollTop < this.lastScrollTop;
      this.lastScrollTop = currentScrollTop;
      this.setVisibility(shouldShow);
    }
  }

  private setVisibility(visible: boolean): void {
    if (this.headerService.isHeaderVisible() !== visible) {
      this.ngZone.run(() => {
        this.headerService.isHeaderVisible.set(visible);
      });
    }
  }

  toggleMenu(): void {
    this.headerService.toggleMenu();
  }

  toggleSettings(): void {
    this.headerService.toggleSettings();
  }

}