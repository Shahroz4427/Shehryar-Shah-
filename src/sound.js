// Black-hole sound design — sci-fi / gravitational (deep organ drone, cathedral reverb,
// accelerating clock tick, and sustained gamma-jet resonance).
// Everything is synthesised with the Web Audio API: no audio files, nothing to download or license.

const HOLD_DURATION = 5.2
const JET_LEAD = 0.35

let ctx = null, master = null, bus = null, hold = null, burst = null, noiseBuf = null, whiteBuf = null
let enabled = true
try { enabled = localStorage.getItem('bh-sound') !== 'off' } catch {}

export const isSoundOn = () => enabled
export function setSoundOn(v) {
  enabled = v
  try { localStorage.setItem('bh-sound', v ? 'on' : 'off') } catch {}
  if (!v) {
    holdStop(true)
    gammaStop(true)
  }
}

// synthetic "cathedral" impulse response for the reverb
function makeIR(c, sec, decay) {
  const len = Math.floor(c.sampleRate * sec), ir = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0
    for (let i = 0; i < len; i++) {
      lp += 0.44 * ((Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) - lp)
      d[i] = lp * (ch === 0 ? 1 : 0.96)
    }
  }
  return ir
}

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -19; comp.knee.value = 16; comp.ratio.value = 4.5; comp.attack.value = 0.004; comp.release.value = 0.25
    master = ctx.createGain(); master.gain.value = 0.78; master.connect(comp); comp.connect(ctx.destination)
    bus = ctx.createGain()                                              // reverb send bus
    const dry = ctx.createGain(); dry.gain.value = 0.82; bus.connect(dry); dry.connect(master)
    const wet = ctx.createGain(); wet.gain.value = 0.55
    const conv = ctx.createConvolver(); conv.buffer = makeIR(ctx, 4.2, 2.55)
    bus.connect(conv); conv.connect(wet); wet.connect(master)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

// call inside a user gesture (pointerdown / pointerup) — browsers, iOS especially, only allow audio after one
export function unlock() {
  const c = ensure(); if (!c) return
  const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0)
}

function noise(c, white) {
  if (!noiseBuf) {
    const len = c.sampleRate * 2
    noiseBuf = c.createBuffer(1, len, c.sampleRate); whiteBuf = c.createBuffer(1, len, c.sampleRate)
    const d = noiseBuf.getChannelData(0), w = whiteBuf.getChannelData(0); let last = 0
    for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; w[i] = x; last = (last + 0.02 * x) / 1.02; d[i] = last * 3.5 }
  }
  const s = c.createBufferSource(); s.buffer = white ? whiteBuf : noiseBuf; s.loop = true; return s
}

// one precise "tick" of the clock (soft click + low thump + sci-fi ping), sent through the reverb
function tick(c, time, v, u) {
  const safeV = Math.max(0.0002, v)
  const n = noise(c, true), bp = c.createBiquadFilter()
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(2200 + u * 2400, time); bp.Q.value = 3.0
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(safeV, time + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04)
  n.connect(bp).connect(g).connect(bus); n.start(time, Math.random() * 1.5); n.stop(time + 0.05)

  const o = c.createOscillator()
  o.type = 'sine'; o.frequency.setValueAtTime(130 + u * 75, time); o.frequency.exponentialRampToValueAtTime(64, time + 0.07)
  const g2 = c.createGain()
  g2.gain.setValueAtTime(0.0001, time); g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeV * 0.9), time + 0.003); g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.095)
  o.connect(g2).connect(master); o.start(time); o.stop(time + 0.1)

  // subtle high harmonic ping as gravitational tension rises
  if (u > 0.35) {
    const ping = c.createOscillator()
    ping.type = 'triangle'; ping.frequency.setValueAtTime(1046.5 * (1 + u * 0.25), time); ping.frequency.exponentialRampToValueAtTime(1567.98, time + 0.045)
    const gp = c.createGain()
    gp.gain.setValueAtTime(0.0001, time); gp.gain.exponentialRampToValueAtTime(Math.max(0.0002, safeV * 0.14 * u), time + 0.004); gp.gain.exponentialRampToValueAtTime(0.0001, time + 0.06)
    ping.connect(gp).connect(bus); ping.start(time); ping.stop(time + 0.07)
  }
}

/* While held (5.2 s build): deep organ drone, gravitational warp LFO, airy sci-fi voices,
   and an accelerating relativistic clock tick. */
export function holdStart() {
  if (!enabled) return
  const c = ensure(); if (!c || hold) return
  gammaStop(true)
  const t = c.currentTime, T = HOLD_DURATION
  const rel = c.createGain(); rel.gain.setValueAtTime(1, t); rel.connect(bus)
  const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(1, t + 1.0); out.connect(rel)
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.Q.value = 1.0
  tone.frequency.setValueAtTime(240, t); tone.frequency.exponentialRampToValueAtTime(3600, t + T); tone.connect(out)

  const trem = c.createGain(); trem.gain.setValueAtTime(0.85, t); trem.connect(tone)
  const lfo = c.createOscillator(); lfo.frequency.setValueAtTime(0.45, t); lfo.frequency.exponentialRampToValueAtTime(10.5, t + T)
  const lg = c.createGain(); lg.gain.setValueAtTime(0.15, t); lfo.connect(lg).connect(trem.gain); lfo.start(t)

  // slow sci-fi pitch/phase drift LFO
  const drift = c.createOscillator(); drift.type = 'sine'; drift.frequency.setValueAtTime(0.22, t); drift.frequency.linearRampToValueAtTime(1.8, t + T)
  const dg = c.createGain(); dg.gain.setValueAtTime(14, t); drift.connect(dg)

  const oscs = [lfo, drift], base = 73.42
  ;[[1, 0.5], [2, 0.34], [3, 0.2], [4, 0.16], [6, 0.09], [8, 0.05]].forEach(([m, a]) => [-4, 4].forEach((d) => {
    const o = c.createOscillator(); o.type = 'sine'; o.detune.setValueAtTime(d, t)
    o.frequency.setValueAtTime(base * m, t); o.frequency.exponentialRampToValueAtTime(base * m * 1.15, t + T)
    dg.connect(o.detune)
    const g = c.createGain(); g.gain.setValueAtTime(a * 0.105, t); o.connect(g).connect(trem); o.start(t); oscs.push(o)
  }))

  const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.setValueAtTime(36.7, t); sub.frequency.exponentialRampToValueAtTime(28, t + T)
  const gs = c.createGain(); gs.gain.setValueAtTime(0.32, t); sub.connect(gs).connect(out); sub.start(t); oscs.push(sub)

  ;[587.33, 880, 1174.66].forEach((f, i) => {
    const o = c.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.2, t + T)
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03 / (1 + i * 0.35), t + T)
    o.connect(g).connect(out); o.start(t); oscs.push(o)
  })

  const h = { rel, tone, oscs, stopped: false, timer: 0 }
  let next = t + 0.22
  const pump = () => {
    if (h.stopped || !ctx) return
    const now = ctx.currentTime
    while (next < now + 0.15) {
      const u = Math.min(1, Math.max(0, (next - t) / T))
      const curved = Math.pow(u, 1.3)
      tick(c, next, 0.09 + 0.13 * curved, curved)
      next += 0.65 * Math.pow(0.068 / 0.65, curved)
    }
    h.timer = setTimeout(pump, 40)
  }
  pump(); hold = h
}

export function holdStop(quick) {
  if (!hold || !ctx) return
  const t = ctx.currentTime, h = hold; hold = null
  h.stopped = true; clearTimeout(h.timer)
  if (!quick) {
    h.oscs.forEach((o) => { try { o.detune?.setTargetAtTime(-520, t, 0.3) } catch {} })
    h.tone.detune.setTargetAtTime(-2400, t, 0.3)
  }
  h.rel.gain.setTargetAtTime(0.0001, t, quick ? 0.03 : 0.25)
  h.oscs.forEach((o) => { try { o.stop(t + 1.4) } catch {} })
}

/* Gamma-ray burst: riser + sub impact + sustained relativistic jet resonance while held. */
export function gamma() {
  if (!enabled) return
  const c = ensure(); if (!c) return
  gammaStop(true)
  const t = c.currentTime, I = t + JET_LEAD

  // Riser sweep into the burst
  const nr = noise(c, true), hp = c.createBiquadFilter(); hp.type = 'highpass'
  hp.frequency.setValueAtTime(480, t); hp.frequency.exponentialRampToValueAtTime(7500, I)
  const gr = c.createGain()
  gr.gain.setValueAtTime(0.0001, t); gr.gain.exponentialRampToValueAtTime(0.32, Math.max(t + 0.01, I - 0.01)); gr.gain.exponentialRampToValueAtTime(0.0001, I + 0.14)
  nr.connect(hp).connect(gr).connect(bus); nr.start(t, Math.random() * 1.5); nr.stop(I + 0.16)

  // Deep gravity shockwave
  const sub = c.createOscillator(); sub.type = 'sine'
  sub.frequency.setValueAtTime(62, I); sub.frequency.exponentialRampToValueAtTime(22, I + 2.6)
  const gsb = c.createGain()
  gsb.gain.setValueAtTime(0.0001, I); gsb.gain.exponentialRampToValueAtTime(0.95, I + 0.02); gsb.gain.exponentialRampToValueAtTime(0.0001, I + 3.0)
  sub.connect(gsb).connect(master); sub.start(I); sub.stop(I + 3.1)

  // Low-end blast transient
  const nb = noise(c), lpb = c.createBiquadFilter(); lpb.type = 'lowpass'
  lpb.frequency.setValueAtTime(280, I); lpb.frequency.exponentialRampToValueAtTime(58, I + 0.95)
  const gb = c.createGain()
  gb.gain.setValueAtTime(0.0001, I); gb.gain.exponentialRampToValueAtTime(0.9, I + 0.012); gb.gain.exponentialRampToValueAtTime(0.0001, I + 1.15)
  nb.connect(lpb).connect(gb).connect(master); nb.start(I, Math.random() * 1.5); nb.stop(I + 1.25)

  // Sustained burst bed (stays active until gammaStop is called on release)
  const sustain = c.createGain()
  sustain.gain.setValueAtTime(0.0001, I); sustain.gain.linearRampToValueAtTime(0.45, I + 0.2)
  sustain.connect(bus)

  const jetNoise = noise(c, false)
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(880, I); bp.Q.value = 1.5
  const jg = c.createGain(); jg.gain.setValueAtTime(0.22, I)
  jetNoise.connect(bp).connect(jg).connect(sustain); jetNoise.start(I, Math.random() * 1.5)

  const lpo = c.createBiquadFilter(); lpo.type = 'lowpass'; lpo.frequency.setValueAtTime(1800, I); lpo.connect(sustain)
  const chordOscs = []
  ;[73.42, 110, 146.83, 174.61, 220, 293.66].forEach((f, i) => [-6, 6].forEach((d) => {
    const o = c.createOscillator(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(f, I); o.detune.setValueAtTime(d, I)
    const g = c.createGain(); g.gain.setValueAtTime(0.055 / (1 + i * 0.32), I); o.connect(g).connect(lpo); o.start(I); chordOscs.push(o)
  }))

  const rings = [523.25, 790, 1250, 1760].map((f, i) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, I)
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, I); g.gain.exponentialRampToValueAtTime(0.032 / (1 + i * 0.45), I + 0.03)
    o.connect(g).connect(sustain); o.start(I); return o
  })

  burst = {
    gain: sustain,
    stop: (at) => {
      try { jetNoise.stop(at) } catch {}
      chordOscs.forEach((o) => { try { o.stop(at) } catch {} })
      rings.forEach((o) => { try { o.stop(at) } catch {} })
    },
  }
}

export function gammaStop(quick = false) {
  if (!burst || !ctx) return
  const t = ctx.currentTime, b = burst; burst = null
  try {
    b.gain.gain.cancelScheduledValues(t)
    b.gain.gain.setTargetAtTime(0.0001, t, quick ? 0.04 : 0.25)
    b.stop(t + (quick ? 0.15 : 1.2))
  } catch {}
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      holdStop(true)
      gammaStop(true)
    }
  })
}