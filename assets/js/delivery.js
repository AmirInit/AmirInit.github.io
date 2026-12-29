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

  document.addEventListener('DOMContentLoaded', () => {
    const still = document.querySelector('.still');
    if (still && !still.hidden) {
      setTimeout(() => {
        if (!still.hidden && !still.naturalWidth) still.src = mirror + '/assets/img/trefoil.webp';
      }, 1800);
    }
    const media = document.querySelector('#bgm, video');
    if (!media) return;
    let timer;
    function monitor() {
      clearTimeout(timer);
      if (media.paused || media.ended || media.src.startsWith(mirror)) return;
      const position = media.currentTime;
      timer = setTimeout(() => {
        if (media.paused || media.ended || media.currentTime !== position) return;
        const path = new URL(media.src).pathname;
        if (path !== '/assets/audio/bg.mp3' && path !== '/media/alvand/interview.mp4') return;
        media.crossOrigin = 'anonymous';
        media.querySelectorAll('track').forEach(track => {
          track.src = mirror + new URL(track.src).pathname;
        });
        media.src = mirror + path;
        media.currentTime = position;
        media.play().catch(() => { media.controls = true; });
      }, 2500);
    }
    for (const event of ['play', 'waiting', 'seeking']) media.addEventListener(event, monitor);
    for (const event of ['playing', 'pause', 'ended']) media.addEventListener(event, () => clearTimeout(timer));
  });
})();
