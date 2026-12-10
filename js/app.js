(function () {
  'use strict';

  const K = window.Pizzeria;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const byId = (list, id) => list.find((x) => x.id === id) || list[0];

  // ---------- choices ----------

  const BOWL_COLORS = [
    ['#8fd3ff', 'Sky blue'], ['#ff8fb8', 'Pink'], ['#ef476f', 'Red'], ['#ff9f43', 'Orange'],
    ['#ffd23f', 'Yellow'], ['#5cc96b', 'Green'], ['#2ec4b6', 'Teal'], ['#4d96ff', 'Blue'],
    ['#9b6bff', 'Purple'], ['#ffffff', 'White'], ['#c98f52', 'Wood'],
  ];

  const CUP_COLORS = [
    ['#ff8fb8', 'Pink'], ['#ef476f', 'Red'], ['#ff9f43', 'Orange'], ['#ffd23f', 'Yellow'],
    ['#5cc96b', 'Green'], ['#2ec4b6', 'Teal'], ['#4d96ff', 'Blue'], ['#9b6bff', 'Purple'],
    ['#f4f4f4', 'White'], ['#8d5524', 'Brown'],
  ];

  const TOPPING_SIZES = [
    { id: 'small', label: 'Small', value: 0.75 },
    { id: 'medium', label: 'Medium', value: 1 },
    { id: 'big', label: 'Big', value: 1.45 },
  ];
  const sizeValue = (id) => byId(TOPPING_SIZES, id).value;

  // The tabs for each dish: [page, icon, label].
  const TABS = {
    pizza: [['crust', '🍞', 'Crust'], ['sauce', '🍅', 'Sauce'], ['toppings', '🍄', 'Toppings'], ['name', '🏷️', 'Name'], ['menu', '⭐', 'Menu']],
    salad: [['bowl', '🥣', 'Bowl'], ['greens', '🥬', 'Greens'], ['toppings', '🥕', 'Toppings'], ['name', '🏷️', 'Name'], ['menu', '⭐', 'Menu']],
    dessert: [['cone', '🍦', 'Cone'], ['scoops', '🍨', 'Scoops'], ['toppings', '🍒', 'Toppings'], ['name', '🏷️', 'Name'], ['menu', '⭐', 'Menu']],
  };

  const SCOOP_NAMES = [['Scoop'], ['Bottom scoop', 'Top scoop'], ['Bottom scoop', 'Middle scoop', 'Top scoop']];
  const MORE_FLAVORS = ['vanilla', 'strawberry', 'chocolate'];

  const MAX_TOPPINGS = 120;
  const MAX_MENU = 60;
  const NAME_MAX = 30;
  const STORE_KEY = 'pizzeria.v1';

  const newSeed = () => (Math.random() * 1e9) | 0;
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const dishOf = (id) => byId(K.DISHES, id);

  function freshItem(dish) {
    if (dish === 'salad') {
      return { dish, bowl: { color: '#8fd3ff', pattern: 'dots' }, greens: 'lettuce', dressing: 'none', toppings: [], name: '', seed: newSeed() };
    }
    if (dish === 'dessert') {
      return { dish, container: 'cone', cupColor: '#ff8fb8', scoops: ['vanilla'], sauce: 'none', toppings: [], name: '', seed: newSeed() };
    }
    return { dish: 'pizza', crust: 'thin', shape: 'round', sauce: 'tomato', cheese: 'mozzarella', toppings: [], name: '', seed: newSeed() };
  }

  // ---------- state ----------

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  const saved = load() || {};
  const savedItems = saved.items || {};
  const state = {
    dish: K.DISHES.some((d) => d.id === saved.dish) ? saved.dish : 'pizza',
    items: {},
    menu: Array.isArray(saved.menu) ? saved.menu.filter((m) => m && TABS[m.dish]) : [],
    tabs: Object.assign({ pizza: 'crust', salad: 'bowl', dessert: 'cone' }, saved.tabs),
    topping: Object.assign({ pizza: 'pepperoni', salad: 'cherrytomato', dessert: 'sprinkles' }, saved.topping),
    toppingSize: saved.toppingSize || 'medium',
    sound: saved.sound === true, // off unless turned on
  };
  for (const d of K.DISHES) {
    const it = savedItems[d.id];
    state.items[d.id] = it && it.dish === d.id ? it : freshItem(d.id);
    for (const t of state.items[d.id].toppings) t.born = -10; // no pop-in on reload
    if (!TABS[d.id].some(([p]) => p === state.tabs[d.id])) state.tabs[d.id] = TABS[d.id][0][0];
    if (!K.TOPPING_BY_ID[d.id][state.topping[d.id]]) state.topping[d.id] = K.TOPPINGS[d.id][0].id;
  }
  const item = () => state.items[state.dish];
  const tab = () => state.tabs[state.dish];

  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(
          STORE_KEY,
          JSON.stringify({
            dish: state.dish,
            items: state.items,
            menu: state.menu,
            tabs: state.tabs,
            topping: state.topping,
            toppingSize: state.toppingSize,
            sound: state.sound,
          })
        );
      } catch (e) {
        /* storage full or blocked */
      }
    }, 250);
  }

  // ---------- gentle sounds (off by default) ----------

  const Sound = (() => {
    let ac = null;
    function audio() {
      if (!state.sound) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ac) ac = new AC();
      if (ac.state === 'suspended') ac.resume();
      return ac;
    }
    function tone(freq, start, dur, vol, type) {
      const a = audio();
      if (!a) return;
      const t0 = a.currentTime + start;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(a.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    }
    // Each topping always plays the same note, so sounds are predictable.
    const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 1976, 2093];
    return {
      pop(dish, type) {
        const i = Math.max(0, K.TOPPINGS[dish].findIndex((t) => t.id === type));
        const f = NOTES[i % NOTES.length];
        tone(f, 0, 0.18, 0.07);
        tone(f * 2, 0.02, 0.12, 0.015);
      },
      tick() {
        tone(660, 0, 0.1, 0.04);
      },
      undo() {
        tone(440, 0, 0.12, 0.05);
        tone(392, 0.08, 0.14, 0.04);
      },
      chime() {
        tone(784, 0, 0.4, 0.06);
        tone(988, 0.13, 0.4, 0.06);
        tone(1175, 0.26, 0.6, 0.06);
      },
    };
  })();

  // ---------- undo (one history for each dish) ----------

  const history = { pizza: [], salad: [], dessert: [] };
  function remember() {
    const h = history[state.dish];
    h.push(JSON.stringify(item()));
    if (h.length > 60) h.shift();
    updateUndo();
  }
  function undo() {
    const h = history[state.dish];
    if (!h.length) return;
    const back = JSON.parse(h.pop());
    for (const t of back.toppings) t.born = -10;
    state.items[state.dish] = back;
    Sound.undo();
    refreshControls();
    save();
    updateUndo();
  }
  function updateUndo() {
    $('undo').disabled = history[state.dish].length === 0;
  }

  /** Make a change that can be undone. */
  function change(fn, quiet) {
    remember();
    fn(item());
    if (!quiet) Sound.tick();
    refreshControls();
    save();
  }

  // ---------- stage ----------

  const canvas = $('stage');
  const ctx = canvas.getContext('2d');
  let W = 1;
  let H = 1;
  let DPR = 1;
  let S = 100; // pixels per unit
  let OX = 0;
  let OY = 0;
  let hopStart = -10;
  let clock = 0;

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    layout();
  }

  /** Fit the dish between the buttons at the top and the bottom. */
  function layout() {
    const b = K.BOUNDS[state.dish];
    const top = 104;
    const bottom = Math.min(58, H * 0.1);
    const availW = W - 24;
    const availH = Math.max(40, H - top - bottom);
    S = Math.min(availW / (b.x1 - b.x0), availH / (b.y1 - b.y0));
    OX = W / 2 - ((b.x0 + b.x1) / 2) * S;
    OY = top + availH / 2 - ((b.y0 + b.y1) / 2) * S;
  }

  const toUnit = (px, py) => ({ x: (px - OX) / S, y: (py - OY) / S });

  function popScale(t) {
    const age = clock - (t.born == null ? -10 : t.born);
    if (age >= 0.35) return 1;
    const k = age / 0.35;
    return Math.max(0, 1 + Math.sin(k * Math.PI) * 0.25) * Math.min(1, k * 2.5);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const hop = clock - hopStart < 0.5 ? Math.sin(((clock - hopStart) / 0.5) * Math.PI) * 0.06 : 0;
    ctx.save();
    ctx.translate(OX, OY - hop * S);
    ctx.scale(S, S);
    K.drawDish(ctx, item(), { time: clock, toppingScale: popScale });
    ctx.restore();

    requestAnimationFrame(frame);
  }

  // ---------- touching the dish ----------

  function toppingAt(u) {
    const list = item().toppings;
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i];
      const reach = K.toppingReach(state.dish, t);
      if (Math.hypot(u.x - t.x, u.y - (t.y + reach.cy)) < reach.r + 0.02) return t;
    }
    return null;
  }

  const TILTED = ['pepper', 'onion', 'pineapple', 'ham', 'basil', 'mushroom', 'avocado', 'carrot', 'crouton', 'cheese', 'egg', 'walnut', 'heart', 'star', 'mint', 'cookie'];

  function placeTopping(u) {
    if (item().toppings.length >= MAX_TOPPINGS) {
      toast("There's no room for any more toppings!");
      return;
    }
    const dish = state.dish;
    const type = state.topping[dish];
    const spin = dish !== 'dessert' && TILTED.includes(type) ? Math.random() * Math.PI * 2 : TILTED.includes(type) ? (Math.random() - 0.5) * 0.6 : 0;
    change((it) => {
      it.toppings.push({
        type,
        x: u.x,
        y: u.y,
        rot: spin,
        size: sizeValue(state.toppingSize),
        seed: newSeed(),
        born: clock,
      });
    }, true);
    Sound.pop(dish, type);
  }

  let drag = null;

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left;
    const py = ev.clientY - r.top;
    const u = toUnit(px, py);
    drag = { id: ev.pointerId, px, py, u, t: toppingAt(u), moved: false };
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id || !drag.t) return;
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left;
    const py = ev.clientY - r.top;
    if (!drag.moved && Math.hypot(px - drag.px, py - drag.py) < 8) return;
    if (!drag.moved) {
      // Start moving: remember for undo and bring it to the front.
      drag.moved = true;
      remember();
      const list = item().toppings;
      list.splice(list.indexOf(drag.t), 1);
      list.push(drag.t);
      drag.ox = drag.t.x - drag.u.x;
      drag.oy = drag.t.y - drag.u.y;
    }
    const u = toUnit(px, py);
    drag.t.x = clamp(u.x + drag.ox, -OX / S, (W - OX) / S);
    drag.t.y = clamp(u.y + drag.oy, -OY / S, (H - OY) / S);
  });

  function endPointer(ev, cancelled) {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) {
      save();
      return;
    }
    if (cancelled) return;
    if (tab() === 'toppings') placeTopping(d.u);
    else hopStart = clock; // a little hop says "hello"
  }
  canvas.addEventListener('pointerup', (ev) => endPointer(ev, false));
  canvas.addEventListener('pointercancel', (ev) => endPointer(ev, true));

  // ---------- toast ----------

  let toastTimer = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  function bump(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  // ---------- names ----------

  const ADJECTIVES = ['Sunny', 'Happy', 'Cozy', 'Super', 'Little', 'Jolly', 'Sparkly', 'Dreamy', 'Silly', 'Rainbow',
    'Moonlight', 'Lucky', 'Merry', 'Snuggly', 'Bouncy', 'Twinkly', 'Giggly', 'Fancy', 'Magic', 'Sweet'];

  function favoriteTopping(it) {
    const counts = {};
    for (const t of it.toppings) counts[t.type] = (counts[t.type] || 0) + 1;
    const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    return best ? K.TOPPING_BY_ID[it.dish][best].label : null;
  }

  function makeName(it) {
    let main;
    let noun;
    if (it.dish === 'salad') {
      main = favoriteTopping(it) || byId(K.GREENS, it.greens).label;
      noun = pick(['Salad', 'Bowl', 'Garden', 'Crunch']);
    } else if (it.dish === 'dessert') {
      const top = it.scoops[it.scoops.length - 1];
      main = top === 'cookies' ? 'Cookie' : byId(K.FLAVORS, top).label.replace(' chip', '');
      noun = it.container === 'cone' ? pick(['Cone', 'Dream', 'Delight']) : pick(['Sundae', 'Dream', 'Delight', 'Treat']);
    } else {
      const cheese = byId(K.CHEESES, it.cheese);
      const sauce = byId(K.SAUCES, it.sauce);
      main = favoriteTopping(it) || (cheese.id !== 'none' ? (cheese.id === 'four' ? 'Cheesy' : cheese.label) : sauce.id !== 'none' ? sauce.label : 'Plain');
      noun = it.shape === 'heart' ? pick(['Sweetheart', 'Love Pizza', 'Pizza']) : pick(['Pizza', 'Pie', 'Special', 'Supreme', 'Delight']);
    }
    for (let i = 0; i < 6; i++) {
      const name = `${pick(ADJECTIVES)} ${main} ${noun}`;
      if (name !== it.name && name.length <= NAME_MAX) return name;
    }
    return `${main} ${noun}`.slice(0, NAME_MAX);
  }

  const plainName = (it) => dishOf(it.dish).label;

  // ---------- controls ----------

  function sizeMini(cv) {
    const r = cv.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * DPR));
    const h = Math.max(1, Math.round(r.height * DPR));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    return { w: r.width, h: r.height };
  }

  /** A little picture of a whole dish. */
  function drawMini(cv, it, opts) {
    const { w, h } = sizeMini(cv);
    if (w < 2) return;
    const c = cv.getContext('2d');
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, w, h);
    const b = K.BOUNDS[it.dish];
    const s = Math.min((w * 0.94) / (b.x1 - b.x0), (h * 0.94) / (b.y1 - b.y0));
    c.save();
    c.translate(w / 2 - ((b.x0 + b.x1) / 2) * s, h / 2 - ((b.y0 + b.y1) / 2) * s);
    c.scale(s, s);
    K.drawDish(c, it, Object.assign({ time: 0 }, opts));
    c.restore();
  }

  function drawMiniTopping(cv, dish, look, fit) {
    const { w, h } = sizeMini(cv);
    if (w < 2) return;
    const c = cv.getContext('2d');
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, w, h);
    const info = K.TOPPING_BY_ID[dish][look.type];
    const s = ((Math.min(w, h) * 0.42) / (info.r + 0.01)) * (fit || 1);
    c.save();
    c.translate(w / 2, h / 2 - (info.cy || 0) * s);
    c.scale(s, s);
    K.drawTopping(c, Object.assign({ x: 0, y: 0, rot: 0, seed: 7 }, look), 0, 1);
    c.restore();
  }

  function swatches(container, colors, get, set) {
    container.innerHTML = '';
    for (const [hex, name] of colors) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.setProperty('--c', hex);
      b.dataset.value = hex;
      b.title = name;
      b.setAttribute('aria-label', name);
      b.addEventListener('click', () => {
        if (get() !== hex) set(hex);
      });
      container.appendChild(b);
    }
  }

  function lookButtons(container, items, onPick) {
    container.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button');
      b.className = 'look';
      b.dataset.value = it.id;
      b.setAttribute('aria-label', it.label);
      const cv = document.createElement('canvas');
      const span = document.createElement('span');
      span.textContent = it.label;
      b.append(cv, span);
      b.addEventListener('click', () => onPick(it.id));
      container.appendChild(b);
    }
  }

  function chips(container, items, onPick) {
    container.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.value = it.id;
      const dot = document.createElement('i');
      dot.style.background = it.color;
      b.append(dot, document.createTextNode(it.label));
      b.addEventListener('click', () => onPick(it.id));
      container.appendChild(b);
    }
  }

  function mark(container, value) {
    for (const b of container.children) {
      const on = b.dataset.value === String(value);
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  /** A pick that changes the dish (and can be undone). */
  const set = (key) => (v) => {
    if (item()[key] !== v) change((it) => (it[key] = v));
  };

  function buildControls() {
    // Dish buttons on the stage.
    const dishes = $('dishes');
    dishes.innerHTML = '';
    for (const d of K.DISHES) {
      const b = document.createElement('button');
      b.dataset.value = d.id;
      b.textContent = d.icon;
      b.title = d.label;
      b.setAttribute('aria-label', d.label);
      b.addEventListener('click', () => setDish(d.id));
      dishes.appendChild(b);
    }

    lookButtons($('crusts'), K.CRUSTS, set('crust'));
    lookButtons($('shapes'), K.SHAPES, set('shape'));
    lookButtons($('sauces'), K.SAUCES, set('sauce'));
    lookButtons($('cheeses'), K.CHEESES, set('cheese'));

    swatches($('bowlColors'), BOWL_COLORS, () => item().bowl.color, (v) => change((it) => (it.bowl.color = v)));
    lookButtons($('bowlPatterns'), K.BOWL_PATTERNS, (v) => {
      if (item().bowl.pattern !== v) change((it) => (it.bowl.pattern = v));
    });
    lookButtons($('greens'), K.GREENS, set('greens'));
    lookButtons($('dressings'), K.DRESSINGS, set('dressing'));

    lookButtons($('containers'), K.CONTAINERS, set('container'));
    swatches($('cupColors'), CUP_COLORS, () => item().cupColor, (v) => change((it) => {
      it.cupColor = v;
      it.container = 'cup'; // a cup color needs a cup
    }));
    lookButtons($('scoopCounts'), [1, 2, 3].map((n) => ({ id: String(n), label: n === 1 ? '1 scoop' : n + ' scoops' })), (v) => {
      const n = Number(v);
      if (item().scoops.length === n) return;
      change((it) => {
        while (it.scoops.length < n) it.scoops.push(MORE_FLAVORS[it.scoops.length] || 'vanilla');
        it.scoops.length = n;
      });
    });
    const rows = $('scoopRows');
    rows.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const g = document.createElement('div');
      g.className = 'group scoopRow';
      const h = document.createElement('h2');
      const box = document.createElement('div');
      box.className = 'chips';
      chips(box, K.FLAVORS, (v) => {
        if (item().scoops[i] !== v) change((it) => (it.scoops[i] = v));
      });
      g.append(h, box);
      rows.appendChild(g);
    }
    lookButtons($('dessertSauces'), K.DESSERT_SAUCES, set('sauce'));

    lookButtons($('toppingSizes'), TOPPING_SIZES, (v) => {
      state.toppingSize = v;
      Sound.tick();
      refreshControls();
      save();
    });

    // Typing a name: one undo step each time she starts typing.
    const input = $('nameInput');
    input.maxLength = NAME_MAX;
    let fresh = true;
    input.addEventListener('focus', () => {
      fresh = true;
    });
    input.addEventListener('input', () => {
      if (fresh) {
        remember();
        fresh = false;
      }
      item().name = input.value.slice(0, NAME_MAX);
      refreshName();
      save();
    });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') input.blur();
    });
    input.addEventListener('change', () => Sound.tick());
  }

  /** The tabs and the topping buttons change with the dish. */
  function buildForDish() {
    const nav = $('tabs');
    nav.innerHTML = '';
    for (const [page, icon, label] of TABS[state.dish]) {
      const b = document.createElement('button');
      b.className = 'tab';
      b.setAttribute('role', 'tab');
      b.dataset.tab = page;
      const ti = document.createElement('span');
      ti.className = 'ti';
      ti.textContent = icon;
      b.append(ti, document.createTextNode(label));
      if (page === 'menu') {
        const n = document.createElement('span');
        n.className = 'count';
        n.id = 'menuCount';
        b.appendChild(n);
      }
      b.addEventListener('click', () => setTab(page));
      nav.appendChild(b);
    }
    lookButtons($('toppings'), K.TOPPINGS[state.dish], (v) => {
      state.topping[state.dish] = v;
      Sound.tick();
      refreshControls();
      save();
    });
    const noun = dishOf(state.dish).label.toLowerCase();
    $('toppingHint').textContent = `Tap the ${noun} to add. Drag to move.`;
    $('nameLabel').textContent = `Name your ${noun}`;
    $('nameInput').placeholder = `Type a name for your ${noun}`;
  }

  function refreshName() {
    const it = item();
    const tag = $('nameTag');
    const named = !!it.name.trim();
    tag.textContent = named ? it.name : `✏️ Name your ${dishOf(it.dish).label.toLowerCase()}`;
    tag.classList.toggle('empty', !named);
  }

  function refreshControls() {
    const it = item();
    const page = tab();
    // Show the right page first, so its pictures can be measured.
    for (const b of document.querySelectorAll('.tab')) {
      const on = b.dataset.tab === page;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    for (const p of document.querySelectorAll('.page')) p.hidden = p.dataset.page !== page;
    mark($('dishes'), state.dish);

    const plain = Object.assign({}, it, { toppings: [] });
    const minis = (id, fn) => {
      for (const b of $(id).children) fn(b.querySelector('canvas'), b.dataset.value);
    };
    const with_ = (extra) => Object.assign({}, plain, extra);
    const noPlate = { plate: false };

    if (it.dish === 'pizza') {
      mark($('crusts'), it.crust);
      mark($('shapes'), it.shape);
      mark($('sauces'), it.sauce);
      mark($('cheeses'), it.cheese);
      if (page === 'crust') {
        minis('crusts', (cv, v) => drawMini(cv, with_({ crust: v }), noPlate));
        minis('shapes', (cv, v) => drawMini(cv, with_({ shape: v }), noPlate));
      }
      if (page === 'sauce') {
        minis('sauces', (cv, v) => drawMini(cv, with_({ sauce: v, cheese: 'none' }), noPlate));
        minis('cheeses', (cv, v) => drawMini(cv, with_({ cheese: v }), noPlate));
      }
    } else if (it.dish === 'salad') {
      mark($('bowlColors'), it.bowl.color);
      mark($('bowlPatterns'), it.bowl.pattern);
      mark($('greens'), it.greens);
      mark($('dressings'), it.dressing);
      if (page === 'bowl') minis('bowlPatterns', (cv, v) => drawMini(cv, with_({ bowl: Object.assign({}, it.bowl, { pattern: v }) })));
      if (page === 'greens') {
        minis('greens', (cv, v) => drawMini(cv, with_({ greens: v, dressing: 'none' })));
        minis('dressings', (cv, v) => drawMini(cv, with_({ dressing: v })));
      }
    } else {
      mark($('containers'), it.container);
      mark($('cupColors'), it.cupColor);
      mark($('scoopCounts'), String(it.scoops.length));
      mark($('dessertSauces'), it.sauce);
      $('cupColorGroup').classList.toggle('dim', it.container !== 'cup');
      const rows = $('scoopRows').children;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        row.hidden = i >= it.scoops.length;
        // Top scoop first, the way they are stacked.
        row.style.order = String(-i);
        row.querySelector('h2').textContent = (SCOOP_NAMES[it.scoops.length - 1] || [])[i] || '';
        mark(row.querySelector('.chips'), it.scoops[i]);
      }
      if (page === 'cone') minis('containers', (cv, v) => drawMini(cv, with_({ container: v })));
      if (page === 'scoops') {
        minis('scoopCounts', (cv, v) => {
          const n = Number(v);
          const sc = it.scoops.slice(0, n);
          while (sc.length < n) sc.push(MORE_FLAVORS[sc.length]);
          drawMini(cv, with_({ scoops: sc, sauce: 'none' }));
        });
        minis('dessertSauces', (cv, v) => drawMini(cv, with_({ sauce: v, scoops: it.scoops.slice(-1) })));
      }
    }

    const toppingType = state.topping[state.dish];
    mark($('toppings'), toppingType);
    mark($('toppingSizes'), state.toppingSize);
    if (page === 'toppings') {
      minis('toppings', (cv, v) => drawMiniTopping(cv, state.dish, { type: v }));
      minis('toppingSizes', (cv, v) => drawMiniTopping(cv, state.dish, { type: toppingType }, sizeValue(v) / 1.45));
    }

    const input = $('nameInput');
    if (document.activeElement !== input && input.value !== it.name) input.value = it.name;
    refreshName();

    const soundBtn = $('sound');
    soundBtn.textContent = state.sound ? '🔈 Sound on' : '🔇 Sound off';
    soundBtn.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
    const count = $('menuCount');
    if (count) count.textContent = state.menu.length ? state.menu.length : '';
  }

  function setTab(page) {
    state.tabs[state.dish] = page;
    refreshControls();
    if (page === 'menu') renderMenu();
    $('panel').scrollTop = 0;
    save();
  }

  function setDish(dish) {
    if (state.dish === dish) return;
    state.dish = dish;
    Sound.tick();
    buildForDish();
    layout();
    hopStart = clock;
    refreshControls();
    if (tab() === 'menu') renderMenu();
    updateUndo();
    $('panel').scrollTop = 0;
    save();
  }

  // ---------- the menu ----------

  function renderMenu() {
    const el = $('menu');
    el.innerHTML = '';
    $('menuHint').textContent = state.menu.length
      ? 'Tap one to make it again.'
      : 'Your menu is empty. Press ⭐ Save to put something on it.';
    for (const d of K.DISHES) {
      const list = state.menu.filter((m) => m.dish === d.id);
      if (!list.length) continue;
      const sec = document.createElement('section');
      sec.className = 'menuSection';
      const h = document.createElement('h3');
      h.textContent = `${d.icon} ${d.many}`;
      const grid = document.createElement('div');
      grid.className = 'menuGrid';
      for (const it of list) grid.appendChild(menuCard(it));
      sec.append(h, grid);
      el.appendChild(sec);
    }
  }

  function menuCard(m) {
    const card = document.createElement('div');
    card.className = 'menuItem';
    const open = document.createElement('button');
    open.className = 'menuOpen';
    const named = !!(m.name || '').trim();
    open.setAttribute('aria-label', 'Make ' + (named ? m.name : 'this ' + plainName(m).toLowerCase()) + ' again');
    const cv = document.createElement('canvas');
    const label = document.createElement('span');
    label.className = 'menuName' + (named ? '' : ' empty');
    label.textContent = named ? m.name : plainName(m);
    open.append(cv, label);
    open.addEventListener('click', () => {
      const dish = m.dish;
      if (state.dish !== dish) {
        state.tabs[dish] = 'menu';
        setDish(dish);
      }
      change(() => {
        const it = copy(m);
        for (const t of it.toppings) t.born = -10;
        state.items[dish] = it;
      });
      hopStart = clock;
      toast(named ? `Here is ${m.name}!` : 'Here it is!');
    });
    const del = document.createElement('button');
    del.className = 'menuDel';
    del.textContent = '✕';
    del.setAttribute('aria-label', 'Take off the menu');
    let armed = 0;
    del.addEventListener('click', () => {
      // Two taps to remove, so it doesn't happen by accident.
      if (!armed) {
        del.classList.add('armed');
        del.textContent = 'Remove?';
        armed = setTimeout(() => {
          armed = 0;
          del.classList.remove('armed');
          del.textContent = '✕';
        }, 3000);
        return;
      }
      clearTimeout(armed);
      const i = state.menu.indexOf(m);
      if (i >= 0) state.menu.splice(i, 1);
      save();
      refreshControls();
      renderMenu();
    });
    card.append(open, del);
    requestAnimationFrame(() => drawMini(cv, m));
    return card;
  }

  function saveToMenu() {
    const it = item();
    const c = copy(it);
    for (const t of c.toppings) delete t.born;
    const i = it.id ? state.menu.findIndex((m) => m.id === it.id) : -1;
    const named = it.name.trim();
    if (i >= 0) {
      state.menu[i] = c;
      toast(named ? `${named} is updated on the menu!` : 'Updated on the menu!');
    } else {
      if (state.menu.length >= MAX_MENU) {
        toast('The menu is full. Take one off first.');
        return;
      }
      it.id = c.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      state.menu.unshift(c);
      toast(named ? `${named} is on the menu!` : 'It is on the menu!');
    }
    save();
    hopStart = clock;
    bump($('save'));
    const menuTab = document.querySelector('.tab[data-tab="menu"]');
    if (menuTab) bump(menuTab);
    refreshControls();
    if (tab() === 'menu') renderMenu();
    Sound.chime();
  }

  // ---------- start ----------

  function init() {
    buildControls();
    buildForDish();
    $('undo').addEventListener('click', (ev) => {
      bump(ev.currentTarget);
      undo();
    });
    $('newDish').addEventListener('click', (ev) => {
      bump(ev.currentTarget);
      change(() => (state.items[state.dish] = freshItem(state.dish)));
      hopStart = clock;
    });
    $('save').addEventListener('click', saveToMenu);
    $('nameTag').addEventListener('click', () => {
      setTab('name');
      $('nameInput').focus();
    });
    $('randomName').addEventListener('click', (ev) => {
      bump(ev.currentTarget);
      change((it) => (it.name = makeName(it)));
      hopStart = clock;
    });
    $('sound').addEventListener('click', (ev) => {
      bump(ev.currentTarget);
      state.sound = !state.sound;
      if (state.sound) Sound.chime();
      refreshControls();
      save();
    });
    $('clearToppings').addEventListener('click', () => {
      if (item().toppings.length) change((it) => (it.toppings = []));
    });
    document.addEventListener('touchstart', () => {}, { passive: true }); // :active on iPhone

    resize();
    refreshControls();
    if (tab() === 'menu') renderMenu();
    updateUndo();

    const onResize = () => {
      resize();
      refreshControls();
      if (tab() === 'menu') renderMenu();
    };
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(canvas.parentElement);
    else window.addEventListener('resize', onResize);

    requestAnimationFrame((t) => {
      last = t;
      requestAnimationFrame(frame);
    });
  }

  init();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
