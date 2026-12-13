(() => {
  const film = document.querySelector('video');
  const start = document.querySelector('.start');
  const chapters = document.querySelector('.chapters');
  const buttons = [...chapters.querySelectorAll('button')];

  function reveal() {
    film.controls = true;
    start.hidden = true;
  }
  function play() {
    film.play().catch(error => {
      if (error.name !== 'NotAllowedError') reveal();
    });
  }
  function markChapter() {
    const current = buttons.filter(button => film.currentTime >= Number(button.dataset.start)).pop();
    for (const button of buttons) {
      if (button === current) button.setAttribute('aria-current', 'time');
      else button.removeAttribute('aria-current');
    }
  }

  if (!film.canPlayType('video/mp4') || film.error) return;
  film.controls = false;
  start.hidden = chapters.hidden = false;
  film.addEventListener('play', reveal);
  film.addEventListener('error', reveal);
  film.addEventListener('timeupdate', markChapter);
  start.addEventListener('click', () => {
    reveal();
    film.focus({preventScroll: true});
    play();
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      film.currentTime = Number(button.dataset.start);
      play();
      if (film.getBoundingClientRect().top < document.querySelector('.masthead').offsetHeight) {
        film.scrollIntoView({block: 'center'});
      }
    });
  }
  markChapter();
  // Only the explicit play link on the portfolio requests immediate playback.
  if (location.hash === '#play') play();
})();
