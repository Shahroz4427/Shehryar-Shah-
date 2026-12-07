// Black-hole sound effects — synthesised with the Web Audio API (no audio files, nothing to download or license).
let ctx = null, master = null, noiseBuf = null
let enabled = true
try { enabled = localStorage.getItem('bh-sound') !== 'off' } catch {}

export const isSoundOn = () => enabled
export function setSoundOn(v) { enabled = v; try { localStorage.setItem('bh-sound', v ? 'on' : 'off') } catch {}  }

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

// gamma-ray burst: charge whine -> bright crack + deep sub drop + ringing tail (the crack lands ~0.24s after the call)
export function gamma() {
  if (!enabled) return
  const c = ensure(); if (!c) return
  const t = c.currentTime, out = c.createGain(); out.connect(master)
  const w = c.createOscillator(); w.type = 'sawtooth'
  w.frequency.setValueAtTime(260, t); w.frequency.exponentialRampToValueAtTime(3600, t + 0.28)
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4
  bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(5200, t + 0.28)
  const gw = c.createGain(); gw.gain.setValueAtTime(0.0001, t); gw.gain.exponentialRampToValueAtTime(0.16, t + 0.2); gw.gain.exponentialRampToValueAtTime(0.0001, t + 0.34)
  w.connect(bp).connect(gw).connect(out); w.start(t); w.stop(t + 0.36)

  const n = noise(c), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800
  const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t + 0.24); gn.gain.exponentialRampToValueAtTime(0.55, t + 0.26); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
  n.connect(hp).connect(gn).connect(out); n.start(t + 0.24); n.stop(t + 0.95)

  const o = c.createOscillator(); o.type = 'sine'
  o.frequency.setValueAtTime(80, t + 0.24); o.frequency.exponentialRampToValueAtTime(20, t + 1.6)
  const go = c.createGain(); go.gain.setValueAtTime(0.0001, t + 0.24); go.gain.exponentialRampToValueAtTime(0.9, t + 0.27); go.gain.exponentialRampToValueAtTime(0.0001, t + 1.7)
  o.connect(go).connect(out); o.start(t + 0.24); o.stop(t + 1.75)

  const r = c.createOscillator(); r.type = 'sine'
  r.frequency.setValueAtTime(4200, t + 0.24); r.frequency.exponentialRampToValueAtTime(2600, t + 1.8)
  const gr = c.createGain(); gr.gain.setValueAtTime(0.0001, t + 0.24); gr.gain.exponentialRampToValueAtTime(0.035, t + 0.3); gr.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)
  r.connect(gr).connect(out); r.start(t + 0.24); r.stop(t + 1.95)
}
