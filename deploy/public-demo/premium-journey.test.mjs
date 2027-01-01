import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const overview = read('src/frontend/public/premium/index.html');
const sessions = read('src/frontend/public/premium/sessions/index.html');
const demo = read('src/frontend/public/premium/demo.html');
const plOverview = read('src/frontend/public/premium/pl/index.html');
const plSessions = read('src/frontend/public/premium/pl/sessions/index.html');
const plDemo = read('src/frontend/public/premium/pl/demo.html');
const favicon = read('src/frontend/public/favicon.svg');
const visuals = read('src/frontend/public/premium/visuals.svg');
const nginx = read('deploy/public-demo/nginx.conf');
const deploymentGuide = read('deploy/public-demo/README.md');
const themeInit = read('src/frontend/public/theme-init.js');
const premiumTheme = read('src/frontend/public/premium/theme.js');

test('EN and PL pages initialize the shared dark theme before styles and expose a localized toggle', () => {
  for (const [page, lang, label] of [
    [overview, 'en', 'Dark mode'],
    [sessions, 'en', 'Dark mode'],
    [demo, 'en', 'Dark mode'],
    [plOverview, 'pl', 'Tryb ciemny'],
    [plSessions, 'pl', 'Tryb ciemny'],
    [plDemo, 'pl', 'Tryb ciemny'],
  ]) {
    assert.ok(page.includes('<html lang="' + lang + '" data-theme="dark">'));
    const head = page.match(/<head>[\s\S]*?<\/head>/)[0];
    assert.deepEqual(head.match(/<link rel="stylesheet"[^>]+>/g), [
      '<link rel="stylesheet" href="/theme.css" />',
      '<link rel="stylesheet" href="/premium/premium.css" />',
    ]);
    assert.match(head, /<script src="\/theme-init\.js"><\/script>\s*<link rel="stylesheet" href="\/theme\.css" \/>/);
    assert.match(head, /<script src="\/premium\/theme\.js" defer><\/script>/);
    assert.doesNotMatch(page, /<script\b(?![^>]*\bsrc=)[^>]*>/);
    assert.match(page, /class="language-selector"[^>]*>[\s\S]*?<\/div>\s*<button class="theme-toggle"/);
    assert.ok(page.includes('<button class="theme-toggle" type="button" aria-label="' + label + '" aria-pressed="true">'));
    assert.match(page, /<svg class="visual-icon" aria-hidden="true" focusable="false"><use href="\/premium\/visuals\.svg#sun" \/><\/svg>/);
  }
  assert.match(visuals, /<symbol id="sun"/);
  assert.match(visuals, /<symbol id="moon"/);
});

function openThemePage(storage) {
  const root = new Map([['data-theme', 'dark']]);
  const toggle = new Map();
  const icon = new Map();
  let click;
  const context = createContext({
    window: {
      get localStorage() {
        if (!storage) throw new Error('Storage unavailable');
        return storage;
      },
    },
    document: {
      documentElement: { getAttribute: root.get.bind(root), setAttribute: root.set.bind(root) },
      querySelector(selector) {
        assert.equal(selector, '.theme-toggle');
        return {
          setAttribute: toggle.set.bind(toggle),
          querySelector(selector) {
            assert.equal(selector, 'use');
            return { setAttribute: icon.set.bind(icon) };
          },
          addEventListener(event, handler) {
            assert.equal(event, 'click');
            click = handler;
          },
        };
      },
    },
  });
  runInContext(themeInit, context, { filename: 'theme-init.js' });
  runInContext(premiumTheme, context, { filename: 'premium/theme.js' });
  return {
    click,
    assertTheme(theme, pressed, symbol) {
      assert.equal(root.get('data-theme'), theme);
      assert.equal(toggle.get('aria-pressed'), pressed);
      assert.equal(icon.get('href'), '/premium/visuals.svg#' + symbol);
    },
  };
}

test('Premium pages read the shared preference and persist only explicit changes', () => {
  const key = 'oidc-starter.public-demo.theme';
  let savedTheme = 'invalid';
  const writes = [];
  const storage = {
    getItem(name) {
      assert.equal(name, key);
      return savedTheme;
    },
    setItem(name, value) {
      writes.push([name, value]);
      savedTheme = value;
    },
  };

  const firstPage = openThemePage(storage);
  firstPage.assertTheme('dark', 'true', 'sun');
  assert.deepEqual(writes, []);
  firstPage.click();
  firstPage.assertTheme('light', 'false', 'moon');
  assert.deepEqual(writes, [[key, 'light']]);

  const nextPage = openThemePage(storage);
  nextPage.assertTheme('light', 'false', 'moon');
  assert.deepEqual(writes, [[key, 'light']]);
  nextPage.click();
  nextPage.assertTheme('dark', 'true', 'sun');
  assert.deepEqual(writes, [[key, 'light'], [key, 'dark']]);
});

test('Premium theme toggling works when storage is unavailable', () => {
  const page = openThemePage();
  page.assertTheme('dark', 'true', 'sun');
  page.click();
  page.assertTheme('light', 'false', 'moon');
});

test('Premium pages use the local OSS favicon and local decorative visuals', () => {
  assert.match(favicon, /<svg\b/);
  assert.match(visuals, /<svg\b/);
  for (const page of [overview, sessions, demo, plOverview, plSessions, plDemo]) {
    assert.match(page, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg" \/>/);
  }
  for (const page of [overview, sessions, plOverview, plSessions]) {
    assert.match(page, /aria-hidden="true"/);
    assert.match(page, /\/premium\/visuals\.svg#/);
  }
});

test('Premium pages share the global header and mark their product and subnavigation state', () => {
  for (const page of [overview, sessions, demo, plOverview, plSessions, plDemo]) {
    assert.match(page, /<div class="premium-navigation-shell">\s*<header class="site-header">/);
    assert.match(page, /<nav class="premium-subnav" aria-label="(?:Premium navigation|Nawigacja Premium)">[\s\S]*?<\/nav>\s*<\/div>\s*<main id="main-content">/);
  }
  for (const page of [overview, sessions]) {
    for (const [href, label] of [
      ['/#overview', 'Overview'], ['/#providers', 'Providers'],
      ['/#how-it-works', 'How it works'], ['/#demo', 'Live demo'],
      ['/#security', 'Security'], ['/#get-started', 'Get started'],
      ['/#github', 'GitHub'],
    ]) {
      assert.ok(page.includes(`<a href="${href}">${label}</a>`));
    }
    assert.match(page, /<a href="\/premium\/" aria-current="page">Premium<\/a>/);
    assert.match(page, /<nav class="premium-subnav" aria-label="Premium navigation">/);
    assert.doesNotMatch(page, /class="breadcrumb"|>Sign in<\/a>/);
  }
  assert.match(overview, /<a href="\/premium\/" aria-current="page">Overview<\/a>/);
  assert.match(sessions, /<a href="\/premium\/sessions\/" aria-current="page">Sessions<\/a>/);
  assert.match(plOverview, /<a href="\/premium\/pl\/" aria-current="page">Przegląd<\/a>/);
  assert.match(plSessions, /<a href="\/premium\/pl\/sessions\/" aria-current="page">Sesje<\/a>/);
  for (const [en, pl, enPath, plPath] of [
    [overview, plOverview, '/premium/', '/premium/pl/'],
    [sessions, plSessions, '/premium/sessions/', '/premium/pl/sessions/'],
    [demo, plDemo, '/premium/demo.html', '/premium/pl/demo.html'],
  ]) {
    for (const page of [en, pl]) {
      assert.ok(page.includes(`href="${enPath}" lang="en" hreflang="en"`));
      assert.ok(page.includes(`href="${plPath}" lang="pl" hreflang="pl"`));
    }
  }
});

test('EN and PL landing and Sessions CTAs lead to their demo gateways', () => {
  assert.match(overview, /<a class="button" href="\/premium\/demo\.html">Try the Premium demo<\/a>/);
  assert.match(sessions, /<a class="button" href="\/premium\/demo\.html">Try live demo<\/a>/);
  assert.match(plOverview, /<a class="button" href="\/premium\/pl\/demo\.html">Wypróbuj demo Premium<\/a>/);
  assert.match(plSessions, /<a class="button" href="\/premium\/pl\/demo\.html">Wypróbuj demo na żywo<\/a>/);
  for (const page of [overview, sessions]) assert.match(page, /href="\/premium\/demo\.html"/);
  for (const page of [plOverview, plSessions]) assert.match(page, /href="\/premium\/pl\/demo\.html"/);
  assert.match(overview, /<a class="button button-secondary" href="#modules">Explore modules<\/a>/);
  assert.match(overview, /<section id="modules"/);
  assert.match(overview, /<a class="text-link" href="\/premium\/sessions\/">Learn more<\/a>/);
  assert.match(overview, /<h3>Next Premium module<\/h3>/);
  assert.match(overview, /Under discovery/);
  assert.match(overview, /No capability or release date is announced/);
  assert.match(sessions, /<h2 id="live-demo-title">See Premium Sessions in the live demo<\/h2>/);
  assert.match(sessions, /mailto:premium@mordalabs.com\?subject=Premium%20Sessions%20evaluation/);
  assert.match(overview, /mailto:premium@mordalabs.com\?subject=OIDC%20Starter%20Premium%20evaluation/);
  assert.doesNotMatch(overview, /coming soon|User Management|Audit &amp; Compliance|Multi-Tenancy|Step-Up|Policies|CAEP/i);
});

test('EN and PL gateways link to the live demo and describe public URL and account access', () => {
  assert.match(demo, /<a class="button" href="https:\/\/premium-demo\.yaroo\.ovh\/">Open live demo<\/a>/);
  assert.match(plDemo, /<a class="button" href="https:\/\/premium-demo\.yaroo\.ovh\/">Otwórz demo na żywo<\/a>/);
  assert.match(demo, /URL is public.*approved test account/);
  assert.match(plDemo, /Adres demo Premium na żywo jest publiczny.*zatwierdzonego konta testowego/);
  assert.match(demo, /<a href="https:\/\/premium-demo\.yaroo\.ovh\/request-access">Request demo access<\/a>/);
  assert.match(plDemo, /<a href="https:\/\/premium-demo\.yaroo\.ovh\/request-access">Poproś o dostęp do demo<\/a>/);
  for (const page of [demo, plDemo]) {
    assert.doesNotMatch(page, /Explore Premium Sessions|Poznaj Premium Sessions|mailto:|<form\b/i);
  }
  assert.match(demo, /href="\/premium\/pl\/demo\.html"[^>]*>PL<\/a>/);
  assert.match(plDemo, /href="\/premium\/demo\.html"[^>]*>EN<\/a>/);
});

test('logical demo route serves the static gateway locally', () => {
  assert.match(nginx, /absolute_redirect off;/);
  assert.match(nginx, /location = \/premium\/demo\s*\{[\s\S]*?try_files \/premium\/demo\.html =404;/);
  assert.match(nginx, /location = \/premium\/demo\/\s*\{[\s\S]*?return 308 \/premium\/demo;/);
  assert.doesNotMatch(nginx, /return 308 https:\/\//);
  assert.match(deploymentGuide, /redir @premiumDemo https:\/\/premium-demo\.yaroo\.ovh\/ 302/);
  assert.doesNotMatch(nginx, /demo\.oidc-starter\.mordalabs\.com/);
});
