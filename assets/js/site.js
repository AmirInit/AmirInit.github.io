(() => {
  const $ = selector => document.querySelector(selector);
  const theme = $('#theme');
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

  const nav = $('#navigation');
  if (!nav) return;
  const menu = $('#menu-trigger');
  const music = $('#sound-trigger');
  const player = $('#player');
  const support = $('.support');
  function openPanel(trigger) {
    menu.setAttribute('aria-expanded', String(trigger === menu));
    nav.classList.toggle('open', trigger === menu);
    music.setAttribute('aria-expanded', String(trigger === music));
    player.hidden = trigger !== music;
    if (trigger !== support) support.open = false;
  }
  for (const trigger of [menu, music]) {
    trigger.addEventListener('click', () => {
      const opening = trigger.getAttribute('aria-expanded') === 'false';
      openPanel(opening ? trigger : null);
      if (opening && trigger === menu) nav.querySelector('a').focus({preventScroll: true});
    });
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('.sound, #menu-trigger, .support')) openPanel(null);
    if (event.target.closest('.support')) openPanel(support);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (support.open) support.querySelector('summary').focus();
    if (!player.hidden) music.focus();
    if (nav.classList.contains('open')) menu.focus();
    openPanel(null);
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.masthead, .support')) openPanel(null);
  });
  matchMedia('(max-width: 935px)').addEventListener('change', () => openPanel(null));
  menu.hidden = false;
  $('.bar').classList.add('enhanced');

  // Draw stardust along the same orbit as the stars. Paint once, even with motion enabled.
  function drawSky(canvas, points) {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    let seed = 127;
    function random() {
      seed = Math.imul(48271, seed) >>> 0;
      return seed / 4294967296;
    }
    const colors = ['#d3d9ff', '#85bbff', '#c2abff', '#fdf7ff'];
    ctx.scale(canvas.width / 600, canvas.height / 280);
    function speck(x, y, size, alpha) {
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, size, size);
    }
    for (let i = 0; i < 680; i++) {
      speck(random() * 600, random() * 280, .35 + 1.15 * random()**6, .18 + .5 * random());
    }
    for (const point of points) {
      for (let j = 0; j < 16; j++) {
        const spread = 5 + 39 * random()**2;
        speck(point.x + spread * (random() - random()), point.y + spread * (random() - random()),
          .25 + random() * .65, .06 + .36 * random());
      }
    }
  }
  const orbit = $('#infinity');
  const length = orbit.getTotalLength();
  const points = Array.from({length: 500}, (_, i) => orbit.getPointAtLength(i * length / 500));
  drawSky($('.sky canvas'), points);

  const stars = [...document.querySelectorAll('.star input')];
  const starNav = $('.star-nav');
  const signal = $('.star-signal');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const starIndex = () => stars.findIndex(star => star.checked);
  // Project each marker onto the orbit, whose SVG pathLength is normalized to 1000.
  const stops = stars.map(star => {
    const style = star.parentElement.style;
    const x = Number(style.getPropertyValue('--x'));
    const y = Number(style.getPropertyValue('--y'));
    const distance = points.map(p => (p.x - x)**2 + (p.y - y)**2);
    return 1000 * distance.indexOf(Math.min(...distance)) / points.length;
  });
  let previous = starIndex();
  function reflectStar() {
    const index = starIndex();
    const pad = number => String(number).padStart(2, '0');
    $('.star-count').textContent = pad(index + 1) + ' / ' + pad(stars.length);
    // Follow the shorter arc on selection. Nothing moves while the visitor reads.
    const start = stops[previous];
    const delta = (stops[index] - start + 1500) % 1000 - 500;
    previous = index;
    if (!delta || reducedMotion.matches || !signal.animate) return;
    signal.getAnimations().forEach(animation => animation.cancel());
    signal.animate({
      strokeDashoffset: [-start + 'px', -(start + delta) + 'px'],
      opacity: [0, 1, 0]
    }, {duration: 300 + Math.abs(delta) * .65, easing: 'ease-in-out'});
  }
  function selectStar(star) {
    star.checked = true;
    reflectStar();
  }
  $('#influences').addEventListener('change', reflectStar);
  starNav.addEventListener('click', event => {
    const button = event.target.closest('[data-move]');
    if (!button) return;
    const next = stars[(starIndex() + Number(button.dataset.move) + stars.length) % stars.length];
    selectStar(next);
    $('.star-status').textContent = next.parentElement.querySelector('.reflection').innerText;
  });
  reflectStar();
  starNav.hidden = false;

  // Reveal folded sections for shared links and Quick links, including individual projects.
  function revealCollection(hash) {
    let collection = document.getElementById(hash.slice(1))?.closest('details');
    while (collection) {
      collection.open = true;
      collection = collection.parentElement?.closest('details');
    }
  }
  revealCollection(location.hash);
  window.addEventListener('hashchange', () => revealCollection(location.hash));
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) revealCollection(link.hash);
  });

  const locations = [
    ...nav.querySelectorAll('a[href^="#"]'),
    $('.footer a[href="#work"]'), $('.footer a[href="#press"]'), $('.contact-link')
  ].filter(Boolean).map(link => ({
    link, section: $(link.hash)
  }));
  function markLocation() {
    const threshold = window.innerHeight * .35;
    const atBottom = Math.ceil(window.innerHeight + scrollY) >= root.scrollHeight;
    let active = null, nearest = -Infinity;
    for (const item of locations) {
      const top = item.section.getBoundingClientRect().top;
      if ((top <= threshold || atBottom) && top > nearest) {
        nearest = top;
        active = item.section;
      }
    }
    for (const { link, section } of locations) {
      if (section === active || (active?.id === "work" && section.id === "selected")) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  let pending = false;
  function scheduleLocation() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; markLocation(); });
  }
  window.addEventListener('scroll', scheduleLocation, {passive: true});
  window.addEventListener('resize', scheduleLocation);
  window.addEventListener('pageshow', scheduleLocation);
  markLocation();

  // Keep the large audio track off the network until the visitor chooses Play.
  const audio = $('#bgm');
  const play = $('#sound-toggle');
  const volume = $('#sound-volume');
  const status = $('#sound-status');
  try {
    const saved = localStorage.getItem('amirinit_vol');
    if (saved !== null && Number(saved) >= 0 && Number(saved) <= 1) volume.value = Number(saved) * 100;
  } catch { /* Optional */ }
  audio.volume = Number(volume.value) / 100;
  function reflectPlayback() {
    $('.sound').classList.toggle('playing', !audio.paused);
    play.setAttribute('aria-label', audio.paused ? 'Play music' : 'Pause music');
  }
  play.addEventListener('click', async () => {
    status.textContent = '';
    if (!audio.paused) return audio.pause();
    try { await audio.play(); }
    catch { status.textContent = 'Could not play audio. Try again.'; }
    reflectPlayback();
  });
  for (const event of ['play', 'pause', 'error']) audio.addEventListener(event, reflectPlayback);
  volume.addEventListener('input', () => {
    audio.volume = Number(volume.value) / 100;
    try { localStorage.setItem('amirinit_vol', String(audio.volume)); } catch { /* Optional */ }
  });
  audio.hidden = true;
  audio.controls = false;
  $('.sound').hidden = false;

  if (navigator.clipboard && window.isSecureContext) {
    let timeout;
    const toast = $('#toast');
    for (const button of document.querySelectorAll('[data-copy]')) {
      button.hidden = false;
      button.addEventListener('click', async () => {
        const id = button.dataset.copy;
        try {
          await navigator.clipboard.writeText(document.getElementById(id).textContent.trim());
          toast.textContent = id === 'email' ? 'Email copied' : 'Monero address copied';
        } catch { toast.textContent = 'Copy unavailable. Select the address to copy it.'; }
        clearTimeout(timeout);
        timeout = setTimeout(() => { toast.textContent = ''; }, 2500);
      });
    }
  }

  const dialog = $('#commands');
  if (typeof dialog.showModal !== 'function') return;

  // The gallery links still open the files directly without dialog support.
  const viewer = $('#certificate-viewer');
  const scans = [...document.querySelectorAll('.certificate-grid a')];
  const viewport = $('.viewer-scroll');
  const page = $('.viewer-page');
  const photo = page.querySelector('img');
  const zoom = $('#zoom-scan');
  const scanCaption = link => link.querySelector('img')?.alt || link.dataset.caption;
  let scanIndex = 0;

  function setZoom(enlarged, x = .5, y = .5) {
    if (enlarged && !photo.naturalWidth) return;
    if (enlarged) {
      const turned = photo.classList.contains('quarter-turn');
      page.style.setProperty('--page-width', (turned ? photo.naturalHeight : photo.naturalWidth) + 'px');
      page.style.setProperty('--page-height', (turned ? photo.naturalWidth : photo.naturalHeight) + 'px');
    }
    page.classList.toggle('zoomed', enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.setAttribute('aria-label', enlarged ? 'Zoom out' : 'Zoom in');
    viewport.scrollLeft = x * page.clientWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * page.clientHeight - viewport.clientHeight / 2;
  }
  function showScan(index) {
    scanIndex = (index + scans.length) % scans.length;
    const link = scans[scanIndex];
    const preview = link.querySelector('img');
    setZoom(false);
    photo.className = preview?.className || '';
    photo.src = link.href;
    $('.viewer-count').textContent = (scanIndex + 1) + ' / ' + scans.length;
    $('#scan-caption').textContent = scanCaption(link) + ' · ' +
      link.closest('li').querySelector('time').textContent;
    if (!viewer.open) viewer.showModal();
  }
  scans.forEach((link, index) => {
    link.setAttribute('aria-haspopup', 'dialog');
    if (link.dataset.caption) link.setAttribute('aria-label', link.dataset.caption);
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showScan(index);
    });
  });
  viewer.addEventListener('click', event => {
    const step = event.target.closest('[data-step]');
    if (step) showScan(scanIndex + Number(step.dataset.step));
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || page.classList.contains('zoomed')) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      showScan(scanIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  zoom.addEventListener('click', () => setZoom(!page.classList.contains('zoomed')));
  photo.addEventListener('click', event => {
    const rect = photo.getBoundingClientRect();
    setZoom(!page.classList.contains('zoomed'),
      (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  });
  let start;
  viewport.addEventListener('touchstart', event => {
    start = event.touches.length === 1 && !page.classList.contains('zoomed') ? event.touches[0] : null;
  }, {passive: true});
  // Consume a horizontal swipe so a browser fling cannot swallow the next tap.
  // Leave pinch gestures and scrolling a magnified page to the browser.
  viewport.addEventListener('touchmove', event => {
    if (start && event.cancelable && Math.abs(event.touches[0].clientX - start.clientX) > 10) {
      event.preventDefault();
    }
  }, {passive: false});
  viewport.addEventListener('touchcancel', () => { start = null; });
  viewport.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) showScan(scanIndex + Math.sign(-dx));
    start = null;
  });

  // Reuse actual destinations so the quick links stay in sync with the portfolio.
  const trigger = $('#command-trigger');
  const list = dialog.querySelector('ul');
  const input = dialog.querySelector('input');
  const empty = $('#empty-results');
  const commands = [];
  function addCommand(name, anchor, keywords = '') {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.textContent = name;
    if (typeof anchor === 'string') link.href = anchor;
    else {
      link.href = anchor.href;
      for (const attr of ['download','target','rel']) {
        if (anchor.hasAttribute(attr)) link.setAttribute(attr, anchor.getAttribute(attr));
      }
    }
    item.append(link);
    list.append(item);
    commands.push({item, link, search: (name + ' ' + keywords).toLowerCase()});
    return link;
  }
  addCommand('Selected work', '#selected', 'highlights');
  for (const link of document.querySelectorAll('.project-main, .paper .links a[href^="research/"], .reflection a[href^="blog/"]')) {
    const title = link.closest('article')?.querySelector('h3')?.textContent;
    addCommand(title ? title + ' — ' + link.textContent.trim() : link.textContent.trim(), link, 'journal article');
  }
  addCommand('About me', '#about', 'background Hamadan');
  addCommand('My influences', '#influences', 'stars');
  addCommand('Death spiral', '?figure=death-spiral', 'sculpture vortex figure 04');
  for (const input of stars) {
    const link = addCommand(input.labels[0].textContent, '#influences', 'influence ' + input.parentElement.querySelector('p').textContent);
    link.addEventListener('click', () => selectStar(input));
  }
  addCommand('Research', '#research', 'publications articles');
  addCommand('Experience & education', '#resume', 'résumé resume کوئرا المپیک فناوری داور ' + $('.positions').innerText);
  addCommand('Recognition', '#recognition', 'awards CTF Khwarizmi');
  addCommand('Certificates', '#certificates', 'مدارک گواهی افتخارات ' + $('.certificate-grid').textContent + ' ' + scans.map(scanCaption).join(' '));
  addCommand('Public projects', '#work', 'software open source');
  addCommand('In the media', '#press', 'press news interviews coverage رسانه اخبار مصاحبه');
  for (const story of document.querySelectorAll('.press-list a')) {
    const title = story.querySelector('strong');
    const group = story.closest('.press-related')?.querySelector('h3');
    const label = title
      ? story.querySelector('small').textContent.split(' · ')[0] + ' — ' + title.textContent
      : story.querySelector('[lang="en"]').textContent;
    const context = group ? ' — ' + group.querySelector('[lang="en"]').textContent : '';
    const keywords = group ? group.textContent + ' ' + story.closest('li').querySelector('strong').textContent : '';
    addCommand(label + context, story, story.textContent + ' ' + keywords);
  }
  addCommand('Download CV', $('.actions [download]'), 'résumé resume pdf');
  addCommand('Get in touch', '#contact', 'email contact');
  for (const article of document.querySelectorAll('main article')) {
    addCommand(article.querySelector('h3').textContent, '#' + article.id, article.textContent);
  }
  for (const link of document.querySelectorAll('.contact a, .footer > a[href="blog/"]')) {
    addCommand(link.textContent.trim(), link);
  }
  let results, current;
  function highlight(index) {
    if (!results.length) return;
    results[current]?.item.classList.remove('active');
    current = (index + results.length) % results.length;
    const item = results[current].item;
    item.classList.add('active');
    item.scrollIntoView({block: 'nearest', behavior: 'instant'});
  }
  function filter() {
    const terms = input.value.toLowerCase().trim().split(/\s+/);
    results = commands.filter(({item, search}) => {
      item.classList.remove('active');
      item.hidden = !terms.every(term => search.includes(term));
      return !item.hidden;
    });
    empty.hidden = !!results.length;
    $('#result-count').textContent = results.length ? results.length + ' matching links' : empty.textContent;
    highlight(0);
  }
  function openCommands() {
    openPanel(null);
    if (dialog.open || viewer.open) return;
    input.value = '';
    dialog.showModal();
    input.focus();
    filter();
  }
  input.addEventListener('input', filter);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && results.length) results[current].link.click();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      results[event.key === 'ArrowDown' ? 0 : results.length - 1]?.link.focus();
    }
  });
  list.addEventListener('focusin', event => {
    const index = results.findIndex(entry => entry.link === event.target);
    if (index >= 0) highlight(index);
  });
  list.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = current + (event.key === 'ArrowDown' ? 1 : -1);
      (results[next]?.link || input).focus();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      input.focus();
      input.setRangeText(event.key, input.selectionStart, input.selectionEnd, 'end');
      filter();
    }
  });
  list.addEventListener('click', event => { if (event.target.closest('a')) dialog.close(); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openCommands();
    }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) trigger.querySelector('kbd').textContent = '⌘ K';
  trigger.addEventListener('click', openCommands);
  trigger.hidden = false;
})();
