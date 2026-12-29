// A stalled multiplexed connection can strand every font and media request.
// Only retry public files already published on the other Pages host.
(() => {
  if (location.hostname !== 'amirparsarabiei.ir') {
    document.fonts?.load('16px Manrope').catch(() => {});
    return;
  }
  const mirror = 'https://amirinit.github.io';
  const fonts = document.querySelector('#local-fonts');
  if (fonts && window.FontFace && window.AbortSignal?.timeout) {
    // A native font preload cannot be cancelled if the transfer stops mid-body.
    fonts.disabled = true;
    async function readFont(path) {
      const response = await fetch(path, {signal: AbortSignal.timeout(1200)});
      if (!response.ok) throw new Error('Font unavailable');
      return response.arrayBuffer();
    }
    async function addFont(name, file, weight) {
      const path = '/assets/fonts/' + file + '.woff2';
      let face;
      try {
        face = await new FontFace(name, await readFont(path), {weight}).load();
      } catch {
        face = await new FontFace(name, 'url(' + mirror + path + ')', {weight}).load();
      }
      document.fonts.add(face);
    }
    Promise.all([addFont('Manrope', 'manrope', '200 800'), addFont('DM Mono', 'dm-mono', '400')])
      .catch(() => { fonts.disabled = false; });
  }

  // The player can start from #play, or fail while reading metadata,
  // before DOMContentLoaded. Listen before the browser sees the media tags.
  function recover(media, resume) {
    const {origin, pathname} = new URL(media.src);
    if (origin !== location.origin) return; // A single attempt per source.
    if (pathname !== '/assets/audio/bg.mp3' && pathname !== '/media/alvand/interview.mp4') return;
    const position = media.currentTime;
    media.crossOrigin = 'anonymous';
    media.querySelectorAll('track').forEach(track => {
      track.src = mirror + new URL(track.src).pathname;
    });
    media.src = mirror + pathname;
    if (position) media.currentTime = position;
    if (resume) media.play().catch(() => { media.controls = true; });
  }

  let timer, playingRequested = false;
  function monitor(event) {
    const media = event.target;
    if (!(media instanceof HTMLMediaElement) || !media.matches('#bgm, video')) return;
    clearTimeout(timer);
    if (event.type === 'error') {
      // A failed preload must never start playback. Network errors can
      // automatically pause a clip for which the visitor already pressed Play.
      if (media instanceof HTMLVideoElement) recover(media, playingRequested);
      return;
    }
    if (event.type === 'pause' || event.type === 'ended') {
      if (!media.error) playingRequested = false;
      return;
    }
    if (event.type === 'play') playingRequested = true;
    if (event.type === 'playing' || media.paused || media.ended || media.src.startsWith(mirror)) return;
    const position = media.currentTime;
    timer = setTimeout(() => {
      if (!media.paused && !media.ended && media.currentTime === position) recover(media, true);
    }, 2500);
  }
  for (const event of ['play', 'waiting', 'seeking', 'playing', 'pause', 'ended', 'error']) {
    document.addEventListener(event, monitor, true);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const still = document.querySelector('.still');
    if (still && !still.hidden) {
      setTimeout(() => {
        if (!still.hidden && !still.naturalWidth) still.src = mirror + '/assets/img/trefoil.webp';
      }, 1800);
    }
  });
})();
