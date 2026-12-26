// The sound of the water and a few notes, made on the spot. Silent until you ask for it.
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16];

export function makeSound() {
  let au = null;
  function start() {
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    const c = new C(),
      n = c.sampleRate * 4,
      b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let a = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        a = (a + 0.03 * w) / 1.03;
        d[i] = a * 2.6 + w * 0.1;
      }
    }
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = b;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 2200;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(c.destination);
    s.start();
    return { c, g, f, on: false };
  }
  function note(half, wait, loud = 0.07) {
    const C = au.c,
      t = C.currentTime + wait,
      o = C.createOscillator(),
      g = C.createGain();
    o.type = 'sine';
    o.frequency.value = 392 * 2 ** (half / 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 2.2);
    o.connect(g).connect(C.destination);
    o.start(t);
    o.stop(t + 2.3);
  }
  return {
    toggle() {
      au ??= start();
      if (!au) return false;
      au.on = !au.on;
      void au.c.resume();
      return au.on;
    },
    /** Each kind of flower has its own four notes. */
    flower(kind) {
      if (au?.on) [0, 2, 4, 5].forEach((n, i) => note(NOTES[(n + kind) % 8], 0.9 + i * 0.23));
    },
    /** A seed of light: up the scale, one after the other. */
    seed(n) {
      if (au?.on) note(NOTES[n % 8] + 12, 0, 0.03);
    },
    /** One step up the scale for every stop on the round. */
    chime(n) {
      if (au?.on) [0, 2].forEach((k, i) => note(NOTES[(n + k) % 8] - 12, i * 0.12, 0.05));
    },
    /** Through the waterfall. */
    splash() {
      if (!au?.on) return;
      const t = au.c.currentTime;
      au.g.gain.setTargetAtTime(1.1, t, 0.05);
      au.f.frequency.setTargetAtTime(6500, t, 0.05);
    },
    /** Louder and brighter the closer you are to the waterfall. */
    at(p) {
      if (!au) return;
      const d = Math.hypot(p.x - 4.1, p.z + 6.1);
      au.g.gain.setTargetAtTime(au.on ? 0.05 + 0.5 / (1 + d * d * 0.03 + p.y * 0.12) : 0, au.c.currentTime, 0.3);
      au.f.frequency.setTargetAtTime(700 + 3600 / (1 + d * 0.22), au.c.currentTime, 0.3);
    },
    close() {
      void au?.c.close();
      au = null;
    },
  };
}
