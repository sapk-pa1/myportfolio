/* The page can be read without this script: it folds the longer answers away and adds the machine's view. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const later = [];

/* Phrases that open inside their sentence */
$$('.f').forEach((b, i) => {
  const more = b.nextElementSibling;
  more.id = 'more-' + i;
  b.setAttribute('aria-controls', more.id);
  b.setAttribute('aria-expanded', 'false');
  /* A real <button> cannot wrap across lines like the words around it, so the phrase is given a button's behaviour */
  b.setAttribute('role', 'button');
  b.tabIndex = 0;
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } });
  b.addEventListener('click', () => {
    const open = more.classList.toggle('shown');
    b.setAttribute('aria-expanded', String(open));
    later.forEach(f => f());
  });
});

/* The wind blows once when it has been read, and again whenever it is pressed. tesseract.js feels it too. */
{
  const wind = $('.wind'), h1 = $('h1');
  const blow = () => {
    h1.classList.remove('gust');
    void h1.offsetWidth; /* so the same animation can start again */
    h1.classList.add('gust');
    dispatchEvent(new Event('gust'));
  };
  wind.addEventListener('click', blow);
  wind.addEventListener('animationend', blow, { once: true });
  h1.addEventListener('animationend', e => { if (e.target === h1.firstElementChild) h1.classList.remove('gust'); });
}

/* The mark's top line blows away again on each gust, and when the mouse reaches it */
{
  const line = $('.blow');
  let run;
  const blow = () => {
    if (reduce || run?.playState === 'running') return;
    run = line.animate({ strokeDashoffset: [1.1, 0] }, { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)' });
  };
  addEventListener('gust', blow);
  $('.name').addEventListener('pointerenter', blow);
}

/* The signature is written when you reach it */
{
  const sign = $('.sign');
  if (!reduce) {
    sign.classList.add('wait');
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); sign.classList.remove('wait'); } }, { threshold: .6 }).observe(sign);
  }
}

/* Machine view. tokens.json maps each run of text to the places sabda cuts it; scripts/tokens.py writes it. */
if (window.Highlight && CSS.highlights) {
  const eye = $('.eye'), status = $('#status');
  const paint = [0, 1, 2].map(i => { const h = new Highlight(); CSS.highlights.set('tok' + i, h); return h; });
  let table, on = false, turn = 0;

  const load = async () => {
    if (table) return;
    const r = await fetch('/assets/tokens.json');
    if (!r.ok) throw new Error(r.status);
    table = await r.json();
  };

  /* One range per token, for the text now showing, in reading order */
  const tokens = () => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n =>
      n.data.trim() && n.parentElement.getClientRects().length && !n.parentElement.closest('[data-raw],script,style')
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT);
    const out = [];
    while (walk.nextNode()) {
      const node = walk.currentNode, at = [];
      let text = '';
      for (let i = 0; i < node.length; i++) {
        const space = /\s/.test(node.data[i]);
        if (space && text.endsWith(' ')) continue;
        text += space ? ' ' : node.data[i];
        at.push(i);
      }
      at.push(node.length);
      (table[text] ?? []).forEach((c, i, cuts) => {
        const r = new Range();
        r.setStart(node, at[i ? cuts[i - 1] : 0]);
        r.setEnd(node, at[c]);
        out.push(r);
      });
    }
    return out;
  };

  const label = (text, action) => {
    const u = document.createElement('span');
    u.textContent = action;
    eye.replaceChildren(text, u);
  };

  const draw = sweep => {
    const me = ++turn;
    paint.forEach(h => h.clear());
    eye.setAttribute('aria-pressed', String(on));
    if (!on) return label('', 'Read as a machine');
    const all = tokens();
    label(`${all.length} tokens.\u00a0`, matchMedia('(max-width:420px)').matches ? 'Back' : 'Back to words');
    status.textContent = `The page is now ${all.length} tokens`;
    const add = i => paint[i % 3].add(all[i]);
    /* What is on screen is read in order; the rest is painted at once */
    const near = [];
    all.forEach((r, i) => {
      const b = sweep && r.getBoundingClientRect();
      if (b && b.bottom > 0 && b.top < innerHeight) near.push(i); else add(i);
    });
    const begin = performance.now();
    let done = 0;
    const read = now => {
      if (me !== turn) return;
      const upTo = Math.ceil(near.length * Math.min(1, Math.max(0, now - begin) / 1200));
      while (done < upTo) add(near[done++]);
      if (done < near.length) requestAnimationFrame(read);
    };
    if (near.length) requestAnimationFrame(read);
  };
  const set = async next => {
    if (next) {
      try { await load(); } catch { status.textContent = 'The tokens could not be loaded. Try again.'; label('', 'Try again'); return; }
    }
    on = next;
    if (!on) status.textContent = 'Back to words';
    draw(!reduce);
  };

  label('', 'Read as a machine');
  eye.hidden = false;
  eye.addEventListener('pointerenter', () => load().catch(() => {}), { once: true });
  eye.addEventListener('click', () => set(!on));
  addEventListener('keydown', e => { if (e.key === 'Escape' && on) set(false); });
  /* Opening a phrase gives the machine more to read */
  later.push(() => { if (on) draw(false); });
}
