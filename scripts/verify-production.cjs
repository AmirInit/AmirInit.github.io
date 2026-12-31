// Run against the published main commit with a fresh dist/ and Chrome installed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {setTimeout: delay} = require('node:timers/promises');
const {chromium} = require('playwright-core');

const primary = 'https://amirinit.github.io';
const mirror = 'https://amirparsarabiei.ir';
const files = fs.readdirSync('dist', {recursive: true}).filter(f => fs.statSync('dist/' + f).isFile());
const articles = files.filter(file => /^(blog|projects|research)\/[^/]+\/index\.html$/.test(file))
  .map(file => '/' + file.slice(0, -'index.html'.length)).sort();

function describeFailure(url, status, headers) {
  const {origin, pathname} = new URL(url);
  const details = ['server', 'cf-ray', 'retry-after', 'x-github-request-id']
    .filter(name => headers.has(name)).map(name => name + '=' + headers.get(name));
  if (status === 403) details.push('Check the host’s access rules and security events for this path and request ID.');
  return ['HTTP', status, origin + pathname, ...details].join(' ');
}

async function request(url, status, headers, timeout = 30000) {
  const response = await fetch(url, {redirect: 'manual', headers, signal: AbortSignal.timeout(timeout)});
  if (response.status !== status) {
    await response.body?.cancel();
    throw new Error(describeFailure(url, response.status, response.headers) + ' Expected ' + status);
  }
  return response;
}

// A push can start this job before either Pages host finishes deploying.
async function waitForRelease(origin) {
  const expected = fs.readFileSync('dist/index.html');
  const deadline = Date.now() + 150000;
  let reason;
  while (Date.now() < deadline) {
    try {
      const response = await request(origin + '/', 200, undefined, Math.min(15000, deadline - Date.now()));
      if (expected.equals(Buffer.from(await response.arrayBuffer()))) return;
      reason = 'homepage still differs from dist/index.html';
    } catch (error) {
      reason = error.message;
    }
    console.log(origin, 'waiting for deployment:', reason);
    await delay(Math.min(10000, Math.max(0, deadline - Date.now())));
  }
  throw new Error(origin + ' was not ready after 150 seconds: ' + reason);
}

async function compare(origin) {
  async function checkFile(file) {
    const missing = file === '404.html';
    let path = missing ? 'missing-page-check' : file.replace(/(^|\/)index\.html$/, '$1');
    // Pages serves standalone HTML articles at extensionless paths.
    if (origin === mirror) path = path.replace(/\.html$/, '');
    const response = await request(origin + '/' + path, missing ? 404 : 200);
    const content = Buffer.from(await response.arrayBuffer());
    assert(content.equals(fs.readFileSync('dist/' + file)), 'Content differs at ' + response.url);
    if (file === 'sitemap.xml') {
      console.log(response.url, response.status, response.headers.get('content-type'), 'matches generated sitemap');
    }
    if (file === 'index.html' || file.endsWith('/index.html')) {
      assert.doesNotMatch(response.headers.get('x-robots-tag') || '', /noindex/i);
      if (file === 'index.html') console.log(origin, response.headers.get('cache-control'), response.headers.get('content-encoding'));
    }
  }
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(files.slice(i, i + 4).map(checkFile));
  }
  for (const path of ['README.md', 'resume/resume.typ', 'blog/post-template.html']) {
    await request(origin + '/' + path, 404);
  }
  for (const file of ['media/alvand/interview.mp4', 'assets/audio/bg.mp3']) {
    const range = await request(origin + '/' + file, 206, {Range: 'bytes=12345-12444'});
    const bytes = Buffer.from(await range.arrayBuffer());
    assert(bytes.equals(fs.readFileSync('dist/' + file).subarray(12345, 12445)), file);
  }
  console.log(origin, files.length, 'files match including custom 404, exclusions and media ranges passed');
}

async function exercise(browser, origin, mobile) {
  const context = await browser.newContext(mobile
    ? {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'}
    : {viewport: {width: 1440, height: 950}, reducedMotion: 'no-preference'});
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  // Synthetic timings only. Never send visitor data or enforce a network speed threshold.
  const device = mobile ? 'mobile' : 'desktop';
  await page.addInitScript(() => {
    document.addEventListener('playing', event => {
      if (event.target instanceof HTMLVideoElement && !performance.getEntriesByName('interview-start').length) {
        performance.mark('interview-start');
      }
    }, true);
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => {
    if (r.status() < 400) return;
    const message = describeFailure(r.url(), r.status(), new Headers(r.headers()));
    console.error(message);
    errors.push(message);
  });
  page.on('requestfailed', r => {
    if (r.failure().errorText !== 'net::ERR_ABORTED') errors.push(r.url());
  });
  async function checkPage(path, hash = '') {
    await page.waitForURL(origin + path + hash);
    assert.equal(await page.locator('h1').count(), 1, path);
    assert((await page.title()).trim(), path);
    assert((await page.getAttribute('meta[name=description]', 'content')).trim(), path);
    assert.equal(await page.getAttribute('link[rel=canonical]', 'href'), primary + path);
    assert.equal(await page.getAttribute('meta[property="og:url"]', 'content'), primary + path);
    assert.equal(await page.getAttribute('meta[name="twitter:card"]', 'content'), 'summary_large_image');
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent());
    assert.equal(data.url, primary + path);
    const person = primary + '/#person';
    assert(await page.locator('#theme').isVisible(), 'Missing theme toggle at ' + path);
    if (path !== '/media/alvand/') {
      const author = await page.getAttribute('meta[name=author]', 'content');
      assert.equal(author, 'Amir Parsa Rabiei');
      if (path !== '/') {
        assert.equal(await page.textContent('a[rel=author]'), author);
        assert.equal(data.author.name, author);
        assert((await page.getAttribute('meta[property="og:title"]', 'content')).includes(author));
      }
    }
    if (path === '/') {
      assert.equal(data['@type'], 'ProfilePage');
      assert.equal(data.mainEntity['@type'], 'Person');
      assert.equal(data.mainEntity['@id'], person);
      assert(data.mainEntity.alternateName.includes('Amirparsa Rabiei'));
      assert.equal(data.mainEntity.name, (await page.textContent('#name')).replace(/\.$/, ''));
    } else if (path === '/blog/') {
      assert.equal(data['@type'], 'CollectionPage');
      assert.equal(data.author['@id'], person);
      const links = await page.locator('.entries a.entry').evaluateAll(nodes => nodes.map(a => a.pathname));
      assert.deepEqual(links.sort(), articles, 'Journal links differ from the staged articles');
    } else if (path === '/media/alvand/') {
      assert.equal(data['@type'], 'VideoObject');
      assert.equal(data.contributor['@id'], person);
      assert.equal(data.contentUrl, primary + path + 'interview.mp4');
      assert.equal(data.thumbnailUrl, await page.getAttribute('meta[property="og:image"]', 'content'));
      const tracks = await page.locator('track').evaluateAll(nodes => nodes.map(n => [n.srclang, n.getAttribute('src')]));
      assert.deepEqual(data.caption.map(c => [c.inLanguage, c.contentUrl]), tracks.map(([lang, src]) => [lang, primary + path + src]));
      assert.deepEqual(data.hasPart.map(c => [c['@type'], c.startOffset, c.url]),
        [0, 34, 79, 118].map(t => ['Clip', t, primary + path + '?t=' + t]));
    } else {
      assert.equal(data['@type'], 'BlogPosting', path);
      if (path === '/research/bertcaps/') {
        assert.equal(data.citation['@type'], 'ScholarlyArticle');
        assert.equal(data.citation.author.length, 5);
        assert.equal(data.citation.author[2]['@id'], person);
        assert.equal(data.citation['@id'], await page.getAttribute('a[href^="https://doi.org/"]', 'href'));
      }
      assert.equal(data.author['@id'], person, path);
      assert.equal(data.image, await page.getAttribute('meta[property="og:image"]', 'content'), path);
      assert(await page.locator('.diagram').evaluate(img => img.naturalWidth > 0), path);
    }
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Overflow at ' + path);
  }

  await page.goto(origin + '/');
  await checkPage('/');
  if (mobile) {
    assert(await page.locator('.still').isVisible());
    await page.waitForFunction(() => document.querySelector('.still').naturalWidth > 0);
    await page.tap('#next');
  } else {
    assert(!await page.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.includes('trefoil.webp'))));
    const frame = () => document.querySelector('#sculpture').toDataURL();
    const start = await page.evaluate(frame);
    await page.waitForFunction(first => document.querySelector('#sculpture').toDataURL() !== first, start);
    await page.click('#motion');
    assert.equal(await page.getAttribute('#motion', 'aria-label'), 'Play animation');
    await page.click('#motion');
    await page.click('#next');
  }
  for (const label of ['Toroidal wave', 'Figure eight', 'Death spiral', 'Trefoil knot']) {
    assert.equal(await page.locator('#figure-label span').last().textContent(), label);
    await page.click('#next');
  }
  assert(await page.locator('#selected').isVisible());
  const covers = await page.evaluate(async () => {
    const images = [...document.querySelectorAll('#work .cover img')];
    const start = performance.now();
    document.querySelector('#work').scrollIntoView({behavior: 'instant'});
    const ready = images.map(img => img.complete && img.naturalWidth > 0);
    const decoded = await Promise.all(images.map(async img => {
      await img.decode();
      return Math.round(performance.now() - start);
    }));
    return {ready, decoded, transfers: performance.getEntriesByType('resource')
      .filter(e => e.name.includes('/assets/img/work/')).map(e => Math.round(e.duration))};
  });
  assert.equal(covers.decoded.length, 3);
  assert.deepEqual(covers.transfers, [], 'Artwork must not wait on separate image requests');
  console.log(origin, device, 'project covers at scroll, decode and transfer ms', JSON.stringify(covers));
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  for (const project of ['archive', 'wind', 'life']) {
    assert(await page.locator('#work #' + project + ' a.project-main').isVisible(), project);
  }
  if (mobile) await page.tap('#command-trigger');
  else await page.keyboard.press('Control+k');
  assert(await page.locator('#commands input:focus').isVisible());
  await page.keyboard.press('ArrowDown');
  assert(await page.locator('#commands li.active a:focus').isVisible());
  await page.keyboard.press('ArrowUp');
  assert(await page.locator('#commands input:focus').isVisible());
  await page.keyboard.press('Escape');
  assert(await page.locator('#commands').isHidden());
  await page.click('label[for=simons]');
  assert(await page.locator('#simons-question').isVisible());
  await page.press('#simons', 'ArrowRight');
  assert(await page.locator('#sagan-question').isVisible());
  if (mobile) await page.tap('#menu-trigger');
  await page.click('#navigation a[href="blog/"]');
  await checkPage('/blog/');
  const theme = page.locator('#theme');
  const current = await theme.getAttribute('aria-label');
  await theme.click();
  assert.notEqual(await theme.getAttribute('aria-label'), current);
  await theme.click();
  assert.equal(await theme.getAttribute('aria-label'), current);
  await page.click('header a.jump');
  await checkPage('/');
  if (!mobile) {
    const download = page.waitForEvent('download');
    await page.click('a.button[download][href$="resume.pdf"]');
    assert(fs.readFileSync(await (await download).path()).equals(fs.readFileSync('dist/assets/resume.pdf')));
    await page.click('#sound-trigger');
    await page.click('#sound-toggle');
    await page.waitForFunction(() => document.querySelector('#bgm').currentTime > 0.1);
    await page.click('#sound-toggle');
    await page.keyboard.press('Escape');
    await page.click('.watch');
    await checkPage('/media/alvand/', '#play');
    await page.waitForFunction(() => performance.getEntriesByName('interview-start').length > 0);
    const startup = await page.evaluate(() => {
      const film = document.querySelector('video');
      return {msFromNavigation: Math.round(performance.getEntriesByName('interview-start')[0].startTime),
        videoOrigin: new URL(film.currentSrc).origin,
        posterMs: Math.round(performance.getEntriesByName(film.poster)[0]?.duration) || null};
    });
    console.log(origin, 'interview playback', JSON.stringify(startup));
    await page.click('.chapters button[data-start="78.85"]');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v.currentTime > 79 && !v.paused && !v.seeking && v.videoWidth > 0 && v.textTracks.length === 2;
    });
    await page.waitForURL(origin + '/media/alvand/?t=79');
    await page.locator('video').evaluate(video => video.pause());
  } else {
    await page.tap('main a[href="media/alvand/#transcript"]');
    await checkPage('/media/alvand/', '#transcript');
    await page.locator('#transcript:target').waitFor();
  }
  for (const lang of ['en', 'fa', 'both']) {
    await page.locator('#transcript input[value="' + lang + '"]').check();
    for (const column of ['en', 'fa']) {
      const visible = page.locator('.speech [lang="' + column + '"]:visible');
      assert.equal(await visible.count(), lang === column || lang === 'both' ? 4 : 0);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), lang);
  }
  for (const path of articles) {
    await page.goto(origin + path);
    await checkPage(path);
    if (path === '/blog/windscribe-tab-messages/') {
      assert.equal(await page.textContent('#sends'), '3,000 → 0');
      await page.press('#updates', 'ArrowRight');
      assert.equal(await page.textContent('#sends'), '4,000 → 0');
    }
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(origin, mobile ? 'mobile' : 'desktop', 'passed including', articles.length, 'articles');
}

// Simulate a failed metadata request in this browser context only. Verify
// real cross-origin range playback and caption access without redirecting the page.
async function checkVideoRecovery(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const clip = '/media/alvand/interview.mp4';
  let failed = false;
  try {
    await page.route(mirror + clip, route => {
      failed = true;
      return route.abort('failed');
    });
    await page.goto(mirror + '/media/alvand/?t=79', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(url => {
      const film = document.querySelector('video');
      return film.currentSrc === url && film.readyState >= 1;
    }, primary + clip);
    assert(failed);
    assert(await page.locator('video').evaluate(video => video.paused));
    await page.click('.start');
    await page.waitForFunction(() => {
      const film = document.querySelector('video');
      return !film.paused && film.currentTime >= 79 && film.videoWidth > 0 &&
        [...film.querySelectorAll('track')].some(track => track.readyState === 2);
    });
    assert.equal(new URL(page.url()).origin, mirror);
    console.log('Simulated video failure recovered with captions and chapter position on', mirror);
  } finally {
    await page.context().close();
  }
}

async function checkRedirects() {
  const path = '/blog/?a=1&b=two%20words';
  for (const [from, to] of [['http://amirinit.github.io', primary], ['http://amirparsarabiei.ir', mirror],
    ['http://www.amirparsarabiei.ir', mirror], ['https://www.amirparsarabiei.ir', mirror]]) {
    const redirect = await request(from + path, 301);
    assert.equal(redirect.headers.get('location'), to + path);
  }
  console.log('HTTPS and www redirects preserve paths and queries');
}

// Keep collecting evidence on a healthy origin even if the other host rejects a request.
async function report(checks) {
  for (const result of await Promise.allSettled(checks)) {
    if (result.status === 'rejected') {
      console.error(result.reason);
      process.exitCode = 1;
    }
  }
}

async function verifyHost(browser, origin) {
  await waitForRelease(origin);
  await report([compare(origin), exercise(browser, origin, false), exercise(browser, origin, true)]);
  if (origin === mirror) await checkVideoRecovery(browser);
}

(async () => {
  assert(articles.includes('/research/bertcaps/'), 'Missing article routes in dist/');
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await report([checkRedirects(), verifyHost(browser, primary), verifyHost(browser, mirror)]);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
