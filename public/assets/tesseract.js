/* A tesseract turning behind the page: a cube's step into four dimensions, drawn as its shadow.
   Its edges swell towards the sphere that passes through all its corners, then settle again.
   It reacts to scrolling, the mouse, dragging, clicks, the wind and machine view. Those only set targets, and the shape
   eases towards them, so it never jumps. The button in the text makes it hold still. */
const canvas = document.createElement('canvas');
canvas.className = 'tesseract';
canvas.setAttribute('aria-hidden', 'true');
document.body.prepend(canvas);
const ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const eye = document.querySelector('.eye');
const button = document.querySelector('.hold');

/* 16 corners, one per 4-bit number. Corners that differ in one bit share an edge: 32 in all. */
const corners = Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].map(b => (i >> b & 1 ? 1 : -1)));
const edges = [];
for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) if (!(i >> b & 1)) edges.push([corners[i], corners[i | 1 << b], b]);
const STEPS = 20; /* points along each edge, enough for the bend to look smooth */

const PEN = [35, 64, 168];
const MARKER = [[255, 216, 77], [141, 185, 255], [255, 157, 176], [255, 216, 77]];
const reading = () => (eye?.getAttribute('aria-pressed') === 'true' ? 1 : 0);

let w = 0, h = 0, frame = 0, last = 0, time = 0;
let held = still.matches;
let shape = { x: 0, y: 0, r: 0 };       /* where it is on screen */
const jelly = { at: 0, speed: 0 };      /* a spring: a click pushes it and it wobbles back */
/* x, y: the mouse from -1 to 1. px, py: the mouse in pixels, felt as strongly as pull. dx, dy: how far it has been dragged round. */
const target = { scroll: scrollY / 900, x: 0, y: 0, px: 0, py: 0, pull: 0, dx: 0, dy: 0, wind: 0, marker: reading() };
const now = { ...target };
/* How long each one takes to catch up, in milliseconds */
const lag = { scroll: 420, x: 700, y: 700, px: 110, py: 110, pull: 400, dx: 160, dy: 160, wind: 900, marker: 350 };

const draw = () => {
  if (!w || !h) return; /* not measured yet */
  const small = w < 900;
  const size = (small ? Math.min(w * .62, 330) : Math.min(h * .68, w * .36, 680)) * .62 * (1 + jelly.at * .07);
  const cx = small ? w * .72 : w * .75, cy = h * .53;
  const strength = (small ? .8 : 1.3) * (1 - now.marker) + 2.6 * now.marker;
  const swell = .55 - .45 * Math.cos(time * .00035) + jelly.at * .6;
  shape = { x: cx, y: cy, r: size * 1.1 };
  const reach = size * .45;

  /* Three turns at speeds that never line up, so the motion does not visibly repeat, then dragging, then a tilt that follows the mouse */
  const t = time * .0002 + now.scroll;
  const spin = [[0, 3, .6 + t], [1, 2, .36 + t * .618], [1, 3, t * .271], [0, 3, now.dx + now.wind], [1, 3, now.dy + now.wind * .4], [0, 2, .5 + now.x * .35], [1, 2, .35 + now.y * .25]]
    .map(([a, b, r]) => [a, b, Math.cos(r), Math.sin(r)]);
  const p = [0, 0, 0, 0];
  const project = (from, to, f) => {
    let r = 0;
    for (let i = 0; i < 4; i++) { p[i] = from[i] + (to[i] - from[i]) * f; r += p[i] * p[i]; }
    const out = 1 + (2 / Math.sqrt(r) - 1) * swell; /* every corner is 2 from the centre, so corners stay put */
    for (let i = 0; i < 4; i++) p[i] *= out;
    for (const [a, b, c, s] of spin) { const x = p[a], y = p[b]; p[a] = x * c - y * s; p[b] = x * s + y * c; }
    const k = 1.9 / (3.4 - p[3]), q = 3.6 / (4.6 - p[2] * k);
    const x = cx + p[0] * k * q * size, y = cy + p[1] * k * q * size;
    /* Lines near the mouse are drawn towards it */
    const mx = now.px - x, my = now.py - y;
    const pull = now.pull * .4 * Math.exp(-(mx * mx + my * my) / (reach * reach));
    return [x + mx * pull, y + my * pull, k * q];
  };

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  for (const [a, b, axis] of edges) {
    const path = Array.from({ length: STEPS + 1 }, (_, i) => project(a, b, i / STEPS));
    const [x1, y1, d1] = path[0], [x2, y2, d2] = path[STEPS];
    /* Nearer parts are darker and thicker, fading along the edge */
    const near = d => Math.min(1, Math.max(0, (d - .35) / .9));
    const colour = PEN.map((v, i) => Math.round(v + (MARKER[axis][i] - v) * now.marker)).join();
    const fade = ctx.createLinearGradient(x1, y1, x2, y2);
    fade.addColorStop(0, `rgba(${colour},${Math.min(1, (.07 + .25 * near(d1)) * strength)})`);
    fade.addColorStop(1, `rgba(${colour},${Math.min(1, (.07 + .25 * near(d2)) * strength)})`);
    ctx.strokeStyle = fade;
    ctx.lineWidth = .8 + near((d1 + d2) / 2);
    ctx.beginPath();
    path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
};

const loop = at => {
  const gap = Math.min(50, Math.max(0, at - last));
  last = at;
  time += gap;
  /* The same easing at any refresh rate */
  for (const k in lag) now[k] += (target[k] - now[k]) * (1 - Math.exp(-gap / lag[k]));
  jelly.speed += (-.00005 * jelly.at - .0042 * jelly.speed) * gap;
  jelly.at += jelly.speed * gap;
  draw();
  frame = requestAnimationFrame(loop);
};
const start = () => {
  cancelAnimationFrame(frame);
  if (button) button.textContent = held ? 'move again' : 'hold still';
  if (held) return draw();
  last = performance.now();
  frame = requestAnimationFrame(loop);
};

addEventListener('scroll', () => { target.scroll = scrollY / 900; }, { passive: true });

/* The shape can be held only where nothing else is under the mouse, so text can still be selected and links pressed */
const root = document.documentElement;
let drag = null;
const within = e => !held && e.target instanceof Element && e.target.matches('html,body,main,.open,.text')
  && Math.hypot(e.clientX - shape.x, e.clientY - shape.y) < shape.r;
const drop = () => {
  if (!drag) return;
  /* Let go while moving and it glides on */
  if (performance.now() - drag.at < 80) { target.dx += drag.vx * 260; target.dy += drag.vy * 260; }
  drag = null;
  root.style.cursor = '';
};
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  target.x = e.clientX / innerWidth * 2 - 1;
  target.y = e.clientY / innerHeight * 2 - 1;
  target.px = e.clientX;
  target.py = e.clientY;
  if (now.pull < .02) { now.px = e.clientX; now.py = e.clientY; }
  target.pull = 1;
  if (drag && !(e.buttons & 1)) drop();
  if (drag) {
    const at = performance.now(), gap = Math.max(8, at - drag.at);
    const dx = (e.clientX - drag.x) / shape.r * 1.6, dy = (e.clientY - drag.y) / shape.r * 1.6;
    target.dx += dx;
    target.dy += dy;
    drag = { x: e.clientX, y: e.clientY, at, vx: dx / gap, vy: dy / gap };
  }
  root.style.cursor = drag ? 'grabbing' : within(e) ? 'grab' : '';
}, { passive: true });
addEventListener('mousedown', e => {
  if (e.button || !within(e)) return;
  e.preventDefault(); /* or dragging would select text */
  drag = { x: e.clientX, y: e.clientY, at: 0, vx: 0, vy: 0 };
  root.style.cursor = 'grabbing';
});
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
addEventListener('blur', drop);
root.addEventListener('pointerleave', () => { target.pull = 0; });
addEventListener('gust', () => { if (!held) { target.wind += 2; jelly.speed += .0045; } });
addEventListener('click', () => { if (!held) jelly.speed += .0045; });
if (eye) new MutationObserver(() => {
  target.marker = reading();
  if (held) { now.marker = target.marker; draw(); }
}).observe(eye, { attributeFilter: ['aria-pressed'] });

new ResizeObserver(() => {
  const dpr = Math.min(2, devicePixelRatio || 1);
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}).observe(canvas);
const hold = next => { held = next; drop(); root.style.cursor = ''; start(); };
button?.addEventListener('click', () => hold(!held));
still.addEventListener('change', () => hold(still.matches));
document.querySelectorAll('.behind').forEach(e => { e.hidden = false; });
start();
