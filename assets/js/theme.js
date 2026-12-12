// Apply the saved preference before the first paint. Leave dark as the art direction on first visit.
try {
  if (localStorage.getItem('amirinit_theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
  }
} catch { /* Optional, e.g. private browsing */ }
