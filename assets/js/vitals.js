// Local diagnostics for an explicitly requested page visit.
(() => {
  if (new URLSearchParams(location.search).get('vitals') !== '1' ||
      document.getElementById('vitals-panel')) return;

  const source = document.currentScript?.src || new URL('/assets/js/vitals.js', location.href);
  const library = new URL('web-vitals.js', source);
  if (library.origin !== location.origin) return;

  const types = window.PerformanceObserver?.supportedEntryTypes || [];
  const metrics = [
    {name: 'LCP', title: 'Largest Contentful Paint', supported: types.includes('largest-contentful-paint')},
    {name: 'CLS', title: 'Cumulative Layout Shift', supported: types.includes('layout-shift') && types.includes('paint')},
    {name: 'INP', title: 'Interaction to Next Paint', supported: types.includes('event') &&
      !!window.PerformanceEventTiming && 'interactionId' in PerformanceEventTiming.prototype}
  ];
  const panel = document.createElement('aside');
  panel.id = 'vitals-panel';
  panel.lang = 'en';
  panel.dir = 'ltr';
  panel.setAttribute('aria-label', 'Local Core Web Vitals');
  const root = panel.attachShadow({mode: 'open'});
  root.innerHTML = `
    <style>
      :host {
        position: fixed; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom, 0px));
        width: min(335px, 100vw - 24px); box-sizing: border-box; z-index: 4;
        max-height: 85vh; overflow: auto; padding: 6px 12px 10px;
        border: 1px solid var(--stroke, #737587); border-radius: 14px;
        color: var(--ink, #f5f5fb); background: var(--popup, #161722);
        box-shadow: 0 8px 36px #0003; font: 500 14px/1.45 system-ui, sans-serif;
      }
      header { display: flex; align-items: center; flex-wrap: wrap }
      strong { margin-right: auto }
      button {
        border: 0; border-radius: 8px; padding: 0 8px; background: transparent;
        font: inherit; color: var(--accent, #b8a7ff); cursor: pointer; min-height: 40px;
      }
      button:hover { background: var(--line, #8883) }
      button:focus-visible, textarea:focus-visible { outline: 2px solid currentColor }
      #close { font-size: 22px; min-width: 40px; margin-right: -6px }
      dl { display: grid; grid-template-columns: repeat(3, 1fr); margin: 0 0 6px;
        border-block: 1px solid var(--line, #8885); padding: 7px 0; gap: 4px }
      dt, p { margin: 0; font-size: 12px; color: var(--text, #b4b6c7) }
      dd { font-variant-numeric: tabular-nums; margin: 0; overflow-wrap: anywhere }
      textarea { box-sizing: border-box; width: 100%; margin-top: 6px; font-size: 14px }
    </style>
    <header>
      <strong>Web Vitals</strong>
      <button type="button" id="copy" disabled>Copy report</button>
      <button type="button" id="close" aria-label="Close diagnostics">×</button>
    </header>
    <dl>${metrics.map(({name, title}) =>
      `<div><dt><abbr title="${title}">${name}</abbr></dt><dd id="${name}"></dd></div>`).join('')}</dl>
    <p role="status">Loading local measurements…</p>
    <textarea readonly hidden rows="4" aria-label="Report for manual copying"></textarea>`;
  const message = root.querySelector('p');
  const copy = root.getElementById('copy');
  const manual = root.querySelector('textarea');
  const supported = metrics.filter(m => m.supported);
  let feedback;

  function reset() {
    for (const metric of metrics) {
      metric.output = root.getElementById(metric.name);
      metric.output.textContent = metric.supported ? 'Waiting' : 'N/A';
    }
    manual.hidden = true;
    manual.value = '';
  }
  function status() {
    if (feedback || !manual.hidden) return;
    if (supported.length !== metrics.length) {
      message.textContent = 'N/A means unsupported in this browser.';
    } else {
      message.textContent = root.getElementById('INP').textContent === 'Waiting'
        ? 'Local only · Tap or type on the page for INP.'
        : 'This visit only · No metrics sent.';
    }
  }
  reset();
  document.body.append(panel);
  const dismiss = () => {
    clearTimeout(feedback);
    panel.remove();
  };
  root.getElementById('close').addEventListener('click', dismiss);
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') dismiss();
  });

  // Canonical paths are authored in the static site. Omit the visitor's
  // actual URL, including arbitrary 404 paths, parameters and fragments.
  copy.addEventListener('click', async () => {
    const canonical = document.querySelector('link[rel="canonical"]');
    const route = canonical ? new URL(canonical.href).pathname : '/404.html';
    const report = [route, ...metrics.map(m => m.name + ' ' + m.output.textContent)].join('\n');
    clearTimeout(feedback);
    try {
      await navigator.clipboard.writeText(report);
      manual.hidden = true;
      message.textContent = 'Report copied.';
      feedback = setTimeout(() => { feedback = null; status(); }, 3500);
    } catch {
      manual.value = report;
      manual.hidden = false;
      manual.focus();
      manual.select();
      message.textContent = 'Copy the selected report manually.';
    }
  });

  if (!supported.length) return status();
  const script = document.createElement('script');
  script.src = library.href;
  script.referrerPolicy = 'no-referrer';
  script.onerror = () => {
    for (const metric of supported) metric.output.textContent = '—';
    message.textContent = 'Could not load the local measurement library.';
  };
  script.onload = () => {
    if (!panel.isConnected) return;
    if (!window.webVitals) return script.onerror();
    window.addEventListener('pageshow', event => {
      if (event.persisted && panel.isConnected) {
        reset();
        status();
      }
    });
    for (const {name, output} of supported) {
      window.webVitals['on' + name](({value}) => {
        if (!panel.isConnected) return;
        output.textContent = name === 'CLS' ? value.toFixed(3) : Math.round(value) + ' ms';
        status();
      }, {reportAllChanges: true, durationThreshold: 16});
    }
    copy.disabled = false;
    status();
  };
  document.head.append(script);
})();
