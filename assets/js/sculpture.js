(() => {
  const { sin, cos, PI, hypot, max, min } = Math;
  const tau = PI * 2;
  const canvas = document.querySelector('#sculpture');
  const ctx = canvas.getContext('2d');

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
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Cache cross sections, not finished frames. Each filament keeps the same
  // neighbours as the bundle rolls and a wave travels along the centreline.
  function geometry({curve, radius, twist, taper}) {
    seed = 23;
    const rings = [];
    const points = new Float32Array(220*1600*4);
    const strands = [];
    for (let j = 0; j < 220; j++) {
      const outer = j >= 150;
      const dust = j >= 178;
      const angle = j * 2.399963;
      const r = radius * (outer ? 1 + (dust ? .6 : .3)*random() : .75 + .25*random());
      strands.push({angle, r, outer, dust, power: .32 + .75 * random()**2});
    }
    let index = 0;
    for (let i = 0; i < 1600; i++) {
      const t = i*tau/1600;
      const [x,y,z] = curve(t);
      const [x1,y1,z1] = curve(t+.001);
      const dx = x1-x, dy = y1-y, dz = z1-z;
      const len = hypot(dx,dy,dz), xy = hypot(dx,dy);
      const ax = -dy/xy, ay = dx/xy;
      const thickness = taper ? taper(t) : 1;
      const start = index;
      for (const {angle,r,outer,dust,power} of strands) {
        if (outer && random() < (dust ? .88 : .3)) continue;
        const u = angle + twist*t + .5*sin(3*t + angle) + .4*sin(t*4);
        const radial = (r * (1 + .12*sin(2*u + 3*t) + .08*cos(4*t + angle)) + (dust ? random()**3 * .85 : 0)) * thickness;
        const strength = power * (outer ? (dust ? 1.33 : .10) : 1) * (.56 + 2.2*random()**6);
        points[index++] = cos(u);
        points[index++] = sin(u);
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
  // Both layers use the same camera, including the off-centre trefoil.
  function projection() {
    const [pitch,yaw,roll] = camera;
    const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw), cr = cos(roll), sr = sin(roll);
    const xx = cy*cr, xy = sp*sy*cr - cp*sr, xz = cp*sy*cr + sp*sr;
    const yx = cy*sr, yy = sp*sy*sr + cp*cr, yz = cp*sy*sr - sp*cr;
    const zx = -sy, zy = sp*cy, zz = cp*cy;
    const offset = selected === figures[0] ? .047*cr*cy : 0;
    return {xx, xy, xz, yx, yy, yz, zx, zy, zz, offset};
  }

  // The occlusion map changes only when the camera or the figure changes.
  // Cache the projected tangent frames alongside it to keep each tick small.
  function projectModel() {
    const {xx, xy, xz, yx, yy, yz, zx, zy, zz, offset} = projection();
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
      if (j % 6) continue;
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

  let image, light, tint, front;
  // A small light buffer gives each filament a soft halo without blurring
  // a full-resolution canvas every frame.
  const glow = document.createElement('canvas');
  glow.width = 230;
  glow.height = 184;
  const bloom = glow.getContext('2d');
  function resizeBuffer(width) {
    canvas.width = width;
    canvas.height = width * .8;
    image = ctx.createImageData(width,canvas.height);
    light = new Float32Array(width*canvas.height);
    tint = new Uint8Array(light.length);
    for (let i = 0; i < light.length; i++) {
      tint[i] = 29.5 + 29.5*sin(i%width/width*7 + i/light.length*4 - 1);
    }
  }

  function render(width, time) {
    if (!image || width !== canvas.width) resizeBuffer(width);
    if (!front) front = projectModel();
    const height = canvas.height;
    const pixels = image.data;
    const scale = width/200;
    const {points, rings} = model;
    const amplitude = 1 - Math.exp(-1.75*time);
    light.fill(0);
    for (let j = 0; j < rings.length; j++) {
      const ring = rings[j];
      const {t,au,av,az,bu,bv,bzView,depth} = ring;
      // Two travelling waves twist the normal plane at different rates.
      // Integral frequencies meet at the seam in all three closed curves.
      const wave = 3*t - 1.85*time;
      const turn = -.62*time + amplitude*(.36*sin(wave) + .18*sin(5*t - 2.7*time));
      const c = cos(turn), s = sin(turn);
      const swell = 1 + amplitude*(.055*cos(wave) + .025*sin(2*t - 1.37*time));
      const xu = (au*c + bu*s)*swell, xv = (av*c + bv*s)*swell;
      const yu = (bu*c - au*s)*swell, yv = (bv*c - av*s)*swell;
      const xz = az*c + bzView*s, yz = bzView*c - az*s;
      const keyX = .43*xz - .52*xv/viewScale, keyY = .43*yz - .52*yv/viewScale;
      const crest = .5 + .5*cos(2*t - 1.55*time);
      const energy = width/265 * (.94 + .42*crest**8) * ring.thickness**.69;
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
      const l = light[i], k = i*4;
      if (!l) { pixels[k+3] = 0; continue; }
      pixels[k] = 60 + tint[i] + l*23;
      pixels[k+1] = 125 - tint[i] + l*25;
      pixels[k+2] = 255;
      pixels[k+3] = 255*l*.96;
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
  function paint() {
    if (!model) model = geometry(selected);
    render(detail, elapsed);
    still.hidden = true;
    canvas.hidden = false;
    refreshHalo?.();
  }

  function show(i) {
    cancelAnimationFrame(frame);
    frame = null;
    drag = null;
    index = (i + figures.length) % figures.length;
    if (selected !== figures[index]) model = null;
    selected = figures[index];
    camera = [...selected.camera];
    front = null;
    reset.hidden = true;
    if (index === 0 && !elapsed) {
      still.hidden = false;
      canvas.hidden = true;
    } else {
      paint();
    }
    label.firstElementChild.textContent = 'Fig. 0' + (index + 1);
    label.lastElementChild.textContent = selected.name;
    plot.setAttribute('aria-label', selected.name + '. Drag or use arrow keys to rotate. Press Home to reset.');
  }

  function rotate(x, y) {
    camera[1] += x;
    camera[0] = max(-PI/2, min(PI/2, camera[0] - y));
    front = null;
    reset.hidden = false;
    if (frame === null) {
      frame = requestAnimationFrame(() => {
        frame = null;
        paint();
      });
    }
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
    const reach = 134;
    const motes = Array.from({length: 1100}, (_, i) => ({
      ambient: i % 4 === 0,
      phase: random()*tau, angle: random()*tau, speed: .045 + random()*.092,
      spread: 1 + 1.75*random()**2, size: .85 + 1.5*random()**3,
      x: (random() - .5)*675, y: (random() - .5)*540,
      dx: 0, dy: 0
    }));

    // Work in a 600 × 480 plot, with a small margin for drifting particles.
    const grid = [];
    let pointer = null, width, height;
    function resize() {
      const ratio = min(2, window.devicePixelRatio || 1);
      const bounds = field.getBoundingClientRect();
      const unit = 600/plot.getBoundingClientRect().width;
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
          grid.push({x, y, dx: 0, dy: 0, size: 1.55*unit});
        }
      }
      pointer = null;
    }

    function draw(time, dt) {
      const {xx, xy, xz, yx, yy, yz, offset} = projection();
      const light = document.documentElement.dataset.theme === 'light';
      const palette = light ? day : night;
      const ease = 1 - Math.exp(-dt*9);
      const scale = 600/9.7;
      brush.clearRect(-width/2, -height/2, width, height);

      // Ease outwards and slightly around the pointer, then back to the orbit.
      function dot(p, u, v, alpha) {
        const dx = pointer ? u - pointer.x : 0;
        const dy = pointer ? v - pointer.y : 0;
        const influence = pointer ? max(0, 1 - (dx*dx + dy*dy)/(reach*reach))**2 : 0;
        p.dx += ((dx*.68 - dy*.49)*influence - p.dx)*ease;
        p.dy += ((dy*.68 + dx*.49)*influence - p.dy)*ease;
        const size = p.size + .7*influence;
        brush.globalAlpha = min(1, alpha + .36*influence);
        brush.fillRect(u + p.dx - size/2, v + p.dy - size/2, size, size);
      }

      brush.fillStyle = light ? '#575970' : '#9c9fb4';
      for (const p of grid) {
        const wave = time*.89 + p.x*.011 + p.y*.016;
        dot(p, p.x + 3.5*sin(wave), p.y + 3.5*cos(wave), .29);
      }

      const groupSize = motes.length / palette.length;
      for (let i = 0; i < motes.length; i++) {
        if (i % groupSize === 0) brush.fillStyle = palette[i/groupSize];
        const p = motes[i];
        const angle = p.angle + time*p.speed*5;
        let u, v;
        if (p.ambient) {
          u = p.x + 30*cos(angle);
          v = p.y + 24*sin(angle + p.phase);
        } else {
          const t = (p.phase + time*p.speed) % tau;
          const [x,y,z] = selected.curve(t);
          const r = selected.radius*p.spread * (selected.taper ? selected.taper(t) : 1);
          u = (x*xx + y*xy + z*xz + r*cos(angle))*1.19*scale + offset*600;
          v = (x*yx + y*yy + z*yz + r*sin(angle))*scale;
        }

        const pulse = .72 + .28*sin(time*(.8 + p.speed*12) + p.phase*3);
        dot(p, u, v, (.3 + .24*p.size)*pulse);
      }
    }

    let visible = false, paused = reduce.matches;
    let animation = null, last = 0, slowFrames = 0;
    function tick(now) {
      animation = requestAnimationFrame(tick);
      if (now - last < 1000/30 - 1) return;
      const dt = min(.066, (now - last)/1000);
      last = now;
      elapsed += dt;
      const before = performance.now();
      if (frame === null) paint();
      draw(elapsed, dt);
      // Lower the pixel budget on sustained slow frames, never the animation speed.
      slowFrames = performance.now() - before > 21 ? slowFrames + 1 : 0;
      if (slowFrames >= 6 && detail > 650) {
        detail -= 100;
        slowFrames = 0;
      }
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
      detail = defaultDetail();
      if (animation !== null || refreshHalo) resize();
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
  show(max(0, figures.findIndex(f => f.name.toLowerCase().replaceAll(' ', '-') === requested)));
  animate();
})();
