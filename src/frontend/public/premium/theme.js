(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  const icon = toggle.querySelector('use');

  function updateToggle(theme) {
    const isDark = theme === 'dark';
    toggle.setAttribute('aria-pressed', String(isDark));
    icon.setAttribute('href', isDark ? '/premium/visuals.svg#sun' : '/premium/visuals.svg#moon');
  }

  updateToggle(root.getAttribute('data-theme'));

  toggle.addEventListener('click', () => {
    const theme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', theme);
    updateToggle(theme);

    try {
      window.localStorage.setItem('oidc-starter.public-demo.theme', theme);
    } catch {
      // Keep the active theme when browser storage is unavailable.
    }
  });
})();
