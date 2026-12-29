(() => {
  const film = document.querySelector('video');
  const start = document.querySelector('.start');
  const chapters = document.querySelector('.chapters');
  const buttons = [...chapters.querySelectorAll('button')];
  const copy = document.querySelector('.copy-moment');
  const feedback = document.querySelector('.copy-feedback');
  const clock = seconds => [Math.floor(seconds / 60), seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');

  function reveal() {
    film.controls = true;
    start.hidden = true;
  }
  function play() {
    film.play().catch(error => {
      if (error.name !== 'NotAllowedError') reveal();
    });
  }
  // Resolve the public whole-second chapter links to the original caption boundaries.
  function cue(seconds) {
    const boundary = buttons.find(button => Math.round(Number(button.dataset.start)) === seconds);
    film.currentTime = boundary ? Number(boundary.dataset.start) : seconds;
    markChapter();
  }
  function timeLink(seconds) {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('t', seconds);
    return url;
  }
  function jump(seconds) {
    cue(seconds);
    play();
    history.replaceState(history.state, '', timeLink(seconds));
    if (film.getBoundingClientRect().top < document.querySelector('.masthead').offsetHeight) {
      film.scrollIntoView({block: 'center'});
    }
  }
  function markChapter() {
    const current = buttons.filter(button => film.currentTime >= Number(button.dataset.start)).pop();
    const previous = chapters.querySelector('[aria-current]');
    if (previous !== current) {
      previous?.removeAttribute('aria-current');
      current?.setAttribute('aria-current', 'time');
    }
    const label = copy.querySelector('span');
    const value = clock(Math.min(161, Math.round(film.currentTime)));
    if (label.textContent !== value) label.textContent = value;
  }

  if (!film.canPlayType('video/mp4') || film.error) return;
  film.controls = false;
  start.hidden = chapters.hidden = false;
  film.addEventListener('play', reveal);
  film.addEventListener('error', () => {
    // The delivery handler may already have switched a failed preload to the mirror.
    if (film.error) reveal();
  });
  film.addEventListener('timeupdate', markChapter);
  start.addEventListener('click', () => {
    reveal();
    film.focus({preventScroll: true});
    play();
  });
  for (const button of buttons) {
    button.addEventListener('click', () => jump(Math.round(Number(button.dataset.start))));
  }
  for (const link of document.querySelectorAll('a.moment')) {
    // With scripting disabled, the same links open the MP4 at its media fragment.
    const seconds = Number(link.hash.slice(3));
    link.href = timeLink(seconds);
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      jump(seconds);
      film.focus({preventScroll: true});
    });
  }
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    copy.hidden = false;
    let timer;
    copy.addEventListener('click', async () => {
      const seconds = Math.min(161, Math.round(film.currentTime));
      const link = timeLink(seconds);
      history.replaceState(history.state, '', link);
      try {
        await navigator.clipboard.writeText(link.href);
        feedback.textContent = 'Copied link to ' + clock(seconds);
      } catch {
        feedback.textContent = 'Copy the link from the address bar.';
      }
      clearTimeout(timer);
      timer = setTimeout(() => { feedback.textContent = ''; }, 3500);
    });
  }

  // Set a default playback position before metadata arrives. A later manual seek always wins.
  const requested = new URLSearchParams(location.search).get('t');
  if (/^\d{1,3}$/.test(requested) && Number(requested) < 162) {
    cue(Number(requested));
    start.setAttribute('aria-label', 'Play interview from ' + clock(Number(requested)));
  }
  markChapter();
  if (location.hash === '#play') play();
})();
