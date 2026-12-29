// Run against the published main commit with a fresh dist/ and Chrome installed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright-core');

const primary = 'https://amirinit.github.io';
const mirror = 'https://amirparsarabiei.ir';
const files = fs.readdirSync('dist', {recursive: true}).filter(f => fs.statSync('dist/' + f).isFile());

async function request(url, status, headers) {
  const response = await fetch(url, {redirect: 'manual', headers, signal: AbortSignal.timeout(30000)});
  assert.equal(response.status, status, url);
  return response;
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
    if (file === 'index.html') {
      assert.doesNotMatch(response.headers.get('x-robots-tag') || '', /noindex/i);
      console.log(origin, response.headers.get('cache-control'), response.headers.get('content-encoding'));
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
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  page.on('requestfailed', r => {
    if (r.failure().errorText !== 'net::ERR_ABORTED') errors.push(r.url());
  });
  async function checkPage(path, hash = '') {
    await page.waitForURL(origin + path + hash);
    assert.equal(await page.getAttribute('link[rel=canonical]', 'href'), primary + path);
    assert.equal(await page.getAttribute('meta[property="og:url"]', 'content'), primary + path);
    assert.equal(await page.getAttribute('meta[name="twitter:card"]', 'content'), 'summary_large_image');
    const data = JSON.parse(await page.textContent('script[type="application/ld+json"]'));
    assert.equal(data.url, primary + path);
    const person = primary + '/#person';
    if (path === '/') {
      assert.equal(data['@type'], 'ProfilePage');
      assert.equal(data.mainEntity['@type'], 'Person');
      assert.equal(data.mainEntity['@id'], person);
      assert(data.mainEntity.alternateName.includes('Amirparsa Rabiei'));
      assert.equal(data.mainEntity.name, (await page.textContent('#name')).replace(/\.$/, ''));
    } else if (path === '/blog/') {
      assert.equal(data['@type'], 'CollectionPage');
      assert.equal(data.author['@id'], person);
    } else if (path === '/media/alvand/') {
      assert.equal(data['@type'], 'VideoObject');
      assert.equal(data.contributor['@id'], person);
      assert.equal(data.contentUrl, primary + path + 'interview.mp4');
      assert.equal(data.thumbnailUrl, await page.getAttribute('meta[property="og:image"]', 'content'));
      const tracks = await page.locator('track').evaluateAll(nodes => nodes.map(n => [n.srclang, n.getAttribute('src')]));
      assert.deepEqual(data.caption.map(c => [c.inLanguage, c.contentUrl]), tracks.map(([lang, src]) => [lang, primary + path + src]));
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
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
  await page.click('label[for=simons]');
  assert(await page.locator('#simons-question').isVisible());
  await page.press('#simons', 'ArrowRight');
  assert(await page.locator('#sagan-question').isVisible());
  if (mobile) await page.tap('#menu-trigger');
  await page.click('#navigation a[href="blog/"]');
  await checkPage('/blog/');
  await page.click('a.jump');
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
    await page.click('.chapters button[data-start="78.85"]');
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v.currentTime > 79 && !v.paused && !v.seeking && v.videoWidth > 0 && v.textTracks.length === 2;
    });
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(origin, mobile ? 'mobile' : 'desktop', 'passed with no console or resource errors');
}

(async () => {
  const path = '/blog/?a=1&b=two%20words';
  for (const [from, to] of [['http://amirinit.github.io', primary], ['http://amirparsarabiei.ir', mirror],
    ['http://www.amirparsarabiei.ir', mirror], ['https://www.amirparsarabiei.ir', mirror]]) {
    const redirect = await request(from + path, 301);
    assert.equal(redirect.headers.get('location'), to + path);
  }
  console.log('HTTPS and www redirects preserve paths and queries');
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    const checks = [primary, mirror].flatMap(origin => [
      compare(origin), exercise(browser, origin, false), exercise(browser, origin, true)
    ]);
    for (const result of await Promise.allSettled(checks)) {
      if (result.status === 'rejected') {
        console.error(result.reason);
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
