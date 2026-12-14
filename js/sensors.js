/*
 * Phone sensors and feedback. Turns DeviceMotion into "rotation about the vertical
 * axis" and footsteps, reads the compass when the phone is held flat, keeps the
 * screen awake, and gives haptic / spoken / audio feedback.
 */
(function (G) {
  'use strict';
  const D2R = Math.PI / 180;

  const Sensors = {
    on: false, events: 0, steps: 0, lastHz: 0, flat: false, heading: null,
    sensitivity: 0.9,                         // m/s² step threshold
    onYaw: null, onStep: null, onHeading: null,
    _g: null, _lastT: null, _lp: 9.81, _sm: 0, _armed: true, _lastStep: 0, _cnt: 0, _cntT: 0,

    supported() { return typeof window !== 'undefined' && 'DeviceMotionEvent' in window; },

    /* Must be called from a tap (iPhone asks for permission). Resolves once data arrives. */
    async start() {
      if (!this.supported()) throw new Error('This browser has no motion sensors.');
      if (!window.isSecureContext) throw new Error('Motion sensors need a secure (https) page.');
      const DM = window.DeviceMotionEvent, DO = window.DeviceOrientationEvent;
      if (typeof DM.requestPermission === 'function') {
        const r = await DM.requestPermission();
        if (r !== 'granted') throw new Error('Motion access was not allowed. On iPhone: close the tab, reopen it and tap Allow.');
      }
      if (DO && typeof DO.requestPermission === 'function') { try { await DO.requestPermission(); } catch (e) { /* compass is optional */ } }
      this.stop();
      this._m = e => this._motion(e);
      this._o = e => this._orient(e, false);
      this._oa = e => this._orient(e, true);
      window.addEventListener('devicemotion', this._m);
      if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', this._oa);
      else window.addEventListener('deviceorientation', this._o);
      this.on = true; this.events = 0;
      await new Promise((res, rej) => {
        const t0 = Date.now();
        const iv = setInterval(() => {
          if (this.events > 5) { clearInterval(iv); res(); }
          else if (Date.now() - t0 > 2500) { clearInterval(iv); this.stop(); rej(new Error('No motion data. Sensors may be blocked here (for example inside a preview window), or this device has none.')); }
        }, 100);
      });
    },
    stop() {
      if (this._m) window.removeEventListener('devicemotion', this._m);
      if (this._o) window.removeEventListener('deviceorientation', this._o);
      if (this._oa) window.removeEventListener('deviceorientationabsolute', this._oa);
      this.on = false; this._g = null; this._lastT = null;
    },

    _motion(e) {
      const a = e.accelerationIncludingGravity, rr = e.rotationRate;
      if (!a || a.x == null) return;
      this.events++;
      const now = e.timeStamp || performance.now();
      // Gravity direction: low-pass of acceleration including gravity.
      if (!this._g) this._g = [a.x, a.y, a.z];
      const g = this._g, k = 0.08;
      g[0] += k * (a.x - g[0]); g[1] += k * (a.y - g[1]); g[2] += k * (a.z - g[2]);
      const gm = Math.hypot(g[0], g[1], g[2]) || 9.81;
      this.flat = Math.abs(g[2]) / gm > 0.85;
      const dt = this._lastT == null ? 0 : Math.min(0.2, Math.max(0, (now - this._lastT) / 1000));
      this._lastT = now;
      // Rotation about the vertical: project the rotation rate (deg/s, device axes) onto gravity.
      // Works whatever way the phone is held or carried; the engine learns the sign.
      if (rr && rr.alpha != null && dt > 0 && this.onYaw) {
        const wx = (rr.beta || 0) * D2R, wy = (rr.gamma || 0) * D2R, wz = (rr.alpha || 0) * D2R;
        this.onYaw((wx * g[0] + wy * g[1] + wz * g[2]) / gm, dt);
      }
      // Steps: peaks in the acceleration magnitude above its slow average.
      const m = Math.hypot(a.x, a.y, a.z);
      this._lp += 0.02 * (m - this._lp);
      this._sm += 0.35 * (m - this._lp - this._sm);
      if (this._armed && this._sm > this.sensitivity && now - this._lastStep > 280) {
        this._armed = false; this._lastStep = now; this.steps++;
        if (this.onStep) this.onStep();
      } else if (!this._armed && this._sm < this.sensitivity * 0.25) this._armed = true;
      this._cnt++;
      if (now - this._cntT > 1000) { this.lastHz = Math.round(this._cnt * 1000 / (now - this._cntT)); this._cnt = 0; this._cntT = now; }
    },

    _orient(e, absolute) {
      let h = null;
      if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassAccuracy >= 0 && e.webkitCompassAccuracy < 30) h = e.webkitCompassHeading;
      else if (absolute && e.alpha != null) h = (360 - e.alpha) % 360;
      if (h == null) return;
      this.heading = h;
      if (this.flat && this.onHeading) this.onHeading(h);
    }
  };

  /* ---- Feedback ---- */
  const Feedback = {
    voice: true, haptics: true, sound: true, _ac: null, _sw: null, _lock: null,

    /* Call once from a tap so audio and speech are allowed later. */
    unlock() {
      try {
        if (!this._ac) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this._ac = new AC(); }
        if (this._ac && this._ac.state === 'suspended') this._ac.resume();
      } catch (e) { /* no audio */ }
      try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(''); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* no speech */ }
    },
    say(text) {
      if (!this.voice || !('speechSynthesis' in window)) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.lang = 'en';
        speechSynthesis.speak(u);
      } catch (e) { /* ignore */ }
    },
    buzz(n) {
      if (!this.haptics) return;
      n = n || 1;
      if (navigator.vibrate) { const p = []; for (let i = 0; i < n; i++) p.push(140, 110); navigator.vibrate(p); return; }
      // iPhone Safari has no vibration API; toggling a switch control gives a light tap on iOS 18+.
      try {
        if (!this._sw) {
          const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none';
          l.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(l); this._sw = l;
        }
        for (let i = 0; i < n; i++) setTimeout(() => this._sw.click(), i * 160);
      } catch (e) { /* ignore */ }
    },
    chime(n) {
      if (!this.sound || !this._ac) return;
      try {
        const ac = this._ac, t = ac.currentTime;
        for (let i = 0; i < (n || 1); i++) {
          const o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = 660 + i * 220; o.type = 'sine';
          g.gain.setValueAtTime(0.0001, t + i * 0.18); g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.35);
          o.connect(g).connect(ac.destination); o.start(t + i * 0.18); o.stop(t + i * 0.18 + 0.4);
        }
      } catch (e) { /* ignore */ }
    },
    async keepAwake(on) {
      try {
        if (on && 'wakeLock' in navigator) {
          if (!this._lock || this._lock.released) this._lock = await navigator.wakeLock.request('screen');
        } else if (!on && this._lock) { await this._lock.release(); this._lock = null; }
      } catch (e) { /* not allowed here */ }
    }
  };

  G.TSC = Object.assign(G.TSC || {}, { Sensors, Feedback });
})(typeof globalThis !== 'undefined' ? globalThis : this);
