import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class HeaderService {

  isMenuVisible = signal<boolean>(false);
  isSettingsVisible = signal<boolean>(false);
  isHeaderVisible = signal<boolean>(true);
  isMobileNavHidden = signal<boolean>(false);

  constructor() { }

  toggleMenu() {
    const next = !this.isMenuVisible();
    if (next) {
      this.isSettingsVisible.set(false);
    }
    this.isMenuVisible.set(next);
  }

  toggleSettings() {
    const next = !this.isSettingsVisible();
    if (next) {
      this.isMenuVisible.set(false);
    }
    this.isSettingsVisible.set(next);
  }

  closeMenu() {
    this.isMenuVisible.set(false);
  }

  closeSettings() {
    this.isSettingsVisible.set(false);
  }
}
