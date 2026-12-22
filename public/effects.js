// Lab effects: synthesised chiptune cues for every action and a pixel sprinkle
// under each correct tile, like the sister games. They watch the page instead
// of the game code, so scoring and multiplayer logic stay untouched.
(() => {
  const KEY = 'chemical-bingo-sound';
  const button = document.getElementById('soundToggle');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let ctx = null;
  let out = null;
  let enabled = true;
  let lastTap = 0;
  try {
    enabled = localStorage.getItem(KEY) !== 'off';
  } catch {
    // Storage can be blocked; sound simply stays on for this visit.
  }

  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function unlock() {
    if (!enabled) return;
    if (ctx?.state === 'closed') ctx = null;
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      ctx = new Context();
      out = ctx.createGain();
      out.gain.value = 0.2;
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function note(midi, at, dur, { type = 'square', level = 0.3, slide = 0 } = {}) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz(midi), t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(hz(midi + slide), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  let hiss = null;
  // Filtered white noise: gas hisses, whooshes, crackles and Geiger clicks.
  function noise(at, dur, { level = 0.1, type = 'highpass', freq = 2000, to = 0 } = {}) {
    if (!hiss) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = hiss;
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + Math.min(0.02, dur / 3));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(filter).connect(gain).connect(out);
    source.start(t);
    source.stop(t + dur + 0.05);
  }

  // A bubble is a short sine that glides upwards; a clink is a bright glass tap.
  const bubble = (midi, at, level = 0.35) => note(midi, at, 0.09, { type: 'sine', level, slide: 7 });
  const clink = (midi, at = 0, level = 0.12) => note(midi, at, 0.06, { type: 'triangle', level });

  const cues = {
    tap: () => clink(88, 0, 0.1),
    tile: () => clink(91, 0, 0.09),
    clue: () => bubble(72, 0, 0.18),
    correct: () => {
      [0, 0.06, 0.12].forEach((at, i) => bubble(76 + i * 3, at));
      note(84, 0.16, 0.22, { type: 'triangle', level: 0.25 });
    },
    wrong: () => {
      note(45, 0, 0.18, { level: 0.16, slide: -3 });
      note(44, 0.16, 0.22, { level: 0.14, slide: -3 });
    },
    row: () => [72, 76, 79, 84].forEach((m, i) => note(m, i * 0.07, 0.14, { level: 0.18 })),
    bingo: () => {
      [60, 64, 67, 72, 76, 79].forEach((m, i) => note(m, i * 0.08, 0.25, { level: 0.2 }));
      note(84, 0.5, 0.6, { type: 'triangle', level: 0.3 });
      [0.55, 0.65, 0.75, 0.85].forEach((at, i) => bubble(80 + i * 2, at, 0.2));
    },
    alarm: () => [0, 0.14].forEach((at) => note(81, at, 0.08, { level: 0.12 })),
    finish: () => [67, 72, 76, 72, 79, 84].forEach((m, i) => note(m, i * 0.12, i === 5 ? 0.7 : 0.2, { type: 'triangle', level: 0.3 })),
    // Pouring the next sample: a quick upward glug.
    next: () => [0, 0.05, 0.1].forEach((at, i) => bubble(64 + i * 5, at, 0.22)),
    // Emptying the flasks: a falling glug.
    reset: () => [0, 0.07, 0.14].forEach((at, i) => note(72 - i * 5, at, 0.1, { type: 'sine', level: 0.25, slide: -4 })),
    start: () => {
      [60, 67, 72].forEach((m, i) => note(m, i * 0.08, 0.12, { level: 0.18 }));
      bubble(84, 0.26, 0.2);
    },
    leave: () => [72, 67, 60].forEach((m, i) => note(m, i * 0.08, 0.12, { type: 'triangle', level: 0.2 })),
    copy: () => [0, 0.08].forEach((at) => clink(93, at, 0.12)),
    open: () => note(67, 0, 0.12, { type: 'sine', level: 0.22, slide: 5 }),
    close: () => note(72, 0, 0.12, { type: 'sine', level: 0.22, slide: -5 }),
    // A Bunsen flame lighting up or going out.
    themeOn: () => note(55, 0, 0.16, { type: 'triangle', level: 0.2, slide: -5 }),
    themeOff: () => note(62, 0, 0.16, { type: 'triangle', level: 0.2, slide: 7 }),
    language: () => [0, 0.06].forEach((at, i) => clink(84 + i * 4, at, 0.11)),
    join: () => [0, 0.07].forEach((at, i) => bubble(79 + i * 5, at, 0.2)),
    taken: () => note(64, 0, 0.18, { type: 'triangle', level: 0.18, slide: -6 }),
    // Element signatures, layered just after the correct cue.
    metal: () => [96, 100, 103, 108, 103, 108].forEach((m, i) => note(m, 0.2 + i * 0.07, 0.12, { type: 'triangle', level: 0.1 })),
    float: () => note(70, 0.18, 0.4, { type: 'sine', level: 0.2, slide: 19 }),
    floatH: () => {
      noise(0.18, 0.05, { level: 0.25, type: 'bandpass', freq: 1800 });
      bubble(86, 0.22, 0.2);
    },
    neon: () => {
      note(31, 0.15, 0.9, { type: 'sawtooth', level: 0.07 });
      [0.3, 0.45, 0.7].forEach((at) => noise(at, 0.03, { level: 0.08, freq: 4000 }));
    },
    cloud: () => noise(0.15, 1.1, { level: 0.09, type: 'bandpass', freq: 3000, to: 900 }),
    radioactive: () => {
      for (let i = 0; i < 16; i += 1) noise(0.15 + Math.random() * 1.1, 0.006, { level: 0.35, freq: 3000 });
    },
    flame: () => {
      noise(0.1, 0.35, { level: 0.12, type: 'bandpass', freq: 400, to: 2500 });
      for (let i = 0; i < 8; i += 1) noise(0.5 + Math.random() * 0.5, 0.02, { level: 0.14, freq: 2500 });
    },
    drip: () => [0.25, 0.45, 0.6].forEach((at, i) => note(88 - i * 3, at, 0.08, { type: 'sine', level: 0.2, slide: 9 })),
    sparks: () => {
      for (let i = 0; i < 18; i += 1) noise(0.12 + Math.random() * 0.7, 0.012, { level: 0.16, freq: 5000 });
    },
  };

  function play(cue) {
    if (!enabled || !ctx || ctx.state === 'closed') return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    cues[cue]();
  }

  // Signature effects for famous elements; everything else gets a sprinkle in its block colour.
  const RADIOACTIVE = 'Tc Pm Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og';
  const SIGNATURES = {
    metal: { Au: ['#ffd54a', '#fff3b0', '#c9971c'], Ag: ['#e8eef5', '#ffffff', '#9aa6b4'], Pt: ['#dfe4ea', '#ffffff', '#a9b3bf'],
      Pd: ['#d9dde3', '#ffffff', '#a3abb6'], C: ['#e9fbff', '#ffffff', '#9fe7ff'] },
    float: { H: ['#bfe3ff', '#ffffff'], He: ['#ffc7a8', '#ffe7d6'] },
    neon: { Ne: ['#ff5a36'], Ar: ['#c08bff'], Kr: ['#e9e3ff'], Xe: ['#7fb2ff'], P: ['#c8ff9e'] },
    cloud: { Cl: ['#9be35a'], F: ['#f4f19a'], Br: ['#b5462c'], I: ['#8f4bd6'], N: ['#e6f3ff'], O: ['#9fd2ff'] },
    flame: { Li: ['#ff2a4d'], Na: ['#ffc81a'], K: ['#c89bff'], Rb: ['#d6336c'], Cs: ['#6c7dff'], Ca: ['#ff7a2a'],
      Sr: ['#ff2a2a'], Ba: ['#8dff4a'], Cu: ['#2ad6a8'], B: ['#5aff7a'] },
    drip: { Hg: ['#cfd6de', '#ffffff'], Ga: ['#bcc6d2', '#ffffff'] },
    sparks: { Fe: ['#ffae3a', '#fff1c4'], Mg: ['#ffffff', '#e9f3ff'], Ti: ['#fff0c2', '#ffffff'], Al: ['#ffe9c0', '#ffffff'] },
  };
  for (const symbol of RADIOACTIVE.split(' ')) (SIGNATURES.radioactive ||= {})[symbol] = ['#7dff5a', '#d8ffb0'];

  function signature(symbol) {
    for (const [kind, table] of Object.entries(SIGNATURES)) if (table[symbol]) return { kind, colours: table[symbol] };
    return null;
  }

  let layer = null;
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function piece(x, y, w, h, css = '') {
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'sprinkle';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
    }
    const bit = document.createElement('i');
    bit.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}`;
    layer.append(bit);
    return bit;
  }

  function fly(bit, frames, duration, { delay = 0, easing = 'steps(14)' } = {}) {
    bit.animate(frames, { duration, delay, easing, fill: 'both' }).finished.then(() => bit.remove(), () => bit.remove());
  }

  // A box over the tile, for glows, flashes and the shine sweep.
  const cover = (box, css) => piece(box.left, box.top, box.width, box.height, `box-shadow:none;${css}`);

  const effects = {
    sprinkle(box, [colour]) {
      for (let i = 0; i < 16; i += 1) {
        const size = [4, 4, 6, 8][i % 4];
        const dx = rand(-0.7, 0.7) * box.width;
        const rise = box.height * rand(0.6, 1.5);
        const bit = piece(box.left + box.width * rand(0.1, 0.9), box.bottom - size / 2, size, size,
          `background:${i % 3 ? colour : `color-mix(in srgb, ${colour} 45%, white)`}`);
        fly(bit, [
          { transform: 'translate(0, 0)', opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${-rise}px)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px, ${-rise * 0.35}px)`, opacity: 0 },
        ], rand(650, 1000), { delay: rand(0, 90) });
      }
    },
    // Gold and silver: twinkling four-point stars and a shine across the tile.
    metal(box, colours) {
      const shine = cover(box, 'overflow:hidden;background:none');
      const band = document.createElement('b');
      band.className = 'shine';
      shine.append(band);
      fly(shine, [{ opacity: 1 }, { opacity: 1 }], 700, { easing: 'linear' });
      band.animate([{ transform: 'translateX(-140%) skewX(-20deg)' }, { transform: 'translateX(260%) skewX(-20deg)' }],
        { duration: 600, easing: 'steps(10)', fill: 'both' });
      for (let i = 0; i < 12; i += 1) {
        const size = pick([8, 10, 12, 14]);
        const star = piece(box.left + rand(-0.15, 1.05) * box.width, box.top + rand(-0.2, 1.1) * box.height, size, size,
          `background:${colours[i % colours.length]};clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);box-shadow:none`);
        fly(star, [
          { transform: 'scale(0) rotate(0deg)', opacity: 1 },
          { transform: 'scale(1.2) rotate(45deg)', opacity: 1, offset: 0.4 },
          { transform: 'scale(0) rotate(90deg) translateY(-10px)', opacity: 0 },
        ], rand(600, 900), { delay: rand(0, 700), easing: 'steps(8)' });
      }
    },
    // Hydrogen and helium: lighter than air, the bubbles drift off the top of the screen.
    float(box, colours) {
      for (let i = 0; i < 10; i += 1) {
        const size = pick([8, 10, 14, 18]);
        const bubble = piece(box.left + rand(0.05, 0.9) * box.width, box.bottom - size, size, size,
          `border:2px solid ${colours[i % 2]};background:color-mix(in srgb, ${colours[0]} 25%, transparent);border-radius:50%;box-shadow:none`);
        const rise = rand(1.3, 2.2) * box.bottom;
        const sway = rand(10, 26);
        fly(bubble, [
          { transform: 'translate(0, 0)', opacity: 0.9 },
          { transform: `translate(${sway}px, ${-rise * 0.25}px)`, opacity: 1, offset: 0.25 },
          { transform: `translate(${-sway}px, ${-rise * 0.5}px)`, offset: 0.5 },
          { transform: `translate(${sway}px, ${-rise * 0.75}px)`, offset: 0.75 },
          { transform: `translate(0, ${-rise}px)`, opacity: 0.6 },
        ], rand(1600, 2600), { delay: rand(0, 400), easing: 'steps(36)' });
      }
    },
    // Noble gases and phosphorus: the tile lights up like a flickering sign.
    neon(box, [colour]) {
      const glow = cover(box, `border:3px solid ${colour};box-shadow:0 0 14px 4px ${colour}, inset 0 0 14px ${colour};background:color-mix(in srgb, ${colour} 18%, transparent)`);
      fly(glow, [0, 1, 0.15, 1, 0.3, 1, 1, 0].map((opacity) => ({ opacity, easing: 'steps(1)' })), 1500, { easing: 'linear' });
      for (let i = 0; i < 8; i += 1) {
        const ion = piece(box.left + rand(0, 1) * box.width, box.top + rand(0, 1) * box.height, 3, 3, `background:${colour};box-shadow:0 0 6px ${colour}`);
        fly(ion, [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${rand(-30, 30)}px, ${rand(-30, 30)}px)`, opacity: 0 }],
          rand(500, 900), { delay: rand(200, 900) });
      }
    },
    // Coloured gases spill out of the tile; chlorine and bromine are heavy and sink.
    cloud(box, [colour], symbol) {
      const sink = symbol === 'Cl' || symbol === 'Br' || symbol === 'N';
      for (let i = 0; i < 14; i += 1) {
        const size = pick([18, 24, 30, 36]);
        const puff = piece(box.left + rand(0, 0.85) * box.width, box.top + rand(0.3, 0.9) * box.height, size, size,
          `background:color-mix(in srgb, ${colour} 70%, transparent);box-shadow:0 0 0 3px color-mix(in srgb, ${colour} 30%, transparent)`);
        const dx = rand(-1, 1) * box.width * 0.9;
        const dy = sink ? rand(10, 40) : rand(-60, -20);
        fly(puff, [
          { transform: 'translate(0, 0) scale(0.5)', opacity: 0.9 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(1.2)`, opacity: 0.7, offset: 0.4 },
          { transform: `translate(${dx}px, ${dy}px) scale(1.8)`, opacity: 0 },
        ], rand(1500, 2200), { delay: rand(0, 300), easing: 'steps(18)' });
      }
    },
    // Uranium and friends: a green pulse and rays leaving at random times, like decays.
    radioactive(box, colours) {
      const glow = cover(box, `border:3px solid ${colours[0]};box-shadow:0 0 18px 6px ${colours[0]};background:color-mix(in srgb, ${colours[0]} 22%, transparent)`);
      fly(glow, [0, 1, 0.3, 1, 0.3, 1, 0].map((opacity) => ({ opacity })), 1400, { easing: 'ease-in-out' });
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      for (let i = 0; i < 14; i += 1) {
        const angle = rand(0, 360);
        const ray = piece(cx, cy, 10, 3, `background:${colours[i % 2]};box-shadow:0 0 6px ${colours[0]};transform-origin:0 50%`);
        const reach = rand(70, 150);
        fly(ray, [
          { transform: `rotate(${angle}deg) translateX(0)`, opacity: 1 },
          { transform: `rotate(${angle}deg) translateX(${reach}px)`, opacity: 0 },
        ], rand(350, 550), { delay: rand(0, 1100), easing: 'steps(8)' });
      }
    },
    // Flame-test metals: a firework in the colour they give a Bunsen flame.
    flame(box, [colour]) {
      const flash = cover(box, `background:radial-gradient(${colour}, transparent 70%);box-shadow:none`);
      fly(flash, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], 600);
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height * 0.35;
      for (let i = 0; i < 26; i += 1) {
        const angle = (i / 26) * Math.PI * 2 + rand(-0.1, 0.1);
        const radius = rand(50, 95);
        const size = pick([4, 5, 6]);
        const spark = piece(cx, cy, size, size, `background:${i % 4 ? colour : 'white'};box-shadow:0 0 6px ${colour}`);
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        fly(spark, [
          { transform: 'translate(0, 0)', opacity: 1 },
          { transform: `translate(${x}px, ${y}px)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${x * 1.15}px, ${y + 45}px)`, opacity: 0 },
        ], rand(900, 1200), { delay: 120, easing: 'steps(16)' });
      }
    },
    // Mercury and gallium: liquid metal beads that fall and bounce.
    drip(box, colours) {
      for (let i = 0; i < 7; i += 1) {
        const size = pick([6, 8, 10]);
        const bead = piece(box.left + rand(0.15, 0.85) * box.width, box.bottom - size, size, size,
          `background:radial-gradient(circle at 30% 30%, ${colours[1]}, ${colours[0]} 60%, #6f7884);border-radius:50%;box-shadow:none`);
        const fall = rand(50, 110);
        fly(bead, [
          { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
          { transform: `translate(0, ${fall}px) scale(0.85, 1.2)`, opacity: 1, offset: 0.55, easing: 'ease-out' },
          { transform: `translate(${rand(-6, 6)}px, ${fall - 14}px) scale(1.2, 0.8)`, opacity: 1, offset: 0.75 },
          { transform: `translate(${rand(-10, 10)}px, ${fall}px) scale(1.3, 0.6)`, opacity: 0 },
        ], rand(900, 1300), { delay: rand(0, 500), easing: 'ease-in' });
      }
    },
    // Iron, magnesium, titanium, aluminium: a sparkler; magnesium also flashes white.
    sparks(box, colours, symbol) {
      if (symbol === 'Mg') fly(cover(box, 'background:white;box-shadow:0 0 30px 12px white'), [{ opacity: 1 }, { opacity: 0 }], 450, { easing: 'ease-out' });
      const cx = box.left + box.width / 2;
      for (let i = 0; i < 24; i += 1) {
        const angle = rand(-150, -30) * (Math.PI / 180);
        const speed = rand(50, 120);
        const streak = piece(cx + rand(-0.3, 0.3) * box.width, box.bottom - 4, 2, 7,
          `background:${colours[i % 2]};box-shadow:0 0 0 1px rgb(0 0 0 / 0.3), 0 0 5px ${colours[0]}`);
        const x = Math.cos(angle) * speed;
        const y = Math.sin(angle) * speed;
        const tilt = (Math.atan2(y, x) * 180) / Math.PI + 90;
        fly(streak, [
          { transform: `translate(0, 0) rotate(${tilt}deg)`, opacity: 1 },
          { transform: `translate(${x}px, ${y}px) rotate(${tilt}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${x * 1.2}px, ${y + 40}px) rotate(${tilt + 40}deg)`, opacity: 0 },
        ], rand(500, 800), { delay: rand(0, 350), easing: 'steps(10)' });
      }
    },
  };

  // Returns the signature kind, so the matching sound can play even when motion is reduced.
  function celebrate(tile) {
    const symbol = tile.querySelector('.element-symbol')?.textContent.trim() || '';
    const special = signature(symbol);
    if (!calm.matches && tile.animate) {
      const box = tile.getBoundingClientRect();
      if (special) effects[special.kind](box, special.colours, symbol);
      else effects.sprinkle(box, [getComputedStyle(tile).getPropertyValue('--block').trim() || 'var(--accent)']);
    }
    return special?.kind || '';
  }

  function render() {
    if (!button) return;
    button.setAttribute('aria-pressed', String(enabled));
  }

  // iOS only starts audio from a gesture, and may suspend it after calls or an app switch.
  for (const type of ['pointerdown', 'keydown', 'touchend']) {
    document.addEventListener(type, (event) => {
      unlock();
      if (event.target.closest?.('.element')) lastTap = Date.now();
    }, { capture: true, passive: true });
  }

  button?.addEventListener('click', () => {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? 'on' : 'off');
    } catch {
      // Ignore blocked storage.
    }
    render();
    if (enabled) {
      unlock();
      play('clue');
    }
  });
  render();

  // One cue per control; keyboard activation also fires click.
  const byId = {
    nextElement: 'next', resetGame: 'reset', playAgain: 'reset', startRoom: 'start', createRoom: 'start',
    joinRoom: 'start', copyInvite: 'copy', leaveRoom: 'leave', resultsHome: 'leave',
  };
  document.addEventListener('click', (event) => {
    const target = event.target.closest?.('button, a[href]');
    if (!target || target === button) return;
    if (target.classList.contains('element')) {
      lastTap = Date.now();
      return play('tile');
    }
    if (target.id === 'themeToggle') {
      // theme.js flips aria-pressed in its own handler, which may run after this one.
      return setTimeout(() => play(target.getAttribute('aria-pressed') === 'true' ? 'themeOn' : 'themeOff'));
    }
    if (target.id === 'chooseMultiplayer') {
      return setTimeout(() => play(target.getAttribute('aria-expanded') === 'true' ? 'open' : 'close'));
    }
    if (target.matches('a.mode, .home-link')) return play('start');
    play(byId[target.id] || 'tap');
  });
  document.getElementById('languageSelect')?.addEventListener('change', () => play('language'));

  const watch = (target, options, callback) => target && new MutationObserver(callback).observe(target, options);
  const mine = () => Date.now() - lastTap < 2500;
  const gained = (record, name) => record.target.classList.contains(name) && !new RegExp(`\\b${name}\\b`).test(record.oldValue || '');

  // Tile results: only for the tile this player just pressed, never for re-renders.
  watch(document.getElementById('bingoGrid'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }, (records) => {
    let cue = '';
    let flavour = '';
    for (const record of records) {
      const target = record.target;
      if ((gained(record, 'completed') || gained(record, 'completed-column')) && mine()) cue = 'row';
      if (!target.classList.contains('element')) continue;
      if (gained(record, 'taken') && target.closest('tr.active')) cue ||= 'taken';
      if (!mine()) continue;
      if (gained(record, 'clicked')) {
        const kind = celebrate(target);
        flavour = kind === 'float' && target.querySelector('.element-symbol')?.textContent.trim() === 'H' ? 'floatH' : kind;
        if (cue !== 'row') cue = 'correct';
      } else if (gained(record, 'wrong')) cue ||= 'wrong';
    }
    // The bingo fanfare covers a completed row when both land together.
    if (cue && !(cue === 'row' && !document.getElementById('celebration')?.hidden)) play(cue);
    if (flavour) play(flavour);
  });

  // Long names such as Protoattinio shrink until they fit the clue box on one line.
  const clue = document.getElementById('currentElement');
  function fit() {
    if (!clue) return;
    clue.style.fontSize = '';
    const room = clue.clientWidth;
    const needed = clue.scrollWidth;
    if (room && needed > room) {
      clue.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(clue).fontSize) * (room / needed) * 0.97)}px`;
    }
  }
  fit();
  if (clue) {
    new ResizeObserver(fit).observe(clue.parentElement);
    document.fonts?.ready.then(fit);
  }
  let lastClue = '';
  watch(clue, { childList: true, characterData: true, subtree: true }, () => {
    fit();
    const text = clue.textContent.trim();
    if (text && text !== lastClue) {
      lastClue = text;
      setTimeout(() => play('clue'), 250);
    }
  });

  const onShown = (id, cue) => watch(document.getElementById(id), { attributes: true, attributeFilter: ['hidden'] }, () => {
    if (!document.getElementById(id).hidden) play(cue);
  });
  onShown('celebration', 'bingo');
  onShown('resultsPanel', 'finish');

  // Another player walking into the lab.
  const players = document.getElementById('playerList');
  let seen = players?.children.length || 0;
  watch(players, { childList: true }, () => {
    const count = players.children.length;
    if (seen && count > seen) play('join');
    seen = count;
  });

  const timer = document.getElementById('timerPanel');
  watch(timer, { attributes: true, attributeFilter: ['class'] }, () => {
    if (timer.classList.contains('time-low') && !timer.dataset.alarmed) {
      timer.dataset.alarmed = '1';
      play('alarm');
    } else if (!timer.classList.contains('time-low')) delete timer.dataset.alarmed;
  });
})();
