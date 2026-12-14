/*
 * Tawaf & Sa'i counting engine. Pure logic: no browser APIs, so it can be
 * unit-tested and later reused unchanged in a native app.
 *
 * Inputs (fed by sensors.js, sim.js or tests):
 *   gyro(yawRate, dt)  rotation rate about the vertical axis in rad/s
 *                      (sign may be either way: Tawaf learns it, Sa'i ignores it)
 *   step()             one detected footstep
 *   compass(deg)       optional absolute heading, clockwise from north
 */
(function (G) {
  'use strict';
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ---------- Tawaf: count full 360° turns ---------- */
  class TawafEngine {
    constructor(cfg) {
      this.cfg = Object.assign({
        rounds: 7,
        minSteps: 30,        // steps needed per round, so turning on the spot never counts
        lineDeg: 15,         // a round is pending this far past the start line...
        finalLineDeg: 5,     // ...or just past it on the last round
        cancelDeg: 35,       // a pending count is dropped if you turn back this far (e.g. after touching the Yemeni corner)
        confirmSteps: 4,     // walking-pace steps past the line to confirm
        briskGap: 0.9,       // seconds between steps that still counts as walking (not shuffling)
        confirmSecs: 8,      // ...or this long well past the line (slow, dense crowds)
        startSteps: 2,       // the walking direction at this step becomes the reference
        polarityDeg: 100,    // net turn needed to learn the sensor's sign convention
        compassGain: 0.02,
        anchor: 0.8          // how strongly facing the Black Stone re-aligns the count
      }, cfg || {});
      this.reset();
    }
    reset() {
      this.raw = 0; this.pol = 0; this.base = null; this.off = 0;
      this.count = 0; this.steps = 0; this.stepsAtCount = 0; this.pend = null;
      this.t = 0; this.done = false; this.cref = null; this.log = [];
      this.lastStepT = -1e9; this.stand = null; this.anchors = 0; this.rotAtStep = 0; this.bias = 0;
    }
    get rot() { return this.base === null ? this.off : (this.pol || 1) * (this.raw - this.base) + this.off; }
    get progress() {
      if (this.done) return 1;
      return clamp(this.rot / TAU - this.count, 0, 0.999);
    }
    get walking() { return this.t - this.lastStepT < 1.5; }
    /* True on the last round once you're about at the line: the app offers a Complete button. */
    get atFinalLine() { return !this.done && this.count === this.cfg.rounds - 1 && this.rot >= this.cfg.rounds * TAU - 40 * D2R; }
    gyro(rate, dt) {
      if (!isFinite(rate) || !(dt > 0)) return;
      this.t += dt;
      // Learn the gyroscope's drift while you stand still and aren't turning.
      // Only near-motionless samples count, and the estimate is capped at 3°/min, so slow looking-around can't run away with it.
      if (this.t - this.lastStepT > 2 && Math.abs(rate) < 1 * D2R) this.bias = clamp(this.bias + (rate - this.bias) * Math.min(1, dt / 60), -0.05 * D2R, 0.05 * D2R);
      this.raw += (rate - this.bias) * dt;
      if (this.base !== null && !this.pol && Math.abs(this.raw - this.base) >= this.cfg.polarityDeg * D2R)
        this.pol = Math.sign(this.raw - this.base);
      // Standing still: remember where you stopped and how far you turned (to spot facing the Black Stone).
      if (this.pol && this.t - this.lastStepT > 0.8) {
        if (!this.stand) this.stand = { r0: this.rotAtStep, max: 0 };
        this.stand.max = Math.max(this.stand.max, this.rot - this.stand.r0);
      }
      this._check(null);
    }
    step() {
      const gap = this.t - this.lastStepT;
      this.lastStepT = this.t; this.steps++;
      if (this.base === null && this.steps >= this.cfg.startSteps) this.base = this.raw;
      if (this.stand) { this._anchor(this.stand); this.stand = null; }
      this.rotAtStep = this.rot;
      this._check(gap <= this.cfg.briskGap ? 'brisk' : 'slow');
    }
    /* You stopped, turned left 55–135° to face the Kaaba and turned back: if that happened within
       60° of where we expect the Black Stone line, it was almost certainly the takbir there. */
    _anchor(st) {
      const dev = this.rot - st.r0;
      if (st.max < 55 * D2R || st.max > 135 * D2R || Math.abs(dev) > 30 * D2R) return;
      const k = Math.round(st.r0 / TAU), e = st.r0 - k * TAU;
      if (k < 1 || Math.abs(e) > 60 * D2R) return;
      this.off -= e * this.cfg.anchor;
      this.anchors++;
    }
    compass(deg) {
      if (!this.pol || this.base === null || !isFinite(deg)) return;
      const h = deg * D2R, phys = this.pol * this.raw;
      if (this.cref === null) { this.cref = h + phys; return; }
      const err = wrapPi(h - (this.cref - phys));
      if (Math.abs(err) > 45 * D2R) return;           // magnetic disturbance: ignore
      this.raw -= this.pol * err * this.cfg.compassGain;
    }
    _check(stepKind) {               // 'brisk' | 'slow' from step(), null from gyro()
      if (this.done || this.base === null) return;
      const c = this.cfg, last = this.count === c.rounds - 1;
      const need = (this.count + 1) * TAU + (last ? c.finalLineDeg : c.lineDeg) * D2R, r = this.rot;
      if (!this.pend) { if (r >= need) this.pend = { n: 0, far: 0, ft: null }; }
      else if (r < need - c.cancelDeg * D2R) this.pend = null;
      if (!this.pend) return;
      if (stepKind === 'brisk') this.pend.n++;
      else if (stepKind === 'slow') this.pend.n = 0;                         // a slow shuffle restarts the streak
      if (r >= need + 25 * D2R) { if (this.pend.ft != null) this.pend.far += this.t - this.pend.ft; this.pend.ft = this.t; }
      else this.pend.ft = null;
      const noSteps = this.steps < c.startSteps + 1 && this.t > 60;          // step detection not working (e.g. wheelchair)
      const walked = c.minSteps <= 0 || noSteps || this.steps - this.stepsAtCount >= c.minSteps;
      const ok = this.pend.n >= (last ? Math.min(3, c.confirmSteps) : c.confirmSteps) || this.pend.far >= c.confirmSecs;
      if (ok && walked) this._set(this.count + 1, 'auto');
    }
    _set(n, src) {
      const prev = this.count;
      this.count = clamp(n, 0, this.cfg.rounds);
      this.stepsAtCount = this.steps; this.pend = null;
      this.done = this.count >= this.cfg.rounds;
      this.log.push({ t: +this.t.toFixed(1), count: this.count, src });
      if (this.count !== prev && this.onEvent) this.onEvent({ type: this.done ? 'done' : 'round', count: this.count, src });
    }
    /* Manual correction keeps your place in the current round. */
    adjust(n) {
      const before = this.count;
      this.count = clamp(this.count + n, 0, this.cfg.rounds);
      this.off += (this.count - before) * TAU;
      this.done = this.count >= this.cfg.rounds;
      this.pend = null;
      this.log.push({ t: +this.t.toFixed(1), count: this.count, src: 'manual' });
      if (this.done && before < this.cfg.rounds && this.onEvent) this.onEvent({ type: 'done', count: this.count, src: 'manual' });
    }
    complete() { if (!this.done) this._set(this.cfg.rounds, 'manual'); }
    /* "I'm at the Black Stone line now": restart the current round's progress at 0. */
    resync() {
      if (this.base === null) return;
      this.off = this.count * TAU - (this.pol || 1) * (this.raw - this.base);
      this.pend = null;
    }
    toJSON() { const o = Object.assign({}, this); delete o.onEvent; return o; }
    static from(o) { const e = new TawafEngine(o.cfg); Object.assign(e, o); return e; }
  }

  /* ---------- Sa'i: count turnarounds after walking most of a leg ---------- */
  class SaiEngine {
    constructor(cfg) {
      this.cfg = Object.assign({
        legs: 7,
        legMeters: 394,      // Safa to Marwah
        stride: 0.7,         // first guess, learned after leg 1
        minLegFrac: 0.55,    // must walk at least this share of a leg before a turnaround counts (leg 1)
        minLegFracLearned: 0.75, // ...once your stride has been learned from a full leg
        turnDeg: 135,        // a turnaround is a net change of direction this large...
        keepDeg: 90,         // ...cancelled if you turn back below this
        confirmSteps: 8,     // steps walked in the new direction to confirm (about 5 m)
        startSteps: 4,
        finishFrac: 0.85,    // last leg: auto-finish when this far along...
        finishStillSecs: 25  // ...and standing still this long
      }, cfg || {});
      this.reset();
    }
    reset() {
      this.raw = 0; this.ref = null; this.legs = 0; this.steps = 0; this.legSteps = 0;
      this.pend = null; this.t = 0; this.still = 0; this.done = false; this.hist = []; this.log = [];
    }
    get expected() {
      const d = this.cfg.legMeters / this.cfg.stride;
      if (!this.hist.length) return d;
      return this.hist.reduce((a, b) => a + b, 0) / this.hist.length;
    }
    get progress() { return this.done ? 1 : clamp(this.legSteps / this.expected, 0, 1); }
    get metersToGo() { return Math.max(0, Math.round(this.cfg.legMeters * (1 - this.progress))); }
    get heading() { return this.legs % 2 === 0 ? 'Marwah' : 'Safa'; }   // where the current leg goes
    gyro(rate, dt) {
      if (!isFinite(rate) || !(dt > 0)) return;
      this.t += dt; this.raw += rate * dt; this.still += dt;
      this._check();
    }
    step() {
      this.steps++; this.legSteps++; this.still = 0;
      if (this.ref === null && this.legSteps >= this.cfg.startSteps) this.ref = this.raw;
      this._check();
    }
    compass() { /* turnaround detection does not need absolute heading */ }
    _check() {
      if (this.done || this.ref === null) return;
      const c = this.cfg, dev = Math.abs(wrapPi(this.raw - this.ref));
      if (!this.pend) { if (dev >= c.turnDeg * D2R) this.pend = { steps: this.steps, legSteps: this.legSteps }; }
      else if (dev < c.keepDeg * D2R) this.pend = null;
      if (this.pend && this.steps - this.pend.steps >= c.confirmSteps) {
        const walked = this.pend.legSteps;
        const minSteps = this.hist.length ? c.minLegFracLearned * this.expected : c.minLegFrac * (c.legMeters / c.stride);
        if (walked >= minSteps) {
          const after = this.steps - this.pend.steps;
          const def = c.legMeters / c.stride;
          if (walked > def * 0.5 && walked < def * 2) this.hist.push(walked);
          this._set(this.legs + 1, 'auto');
          this.legSteps = after; this.ref = this.raw;
        }
      }
      if (this.legs === c.legs - 1 && this.progress >= c.finishFrac && this.still >= c.finishStillSecs) this._set(c.legs, 'auto');
    }
    _set(n, src) {
      const prev = this.legs;
      this.legs = clamp(n, 0, this.cfg.legs);
      this.pend = null;
      this.done = this.legs >= this.cfg.legs;
      this.log.push({ t: +this.t.toFixed(1), legs: this.legs, src });
      if (this.legs !== prev && this.onEvent) this.onEvent({ type: this.done ? 'done' : 'leg', count: this.legs, src });
    }
    adjust(n) {
      const before = this.legs;
      this.legs = clamp(this.legs + n, 0, this.cfg.legs);
      this.done = this.legs >= this.cfg.legs;
      this.pend = null;
      // A missed turnaround: you're already walking the new leg, so measure it from here.
      if (n > 0) { this.legSteps = 0; if (this.ref !== null) this.ref = this.raw; }
      this.log.push({ t: +this.t.toFixed(1), legs: this.legs, src: 'manual' });
      if (this.done && before < this.cfg.legs && this.onEvent) this.onEvent({ type: 'done', count: this.legs, src: 'manual' });
    }
    /* Manual "I've reached the hill / turned around": start a new leg from here. */
    newLeg() { this.legSteps = 0; this.ref = null; this.pend = null; }
    finish() { if (!this.done) this._set(this.cfg.legs, 'manual'); }
    toJSON() { const o = Object.assign({}, this); delete o.onEvent; return o; }
    static from(o) { const e = new SaiEngine(o.cfg); Object.assign(e, o); return e; }
  }

  G.TSC = Object.assign(G.TSC || {}, { TawafEngine, SaiEngine, wrapPi, TAU, D2R });
})(typeof globalThis !== 'undefined' ? globalThis : this);
