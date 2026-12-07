// Black-hole sound effects — synthesised with the Web Audio API (no audio files, nothing to download or license).
let ctx = null, master = null, hold = null, noiseBuf = null
let enabled = true
try { enabled = localStorage.getItem('bh-sound') !== 'off' } catch {}

export const isSoundOn = () => enabled
export function setSoundOn(v) { enabled = v; try { localStorage.setItem('bh-sound', v ? 'on' : 'off') } catch {} ; if (!v) holdStop(true) }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.5
    master.connect(comp); comp.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
// call inside a user gesture (pointerdown / pointerup) — browsers, iOS especially, only allow audio after one
export function unlock() {
  const c = ensure(); if (!c) return
  const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0)
}
function noise(c) {
  if (!noiseBuf) {
    const len = c.sampleRate * 2; noiseBuf = c.createBuffer(1, len, c.sampleRate)
    const d = noiseBuf.getChannelData(0); let last = 0
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }   // brown noise
  }
  const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s
}

// soft "engage" blip when the hold kicks in
export function engage() {
  if (!enabled) return
  const c = ensure(); if (!c) return
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain()
  o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(820, t + 0.12)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.22)
}

// while held: rising gravity rumble + sucking wind + a thin shimmer
export function holdStart() {
  if (!enabled) return
  const c = ensure(); if (!c || hold) return
  const t = c.currentTime
  const fade = c.createGain(); fade.gain.value = 1; fade.connect(master)
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.9, t + 0.6); g.connect(fade)

  const o1 = c.createOscillator(); o1.type = 'sine'
  o1.frequency.setValueAtTime(52, t); o1.frequency.exponentialRampToValueAtTime(130, t + 2.4)
  const g1 = c.createGain(); g1.gain.value = 0.22; o1.connect(g1).connect(g)

  const o2 = c.createOscillator(); o2.type = 'sawtooth'
  o2.frequency.setValueAtTime(38, t); o2.frequency.exponentialRampToValueAtTime(70, t + 2.4)
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'
  lp.frequency.setValueAtTime(120, t); lp.frequency.exponentialRampToValueAtTime(700, t + 2.4)
  const g2 = c.createGain(); g2.gain.value = 0.1; o2.connect(lp).connect(g2).connect(g)

  const n = noise(c), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1
  bp.frequency.setValueAtTime(180, t); bp.frequency.exponentialRampToValueAtTime(1400, t + 2.4)
  const g3 = c.createGain(); g3.gain.setValueAtTime(0.0001, t); g3.gain.exponentialRampToValueAtTime(0.22, t + 1.6)
  n.connect(bp).connect(g3).connect(g)

  const o3 = c.createOscillator(); o3.type = 'sine'
  o3.frequency.setValueAtTime(600, t); o3.frequency.exponentialRampToValueAtTime(1900, t + 2.4)
  const g4 = c.createGain(); g4.gain.setValueAtTime(0.0001, t); g4.gain.exponentialRampToValueAtTime(0.02, t + 2.2)
  o3.connect(g4).connect(g)

  const nodes = [o1, o2, n, o3]; nodes.forEach((x) => x.start(t))
  hold = { fade, nodes }
}
export function holdStop(quick) {
  if (!hold || !ctx) return
  const t = ctx.currentTime, h = hold; hold = null
  h.fade.gain.setTargetAtTime(0.0001, t, quick ? 0.02 : 0.07)
  h.nodes.forEach((n) => { try { n.stop(t + 0.4) } catch {} })
}

// on release: deep boom + sweeping whoosh + falling shimmer (matches the shockwave)
export function burst() {
  if (!enabled) return
  const c = ensure(); if (!c) return
  const t = c.currentTime, out = c.createGain(); out.connect(master)

  const o = c.createOscillator(); o.type = 'sine'
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.9)
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0)
  o.connect(g).connect(out); o.start(t); o.stop(t + 1.05)

  const n = noise(c), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8
  lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(180, t + 1.3)
  const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.5, t + 0.03); gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.4)
  n.connect(lp).connect(gn).connect(out); n.start(t); n.stop(t + 1.5)

  const s = c.createOscillator(); s.type = 'triangle'
  s.frequency.setValueAtTime(1500, t); s.frequency.exponentialRampToValueAtTime(260, t + 0.7)
  const gs = c.createGain(); gs.gain.setValueAtTime(0.0001, t); gs.gain.exponentialRampToValueAtTime(0.07, t + 0.02); gs.gain.exponentialRampToValueAtTime(0.0001, t + 0.8)
  s.connect(gs).connect(out); s.start(t); s.stop(t + 0.85)
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) holdStop(true) })
