/**
 * Plays a short cash-drawer sound (mechanical clunk + bell ring) using the Web Audio API.
 * Synthesised, so no audio asset is needed. Prototype-only, for the payment cases.
 */
export function playCashDrawerSound(): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const t0 = ctx.currentTime;

    // Clunk: short burst of low-passed noise (the drawer popping open).
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const clunk = ctx.createGain();
    clunk.gain.setValueAtTime(0.5, t0);
    clunk.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    noise.connect(lp).connect(clunk).connect(ctx.destination);
    noise.start(t0);

    // Ring: two bright partials decaying (the cash-register bell).
    [2093, 3136].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = t0 + 0.08;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(i === 0 ? 0.18 : 0.1, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.56);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    /* silent – Web Audio not available */
  }
}
