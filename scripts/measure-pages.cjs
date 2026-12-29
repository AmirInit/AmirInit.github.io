// Synthetic lab samples only. Print timing and public response metadata, never cookies.
const {chromium} = require('playwright-core');
const {execFileSync} = require('node:child_process');
const origins = ['https://amirinit.github.io', 'https://amirparsarabiei.ir', 'https://amirparsa-portfolio.pages.dev'];
const round = Math.round;
const median = values => {
  const valid = values.filter(Number.isFinite).sort((a, b) => a - b);
  return valid.length >= 2 ? (valid[Math.floor((valid.length - 1) / 2)] + valid[Math.floor(valid.length / 2)]) / 2 : null;
};

function connections(origin) {
  const options = [['-4', '--http1.1'], ['-4', '--http2'], ['-6', '--http2']];
  if (execFileSync('curl', ['-V'], {encoding: 'utf8'}).includes('HTTP3')) options.push(['-4', '--http3-only']);
  for (const flags of options) {
    const rows = [];
    for (let i = 0; i < 3; i++) {
      const format = ['response_code','http_version','time_namelookup','time_connect','time_appconnect','time_starttransfer','time_total']
        .map(k => '%{' + k + '}').join(' ') + ' %header{cf-ray} %header{cf-cache-status} %header{content-encoding}';
      try {
        const [code, protocol, dns, tcp, tls, first, total, ...headers] = execFileSync('curl',
          [...flags, '--compressed', '-s', '-m', '4', '-o', '/dev/null', '-w', format, origin], {encoding:'utf8'}).split(' ');
        if (code === '200') rows.push([dns, tcp - dns, tls - tcp, first, total].map(t => round(t * 1000)).concat(protocol, ...headers));
      } catch { /* Report failed connections in the sample count. */ }
    }
    console.log('transport', origin, flags.join(' '), rows.length + '/3', 'DNS TCP TLS TTFB total (ms)',
      [0,1,2,3,4].map(i => median(rows.map(row => row[i]))), rows.at(-1)?.slice(5));
  }
}

async function sample(page, origin, mode) {
  const pending = new Set();
  const begin = req => pending.add(req);
  const end = req => pending.delete(req);
  page.on('request', begin).on('requestfinished', end).on('requestfailed', end);
  await page.goto(origin + '/', {waitUntil:'commit', timeout:9000});
  await page.waitForLoadState('load', {timeout:4000}).catch(() => {});
  await page.waitForTimeout(500);
  if (await page.locator('#theme').isVisible()) {
    await page.click('#theme', {timeout:1200});
    await page.waitForTimeout(180);
  }
  const metrics = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource').map(e => [
      new URL(e.name).pathname, Math.round(e.startTime), Math.round(e.responseEnd), e.transferSize, e.nextHopProtocol
    ]);
    const m = window.lab;
    return {
      ttfb: Math.round(n.responseStart), fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      lcp: m.lcp, cls: +m.cls.toFixed(4), click: m.click, blocking: Math.round(m.blocking),
      load: Math.round(n.loadEventEnd) || null, canvas: document.querySelector('#sculpture')?.hidden === false,
      transferred: n.transferSize + resources.reduce((s, r) => s + r[3], 0), resources
    };
  });
  page.off('request', begin).off('requestfinished', end).off('requestfailed', end);
  metrics.pending = [...pending].map(req => new URL(req.url()).pathname);
  console.log('sample', origin, mode, JSON.stringify(metrics));
  return metrics;
}

async function visit(page, origin) {
  await page.setViewportSize({width:1440, height:950});
  await page.addInitScript(() => {
    const m = window.lab = {cls:0, blocking:0};
    for (const type of ['largest-contentful-paint','layout-shift','longtask','event']) {
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (type === 'largest-contentful-paint') m.lcp = Math.round(e.startTime);
          if (type === 'layout-shift' && !e.hadRecentInput) m.cls += e.value;
          if (type === 'longtask') m.blocking += Math.max(0, e.duration - 50);
          if (type === 'event' && e.interactionId) m.click = Math.max(m.click || 0, e.duration);
        }
      }).observe({type, buffered:true, durationThreshold:16});
    }
  });
  const cold = await sample(page, origin, 'cold');
  if (!cold.load) return {cold};
  await page.goto('about:blank');
  return {cold, warm: await sample(page, origin, 'warm')};
}

(async () => {
  if (process.env.CDP) {
    const browser = await chromium.connectOverCDP(process.env.CDP, {timeout:5000});
    const context = browser.contexts()[0];
    try { await visit(context.pages()[0] || await context.newPage(), process.argv[2]); }
    finally { await browser.close(); }
    return;
  }
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const origin of origins) {
      connections(origin);
      const visits = [];
      for (let i = 0; i < 3; i++) {
        const context = await browser.newContext();
        try { visits.push(await visit(await context.newPage(), origin)); }
        finally { await context.close(); }
      }
      for (const mode of ['cold','warm']) {
        const medians = {};
        for (const k of ['ttfb','fcp','lcp','load','cls','click','blocking','transferred']) {
          medians[k] = median(visits.map(v => v[mode]?.[k]));
        }
        console.log('median', origin, mode, JSON.stringify(medians));
      }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err.message); process.exitCode = 1; });
