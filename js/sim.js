/*
 * Simulated pilgrims for Demo mode and tests. Each tick returns what a phone
 * would sense: rotation rate about the vertical axis, footsteps, and (when
 * the phone is held flat) a compass heading. Truth is kept for comparison.
 */
(function (G) {
  'use strict';
  const TAU = Math.PI * 2, D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Base {
    constructor(o) {
      this.rand = rng(o.seed || 7);
      this.sign = o.flip ? -1 : 1;                        // sensor sign convention differs by phone
      this.bias = (this.rand() - 0.5) * 2 * (o.biasDps == null ? 1.5 : o.biasDps) * D2R / 60; // gyro drift up to ±1.5°/min
      this.handheld = !!o.compass;
      this.t = 0; this.stepAcc = 0; this.queue = []; this.act = null; this.done = false;
      this.phys = 0; this.h0 = this.rand() * 360; this.swayPrev = 0; this.swayAmp = o.swayAmp == null ? 1 : o.swayAmp;
    }
    sway(t, walking) { // bounded heading wobble in radians: hip sway while walking, looking around; it never adds up
      return this.swayAmp * ((walking ? 0.12 * Math.sin(TAU * 0.85 * t) : 0) + 0.3 * Math.sin(TAU * 0.07 * t + 1) * Math.sin(TAU * 0.031 * t));
    }
    runAction(dt) {
      if (!this.act && this.queue.length) this.act = Object.assign({ el: 0 }, this.queue.shift());
      if (!this.act) return null;
      const a = this.act; a.el += dt;
      let rate = 0;
      if (a.turn) rate = a.turn * D2R / a.secs;
      if (a.shuffle) this.stepAcc += 0.8 * dt;
      if (a.back) this.stepAcc += 1.6 * dt;
      if (a.walk) { this.stepAcc += 1.7 * dt; if (this.walkRate) rate = this.walkRate(); }
      if (a.el >= (a.secs || a.still || a.shuffle || a.back || a.walk)) this.act = null;
      return rate;
    }
    finish(rate, dt, walking) {
      const s = this.sway(this.t, walking); rate += (s - this.swayPrev) / dt; this.swayPrev = s;
      this.phys += rate * dt;
      let steps = 0;
      while (this.stepAcc >= 1) { this.stepAcc--; steps++; }
      const out = { rate: (rate + this.bias) * this.sign, steps };
      if (this.handheld) out.compass = ((this.h0 - this.phys * R2D + (this.rand() - 0.5) * 8) % 360 + 360) % 360;
      return out;
    }
  }

  class TawafSim extends Base {
    constructor(o = {}) {
      super(o);
      this.radius = o.radius || 18 + this.rand() * 30;   // metres from the Kaaba's centre
      this.speed = o.speed || 0.7 + this.rand() * 0.3;   // m/s in a crowd
      this.cadence = 1.7; this.rounds = o.rounds || 7;
      this.theta = 0; this.round = 0; this.yem = false; this.face = o.face !== false;
      // Start facing the Black Stone, then turn right to walk with the Kaaba on your left.
      this.queue.push({ still: 2 }, { turn: -90, secs: 1.5 });
      this.walkRate = () => this.speed / this.radius;   // walking on round the Kaaba after the last round
    }
    get truth() { return { count: this.round, progress: this.done ? 1 : Math.min(0.999, this.theta / TAU - this.round) }; }
    tick(dt) {
      this.t += dt;
      let rate = this.runAction(dt);
      if (rate === null) {
        rate = 0;
        if (!this.done) {
          const dth = this.speed * dt / this.radius;
          this.theta += dth; rate = dth / dt;
          this.stepAcc += this.cadence * dt;
          const frac = this.theta / TAU - this.round;
          if (frac >= 0.74 && !this.yem) {   // sometimes turn to touch the Yemeni corner
            this.yem = true;
            if (this.rand() < 0.4) this.queue.push({ turn: 85, secs: 0.8 }, { shuffle: 3 }, { turn: -85, secs: 0.8 });
          }
          if (frac >= 1) {
            this.round++; this.yem = false;
            if (this.round >= this.rounds) { this.done = true; this.queue.push({ walk: 6 }, { turn: -50, secs: 2 }, { walk: 10 }, { still: 40 }); }
            else if (this.face) this.queue.push({ turn: 90, secs: 1 }, { still: 2.5 }, { turn: -90, secs: 1 }); // face the Black Stone, takbir
          } else if (this.rand() < dt / 45) this.queue.push({ still: 3 + this.rand() * 12 }); // crowd stop
        }
      }
      return this.finish(rate, dt, !this.act && !this.done);
    }
  }

  class SaiSim extends Base {
    constructor(o = {}) {
      super(o);
      this.len = o.legMeters || 394;
      this.speed = o.speed || 1.0 + this.rand() * 0.3; this.jog = 2.1;
      this.cadence = 1.75; this.legs = o.legs || 7; this.leg = 0; this.s = 0; this.looked = false;
      this.jogs = o.jogs !== false;
    }
    get truth() { return { count: this.leg, progress: this.done ? 1 : Math.min(1, this.s / this.len) }; }
    tick(dt) {
      this.t += dt;
      let rate = this.runAction(dt);
      if (rate === null) {
        rate = 0;
        if (!this.done) {
          const f = this.s / this.len;
          const jog = this.jogs && f > 0.3 && f < 0.44;      // green-light section (approximate)
          this.s += (jog ? this.jog : this.speed) * dt;
          this.stepAcc += (jog ? 2.6 : this.cadence) * dt;
          if (!this.looked && f > 0.3 && this.rand() < dt / 200) { // turn round to look for family, walk back a few steps
            this.looked = true;
            this.queue.push({ turn: 170, secs: 1.2 }, { back: 2.5 }, { turn: -170, secs: 1.2 });
          }
          if (this.s >= this.len) {
            this.leg++; this.s = 0; this.looked = false;
            if (this.leg >= this.legs) { this.done = true; this.queue.push({ still: 60 }); }
            else {
              const d = this.rand() < 0.5 ? 1 : -1;     // face the Kaaba for dua, then carry on round
              this.queue.push({ still: 6 }, { turn: 90 * d, secs: 1.2 }, { still: 25 + this.rand() * 30 }, { turn: 90 * d, secs: 1.2 });
            }
          } else if (this.rand() < dt / 60) this.queue.push({ still: 3 + this.rand() * 8 });
        }
      }
      return this.finish(rate, dt, !this.act && !this.done);
    }
  }

  /* Drive an engine from a simulator for `secs` of simulated time. */
  function drive(engine, sim, secs, dt) {
    dt = dt || 0.05;
    for (let t = 0; t < secs; t += dt) {
      const o = sim.tick(dt);
      engine.gyro(o.rate, dt);
      for (let i = 0; i < o.steps; i++) engine.step();
      if (o.compass != null) engine.compass(o.compass);
    }
  }

  G.TSC = Object.assign(G.TSC || {}, { TawafSim, SaiSim, drive, rng });
})(typeof globalThis !== 'undefined' ? globalThis : this);
