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
    }
  ];
  let seed = 0;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Sweep a bundle of filaments along the centerline in its local normal plane.
  function geometry({curve, radius, twist}) {
    seed = 23;
    const points = new Float32Array(220*1600*7);
    let index = 0;
    const strands = [];
    for (let j = 0; j < 220; j++) {
      const outer = j >= 150;
      const dust = j >= 178;
      const angle = j * 2.399963;
      const r = radius * (outer ? 1 + (dust ? .6 : .3)*random() : .75 + .25*random());
      strands.push({angle, r, outer, dust, power: .32 + .75 * random()**2});
    }
    for (let i = 0; i < 1600; i++) {
      const t = i*tau/1600;
      const [x,y,z] = curve(t);
      const [dx,dy,dz] = curve(t+.001).map((v,j) => v - [x,y,z][j]);
      const len = hypot(dx,dy,dz), xy = hypot(dx,dy);
      const ax = -dy/xy, ay = dx/xy;
      const bx = -ay*dz/len, by = ax*dz/len, bz = xy/len;
      for (const {angle,r,outer,dust,power} of strands) {
        if (outer && random() < (dust ? .88 : .3)) continue;
        const u = angle + twist*t + .5*sin(3*t + angle) + .4*sin(t*4);
        const radial = r * (1 + .12*sin(2*u + 3*t) + .08*cos(4*t + angle)) + (dust ? random()**3 * .85 : 0);
        const a = cos(u), b = sin(u);
        const nx = a*ax + b*bx, ny = a*ay + b*by, nz = b*bz;
        const strength = power * (outer ? (dust ? 1.33 : .10) : 1) * (.56 + 2.2*random()**6);
        points[index++] = x+radial*nx;
        points[index++] = y+radial*ny;
        points[index++] = z+radial*nz;
        points[index++] = nx;
        points[index++] = ny;
        points[index++] = nz;
        points[index++] = strength;
      }
    }
    return points.subarray(0, index);
  }

  let model, camera, selected;
  function render(width = 1200) {
    const height = width * .8;
    canvas.width = width;
    canvas.height = height;
    const [pitch,yaw,roll] = camera;
    const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw), cr = cos(roll), sr = sin(roll);
    const xx = cy*cr, xy = sp*sy*cr - cp*sr, xz = cp*sy*cr + sp*sr;
    const yx = cy*sr, yy = sp*sy*sr + cp*cr, yz = cp*sy*sr - sp*cr;
    const zx = -sy, zy = sp*cy, zz = cp*cy;
    const image = ctx.createImageData(width,height);
    const pixels = image.data;
    const light = new Float32Array(width*height);
    const scale = width/9.7;
    const offset = selected === figures[0] ? .047*cos(roll)*cos(yaw) : 0;

    // Approximate depth on a coarse grid to dim the far side at each crossing.
    const front = new Float32Array(200 * 160).fill(-10);
    const radius = selected.radius * scale / width * 200;
    for (let j = 0; j < 220; j++) {
      const [x,y,z] = selected.curve(j*tau/220);
      const u = (x*xx+y*xy+z*xz)*1.19/9.7*200 + 100 + offset*200;
      const v = (x*yx+y*yy+z*yz)/9.7*200 + 80;
      const depth = x*zx+y*zy+z*zz;
      for(let dy = -18;dy <= 18;dy++) for(let dx = -20;dx <= 20;dx++) {
        const d2 = (dx*dx*.7 + dy*dy) / (radius*radius);
        if(d2 > 1) continue;
        const k = (u|0)+dx + 200*((v|0)+dy);
        front[k] = max(front[k], depth - .9*d2**2);
      }
    }
    // Distribute each projected point's light over its four closest pixels.
    for (let i = 0; i < model.length; i+=7) {
      const x = model[i], y = model[i+1], z = model[i+2];
      const u = (x*xx+y*xy+z*xz)*scale*1.19 + width*(.5 + offset);
      const v = (x*yx+y*yy+z*yz)*scale + height/2;
      if (u<=0 || v<=0 || u>=width-1 || v>=height-1) continue;
      const depth = x*zx+y*zy+z*zz;
      const nx = model[i+3], ny = model[i+4], nz = model[i+5];
      const facing = nx*zx+ny*zy+nz*zz;
      const top = -(nx*yx+ny*yy+nz*yz);
      const weight = model[i+6] * max(.09,.86 + depth*.35) * (.87 + .52*top + .43*facing);
      const near = front[(u*200/width|0) + 200*(v*200/width|0)];
      const l = weight * width/265 * max(.045, min(1,1.26 + (depth - near)*.8));
      const idx = (u|0) + (v|0)*width, dx = u%1, dy = v%1;
      light[idx] += l*(1-dx)*(1-dy);
      light[idx+1] += l*dx*(1-dy);
      light[idx+width] += l*(1-dx)*dy;
      light[idx+width+1] += l*dx*dy;
    }

    for (let i = 0; i < light.length; i++) {
      const l = light[i];
      if (!l) continue;
      const k = i*4;
      const hue = .5 + .5*sin(i%width/width*7 + i/light.length*4 - 1);
      pixels[k] = (60 + hue*59) + l*23;
      pixels[k+1] = 125 - hue*59 + l*25;
      pixels[k+2] = 255;
      pixels[k+3] = 255*min(1,l*.9);
    }
    ctx.putImageData(image,0,0);
    if (width < 900 || !("filter" in ctx)) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = 'blur(3px)';
    ctx.globalAlpha = .32;
    ctx.drawImage(canvas,0,0);
    ctx.filter = 'blur(21px)';
    ctx.globalAlpha = .3;
    ctx.drawImage(canvas,0,0);
    ctx.restore();
  }
  // Load geometry only on interaction. The initial still is a render of figure 1.
  const plot = canvas.parentElement;
  const still = plot.querySelector('.still');
  const label = document.querySelector('#figure-label');
  const previous = document.querySelector('#prev');
  const next = document.querySelector('#next');
  const reset = document.querySelector('#reset');

  let index = 0;
  let drag = null;
  let frame = null;
  function paint(preview = false) {
    if (!model) model = geometry(selected);
    render(preview ? 720 : 1200);
    still.hidden = true;
    canvas.hidden = false;
  }

  function show(i) {
    cancelAnimationFrame(frame);
    frame = null;
    drag = null;
    index = (i + figures.length) % figures.length;
    if (selected !== figures[index]) model = null;
    selected = figures[index];
    camera = [...selected.camera];
    reset.hidden = true;
    if (index === 0) {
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
    reset.hidden = false;
    if (frame === null) {
      frame = requestAnimationFrame(() => {
        frame = null;
        paint(!!drag);
      });
    }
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
    const changed = drag.moved;
    drag = null;
    if (changed && frame === null) paint();
  });
  show(0);
})();
