(() => {
  let theme = 'dark';

  try {
    const savedTheme = window.localStorage.getItem('oidc-starter.public-demo.theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      theme = savedTheme;
    }
  } catch {
    // Keep the dark default when browser storage is unavailable.
  }

  document.documentElement.setAttribute('data-theme', theme);
})();
