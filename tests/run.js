// Engine tests against simulated pilgrims. Run: osascript -l JavaScript tests/run.js
function read(p) { return $.NSString.stringWithContentsOfFileEncodingError(p, $.NSUTF8StringEncoding, null).js; }
function run(argv) {
  const root = $.NSFileManager.defaultManager.currentDirectoryPath.js;
  (0, eval)(read(root + '/js/engine.js'));
  (0, eval)(read(root + '/js/sim.js'));
  const { TawafEngine, SaiEngine, TawafSim, SaiSim } = globalThis.TSC;
  const out = [];
  let fails = 0;
  const fmt = n => (n >= 0 ? '+' : '') + n.toFixed(0);

  function tawafTrial(seed, opts, cfg) {
    const sim = new TawafSim(Object.assign({ seed }, opts)), eng = new TawafEngine(cfg);
    const errs = [];
    eng.onEvent = () => { const tr = sim.theta / (2 * Math.PI); errs.push((tr - eng.count) * 360); };
    const dt = 0.05;
    for (let t = 0; t < 4 * 3600 && !(sim.done && sim.act === null && sim.queue.length === 0); t += dt) {
      const o = sim.tick(dt); eng.gyro(o.rate, dt);
      for (let i = 0; i < o.steps; i++) eng.step();
      if (o.compass != null) eng.compass(o.compass);
      if (eng.atFinalLine && eng.walking) eng.finalSeen = true;
    }
    let tapped = 0;
    if (eng.count === 6 && eng.finalSeen) { eng.complete(); tapped = 1; }
    return { count: eng.count, errs, mins: sim.t / 60, tapped, anchors: eng.anchors };
  }

  function sai(seed, opts, cfg) {
    const sim = new SaiSim(Object.assign({ seed }, opts)), eng = new SaiEngine(cfg);
    const errs = [];
    eng.onEvent = () => errs.push(sim.leg - eng.legs);
    const dt = 0.05;
    for (let t = 0; t < 4 * 3600 && !(sim.done && sim.act === null && sim.queue.length === 0); t += dt) {
      const o = sim.tick(dt); eng.gyro(o.rate, dt);
      for (let i = 0; i < o.steps; i++) eng.step();
    }
    return { legs: eng.legs, errs, mins: sim.t / 60 };
  }

  function suite(name, n, fn, want, soft) {
    let ok = 0, all = [], worst = 0, bad = [], taps = 0, anchors = 0;
    for (let s = 1; s <= n; s++) {
      const r = fn(s);
      const got = r.count != null ? r.count : r.legs; taps += r.tapped || 0; anchors += r.anchors || 0;
      if (got === want) ok++; else bad.push(`seed ${s}: ${got}`);
      for (const e of r.errs) { all.push(e); if (Math.abs(e) > Math.abs(worst)) worst = e; }
    }
    if (ok !== n && !soft) fails++;
    const mean = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;
    out.push(`${ok === n ? 'PASS' : soft ? 'INFO' : 'FAIL'}  ${name}: ${ok}/${n} correct` +
      (name.startsWith('Tawaf') ? `; count fired ${fmt(mean)}° past the line on average, worst ${fmt(worst)}°; last round needed the Complete tap in ${taps}` : '') +
      (bad.length ? `  [${bad.slice(0, 5).join(', ')}]` : ''));
  }

  suite('Tawaf, phone in pocket (gyro only)', 40, s => tawafTrial(s, { flip: s % 2 === 0 }), 7);
  suite('Tawaf, phone held flat (gyro + compass)', 40, s => tawafTrial(s, { flip: s % 3 === 0, compass: true }), 7);
  suite('Tawaf, roof (radius 110 m, slow)', 10, s => tawafTrial(s, { radius: 110, speed: 0.8 }), 7);
  suite('Tawaf, close to the Kaaba (radius 12 m)', 10, s => tawafTrial(s, { radius: 12, speed: 0.5 }), 7);
  suite('Tawaf, heavy sway and drift (±3°/min)', 20, s => tawafTrial(s, { swayAmp: 1.8, biasDps: 3 }), 7);
  suite('Tawaf, never stopping to face the Black Stone (no re-alignment)', 40, s => tawafTrial(s, { face: false }), 7, true);
  suite('Tawaf practice, circles round a table (radius 1.5 m)', 20, s => tawafTrial(s, { radius: 1.5, speed: 0.6 }, { minSteps: 6 }), 7);

  suite("Sa'i, normal", 40, s => sai(s, { flip: s % 2 === 0 }), 7);
  suite("Sa'i, short stride / slow crowd", 20, s => sai(s, { speed: 0.6 }), 7);
  suite("Sa'i, wheel of sway", 20, s => sai(s, { swayAmp: 1.8 }), 7);
  suite("Sa'i practice, 12 m hallway", 20, s => sai(s, { legMeters: 12, jogs: false }, { legMeters: 12 }), 7);

  // Turning on the spot must never count.
  {
    const e = new TawafEngine();
    for (let i = 0; i < 5; i++) e.step();
    for (let t = 0; t < 20; t += 0.05) e.gyro(2 * Math.PI * 3 / 20, 0.05);  // three full spins, no walking
    const ok = e.count === 0; if (!ok) fails++;
    out.push(`${ok ? 'PASS' : 'FAIL'}  Spinning on the spot 3 times without walking: count = ${e.count}`);
  }
  // Manual corrections keep progress.
  {
    const e = new TawafEngine(); const sim = new TawafSim({ seed: 3, radius: 20 });
    let t = 0; while (e.count < 2) { const o = sim.tick(0.05); e.gyro(o.rate, 0.05); for (let i = 0; i < o.steps; i++) e.step(); t += 0.05; }
    for (let k = 0; k < 600; k++) { const o = sim.tick(0.05); e.gyro(o.rate, 0.05); for (let i = 0; i < o.steps; i++) e.step(); }
    const p = e.progress; e.adjust(-1); const ok = e.count === 1 && Math.abs(e.progress - p) < 1e-9; if (!ok) fails++;
    out.push(`${ok ? 'PASS' : 'FAIL'}  Undo keeps your place in the round (count 2 → ${e.count}, progress ${(p * 100).toFixed(0)}% → ${(e.progress * 100).toFixed(0)}%)`);
  }
  // Serialisation round trip.
  {
    const e = new SaiEngine(); for (let i = 0; i < 50; i++) e.step(); e.adjust(1);
    const c = SaiEngine.from(JSON.parse(JSON.stringify(e)));
    const ok = c.legs === 1 && c.steps === 50 && typeof c.step === 'function'; if (!ok) fails++;
    out.push(`${ok ? 'PASS' : 'FAIL'}  Saved session restores`);
  }
  out.push(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
  return out.join('\n');
}
