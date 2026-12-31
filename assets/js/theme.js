// Apply the saved preference before the first paint. Leave dark as the art direction on first visit.
try {
  if (localStorage.getItem('amirinit_theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
} catch { /* Optional, e.g. private browsing */ }

// The same small control serves the home page, journal and interview.
document.addEventListener('DOMContentLoaded', () => {
  const $ = selector => document.querySelector(selector);
  const theme = $('#theme');
  if (!theme) return;
  const root = document.documentElement;
  function reflectTheme() {
    const light = root.dataset.theme === 'light';
    theme.title = light ? 'Switch to dark theme' : 'Switch to light theme';
    theme.setAttribute('aria-label', theme.title);
    $('meta[name="theme-color"]').content = light ? '#f8f8fd' : '#090a10';
  }
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    reflectTheme();
    try { localStorage.setItem('amirinit_theme', root.dataset.theme); } catch { /* Optional */ }
  });
  reflectTheme();
  theme.hidden = false;
});
