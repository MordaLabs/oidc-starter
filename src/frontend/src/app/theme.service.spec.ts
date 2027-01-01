import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  function setup(initialTheme: string | null = null) {
    const root = document.createElement('html');
    if (initialTheme !== null) {
      root.setAttribute('data-theme', initialTheme);
    }

    const storage = {
      getItem: jasmine.createSpy('getItem'),
      setItem: jasmine.createSpy('setItem'),
    };
    TestBed.configureTestingModule({
      providers: [{
        provide: DOCUMENT,
        useValue: { documentElement: root, defaultView: { localStorage: storage } },
      }],
    });

    return { service: TestBed.inject(ThemeService), root, storage };
  }

  it('defaults to dark when no root theme was set', () => {
    const { service, storage } = setup();
    expect(service.theme()).toBe('dark');
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  for (const theme of ['dark', 'light'] as const) {
    it(`starts in the root's ${theme} theme without writing a preference`, () => {
      const { service, storage } = setup(theme);
      expect(service.theme()).toBe(theme);
      expect(storage.setItem).not.toHaveBeenCalled();
    });
  }

  it('falls back to dark for an invalid root theme', () => {
    const { service, storage } = setup('system');
    expect(service.theme()).toBe('dark');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('updates the state and root, and persists both explicit selections', () => {
    const { service, root, storage } = setup('dark');

    service.toggle();
    expect(service.theme()).toBe('light');
    expect(root.getAttribute('data-theme')).toBe('light');

    service.toggle();
    expect(service.theme()).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(storage.setItem.calls.allArgs()).toEqual([
      [THEME_STORAGE_KEY, 'light'],
      [THEME_STORAGE_KEY, 'dark'],
    ]);
  });

  it('keeps the active theme when browser storage rejects the write', () => {
    const { service, root, storage } = setup('light');
    storage.setItem.and.throwError('Storage unavailable');

    expect(() => service.toggle()).not.toThrow();
    expect(service.theme()).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(storage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');
  });
});
