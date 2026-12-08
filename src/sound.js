// Black-hole sound design — cinematic / sci-fi (deep organ drone, cathedral reverb, accelerating clock tick).
// Everything is synthesised with the Web Audio API: no audio files, nothing to download or license.
let ctx = null, master = null, bus = null, hold = null, noiseBuf = null, whiteBuf = null
let enabled = true
try { enabled = localStorage.getItem('bh-sound') !== 'off' } catch {}

export const isSoundOn = () => enabled
export function setSoundOn(v) { enabled = v; try { localStorage.setItem('bh-sound', v ? 'on' : 'off') } catch {} ; if (!v) holdStop(true) }

// synthetic "cathedral" impulse response for the reverb
function makeIR(c, sec, decay) {
  const len = Math.floor(c.sampleRate * sec), ir = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0
    for (let i = 0; i < len; i++) { lp += 0.45 * ((Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) - lp); d[i] = lp }
  }
  return ir
}
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25
    master = ctx.createGain(); master.gain.value = 0.75; master.connect(comp); comp.connect(ctx.destination)
    bus = ctx.createGain()                                              // reverb send bus
    const dry = ctx.createGain(); dry.gain.value = 0.8; bus.connect(dry); dry.connect(master)
    const wet = ctx.createGain(); wet.gain.value = 0.5
    const conv = ctx.createConvolver(); conv.buffer = makeIR(ctx, 3.8, 2.6)
    bus.connect(conv); conv.connect(wet); wet.connect(master)
  }
  if (ctx.state === 'suspended') ctx.resume()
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
    for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; w[i] = x; last = (last + 0.02 * x) / 1.02; d[i] = last * 3.5 }   // brown + white
  }
  const s = c.createBufferSource(); s.buffer = white ? whiteBuf : noiseBuf; s.loop = true; return s
}

// one precise "tick" of the clock (soft click + low thump), sent through the reverb
function tick(c, time, v) {
  const n = noise(c, true), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 2.5
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(v, time + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04)
  n.connect(bp).connect(g).connect(bus); n.start(time, Math.random()); n.stop(time + 0.05)
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(130, time); o.frequency.exponentialRampToValueAtTime(70, time + 0.06)
  const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, time); g2.gain.exponentialRampToValueAtTime(v * 0.9, time + 0.003); g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.09)
  o.connect(g2).connect(master); o.start(time); o.stop(time + 0.1)
}

/* While held (2.8 s build, then the gamma burst): a deep organ drone swells and brightens, a tremolo and an unhurried clock tick
   both accelerate with the orbits, high airy voices rise above. */
export function holdStart() {
  if (!enabled) return
  const c = ensure(); if (!c || hold) return
  const t = c.currentTime, T = 2.8
  const rel = c.createGain(); rel.gain.value = 1; rel.connect(bus)                              // release stage (used by holdStop)
  const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(1, t + 0.7); out.connect(rel)
  const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.Q.value = 0.7
  tone.frequency.setValueAtTime(260, t); tone.frequency.exponentialRampToValueAtTime(3200, t + T); tone.connect(out)
  const trem = c.createGain(); trem.gain.value = 0.85; trem.connect(tone)                       // tremolo that speeds up
  const lfo = c.createOscillator(); lfo.frequency.setValueAtTime(0.5, t); lfo.frequency.exponentialRampToValueAtTime(9, t + T)
  const lg = c.createGain(); lg.gain.value = 0.14; lfo.connect(lg).connect(trem.gain); lfo.start(t)

  const oscs = [lfo], base = 73.42                                                               // D2 organ: stacked partials, slightly detuned
  ;[[1, 0.5], [2, 0.34], [3, 0.2], [4, 0.16], [6, 0.09], [8, 0.05]].forEach(([m, a]) => [-4, 4].forEach((d) => {
    const o = c.createOscillator(); o.type = 'sine'; o.detune.value = d
    o.frequency.setValueAtTime(base * m, t); o.frequency.exponentialRampToValueAtTime(base * m * 1.12, t + T)
    const g = c.createGain(); g.gain.value = a * 0.11; o.connect(g).connect(trem); o.start(t); oscs.push(o)
  }))
  const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.setValueAtTime(36.7, t); sub.frequency.exponentialRampToValueAtTime(41, t + T)
  const gs = c.createGain(); gs.gain.value = 0.3; sub.connect(gs).connect(out); sub.start(t); oscs.push(sub)
  ;[587.33, 880].forEach((f) => {                                                                // airy strings
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.12, t + T)
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03, t + T); o.connect(g).connect(out); o.start(t); oscs.push(o)
  })

  const h = { rel, tone, oscs, stopped: false, timer: 0 }                                        // accelerating clock tick
  let next = t + 0.2
  const pump = () => {
    if (h.stopped || !ctx) return
    const now = ctx.currentTime
    while (next < now + 0.15) {
      const u = Math.min(1, Math.max(0, (next - t) / T))
      tick(c, next, 0.1 + 0.12 * u); next += 0.62 * Math.pow(0.075 / 0.62, u)
    }
    h.timer = setTimeout(pump, 40)
  }
  pump(); hold = h
}
export function holdStop(quick) {
  if (!hold || !ctx) return
  const t = ctx.currentTime, h = hold; hold = null
  h.stopped = true; clearTimeout(h.timer)
  if (!quick) {                                                                                  // power-down: pitch falls, filter closes
    h.oscs.forEach((o) => { try { o.detune.setTargetAtTime(-500, t, 0.3) } catch {} })
    h.tone.detune.setTargetAtTime(-2400, t, 0.3)
  }
  h.rel.gain.setTargetAtTime(0.0001, t, quick ? 0.03 : 0.25)
  h.oscs.forEach((o) => { try { o.stop(t + 1.4) } catch {} })
}

/* Gamma-ray burst: a swelling riser, then a huge sub-bass impact, an organ chord blooming in a cathedral
   reverb, and ringing metallic overtones. The impact lands ~0.24 s after the call (matches the visual flash). */
export function gamma() {
  if (!enabled) return
  const c = ensure(); if (!c) return
  const t = c.currentTime, I = t + 0.24

  const nr = noise(c, true), hp = c.createBiquadFilter(); hp.type = 'highpass'
  hp.frequency.setValueAtTime(500, t); hp.frequency.exponentialRampToValueAtTime(7000, I)
  const gr = c.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.exponentialRampToValueAtTime(0.3, I - 0.01); gr.gain.exponentialRampToValueAtTime(0.0001, I + 0.12)
  nr.connect(hp).connect(gr).connect(bus); nr.start(t, Math.random()); nr.stop(I + 0.15)

  const sub = c.createOscillator(); sub.type = 'sine'; sub.frequency.setValueAtTime(60, I); sub.frequency.exponentialRampToValueAtTime(24, I + 2.6)
  const gsb = c.createGain(); gsb.gain.setValueAtTime(0.0001, I); gsb.gain.exponentialRampToValueAtTime(0.95, I + 0.02); gsb.gain.exponentialRampToValueAtTime(0.0001, I + 3.0)
  sub.connect(gsb).connect(master); sub.start(I); sub.stop(I + 3.1)

  const nb = noise(c), lpb = c.createBiquadFilter(); lpb.type = 'lowpass'
  lpb.frequency.setValueAtTime(260, I); lpb.frequency.exponentialRampToValueAtTime(60, I + 0.9)
  const gb = c.createGain(); gb.gain.setValueAtTime(0.0001, I); gb.gain.exponentialRampToValueAtTime(0.9, I + 0.012); gb.gain.exponentialRampToValueAtTime(0.0001, I + 1.1)
  nb.connect(lpb).connect(gb).connect(master); nb.start(I, Math.random()); nb.stop(I + 1.2)

  const lpo = c.createBiquadFilter(); lpo.type = 'lowpass'                                        // organ chord (D minor)
  lpo.frequency.setValueAtTime(500, I); lpo.frequency.exponentialRampToValueAtTime(3400, I + 0.5); lpo.frequency.exponentialRampToValueAtTime(700, I + 3.6)
  const go = c.createGain(); go.gain.setValueAtTime(0.0001, I); go.gain.exponentialRampToValueAtTime(0.5, I + 0.12); go.gain.exponentialRampToValueAtTime(0.0001, I + 4.2)
  lpo.connect(go).connect(bus)
  ;[73.42, 110, 146.83, 174.61, 220, 293.66].forEach((f, i) => [-6, 6].forEach((d) => {
    const o = c.createOscillator(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = d
    const g = c.createGain(); g.gain.value = 0.07 / (1 + i * 0.3); o.connect(g).connect(lpo); o.start(I); o.stop(I + 4.3)
  }))

  ;[523.25, 790, 1250, 1760].forEach((f, i) => {                                                  // ringing overtones
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, I); g.gain.exponentialRampToValueAtTime(0.035 / (1 + i * 0.5), I + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, I + 2.6 + i * 0.4)
    o.connect(g).connect(bus); o.start(I); o.stop(I + 3.8)
  })
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) holdStop(true) })
