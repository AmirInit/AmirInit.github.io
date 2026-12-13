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

  // A symbolic star chart. Render the background dust once, with a fixed seed.
  function drawSky(canvas) {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    let seed = 127;
    function random() {
      seed = Math.imul(48271, seed) >>> 0;
      return seed / 4294967296;
    }
    const {width, height} = canvas;
    const colors = ['#d3d9ff', '#85bbff', '#c2abff', '#fdf7ff'];
    for (let i = 0; i < 9800; i++) {
      const x = random();
      const dust = i > 620;
      const y = dust ? .84 - x*.7 + (random()+random()+random()-1.5)*.24 : random();
      const r = dust ? .5+random() : .75 + 2.5*random()**6;
      ctx.globalAlpha = dust ? .18*random() : .22 + .64*random();
      ctx.fillStyle = colors[Math.floor(random()*colors.length)];
      ctx.fillRect(x*width, y*height, r, r);
    }
  }
  drawSky($('.sky canvas'));

  // Keep old project links and results from Quick links usable while the archive is folded.
  const software = $('#work');
  function revealProject(hash) {
    const target = document.getElementById(hash.slice(1));
    if (target && software.contains(target)) software.open = true;
  }
  revealProject(location.hash);
  window.addEventListener('hashchange', () => revealProject(location.hash));
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link) revealProject(link.hash);
  });

  const locations = [
    ...nav.querySelectorAll('a[href^="#"]:not(.mobile-contact)'),
    $('.footer a[href="#work"]'), $('.footer a[href="#press"]'), $('.contact-link')
  ].filter(Boolean).map(link => ({
    link, section: $(link.hash)
  }));
  function markLocation() {
    const threshold = window.innerHeight * .35;
    const atBottom = Math.ceil(window.innerHeight + scrollY) >= root.scrollHeight;
    let active = locations[0];
    for (const item of locations) {
      if (item.section.getBoundingClientRect().top <= threshold || atBottom) active = item;
    }
    for (const { link } of locations) {
      if (link === active.link) link.setAttribute('aria-current', 'location');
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

  // Reuse actual destinations so the quick links stay in sync with the portfolio.
  const dialog = $('#commands');
  if (typeof dialog.showModal !== 'function') return;
  const trigger = $('#command-trigger');
  const list = dialog.querySelector('ul');
  const input = dialog.querySelector('input');
  const empty = dialog.querySelector('[role=status]');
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
  addCommand('About me', '#about', 'background Hamadan');
  addCommand('My influences', '#influences', 'stars');
  addCommand('Death spiral', '?figure=death-spiral', 'sculpture vortex figure 04');
  for (const input of document.querySelectorAll('.star input')) {
    const link = addCommand(input.labels[0].textContent, '#influences', 'influence');
    link.addEventListener('click', () => { input.checked = true; });
  }
  addCommand('Research', '#research', 'publications articles');
  addCommand('Experience & education', '#resume', 'résumé resume کوئرا المپیک فناوری داور ' + $('.positions').innerText);
  addCommand('Recognition', '#recognition', 'awards CTF Khwarizmi');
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
    highlight(0);
  }
  function openCommands() {
    openPanel(null);
    if (dialog.open) return;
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
      highlight(current + (event.key === 'ArrowDown' ? 1 : -1));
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
