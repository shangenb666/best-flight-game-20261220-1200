// Sound, all synthesized: engine hum tied to throttle, wind tied to speed,
// scoop spray, the drop whoosh, and a radio blip for decision cards.
// Starts on the first user gesture; silent in screenshot mode.

export function makeAudio() {
  let ctx = null;
  let engine = null;
  let windGain = null;

  function start() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    engine = { osc, gain, filter };

    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function update(plane) {
    if (!ctx || !engine) return;
    engine.osc.frequency.value = 48 + plane.throttle * 74 + plane.speed * 0.12;
    engine.gain.gain.value = 0.015 + plane.throttle * 0.05;
    engine.filter.frequency.value = 320 + plane.throttle * 700;
    windGain.gain.value = Math.min(0.09, plane.speed * 0.0007) +
      (plane.scooping ? 0.07 : 0);
  }

  function blip(freq, seconds, type = 'sine', volume = 0.08) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    start,
    update,
    drop: () => blip(220, 0.7, 'triangle', 0.1),
    splash: () => blip(520, 0.35, 'sine', 0.07),
    card: () => { blip(880, 0.12); setTimeout(() => blip(1174, 0.16), 110); },
    fault: () => blip(164, 0.4, 'square', 0.05),
    win: () => { blip(659, 0.18); setTimeout(() => blip(988, 0.3), 150); },
    stall: () => blip(392, 0.22, 'square', 0.04),
  };
}
