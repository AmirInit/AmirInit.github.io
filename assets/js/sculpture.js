(() => {
  const { sin, cos, PI, hypot, max, min } = Math;
  const tau = PI * 2;
  const canvas = document.querySelector('#sculpture');
  const ctx = canvas.getContext('2d');

  // The worker and the synchronous fallback use exactly the same math. Keep
  // this factory self-contained so a bundled page needs no second request.
  function createScene() {
    const { sin, cos, PI, hypot, max, min } = Math;
    const tau = PI * 2;
    // The centerline, tube radius, twist and initial camera for each figure.
    const figures = [
      {
        name: 'Trefoil knot', radius: .735, twist: 2, camera: [.21, .12, .43],
        curve: t => [sin(t) + 2*sin(2*t), cos(t) - 2*cos(2*t), -1.32*sin(3*t)]
      },
      {
        name: 'Toroidal wave', radius: .86, twist: 4, camera: [.85, -.25, -.45],
        curve: t => [2.4*cos(t), 2.4*sin(t), .77*cos(3*t)]
      },
      {
        name: 'Figure eight', radius: .53, twist: 3, camera: [.2, -.09, .24],
        // The outer arcs cover more distance per radian. Sample them more densely.
        sample: t => t - .15*sin(2*t),
        curve: t => [(2 + cos(2*t))*cos(3*t), (2 + cos(2*t))*sin(3*t), sin(4*t)]
      },
      {
        name: 'Death spiral', radius: .77, twist: 6, camera: [.40, .11, .44],
        // A tapered vortex. Evenly spaced samples along the radius give the
        // broad outer turn as much detail per pixel as the tighter inner coils.
        curve(t) {
          const f = 1 - t/tau;
          const r = 3.68*f + .075;
          const angle = -9*Math.log(r/3.755);
          return [r*cos(angle) - .26, r*sin(angle) - .30, .9 - 1.6*(1-f)**3];
        },
        taper: t => (.075 + .925*(1 - t/tau)) * min(1, .02 + (t*1.65)**1.35, .02 + (tau-t)*7)
      }
    ];
    let seed = 0;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    // Both layers use the same camera, including the off-centre trefoil.
    function projection(camera, selected) {
      const [pitch,yaw,roll] = camera;
      const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw), cr = cos(roll), sr = sin(roll);
      const xx = cy*cr, xy = sp*sy*cr - cp*sr, xz = cp*sy*cr + sp*sr;
      const yx = cy*sr, yy = sp*sy*sr + cp*cr, yz = cp*sy*sr - sp*cr;
      const zx = -sy, zy = sp*cy, zz = cp*cy;
      const offset = selected === figures[0] ? .047*cr*cy : 0;
      return {xx, xy, xz, yx, yy, yz, zx, zy, zz, offset};
    }

    function renderer(canvas, glow) {
      const ctx = canvas.getContext('2d');
      // Cache cross sections, not finished frames. Each filament keeps the same
      // neighbours as the bundle rolls and a wave travels along the centreline.
      function geometry({curve, radius, twist, taper, sample}) {
        seed = 23;
        const rings = [];
        // Spend more of the point budget along each filament to avoid broken
        // lines as the bundle turns, especially on the large outer loops.
        const sections = 2560, strandCount = 132;
        const points = new Float32Array(strandCount*sections*4);
        const strands = [];
        for (let j = 0; j < strandCount; j++) {
          const outer = j >= 100;
          const dust = j >= 114;
          const angle = j * 2.399963;
          const r = radius * (outer ? 1 + (dust ? .46 : .25)*random() : .75 + .25*random());
          strands.push({angle, sa: sin(angle), ca: cos(angle), r, outer, dust, power: .32 + .75 * random()**2});
        }
        let index = 0;
        for (let i = 0; i < sections; i++) {
          const phase = i*tau/sections;
          const t = sample ? sample(phase) : phase;
          const [x,y,z] = curve(t);
          const [x1,y1,z1] = curve(t+.001);
          const dx = x1-x, dy = y1-y, dz = z1-z;
          const len = hypot(dx,dy,dz), xy = hypot(dx,dy);
          const ax = -dy/xy, ay = dx/xy;
          const thickness = taper ? taper(t) : 1;
          const start = index;
          // Share the repeated phases across all strands of each ring.
          // Angle addition leaves just one sine and cosine per strand.
          const s3 = sin(3*t), c3 = cos(3*t), s4 = sin(4*t), c4 = cos(4*t);
          const phaseOffset = twist*t + .4*s4;
          for (let j = 0; j < strandCount; j++) {
            const {angle,sa,ca,r,outer,dust,power} = strands[j];
            if (outer && random() < (dust ? .88 : .3)) continue;
            const u = angle + phaseOffset + .5*(s3*ca + c3*sa);
            const a = cos(u), b = sin(u);
            const ripple = 2*a*b*c3 + (a*a - b*b)*s3;  // sin(2*u + 3*t)
            const radial = (r * (1 + .12*ripple + .08*(c4*ca - s4*sa)) + (dust ? random()**3 * .54 : 0)) * thickness;
            // Keep the light on the threads, with just a little scattered dust.
            const grain = random();
            const strength = power * (dust ? .55 : outer ? .085 : 1) * (.75 + .62*grain*grain*grain*grain);
            points[index++] = a;
            points[index++] = b;
            points[index++] = radial;
            points[index++] = strength;
          }
          rings.push({t,x,y,z, ax,ay, bx: -ay*dz/len, by: ax*dz/len, bz: xy/len,
            start, end: index, thickness});
        }
        return {points, rings};
      }

      const viewScale = 200/9.7;
      let model, camera, selected;
      // The occlusion map changes only when the camera or the figure changes.
      // Cache the projected tangent frames alongside it to keep each tick small.
      function projectModel() {
        const {xx, xy, xz, yx, yy, yz, zx, zy, zz, offset} = projection(camera, selected);
        const front = new Float32Array(200 * 160).fill(-10);
        const scale = viewScale;
        const rings = model.rings;
        for (let j = 0; j < rings.length; j++) {
          const ring = rings[j];
          const {x,y,z,ax,ay,bx,by,bz,thickness} = ring;
          const u = (x*xx+y*xy+z*xz)*1.19*scale + 100 + offset*200;
          const v = (x*yx+y*yy+z*yz)*scale + 80;
          const depth = x*zx+y*zy+z*zz;
          ring.u = u; ring.v = v; ring.depth = depth;
          ring.au = (ax*xx+ay*xy)*1.19*scale;
          ring.av = (ax*yx+ay*yy)*scale;
          ring.az = ax*zx+ay*zy;
          ring.bu = (bx*xx+by*xy+bz*xz)*1.19*scale;
          ring.bv = (bx*yx+by*yy+bz*yz)*scale;
          ring.bzView = bx*zx+by*zy+bz*zz;
          if (j % 10) continue;
          const radius = selected.radius * thickness * scale;
          const bound = Math.ceil(1.2*radius);
          for (let dy = -bound; dy <= bound; dy++) {
            const row = (v|0)+dy;
            if (row < 0 || row >= 160) continue;
            for (let dx = -bound; dx <= bound; dx++) {
              const col = (u|0)+dx;
              if (col < 0 || col >= 200) continue;
              const d2 = (dx*dx*.7 + dy*dy) / (radius*radius);
              if (d2 > 1) continue;
              const k = col + 200*row;
              front[k] = max(front[k], depth - .9*d2*d2);
            }
          }
        }
        return front;
      }

      // Precompute the blue-to-violet ramp. A packed pixel lookup avoids doing
      // four clamped channel conversions per pixel on every animation frame.
      const levels = 1024, lightScale = 112;
      const ramp = new Uint8ClampedArray(60*levels*4);
      for (let i = 0; i < ramp.length/4; i++) {
        const hue = Math.floor(i/levels), l = (i % levels)/lightScale;
        ramp[i*4] = 60 + hue + l*23;
        ramp[i*4+1] = 125 - hue + l*25;
        ramp[i*4+2] = 255;
        ramp[i*4+3] = 255*l*.96;
      }
      const colors = new Uint32Array(ramp.buffer);
      let image, pixels, light, tint, front;
      // A small light buffer gives each filament a soft halo without blurring
      // a full-resolution canvas every frame.
      glow.width = 230;
      glow.height = 184;
      const bloom = glow.getContext('2d');
      function resizeBuffer(width) {
        canvas.width = width;
        canvas.height = width * .8;
        image = ctx.createImageData(width,canvas.height);
        pixels = new Uint32Array(image.data.buffer);
        light = new Float32Array(width*canvas.height);
        tint = new Uint16Array(light.length);
        for (let i = 0; i < light.length; i++) {
          tint[i] = Math.floor(29.5 + 29.5*sin(i%width/width*7 + i/light.length*4 - 1))*levels;
        }
      }

      function render(width, time) {
        if (!image || width !== canvas.width) resizeBuffer(width);
        if (!front) front = projectModel();
        const height = canvas.height;
        const scale = width/200;
        const {points, rings} = model;
        const amplitude = (1 - Math.exp(-1.2*time))**2;
        const roll = -.36*(time - (1 - Math.exp(-2*time))*.5);
        light.fill(0);
        for (let j = 0; j < rings.length; j++) {
          const ring = rings[j];
          const {t,au,av,az,bu,bv,bzView,depth} = ring;
          // The waves modulate the roll without ever reversing it. Whole turns
          // around the curve keep the flow continuous across the closing seam.
          const wave = 3*t - .9*time;
          const turn = roll + amplitude*(.19*sin(wave) + .07*sin(5*t - 1.16*time));
          const c = cos(turn), s = sin(turn);
          const swell = 1 + amplitude*(.032*cos(wave) + .012*sin(2*t - .68*time));
          const xu = (au*c + bu*s)*swell, xv = (av*c + bv*s)*swell;
          const yu = (bu*c - au*s)*swell, yv = (bv*c - av*s)*swell;
          const xz = az*c + bzView*s, yz = bzView*c - az*s;
          const keyX = .43*xz - .52*xv/viewScale, keyY = .43*yz - .52*yv/viewScale;
          const crest = .5 + .5*cos(2*t - .86*time);
          const energy = width/280 * (.96 + .24*crest**4) * ring.thickness**.69;
          for (let i = ring.start; i < ring.end; i += 4) {
            const a = points[i], b = points[i+1], r = points[i+2];
            const x = ring.u + (a*xu + b*yu)*r;
            const y = ring.v + (a*xv + b*yv)*r;
            const u = x*scale, v = y*scale;
            if (u<=0 || v<=0 || u>=width-1 || v>=height-1) continue;
            const z = depth + (a*xz + b*yz)*r*swell;
            const facing = .87 + keyX*a + keyY*b;
            const near = front[(x|0) + 200*(y|0)];
            const l = points[i+3]*energy * max(.09,.86 + z*.35) * facing * max(.045, min(1,1.26 + (z - near)*.8));
            const idx = (u|0) + (v|0)*width, dx = u-(u|0), dy = v-(v|0);
            light[idx] += l*(1-dx)*(1-dy);
            light[idx+1] += l*dx*(1-dy);
            light[idx+width] += l*(1-dx)*dy;
            light[idx+width+1] += l*dx*dy;
          }
        }
        for (let i = 0; i < light.length; i++) {
          const l = light[i];
          pixels[i] = colors[tint[i] + min(levels-1, (l*lightScale + .5)|0)];
        }
        ctx.putImageData(image,0,0);
        if (!bloom) return;
        bloom.clearRect(0,0,glow.width,glow.height);
        bloom.drawImage(canvas,0,0,glow.width,glow.height);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = .44;
        ctx.drawImage(glow,0,0,width,height);
        ctx.restore();
      }

      return ({index, angles, width, time}) => {
        if (selected !== figures[index]) {
          selected = figures[index];
          model = geometry(selected);
          front = null;
        }
        if (!camera || angles.some((value, i) => value !== camera[i])) {
          camera = angles;
          front = null;
        }
        render(width, time);
      };
    }
    return {figures, projection, random, renderer};
  }

  function runWorker() {
    const surface = new OffscreenCanvas(1, 1);
    const render = createScene().renderer(surface, new OffscreenCanvas(230, 184));
    self.onmessage = ({data}) => {
      const start = performance.now();
      render(data);
      const bitmap = surface.transferToImageBitmap();
      self.postMessage({bitmap, duration: performance.now() - start, revision: data.revision}, [bitmap]);
    };
  }

  const scene = createScene();
  const {figures, projection, random} = scene;
  let camera, selected;
  const plot = canvas.parentElement;
  const still = plot.querySelector('.still');
  const label = document.querySelector('#figure-label');
  const previous = document.querySelector('#prev');
  const next = document.querySelector('#next');
  const reset = document.querySelector('#reset');

  let index = 0;
  let drag = null;
  let frame = null;
  let elapsed = 0;
  const defaultDetail = () => plot.clientWidth < 430 ? 750 : 1050;
  let detail = defaultDetail();
  let refreshHalo;
  let worker, localRender, busy = false, queued = false, revision = 0, slowFrames = 0;

  function presented(duration) {
    still.hidden = true;
    canvas.hidden = false;
    refreshHalo?.();
    // Reduce resolution only after sustained slow rendering. A shape change
    // includes geometry construction, so a single expensive frame is normal.
    if (elapsed < 1 || detail <= 650) return;
    slowFrames = duration > 16 ? slowFrames + 1 : 0;
    if (slowFrames >= 16) {
      detail -= 100;
      slowFrames = 0;
    }
  }

  function fallback() {
    worker?.terminate();
    worker = null;
    busy = queued = false;
    localRender = scene.renderer(canvas, document.createElement('canvas'));
    if (still.hidden || index !== 0 || !reset.hidden) paint();
  }

  function startWorker() {
    if (!window.Worker || !window.OffscreenCanvas ||
        !OffscreenCanvas.prototype.transferToImageBitmap) return false;
    const script = new Blob([createScene.toString(), '\n', runWorker.toString(), '\nrunWorker();'],
                            {type: 'text/javascript'});
    const url = URL.createObjectURL(script);
    try {
      worker = new Worker(url, {name: 'Sculpture'});
    } finally {
      URL.revokeObjectURL(url);
    }
    // Never transfer control of the DOM canvas. It remains usable if worker
    // initialization, graphics support or the host's script policy fails.
    worker.onerror = worker.onmessageerror = event => {
      event.preventDefault();
      fallback();
    };
    worker.onmessage = ({data: {bitmap, duration, revision: rendered}}) => {
      busy = false;
      // Rapid changes may invalidate the one outstanding frame.
      if (rendered === revision) {
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
        }
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(bitmap, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        presented(duration);
      }
      bitmap.close();
      if (queued) {
        queued = false;
        paint();
      }
    };
    return true;
  }

  // At most one frame may be in flight. A drag or shape switch while busy
  // replaces the pending view with the most recent camera and figure.
  function paint() {
    if (busy) {
      queued = true;
      return;
    }
    const view = {index, angles: [...camera], width: detail, time: elapsed, revision};
    if (localRender) {
      const start = performance.now();
      localRender(view);
      presented(performance.now() - start);
      return;
    }
    try {
      if (worker || startWorker()) {
        busy = true;
        worker.postMessage(view);
        return;
      }
    } catch {
      // Blob workers can be unavailable even when the browser exposes Worker.
    }
    fallback();
  }

  function schedulePaint() {
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      paint();
    });
  }

  function show(i, initial = false) {
    cancelAnimationFrame(frame);
    frame = null;
    drag = null;
    index = (i + figures.length) % figures.length;
    revision++;
    queued = false;
    selected = figures[index];
    camera = [...selected.camera];
    reset.hidden = true;
    if (index === 0 && !elapsed && still.hasAttribute('src')) {
      still.hidden = false;
      canvas.hidden = true;
    } else if (!initial || index !== 0) {
      if (worker) paint();
      else schedulePaint();
    }
    label.firstElementChild.textContent = 'Fig. 0' + (index + 1);
    label.lastElementChild.textContent = selected.name;
    plot.setAttribute('aria-label', selected.name + '. Drag or use arrow keys to rotate. Press Home to reset.');
  }

  function rotate(x, y) {
    camera[1] += x;
    camera[0] = max(-PI/2, min(PI/2, camera[0] - y));
    reset.hidden = false;
    schedulePaint();
  }

  // A single clock keeps the halo and the filaments in sync.
  function animate() {
    const field = plot.querySelector('#particles');
    const brush = field?.getContext('2d');
    const motion = plot.querySelector('#motion');
    if (!brush || !motion || !('IntersectionObserver' in window)) return;

    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const night = ['#9bbaff', '#a28cff', '#80d8ff', '#e1d6ff'];
    const day = ['#4d62c7', '#6943c5', '#2573b8', '#504097'];
    const reach = 115;
    const motes = Array.from({length: 420}, (_, i) => ({
      ambient: i % 4 === 0,
      phase: random()*tau, angle: random()*tau, speed: .012 + random()*.022,
      spread: 1 + 1.45*random()**2, size: .85 + 1.25*random()**3,
      x: (random() - .5)*675, y: (random() - .5)*540,
      dx: 0, dy: 0, lift: 0
    }));

    // Work in a 600 × 480 plot, with a small margin for drifting particles.
    const grid = [];
    let pointer = null, width, height, count;
    function resize() {
      const ratio = min(2, window.devicePixelRatio || 1);
      const bounds = field.getBoundingClientRect();
      const unit = 600/plot.getBoundingClientRect().width;
      count = plot.clientWidth < 430 ? 260 : motes.length;
      width = bounds.width*unit;
      height = bounds.height*unit;
      field.width = Math.round(bounds.width*ratio);
      field.height = Math.round(bounds.height*ratio);
      brush.setTransform(field.width/width, 0, 0, field.height/height, field.width/2, field.height/2);
      // Retain the spacing of the static CSS grid on small screens.
      grid.length = 0;
      const step = 20*unit;
      for (let x = -Math.floor(width/2/step)*step; x < width/2; x += step) {
        for (let y = -Math.floor(height/2/step)*step; y < height/2; y += step) {
          grid.push({x, y, dx: 0, dy: 0, lift: 0, size: 1.45*unit});
        }
      }
      pointer = null;
    }

    function draw(time, dt) {
      const {xx, xy, xz, yx, yy, yz, offset} = projection(camera, selected);
      const light = document.documentElement.dataset.theme === 'light';
      const palette = light ? day : night;
      const ease = 1 - Math.exp(-dt*6);
      const scale = 600/9.7;
      brush.clearRect(-width/2, -height/2, width, height);

      // Ease outwards and slightly around the pointer, then back to the orbit.
      function dot(p, u, v, alpha) {
        const dx = pointer ? u - pointer.x : 0;
        const dy = pointer ? v - pointer.y : 0;
        const influence = pointer ? max(0, 1 - (dx*dx + dy*dy)/(reach*reach))**2 : 0;
        p.dx += ((dx*.48 - dy*.24)*influence - p.dx)*ease;
        p.dy += ((dy*.48 + dx*.24)*influence - p.dy)*ease;
        p.lift += (influence - p.lift)*ease;
        const size = p.size + .5*p.lift;
        brush.globalAlpha = alpha*(1 + .68*p.lift);
        brush.fillRect(u + p.dx - size/2, v + p.dy - size/2, size, size);
      }

      brush.fillStyle = light ? '#575970' : '#9c9fb4';
      // The grid stays still until the pointer brushes past.
      for (const p of grid) dot(p, p.x, p.y, .23);

      const groupSize = count / palette.length;
      for (let i = 0; i < count; i++) {
        if (i % groupSize === 0) brush.fillStyle = palette[i/groupSize];
        const p = motes[i];
        const angle = p.angle + time*p.speed*3;
        let u, v, fade = 1;
        if (p.ambient) {
          u = p.x + 16*cos(angle);
          v = p.y + 12*sin(angle + p.phase);
        } else {
          const t = (p.phase + time*p.speed) % tau;
          const [x,y,z] = selected.curve(t);
          const r = selected.radius*p.spread * (selected.taper ? selected.taper(t) : 1);
          // The spiral is open. Fade at both tips so a wrap never flashes.
          if (selected.taper) fade = min(1, t*4, tau-t);
          u = (x*xx + y*xy + z*xz + r*cos(angle))*1.19*scale + offset*600;
          v = (x*yx + y*yy + z*yz + r*sin(angle))*scale;
        }

        const pulse = .85 + .15*sin(time*(.32 + p.speed*8) + p.phase*3);
        dot(p, u, v, (.18 + .18*p.size)*pulse*fade);
      }
    }

    let visible = false, paused = reduce.matches;
    let animation = null, last = 0;
    function tick(now) {
      animation = requestAnimationFrame(tick);
      // Draw every refresh at 60 Hz and every other refresh at 120/144 Hz.
      if (busy || frame !== null || now - last < 1000/72 - .5) return;
      const dt = min(.05, (now - last)/1000);
      last = now;
      elapsed += dt;
      paint();
      draw(elapsed, dt);
    }
    function sync() {
      const running = visible && !document.hidden && !paused;
      field.hidden = paused && !elapsed;
      if (running && animation === null) {
        resize();
        last = performance.now();
        animation = requestAnimationFrame(tick);
      } else if (!running) {
        cancelAnimationFrame(animation);
        animation = null;
        pointer = null;
      }
    }
    function setPaused(value) {
      paused = value;
      if (paused && canvas.hidden && still.hidden && !busy) schedulePaint();
      refreshHalo = paused && elapsed ? () => draw(elapsed, 0) : null;
      motion.title = paused ? 'Play animation' : 'Pause animation';
      motion.setAttribute('aria-label', motion.title);
      motion.querySelector('use').setAttribute('href', 'assets/img/controls.svg#' + (paused ? 'play' : 'pause'));
      sync();
    }

    function release() { pointer = null; }
    plot.addEventListener('pointermove', e => {
      if (animation === null || !e.isPrimary || e.target.closest('button')) return release();
      const box = plot.getBoundingClientRect();
      pointer = {x: ((e.clientX - box.left)/box.width - .5)*600,
                 y: ((e.clientY - box.top)/box.height - .5)*480};
    });
    plot.addEventListener('pointerleave', release);
    plot.addEventListener('pointercancel', release);
    plot.addEventListener('pointerup', e => { if (e.pointerType === 'touch') release(); });
    window.addEventListener('blur', release);
    window.addEventListener('resize', () => {
      const previousDetail = detail;
      detail = defaultDetail();
      if (animation !== null || refreshHalo) resize();
      if (paused && !canvas.hidden && detail !== previousDetail) schedulePaint();
      refreshHalo?.();
    });
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', () => setPaused(reduce.matches));
    motion.addEventListener('click', () => setPaused(!paused));
    setPaused(paused);
    motion.hidden = false;
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(plot);
  }

  // Skip the large poster when the first canvas frame will replace it immediately.
  if (!ctx || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    still.src = still.dataset.src;
    still.hidden = false;
  }
  if (!ctx) return;
  previous.hidden = next.hidden = false;
  plot.tabIndex = 0;
  plot.title = 'Drag to rotate';
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  reset.addEventListener('click', () => {
    show(index);
    plot.focus({preventScroll: true});
  });
  plot.addEventListener('keydown', e => {
    if (e.target !== plot) return;
    switch (e.key) {
      case 'ArrowLeft': rotate(-.18, 0); break;
      case 'ArrowRight': rotate(.18, 0); break;
      case 'ArrowUp': rotate(0, -.18); break;
      case 'ArrowDown': rotate(0, .18); break;
      case 'Home': show(index); break;
      default: return;
    }
    e.preventDefault();
  });
  plot.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    plot.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  });
  plot.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && hypot(dx, dy) < 5) return;
    const factor = 4/plot.clientWidth;
    rotate(dx*factor, dy*factor);
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: true };
  });
  plot.addEventListener('lostpointercapture', e => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
  });
  const requested = new URLSearchParams(location.search).get('figure');
  show(max(0, figures.findIndex(f => f.name.toLowerCase().replaceAll(' ', '-') === requested)), true);
  animate();
})();
