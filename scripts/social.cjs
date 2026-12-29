// Install playwright-core, then run node scripts/social.cjs from the checkout.
// Set CHROME_PATH to use a specific Chromium binary instead of system Chrome.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'assets/img/social');
const entries = require('../content/journal.json');
const file = (name, type) => 'data:' + type + ';base64,' +
  fs.readFileSync(path.join(root, 'assets', name)).toString('base64');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const repeat = (count, draw) => Array.from({length: count}, (_, i) => draw(i)).join('');
const coords = points => points.map(n => n.toFixed(1)).join(' ');
const line = (points, opacity = 1, width = 1.4) =>
  `<polyline points="${points.map(coords).join(' ')}" fill="none" stroke="url(#ink)" stroke-width="${width}" opacity="${opacity}"/>`;
const dot = ([x, y], r = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f3f8ff"/>`;

// Both scores are test accuracy. The inner and outer arcs each represent 100%.
function scores() {
  const ring = (radius, score, color) => `
    <circle r="${radius}" fill="none" stroke="#27283e" stroke-width="15"/>
    <circle r="${radius}" fill="none" pathLength="100" stroke="${color}" stroke-width="15"
      stroke-dasharray="${score} ${100-score}" transform="rotate(-90)"/>`;
  return `<g transform="translate(260 225)">
    ${repeat(100, i => `<path d="M0 -194v${i%5 ? 7 : 12}" transform="rotate(${i*3.6})" stroke="#bbbcff" stroke-width="2" opacity="${i%5 ? .52 : 1}"/>`)}
    <g class="halo">${ring(163, 95.76, '#8e8aff')}${ring(134, 85.09, '#57d5f7')}</g>
    <g text-anchor="middle" font-weight="750" font-size="46">
      <text y="-29" fill="#b9aaff">95.76%</text>
      <text y="60" fill="#73e8ff">85.09%</text>
    </g>
    <g text-anchor="middle" class="mono" font-size="16" fill="#f6f7ff" letter-spacing="1">
      <text y="-2">SENTIMENT</text>
      <text y="87">CATEGORY</text>
      <text y="232">TEST ACCURACY</text>
    </g>
  </g>`;
}

// An abstract layered network. Node coordinates and links are deterministic.
function network() {
  const point = (layer, i, j) => [
    260 + 17 * (i-j),
    108 + layer*128 + 7*(i+j-12) + 32*Math.sin((i+layer*2)/3)*Math.cos(j/2.5)
  ];
  return repeat(3, k => {
    const layer = 2-k;
    const axis = Array.from({length: 13}, (_, i) => i);
    return `<g class="halo">${repeat(13, i =>
      line(axis.map(j => point(layer, i, j)), .78) + line(axis.map(j => point(layer, j, i)), .78)
    )}</g>` + repeat(13, i => repeat(13, j => {
      if ((i+j*3+layer)%7) return '';
      const origin = point(layer, i, j);
      const vertical = layer ? line([origin, point(layer-1, i, j)], .48) : '';
      return vertical + dot(origin, 3.2);
    }));
  });
}

// A synthetic depth surface with part of the mesh missing. It uses no face data.
function partialView() {
  function surface(i, j) {
    const a = i * Math.PI/64, v = j/27;
    const u = Math.sin(a);
    const falloff = Math.sqrt(1-v*v);
    const bump = (x,y,w,h) => Math.exp(-(((Math.abs(u)-x)/w)**2 + ((v-y)/h)**2));
    const z = 135*Math.cos(a)*falloff + 38*bump(0,-.08,.14,.27) +
      39*bump(0,.13,.16,.09) - 25*bump(.42,-.19,.25,.115) +
      14*bump(.46,-.32,.37,.09) + 12*bump(.63,.09,.24,.14) +
      17*bump(0,.39,.33,.13) - 11*bump(0,.41,.31,.033) + 11*bump(0,.65,.38,.16);
    const x = 170*falloff*u*(1-.18*v);
    return [294 + .91*x - .42*z, 239 + 211*v - .16*z];
  }
  const lines = (n, m, project) => repeat(n*2+1, i =>
    line(Array.from({length: 2*m+1}, (_, j) => project(i-n, j-m)), .85, 1.35));
  return `<defs><clipPath id="visible"><path d="M0 0H520V262H296V397H520V480H0Z"/></clipPath></defs>
    <g clip-path="url(#visible)" class="halo">
      ${lines(32, 27, surface)}
      ${lines(27, 32, (j,i) => surface(i,j))}
    </g>
    <path d="M299 293v-28h28M299 366v28h28M430 265h28v28M430 394h28v-28" fill="none" stroke="#fff" stroke-width="2.5"/>
    <path d="M367 330h22m-11-11v22" fill="none" stroke="#94a7e4" stroke-width="2"/>`;
}

// Page edges share a spine and open along a sequence of cubic curves.
function journal() {
  return `<g transform="translate(260 265)" class="halo">${[-1,1].map(side =>
    `<g transform="scale(${side} 1)">${repeat(32, i => {
      const t = i/31;
      const x = 225-111*t, y = 8-217*t;
      return `<path d="M0 144 C44 ${88-90*t} 137 ${78-186*t} ${x} ${y+135}
            L${x} ${y} C${135-40*t} ${y-76} 40 ${-84-60*t} 0 0Z"
            stroke="url(#ink)" stroke-width="1.5" stroke-linejoin="round" fill="none" opacity="${.56+t*.42}"/>`;
    })}</g>`
  ).join('')}</g>`;
}

// Keys match the final path segment of each published entry.
const art = {
  bertcaps: ['#b19bff', '#6ce5ff', scores],
  'windscribe-tab-messages': ['#83ceff', '#5273ff', 'work/wind.svg'],
  chatarchive: ['#b5a2ff', '#775eff', 'work/archive.svg'],
  'life-observatory': ['#75efd3', '#0fb8cb', 'work/life.svg'],
  'interactive-trefoil': ['#baa8ff', '#70c8ff', 'trefoil.webp'],
  'gan-networks': ['#77ddff', '#a079ff', network],
  'incomplete-facial-data': ['#aca4ff', '#6adfff', partialView],
  journal: ['#baa6ff', '#7fe1ff', journal]
};

function illustration([accent, secondary, draw]) {
  if (typeof draw === 'string') {
    const isKnot = draw.endsWith('.webp');
    return `<img class="${isKnot ? 'knot' : 'project'}" src="${file('img/'+draw, isKnot ? 'image/webp' : 'image/svg+xml')}">`;
  }
  return `<svg viewBox="0 0 520 480" width="520" height="480">
    <defs>
      <linearGradient id="ink" x1="0" x2="1" y1="0" y2=".5">
        <stop stop-color="${secondary}"/><stop offset=".54" stop-color="#dfebff"/><stop offset="1" stop-color="${accent}"/>
      </linearGradient>
    </defs>
    ${draw()}
  </svg>`;
}

function card({title, category}, visual) {
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family:Manrope; font-weight:200 800; src:url(${file('fonts/manrope.woff2','font/woff2')}) }
    @font-face { font-family:'DM Mono'; src:url(${file('fonts/dm-mono.woff2','font/woff2')}) }
    body { margin:0; width:1200px; height:630px; background:#090a10; color:#f5f5fb;
      font:600 26px Manrope; --accent:${visual[0]}; --secondary:${visual[1]} }
    body::before { content:""; position:absolute; inset:0;
      background:radial-gradient(ellipse 374px 322px at 74% 49%, ${visual[1]}23, transparent) }
    main { position:absolute; inset:69px auto 71px 72px; width:550px; display:flex; flex-direction:column; justify-content:space-between }
    header { display:flex; align-items:center; gap:13px; font-size:29px; font-weight:760; letter-spacing:-.05em }
    header img { width:42px }
    h1 { margin:22px 0 0 -3px; font-size:70px; line-height:1.075; font-weight:740; letter-spacing:-.052em; text-wrap:balance }
    .mono, p, footer { font-family:'DM Mono'; font-weight:400 }
    p { margin:0; color:var(--accent); font-size:20px; letter-spacing:.075em; text-transform:uppercase }
    footer { display:flex; align-items:center; gap:22px; color:#c3c4d6; font-size:18px }
    footer i { width:42px; border-top:1px solid #6d728d }
    aside { position:absolute; left:625px; top:75px; width:520px; height:480px; display:grid; place-items:center }
    aside::before { content:""; position:absolute; inset:-45px;
      background:radial-gradient(circle,#acaffe58 1px,transparent 1.4px) center / 20px 20px;
      mask-image:radial-gradient(ellipse, black, transparent 79%) }
    aside::after { content:""; position:absolute; inset:10px 0; --x:linear-gradient(#767893,#767893);
      background:var(--x) left 0 top 6px, var(--x) left 6px top 0, var(--x) right 0 top 6px, var(--x) right 6px top 0,
        var(--x) left 0 bottom 6px, var(--x) left 6px bottom 0, var(--x) right 0 bottom 6px, var(--x) right 6px bottom 0;
      background-size:13px 1px,1px 13px; background-repeat:no-repeat }
    aside > * { position:absolute }
    .project { width:830px; mask-image:radial-gradient(ellipse 312px 208px, black 86%, transparent 100%) }
    .knot { width:555px; mix-blend-mode:screen }
    .halo { filter:drop-shadow(0 0 6px var(--secondary)) }
  </style>
  <aside>${illustration(visual)}</aside>
  <main>
    <header><img src="${file('img/mark.svg','image/svg+xml')}">AmirInit</header>
    <section><p>${escape(category)}</p><h1>${escape(title)}</h1></section>
    <footer>Amir Parsa Rabiei<i></i>amirinit.github.io</footer>
  </main>`;
}


// Export square article art using exactly the same geometry as the preview.
// Inline the existing vector projects so each SVG also works as a standalone img.
function square({title}, visual) {
  const [, secondary, draw] = visual;
  let scene;
  if (typeof draw === 'function') {
    scene = '<g transform="translate(20 40)">' + illustration(visual) + '</g>';
  } else if (draw.endsWith('.webp')) {
    scene = `<image x="2.5" y="58" width="555" height="444" style="mix-blend-mode:screen"
      href="${file('img/'+draw, 'image/webp')}"/>`;
  } else {
    const source = fs.readFileSync(path.join(root, 'assets/img', draw), 'utf8');
    scene = '<g mask="url(#project-mask)">' +
      source.replace('width="800" height="400"', 'x="-135" y="72.5" width="830" height="415"') + '</g>';
  }
  const typography = draw === scores ? `
    @font-face { font-family:Manrope; font-weight:200 800; src:url(${file('fonts/manrope.woff2','font/woff2')}) }
    @font-face { font-family:'DM Mono'; src:url(${file('fonts/dm-mono.woff2','font/woff2')}) }
    text { font-family:Manrope,sans-serif }
    .mono text { font-family:'DM Mono',monospace }` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560" viewBox="0 0 560 560">
  <title>${escape(title)}</title>
  <style>
    .halo { filter:drop-shadow(0 0 6px ${secondary}) }${typography}
  </style>
  <defs>
    <clipPath id="window"><rect width="560" height="560" rx="16"/></clipPath>
    <radialGradient id="wash">
      <stop stop-color="${secondary}" stop-opacity=".15"/>
      <stop offset="1" stop-color="${secondary}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="fade-out">
      <stop offset=".86" stop-color="white"/>
      <stop offset="1" stop-color="white" stop-opacity="0"/>
    </radialGradient>
    <mask id="project-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="560" height="560">
      <ellipse cx="280" cy="280" rx="312" ry="208" fill="url(#fade-out)"/>
    </mask>
    <pattern id="points" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="10" cy="10" r="1" fill="#acaffe" opacity=".17"/>
    </pattern>
  </defs>
  <g clip-path="url(#window)">
    <rect width="560" height="560" fill="#090a10"/>
    <rect width="560" height="560" fill="url(#wash)"/>
    <rect width="560" height="560" fill="url(#points)"/>
    ${scene}
    <path d="M22 29h14m-7-7v14 M524 29h14m-7-7v14 M22 531h14m-7-7v14 M524 531h14m-7-7v14"
      fill="none" stroke="#767893"/>
  </g>
</svg>\n`;
}

async function saveArt(page, slug, entry, visual) {
  const svg = square(entry, visual);
  const name = path.join(output, slug);
  if (Buffer.byteLength(svg) < 120000) {
    fs.writeFileSync(name+'.svg', svg);
    return;
  }
  // Rasterize the existing trefoil with Chromium. Keep transparent outer corners.
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Emulation.setDefaultBackgroundColorOverride', {color:{r:0,g:0,b:0,a:0}});
    const source = Buffer.from(svg).toString('base64');
    await page.setContent(`<!doctype html><style>body{margin:0}</style><img width="760" src="data:image/svg+xml;base64,${source}">`);
    await page.evaluate(() => document.images[0].decode());
    const {data} = await session.send('Page.captureScreenshot', {
      format:'webp', quality:80, captureBeyondViewport:true,
      clip:{x:0, y:0, width:760, height:760, scale:1}
    });
    fs.writeFileSync(name+'.webp', Buffer.from(data, 'base64'));
  } finally {
    await session.send('Emulation.setDefaultBackgroundColorOverride');
    await session.detach();
  }
}

async function generate() {
  const browser = await chromium.launch(process.env.CHROME_PATH ?
    {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'});
  try {
    fs.mkdirSync(output, {recursive: true});
    const page = await browser.newPage({viewport:{width:1200, height:630}, deviceScaleFactor:1});
    for (const [slug, visual] of Object.entries(art)) {
      const entry = slug === 'journal' ? {title: 'Journal', category: 'Research notes and projects'} :
        entries.find(item => item.path.endsWith('/' + slug + '/'));
      if (!entry) throw Error('Missing journal entry for ' + slug);
      await saveArt(page, slug, entry, visual);
      await page.setContent(card(entry, visual));
      await page.evaluate(async () => {
        await Promise.all([...document.images].map(img => img.decode()));
        await document.fonts.ready;
        const title = document.querySelector('h1');
        for (let size = 94; size >= 48; size--) {
          title.style.fontSize = size + 'px';
          if (title.offsetHeight <= 270 && title.scrollWidth <= title.clientWidth) return;
        }
        throw Error('Shorten the social title for ' + title.textContent);
      });
      for (let quality = 92; quality >= 76; quality -= 4) {
        const bytes = await page.screenshot({type:'jpeg', quality});
        if (bytes.length > 110000 && quality > 76) continue;
        fs.writeFileSync(path.join(output, slug+'.jpg'), bytes);
        console.log(slug, bytes.length, 'bytes');
        break;
      }
    }
  } finally {
    await browser.close();
  }
}

generate().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
