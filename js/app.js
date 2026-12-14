/* Tawaf & Sa'i counter: screens, live counting, dua cues, demo, pocket mode, history. */
(function () {
  'use strict';
  const T = window.TSC;
  const { TawafEngine, SaiEngine, TawafSim, SaiSim, DUAS, GENERAL, LIBRARY, Sensors, Feedback } = T;
  const R2D = 180 / Math.PI;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEY = 'tawaf-sai-counter.v1';
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  const DEFAULTS = { voice: true, haptics: true, sound: true, tips: true, translit: true, large: false, debug: false, sens: 'normal', stride: 0.7, pLeg: 12 };
  const SENS = { low: 1.3, normal: 0.9, high: 0.6 };
  const saved = store.get();
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();   // previews block sensors

  const S = {
    screen: 'home', setup: null,
    settings: Object.assign({}, DEFAULTS, saved.settings),
    history: saved.history || [],
    umrah: saved.umrah || null,
    mode: saved.mode || (touch && !framed && Sensors.supported() ? 'auto' : 'demo'),
    pending: saved.live || null,      // an unfinished session from last time
    live: null, last: null, check: null, speed: 30, lastSave: 0
  };

  function save() {
    const o = { settings: S.settings, history: S.history.slice(0, 50), umrah: S.umrah, mode: S.mode };
    const L = S.live;
    if (L && !L.eng.done) o.live = { kind: L.kind, mode: L.mode, practice: L.practice, umrah: L.umrah, start: L.start, cues: L.cues, eng: L.eng.toJSON() };
    else if (!L && S.pending) o.live = S.pending;
    store.set(o);
  }
  function applySettings() {
    const s = S.settings;
    Feedback.voice = s.voice; Feedback.haptics = s.haptics; Feedback.sound = s.sound;
    Sensors.sensitivity = SENS[s.sens] || 0.9;
    document.documentElement.classList.toggle('large', !!s.large);
  }

  /* ---------- small renderers ---------- */
  function dua(d, extra) {
    if (!d) return '';
    const s = S.settings;
    return `<article class="dua">${d.title ? `<h3>${esc(d.title)}</h3>` : ''}` +
      (d.how ? `<p class="how">${esc(d.how)}</p>` : '') +
      (d.ar ? `<p class="ar" lang="ar" dir="rtl">${esc(d.ar)}</p>` : '') +
      (d.tr && s.translit ? `<p class="tr">${esc(d.tr)}</p>` : '') +
      (d.en ? `<p class="en">${esc(d.en)}</p>` : '') +
      (d.src ? `<p class="src">${esc(d.src)}</p>` : '') + (extra || '') + `</article>`;
  }
  function general(i, sai) {
    const g = GENERAL[((i % GENERAL.length) + GENERAL.length) % GENERAL.length];
    const head = sai ? DUAS.freeSai : DUAS.freeTawaf;
    return dua({ title: head.title, how: head.how, ar: g.ar, tr: g.tr, en: g.en, src: g.src },
      `<button class="link" data-act="nextdua">Another suggestion ›</button>`);
  }
  const top = (left, title, right) => `<header class="top">${left || '<span></span>'}<b class="ttl">${title || ''}</b>${right || '<span></span>'}</header>`;
  const back = to => `<button class="ghost" data-act="go" data-to="${to || 'home'}">‹ Back</button>`;
  const kaabaIcon = `<svg viewBox="0 0 32 32" aria-hidden="true" class="ico"><rect x="7" y="8" width="18" height="18" rx="1.5" fill="currentColor"/><rect x="7" y="12" width="18" height="2.6" fill="var(--gold)"/></svg>`;
  const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
  const modeName = { auto: 'Auto', manual: 'Manual', demo: 'Demo' };

  /* ---------- screens ---------- */
  const screens = {
    home() {
      const p = S.pending, u = S.umrah;
      const resume = p ? `<div class="banner"><div><b>Unfinished ${p.kind === 'tawaf' ? 'Tawaf' : 'Sa’i'}</b><span>${p.kind === 'tawaf' ? p.eng.count + ' of 7 rounds' : p.eng.legs + ' of 7 legs'} · ${modeName[p.mode]}</span></div><button class="btn sm" data-act="resume">Resume</button><button class="ghost sm" data-act="discard">Discard</button></div>` : '';
      const uLabel = u ? `Continue: ${{ tawaf: 'Tawaf', after: 'after Tawaf', sai: 'Sa’i', hair: 'hair' }[u.step] || 'Umrah'}` : 'Tawaf → 2 rakʿahs → Zamzam → Sa’i → hair';
      const hist = S.history.slice(0, 4).map(h => `<li><b>${esc(h.label)}</b><span>${esc(new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))} · ${esc(h.detail)}</span></li>`).join('');
      return top(`<span class="brand">${kaabaIcon}Tawaf &amp; Sa’i</span>`, '', `<button class="ghost" data-act="go" data-to="settings">Settings</button>`) +
        `<main class="pad"><h1>Assalamu alaikum</h1><p class="mute">What are you performing?</p>${resume}
        <button class="tile dark" data-act="umrah"><b>Umrah, guided</b><span>${esc(uLabel)}</span></button>
        <button class="tile" data-act="setup" data-kind="tawaf"><b>Tawaf only</b><span>7 rounds, counted for you, with duas</span></button>
        <button class="tile" data-act="setup" data-kind="sai"><b>Sa’i only</b><span>7 legs, Safa to Marwah, with duas</span></button>
        <div class="two"><button class="tile" data-act="go" data-to="practice"><b>Practice</b><span>Test it at home</span></button>
        <button class="tile" data-act="go" data-to="duas"><b>All duas</b><span>With sources</span></button></div>
        ${hist ? `<h2 class="sec">Recent</h2><ul class="hist">${hist}</ul>` : ''}
        <p class="foot mute">Works offline. Nothing leaves your phone.</p></main>`;
    },

    setup() {
      const st = S.setup, tw = st.kind === 'tawaf', s = S.settings;
      const modes = ['auto', 'manual', 'demo'].map(m => `<button class="chip${S.mode === m ? ' on' : ''}" data-act="mode" data-mode="${m}" aria-pressed="${S.mode === m}">${modeName[m]}</button>`).join('');
      const why = {
        auto: 'Counts by itself from your phone’s motion sensors, in your hand or pocket. Keep the app open; Pocket mode keeps the screen dark.',
        manual: 'You tap +1 each time you finish a round. The duas still appear.',
        demo: 'A simulated pilgrim walks for you, so you can see the counting and duas. Nothing is measured.'
      }[S.mode];
      let body;
      if (tw) {
        body = (st.practice ? `<p class="note">Practice: walk 7 circles around a table or round a room, keeping it on your left. Stop and turn to face it at your start line each round, like the takbir at the Black Stone.</p>` : '') +
          tawafArt() + dua(DUAS.niyyah) + (s.tips && !st.practice ? dua(DUAS.raml) : '') + dua(DUAS.stoneStart);
      } else {
        body = (st.practice ? `<p class="note">Practice: pick two points about ${esc(s.pLeg)} m apart and walk between them. Set the distance below.</p>
          <label class="field">Distance between your two points (m)<input id="pleg" type="number" inputmode="decimal" min="4" max="100" step="1" value="${esc(s.pLeg)}"></label>` : '') +
          saiArt() + (st.practice ? '' : dua(DUAS.safaVerse)) + dua(DUAS.hill) +
          `<p class="note">Do the dhikr on Safa first, then tap Start as you set off towards Marwah.</p>`;
      }
      return top(back(st.umrah ? 'umrahback' : st.practice ? 'practice' : 'home'), tw ? (st.practice ? 'Tawaf practice' : 'Tawaf') : (st.practice ? 'Sa’i practice' : 'Sa’i')) +
        `<main class="pad"><h1>${tw ? 'Begin at the Black Stone' : 'Begin at Safa'}</h1>
        <div class="chips" role="group" aria-label="Counting mode">${modes}</div><p class="mute small">${esc(why)}</p>
        ${body}<div class="spacer"></div></main>
        <div class="dock"><button class="btn big" data-act="start">${tw ? 'Start · Bismillāh, Allāhu akbar' : 'Start walking to Marwah'}</button></div>`;
    },

    live() {
      const L = S.live, tw = L.kind === 'tawaf';
      const title = (L.practice ? 'Practice · ' : '') + (tw ? 'Tawaf' : 'Sa’i');
      const main = tw
        ? `<div class="ringbox"><svg id="ring" viewBox="0 0 240 240" aria-hidden="true"></svg><div class="mid"><b id="cnt">0</b><span>of 7 rounds</span></div></div>
           <div class="where"><div class="trk"><i id="fill"></i></div><div class="marks"><span style="left:0">Black Stone</span><span style="left:40%">Hijr Ismāʿīl</span><span style="left:75%">Yemeni corner</span></div><p class="mute small" id="wherel"></p></div>`
        : `<div class="saibox"><svg id="strk" viewBox="0 0 90 322" aria-hidden="true"></svg><div><b id="cnt" class="bignum">0</b><span class="mute">of 7 legs done</span><div class="leg" id="leg"></div><div class="mute" id="togo"></div></div></div>`;
      return `<section class="live">` + top(`<button class="ghost" data-act="end">End</button>`, `${esc(title)} <span id="clock" class="mute">0:00</span>`, `<span class="pill ${L.mode}">${modeName[L.mode]}</span>`) +
        `<main class="pad">${main}<div id="demo"></div><div id="cue" aria-live="polite"></div><div id="dbg"></div><div class="spacer"></div></main>
        <div class="dock"><div class="ctrls"><button class="btn sq" data-act="minus" aria-label="Minus one">−1</button><button class="btn sq soft" data-act="unsure">Not sure?</button><button class="btn sq" data-act="plus" aria-label="Plus one">+1</button></div>
        <div class="minor"><button class="ghost sm" data-act="pocket">Pocket mode</button>${tw ? `<button class="ghost sm" data-act="resync">At Black Stone now</button>` : `<button class="ghost sm" data-act="newleg">Just turned round</button>`}<button class="ghost sm" data-act="sheet">Duas</button></div>
        </div><div id="toast" role="status"></div></section>`;
    },

    tawafdone() {
      const L = S.last;
      return top('', 'Tawaf complete') + `<main class="pad center">${check()}<h1>Tawaf complete</h1><p class="mute">7 rounds · ${fmtTime(L.secs)}${L.practice ? ' · practice' : ''}</p>
        <p>Alhamdulillāh. ${L.umrah ? 'Next, the steps after Tawaf.' : ''}</p>
        <button class="ghost sm" data-act="reopen">Not finished? Go back to round 7</button></main>
        <div class="dock">${L.umrah ? `<button class="btn big" data-act="go" data-to="after">Steps after Tawaf</button>` : `<button class="btn big" data-act="go" data-to="after">Steps after Tawaf</button><button class="ghost" data-act="go" data-to="home">Home</button>`}</div>`;
    },

    after() {
      const u = S.umrah, ticks = (u && u.ticks) || S.afterTicks || (S.afterTicks = {});
      const items = [S.settings.tips ? ['shoulder', DUAS.shoulder] : null, ['maqam', DUAS.maqam], ['rakah', DUAS.rakah], ['zamzam', DUAS.zamzam], ['stoneAfter', DUAS.stoneAfter]].filter(Boolean);
      const list = items.map(([id, d]) => `<div class="stepc${ticks[id] ? ' ticked' : ''}"><button class="tick" data-act="tick" data-id="${id}" aria-pressed="${!!ticks[id]}" aria-label="Mark ${esc(d.title)} done"></button>${dua(d)}</div>`).join('');
      return top(back('home'), 'After Tawaf') + `<main class="pad"><h1>After Tawaf</h1><p class="mute">Tap the circle when you’ve done each one.</p>${list}<div class="spacer"></div></main>
        <div class="dock">${u ? `<button class="btn big" data-act="tosai">Go to Safa · start Sa’i</button>` : `<button class="btn big" data-act="go" data-to="home">Done</button>`}</div>`;
    },

    saidone() {
      const L = S.last, u = S.umrah;
      return top('', 'Sa’i complete') + `<main class="pad">${check()}<h1 class="center">Sa’i complete</h1><p class="mute center">7 legs · ${fmtTime(L.secs)}${L.practice ? ' · practice' : ''}</p>
        ${dua(DUAS.saiEnd)}${L.practice ? '' : dua(DUAS.hair)}<button class="ghost sm" data-act="reopen">Not finished? Go back to leg 7</button><div class="spacer"></div></main>
        <div class="dock">${u ? `<button class="btn big" data-act="umrahdone">My hair is done · finish Umrah</button>` : `<button class="btn big" data-act="go" data-to="home">Home</button>`}</div>`;
    },

    umrahdone() {
      return top('', 'Umrah') + `<main class="pad center">${check()}<h1>Your Umrah is complete</h1>
        <p class="ar big" lang="ar" dir="rtl">تَقَبَّلَ اللهُ مِنَّا وَمِنْكُمْ</p><p class="mute">May Allah accept it from us and from you.</p></main>
        <div class="dock"><button class="btn big" data-act="go" data-to="home">Home</button></div>`;
    },

    practice() {
      const c = S.check;
      const chk = c ? `<div class="meter3"><div><b id="ckdeg">0°</b><span>turned</span></div><div><b id="ckst">0</b><span>steps</span></div><div><b id="ckhz">–</b><span>readings/s</span></div></div>
        <div class="row"><button class="btn sm" data-act="ckreset">Reset</button><button class="ghost sm" data-act="ckstop">Stop</button></div>`
        : `<button class="btn" data-act="ckstart">Start sensor check</button>`;
      return top(back('home'), 'Practice') + `<main class="pad"><h1>Practice before you travel</h1>
        <section class="card"><h3>1 · Sensor check</h3><p>Turn round once slowly on the spot: it should read about 360°. Then walk 10 steps: it should count about 10. Try it with the phone in your hand and in your pocket.</p>${chk}
        <label class="field">Step sensitivity<select id="sens">${['low', 'normal', 'high'].map(v => `<option value="${v}"${S.settings.sens === v ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label></section>
        <section class="card"><h3>2 · Tawaf practice</h3><p>Walk 7 circles around a table or a room with it on your left.</p><button class="btn" data-act="setup" data-kind="tawaf" data-practice="1">Practise Tawaf</button></section>
        <section class="card"><h3>3 · Sa’i practice</h3><p>Walk back and forth between two points, like a hallway or a garden path.</p><button class="btn" data-act="setup" data-kind="sai" data-practice="1">Practise Sa’i</button></section></main>`;
    },

    duas() {
      const sec = LIBRARY.map(g => `<h2 class="sec">${esc(g.name)}</h2>` + g.ids.map(id => dua(DUAS[id])).join('')).join('');
      const gen = GENERAL.map(g => dua({ ar: g.ar, tr: g.tr, en: g.en, src: g.src })).join('');
      return top(back('home'), 'Duas') + `<main class="pad"><h1>Duas for Tawaf and Sa’i</h1><p class="mute">From the Qur’an and Sunnah, placed where they’re said. You may make any dua in any language.</p>
        ${sec}<h2 class="sec">Suggestions for any time</h2>${gen}</main>`;
    },

    settings() {
      const s = S.settings;
      const tg = (k, label, hint) => `<label class="tog"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" data-set="${k}"${s[k] ? ' checked' : ''}></label>`;
      return top(back('home'), 'Settings') + `<main class="pad"><h1>Settings</h1>
        ${tg('voice', 'Spoken updates', 'For example “Round 3 complete, 4 to go”, best with earbuds')}
        ${tg('haptics', 'Vibration', 'Android, and a light tap on iPhone with iOS 18 or later')}
        ${tg('sound', 'Chime on each count')}
        ${tg('tips', 'Men’s sunnah tips', 'Ramal, iḍṭibāʿ and jogging between the green lights')}
        ${tg('translit', 'Show transliteration')}
        ${tg('large', 'Larger text')}
        ${tg('debug', 'Show sensor details', 'Turned degrees, steps and readings on the live screen')}
        <label class="field">Your average step length (m)<input id="stride" type="number" inputmode="decimal" min="0.4" max="1" step="0.05" value="${esc(s.stride)}"></label>
        <p class="mute small">Used for Sa’i distance until the app learns it from your first leg.</p>
        <button class="ghost" data-act="clearhist">Clear history</button></main>`;
    }
  };

  function check() { return `<svg class="done" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="var(--gold)"/><path d="M30 52l13 13 27-29" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`; }
  function tawafArt() {
    return `<svg class="art" viewBox="0 0 320 150" role="img" aria-label="The Kaaba from above with the Black Stone line to the east">
      <circle cx="78" cy="75" r="62" fill="none" stroke="var(--line)" stroke-width="16"/>
      <path d="M76 50 A16 16 0 1 0 56 70" fill="none" stroke="var(--mute)" stroke-width="2"/>
      <g transform="rotate(45 78 75)"><rect x="62" y="59" width="32" height="32" fill="var(--kaaba)"/><rect x="62" y="67" width="32" height="4" fill="var(--gold)"/></g>
      <circle cx="100.6" cy="75" r="4" fill="var(--gold)"/>
      <line x1="104" y1="75" x2="166" y2="75" stroke="var(--ok)" stroke-width="3" stroke-dasharray="6 5"/>
      <circle cx="140" cy="75" r="8" fill="var(--ink)"/><path d="M140 66 v-16" stroke="var(--ink)" stroke-width="3" marker-end="url(#ar1)"/>
      <defs><marker id="ar1" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink)"/></marker></defs>
      <text x="172" y="62" font-size="13" fill="var(--ok)" font-weight="700">Black Stone line</text>
      <text x="172" y="84" font-size="12" fill="var(--mute)">Start here and walk</text><text x="172" y="100" font-size="12" fill="var(--mute)">with the Kaaba on</text><text x="172" y="116" font-size="12" fill="var(--mute)">your left</text>
    </svg>`;
  }
  function saiArt() {
    return `<svg class="art" viewBox="0 0 320 110" role="img" aria-label="The straight walkway from Safa to Marwah">
      <rect x="40" y="44" width="240" height="22" rx="11" fill="var(--line)"/>
      <circle cx="40" cy="55" r="17" fill="var(--kaaba)"/><circle cx="280" cy="55" r="17" fill="var(--kaaba)"/>
      <text x="40" y="96" font-size="13" text-anchor="middle" font-weight="700" fill="var(--ink)">Safa</text><text x="280" y="96" font-size="13" text-anchor="middle" font-weight="700" fill="var(--ink)">Marwah</text>
      <path d="M62 55 H252" stroke="var(--gold)" stroke-width="3" marker-end="url(#ar2)"/>
      <defs><marker id="ar2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--gold)"/></marker></defs>
      <text x="160" y="32" font-size="12" text-anchor="middle" fill="var(--mute)">Leg 1 · about 394 m</text>
    </svg>`;
  }

  /* ---------- navigation ---------- */
  function go(screen) {
    if (S.screen === 'practice' && screen !== 'practice' && S.check) stopCheck();
    S.screen = screen;
    const app = $('#app');
    app.innerHTML = screens[screen]();
    app.scrollTop = 0; window.scrollTo(0, 0);
    if (screen === 'live') { S.live.cueKey = null; drawLive(true); }
    const f = app.querySelector('h1'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
  }

  /* ---------- live session ---------- */
  function engineFor(kind, practice) {
    if (kind === 'tawaf') return new TawafEngine(practice ? { minSteps: 6, confirmSteps: 2 } : {});
    return new SaiEngine({ legMeters: practice ? +S.settings.pLeg || 12 : 394, stride: +S.settings.stride || 0.7 });
  }

  async function startLive(kind, opts) {
    opts = opts || {};
    Feedback.unlock();
    const mode = opts.mode || S.mode;
    const eng = opts.eng || engineFor(kind, !!opts.practice);
    if (mode === 'auto') {
      const btn = $('[data-act="start"]') || $('[data-act="resume"]');
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = 'Starting sensors…'; }
      try { await Sensors.start(); }
      catch (err) {
        if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label; }
        return dialog(`<h2>Can’t read the motion sensors</h2><p>${esc(err.message)}</p><p>You can watch a demo, or count by tapping +1 yourself.</p>`,
          [['Watch the demo', () => startLive(kind, Object.assign({}, opts, { mode: 'demo' }))], ['Count manually', () => startLive(kind, Object.assign({}, opts, { mode: 'manual' }))], ['Cancel', null]]);
      }
    }
    const L = S.live = {
      kind, mode, eng, practice: !!opts.practice, umrah: !!opts.umrah, start: opts.start || Date.now(),
      cues: opts.cues || {}, suggest: Math.floor(Math.random() * GENERAL.length), sim: null, cueKey: null, paused: false
    };
    S.pending = null;
    eng.onEvent = ev => onCount(ev);
    if (mode === 'auto') {
      Sensors.onYaw = (r, dt) => { if (S.live === L) eng.gyro(r, dt); };
      Sensors.onStep = () => { if (S.live === L) eng.step(); };
      Sensors.onHeading = h => { if (S.live === L) eng.compass(h); };
    }
    if (mode === 'demo') {
      const seed = (Date.now() % 100000) + 1;
      L.sim = kind === 'tawaf' ? new TawafSim({ seed, compass: true, radius: 30, speed: 0.85 })
        : new SaiSim({ seed, legMeters: eng.cfg.legMeters, jogs: !L.practice });
    }
    Feedback.keepAwake(true);
    save();
    go('live');
  }

  function stopLive() {
    if (S.live && S.live.mode === 'auto') Sensors.stop();
    Feedback.keepAwake(false);
    S.live = null;
    setPocket(false);
  }

  function finishLive() {
    const L = S.live, tw = L.kind === 'tawaf';
    S.last = { kind: L.kind, secs: (Date.now() - L.start) / 1000, practice: L.practice, umrah: L.umrah, live: L };
    addHistory(L, true);
    stopLive();
    if (L.umrah && S.umrah) S.umrah.step = tw ? 'after' : 'hair';
    if (L.umrah && S.umrah && tw) S.umrah.ticks = {};
    save();
    go(tw ? 'tawafdone' : 'saidone');
  }

  function addHistory(L, complete) {
    const tw = L.kind === 'tawaf', n = tw ? L.eng.count : L.eng.legs;
    S.history.unshift({
      at: Date.now(),
      label: (L.practice ? 'Practice ' : '') + (tw ? 'Tawaf' : 'Sa’i') + (complete ? '' : ' (stopped)'),
      detail: `${n} of 7 ${tw ? 'rounds' : 'legs'} · ${fmtTime((Date.now() - L.start) / 1000)} · ${modeName[L.mode]}`
    });
  }

  function onCount(ev) {
    const L = S.live; if (!L) return;
    const tw = L.kind === 'tawaf';
    save();
    if (ev.type === 'done') {
      Feedback.chime(3); Feedback.buzz(3);
      Feedback.say(tw ? 'Tawaf complete. Alhamdulillah.' : 'Sa’i complete at Marwah. Alhamdulillah.');
      setTimeout(() => { if (S.live === L && L.eng.done) finishLive(); }, 1800);
      toast(tw ? 'Tawaf complete' : 'Sa’i complete', true);
      return;
    }
    if (ev.src !== 'auto') return;
    const n = ev.count, left = 7 - n;
    L.suggest++;
    Feedback.chime(1); Feedback.buzz(2);
    if (tw) { Feedback.say(`Round ${n} complete. ${left} to go.`); toast(`Round ${n} complete · ${left} to go`, true); }
    else { const to = L.eng.heading; Feedback.say(`Leg ${n} done. Now to ${to}.`); toast(`Leg ${n} done · now to ${to}`, true); }
  }

  let toastTimer = null;
  function toast(msg, undo) {
    const el = $('#toast'); if (!el) return;
    el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="link" data-act="undo">Undo</button>' : ''}`;
    el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 6000);
  }

  /* What to show and say right now. */
  function cueFor(L) {
    const e = L.eng, tips = S.settings.tips;
    if (L.kind === 'tawaf') {
      const c = e.count, p = e.progress;
      if (e.done) return { key: 'done', html: dua(DUAS.finalLine) };
      if (L.mode === 'manual') return { key: 'manual' + c + ':' + L.suggest, html: dua(DUAS.yemeni) + dua(DUAS.stone, `<p class="note">Tap <b>+1</b> each time you reach the Black Stone line.</p>`) + general(L.suggest) };
      if (e.steps < 3 && c === 0) return { key: 'start', html: dua(DUAS.stoneStart) + (tips && !L.practice ? dua(DUAS.raml) : '') };
      if (c === 6 && (e.atFinalLine || p >= 0.9)) return { key: 'final', say: 'Last stretch. Your Tawaf ends at the Black Stone line.', buzz: 1, html: dua(DUAS.finalLine, `<button class="btn" data-act="complete">I’ve reached the line · complete</button>`) + dua(DUAS.yemeni) };
      if (p >= 0.93) return { key: 'stone' + c, say: 'Black Stone ahead. Allahu akbar.', buzz: 1, html: dua(DUAS.stone) };
      if (p >= 0.75) return { key: 'yemeni' + c, say: 'Yemeni corner. Rabbana atina.', buzz: 1, html: dua(DUAS.yemeni) };
      return { key: 'free' + c + ':' + L.suggest, html: (tips && c < 3 && !L.practice ? `<p class="note">Men: brisk short steps (ramal) in this round if the crowd allows.</p>` : '') + general(L.suggest) };
    }
    const p = e.progress, legs = e.legs, to = e.heading;
    if (e.done) return { key: 'done', html: dua(DUAS.saiEnd) };
    const hill = Object.assign({}, DUAS.hill, { title: `On ${to}` });
    if (L.mode === 'manual') return { key: 'manual' + legs + ':' + L.suggest, html: dua(DUAS.green) + dua(hill, `<p class="note">Tap <b>+1</b> each time you reach ${esc(to)}.</p>`) + general(L.suggest, true) };
    if (legs === 6 && p >= 0.85) return { key: 'final', say: 'Last leg. Sa’i ends on Marwah.', buzz: 1, html: dua(DUAS.saiEnd, `<button class="btn" data-act="complete">I’ve reached Marwah · complete</button>`) };
    if (p >= 0.85) return { key: 'hill' + legs, say: `Arriving at ${to}. Face the Kaaba for dua.`, buzz: 1, html: dua(hill) };
    if (p >= 0.15 && p < 0.6) return { key: 'green' + legs, say: tips ? 'Look out for the green lights.' : null, html: dua(DUAS.green) };
    return { key: 'free' + legs + ':' + L.suggest, html: general(L.suggest, true) };
  }

  /* ---------- live drawing ---------- */
  function arc(cx, cy, r, a0, a1) {
    const p = a => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `M${p(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
  }
  function drawRing(count, prog) {
    const svg = $('#ring'); if (!svg) return;
    let h = '';
    for (let i = 0; i < 7; i++) {
      const gap = 0.07, a0 = -Math.PI / 2 + i * 2 * Math.PI / 7 + gap, a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / 7 - gap;
      h += `<path d="${arc(120, 120, 100, a0, a1)}" class="seg${i < count ? ' full' : ''}"/>`;
      if (i === count && prog > 0.01) h += `<path d="${arc(120, 120, 100, a0, a0 + (a1 - a0) * prog)}" class="seg now"/>`;
    }
    svg.innerHTML = h;
  }
  function drawSai(e, truth) {
    const svg = $('#strk'); if (!svg) return;
    const toMarwah = e.legs % 2 === 0, p = e.done ? 1 : e.progress;
    const y = toMarwah ? 272 - p * 224 : 48 + p * 224;
    svg.innerHTML = `<rect x="37" y="48" width="16" height="224" rx="8" class="lane"/>
      <circle cx="45" cy="34" r="14" class="hillc"/><circle cx="45" cy="286" r="14" class="hillc"/>
      <text x="45" y="13" text-anchor="middle" class="lbl">Marwah</text><text x="45" y="316" text-anchor="middle" class="lbl">Safa</text>
      <path d="M45 ${toMarwah ? 272 : 48} V${y.toFixed(1)}" class="walked"/>
      <circle cx="45" cy="${y.toFixed(1)}" r="10" class="me"/>
      <path d="M45 ${(y + (toMarwah ? -18 : 18)).toFixed(1)} l-6 ${toMarwah ? 8 : -8} h12z" class="dir"/>`;
  }

  function drawLive(force) {
    const L = S.live; if (!L || S.screen !== 'live') return;
    const e = L.eng, tw = L.kind === 'tawaf';
    const clock = $('#clock'); if (clock) clock.textContent = fmtTime((Date.now() - L.start) / 1000);
    if (tw) {
      $('#cnt').textContent = e.count;
      const p = L.mode === 'manual' ? 0 : e.progress;
      drawRing(e.count, p);
      $('#fill').style.width = (p * 100).toFixed(1) + '%';
      $('#wherel').textContent = e.done ? 'Complete' : L.mode === 'manual' ? 'Manual: position not tracked' : `Round ${e.count + 1} · about ${Math.round(p * 100)}% of the way round`;
    } else {
      $('#cnt').textContent = e.legs;
      drawSai(e);
      $('#leg').textContent = e.done ? 'Finished on Marwah' : `Leg ${e.legs + 1} → ${e.heading}`;
      $('#togo').textContent = e.done || L.mode === 'manual' ? '' : e.metersToGo < 15 ? `arriving at ${e.heading}` : `about ${e.metersToGo} m to go`;
    }
    const c = cueFor(L);
    if (force || c.key !== L.cueKey) {
      $('#cue').innerHTML = c.html;
      const fireKey = c.key.split(':')[0];
      if (L.cueKey !== null && c.say !== undefined && !L.cues[fireKey]) {
        L.cues[fireKey] = 1;
        if (c.say) Feedback.say(c.say);
        if (c.buzz) Feedback.buzz(c.buzz);
      } else if (c.say !== undefined) L.cues[fireKey] = 1;
      L.cueKey = c.key;
    }
    const pc = $('#pcount'); if (pc) pc.textContent = tw ? e.count : e.legs;
    if (L.sim) {
      if (force || !$('#demot')) renderDemo();
      const t = L.sim.truth, dt = $('#demot');
      if (dt) dt.textContent = `${tw ? 'round' : 'leg'} ${Math.min(7, t.count + 1)}, ${Math.round(t.progress * 100)}%`;
    }
    const dbg = $('#dbg');
    if (dbg) dbg.innerHTML = S.settings.debug ? debugPanel(L) : '';
  }
  function renderDemo() {
    const L = S.live, el = $('#demo'); if (!L || !el) return;
    const sp = [10, 30, 60].map(v => `<button class="chip sm${S.speed === v ? ' on' : ''}" data-act="speed" data-v="${v}" aria-pressed="${S.speed === v}">${v}×</button>`).join('');
    el.innerHTML = `<div class="demo"><span><b>Demo:</b> the simulated pilgrim is really on <b id="demot"></b></span>
      <span class="chips">${sp}<button class="chip sm" data-act="pause">${L.paused ? 'Play' : 'Pause'}</button></span></div>`;
  }
  function debugPanel(L) {
    const e = L.eng, tw = L.kind === 'tawaf';
    const rot = tw ? `turned ${Math.round(e.rot * R2D)}° · sign ${e.pol || '?'} · re-aligned ${e.anchors}× · drift ${(e.bias * R2D * 60).toFixed(1)}°/min` : `steps this leg ${e.legSteps} of ~${Math.round(e.expected)} · turn ${Math.round(Math.abs(T.wrapPi(e.raw - (e.ref == null ? e.raw : e.ref))) * R2D)}°`;
    return `<p class="dbg">${rot} · steps ${e.steps}${L.mode === 'auto' ? ` · ${Sensors.lastHz}/s · ${Sensors.flat ? 'flat' : 'tilted'}${Sensors.heading != null ? ' · compass ' + Math.round(Sensors.heading) + '°' : ''}` : ''}</p>`;
  }

  /* Main loop: advance the demo, redraw, autosave. */
  let lastTick = performance.now();
  function loop() {
    const now = performance.now(), real = Math.min(1, (now - lastTick) / 1000); lastTick = now;
    const L = S.live;
    if (L && L.sim && !L.paused && !L.eng.done) {
      const total = real * S.speed, dt = 0.05;
      for (let t = 0; t < total && S.live === L && !L.eng.done; t += dt) {
        const o = L.sim.tick(dt);
        L.eng.gyro(o.rate, dt);
        for (let i = 0; i < o.steps; i++) L.eng.step();
        if (o.compass != null) L.eng.compass(o.compass);
      }
    }
    if (S.live) drawLive(false);
    if (S.check) drawCheck();
    if (S.live && now - S.lastSave > 3000) { S.lastSave = now; save(); }
  }

  /* ---------- pocket mode ---------- */
  function setPocket(on) {
    let el = $('#pocket');
    if (!on) { if (el) el.remove(); return; }
    const L = S.live; if (!L) return;
    el = document.createElement('div'); el.id = 'pocket';
    el.innerHTML = `<b id="pcount">${L.kind === 'tawaf' ? L.eng.count : L.eng.legs}</b><span>${L.kind === 'tawaf' ? 'rounds' : 'legs'} · still counting</span><button id="unlock">Hold to unlock</button>`;
    document.body.appendChild(el);
    const u = el.querySelector('#unlock'); let tm = null;
    const startHold = ev => { ev.preventDefault(); u.classList.add('hold'); tm = setTimeout(() => setPocket(false), 1200); };
    const endHold = () => { u.classList.remove('hold'); clearTimeout(tm); };
    u.addEventListener('pointerdown', startHold); u.addEventListener('pointerup', endHold); u.addEventListener('pointerleave', endHold); u.addEventListener('pointercancel', endHold);
    el.addEventListener('click', ev => ev.stopPropagation());
  }

  /* ---------- sensor check ---------- */
  async function startCheck() {
    try { await Sensors.start(); }
    catch (err) { return dialog(`<h2>Can’t read the motion sensors</h2><p>${esc(err.message)}</p>`, [['OK', null]]); }
    S.check = { deg: 0, steps: 0 };
    Sensors.onYaw = (r, dt) => { if (S.check) S.check.deg += r * dt * R2D; };
    Sensors.onStep = () => { if (S.check) S.check.steps++; };
    Sensors.onHeading = null;
    go('practice');
  }
  function stopCheck() { if (!S.live) Sensors.stop(); S.check = null; }
  function drawCheck() {
    const d = $('#ckdeg'); if (!d) return;
    d.textContent = Math.round(Math.abs(S.check.deg)) + '°';
    $('#ckst').textContent = S.check.steps; $('#ckhz').textContent = Sensors.lastHz || '–';
  }

  /* ---------- dialogs and sheets ---------- */
  function dialog(html, buttons) {
    const el = $('#dlg');
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}<div class="dlgb">${buttons.map((b, i) => `<button class="${i === 0 ? 'btn' : 'ghost'}" data-dlg="${i}">${esc(b[0])}</button>`).join('')}</div></div>`;
    el.classList.add('show');
    el.onclick = ev => {
      const b = ev.target.closest('[data-dlg]');
      if (!b && ev.target !== el) return;
      el.classList.remove('show'); el.innerHTML = '';
      const f = b && buttons[+b.dataset.dlg][1]; if (f) f();
    };
    const first = el.querySelector('button'); if (first) first.focus();
  }

  /* ---------- actions ---------- */
  const acts = {
    go: d => go(d.to === 'umrahback' ? 'home' : d.to),
    umrah() {
      if (!S.umrah) S.umrah = { step: 'tawaf', ticks: {} };
      save();
      const st = S.umrah.step;
      if (st === 'after') return go('after');
      if (st === 'hair') { S.last = S.last || { secs: 0, practice: false, umrah: true }; return go('saidone'); }
      S.setup = { kind: st === 'sai' ? 'sai' : 'tawaf', umrah: true, practice: false };
      go('setup');
    },
    setup(d) { S.setup = { kind: d.kind, practice: !!d.practice, umrah: false }; go('setup'); },
    mode(d) { S.mode = d.mode; save(); go('setup'); },
    start() {
      const st = S.setup;
      if (st.kind === 'sai' && st.practice) { const v = +($('#pleg') || {}).value; if (v >= 4 && v <= 100) { S.settings.pLeg = v; save(); } }
      startLive(st.kind, { practice: st.practice, umrah: st.umrah });
    },
    plus() { const L = S.live; if (!L) return; L.eng.adjust(1); Feedback.buzz(1); if (!L.eng.done) toast(L.kind === 'tawaf' ? `Count set to ${L.eng.count}` : `Leg count set to ${L.eng.legs}`); save(); },
    minus() { const L = S.live; if (!L) return; L.eng.adjust(-1); Feedback.buzz(1); toast(L.kind === 'tawaf' ? `Count set to ${L.eng.count}` : `Leg count set to ${L.eng.legs}`); save(); },
    undo() { acts.minus(); },
    unsure() {
      const L = S.live; if (!L) return;
      const n = L.kind === 'tawaf' ? L.eng.count : L.eng.legs, unit = L.kind === 'tawaf' ? 'rounds' : 'legs';
      if (n < 1) return dialog(dua(DUAS.doubt), [['OK', null]]);
      dialog(`<h2>Unsure whether you’ve done ${n} or ${n - 1} ${unit}?</h2>` + dua(DUAS.doubt),
        [[`Go with ${n - 1} (the certain number)`, () => { L.eng.adjust(-1); toast(`Count set to ${n - 1}`); save(); }], [`I’m sure it’s ${n}`, null]]);
    },
    resync() { const L = S.live; if (!L || L.mode === 'manual') return; L.eng.resync(); toast('Lined up: this round starts at the Black Stone now'); },
    newleg() { const L = S.live; if (!L || L.mode === 'manual') return; L.eng.newLeg(); toast('New leg measured from here'); },
    nextdua() { if (S.live) { S.live.suggest++; drawLive(true); } },
    sheet() {
      const L = S.live; if (!L) return;
      const g = LIBRARY.find(x => x.name === (L.kind === 'tawaf' ? 'Tawaf' : 'Sa’i'));
      dialog(`<h2>${L.kind === 'tawaf' ? 'Tawaf' : 'Sa’i'} duas</h2><div class="scrollbox">${g.ids.map(id => dua(DUAS[id])).join('')}</div>`, [['Close', null]]);
    },
    pocket() { setPocket(true); },
    end() {
      const L = S.live; if (!L) return;
      const n = L.kind === 'tawaf' ? `${L.eng.count} of 7 rounds` : `${L.eng.legs} of 7 legs`;
      dialog(`<h2>Stop counting?</h2><p>You’re at ${n}. It will be saved in your history.</p>`, [['Keep counting', null], ['Stop', () => { addHistory(L, false); stopLive(); S.pending = null; save(); go('home'); }]]);
    },
    speed(d) { S.speed = +d.v; renderDemo(); },
    pause() { if (S.live) { S.live.paused = !S.live.paused; renderDemo(); } },
    reopen() {
      const L = S.last && S.last.live; if (!L) return go('home');
      S.history.shift();
      L.eng.adjust(-1);
      if (S.umrah && L.umrah) S.umrah.step = L.kind;
      startLive(L.kind, { mode: L.mode === 'demo' ? 'manual' : L.mode, eng: L.eng, practice: L.practice, umrah: L.umrah, start: L.start, cues: L.cues });
    },
    tick(d) {
      const t = S.umrah ? (S.umrah.ticks = S.umrah.ticks || {}) : (S.afterTicks = S.afterTicks || {});
      t[d.id] = !t[d.id]; save(); go('after');
    },
    tosai() { S.umrah.step = 'sai'; save(); S.setup = { kind: 'sai', umrah: true, practice: false }; go('setup'); },
    umrahdone() {
      S.history.unshift({ at: Date.now(), label: 'Umrah complete', detail: 'Tawaf, Sa’i and hair' });
      S.umrah = null; save(); go('umrahdone');
    },
    resume() {
      const p = S.pending; if (!p) return;
      const eng = p.kind === 'tawaf' ? TawafEngine.from(p.eng) : SaiEngine.from(p.eng);
      startLive(p.kind, { mode: p.mode === 'demo' ? 'manual' : p.mode, eng, practice: p.practice, umrah: p.umrah, start: p.start, cues: p.cues });
    },
    discard() { S.pending = null; save(); go('home'); },
    ckstart() { startCheck(); },
    ckreset() { if (S.check) { S.check.deg = 0; S.check.steps = 0; } },
    ckstop() { stopCheck(); go('practice'); },
    clearhist() { dialog('<h2>Clear your history?</h2>', [['Clear', () => { S.history = []; save(); go('settings'); }], ['Cancel', null]]); }
  };
  acts.complete = function () { const L = S.live; if (!L) return; if (L.kind === 'tawaf') L.eng.complete(); else L.eng.finish(); };

  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const f = acts[b.dataset.act];
    if (f) { ev.preventDefault(); f(b.dataset); }
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.set) { S.settings[t.dataset.set] = t.checked; applySettings(); save(); }
    else if (t.id === 'stride') { const v = +t.value; if (v >= 0.4 && v <= 1) { S.settings.stride = v; save(); } }
    else if (t.id === 'sens') { S.settings.sens = t.value; applySettings(); save(); }
    else if (t.id === 'pleg') { const v = +t.value; if (v >= 4 && v <= 100) { S.settings.pLeg = v; save(); } }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.live) Feedback.keepAwake(true);
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('pagehide', save);

  window.TSC.app = S;   // handle for debugging and tests
  applySettings();
  go('home');
  setInterval(loop, 100);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* not allowed here */ }
  }
})();
