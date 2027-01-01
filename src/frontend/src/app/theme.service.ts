import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

export const THEME_STORAGE_KEY = 'oidc-starter.public-demo.theme';

type Theme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly root = this.document.documentElement;
  private readonly currentTheme = signal<Theme>(
    this.root.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
  );

  readonly theme = this.currentTheme.asReadonly();

  toggle(): void {
    const theme = this.currentTheme() === 'dark' ? 'light' : 'dark';
    this.currentTheme.set(theme);
    this.root.setAttribute('data-theme', theme);

    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Keep the active theme when browser storage is unavailable.
    }
  }
}
