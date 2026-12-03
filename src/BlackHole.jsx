import { useRef, useMemo, useEffect, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { AdditiveBlending, MathUtils } from 'three'

const mouse = { x: 0, y: 0 }
if (typeof window !== 'undefined')
  window.addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -((e.clientY / innerHeight) * 2 - 1) }, { passive: true })

const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

const frag = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uIncl;
uniform float uPull;    // 0..1 while pressed
uniform float uPhase;   // spin phase (speeds up while pressed)
uniform float uBurst;   // 0..1 shockwave progress, -1 = none

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float v = 0.0; float a = 0.5; for(int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

vec3 ramp(float t){
  vec3 c1 = vec3(0.42, 0.06, 0.02);
  vec3 c2 = vec3(1.0, 0.40, 0.07);
  vec3 c3 = vec3(1.0, 0.80, 0.52);
  vec3 c4 = vec3(1.0, 0.97, 0.90);
  if(t < 0.4) return mix(c1, c2, t / 0.4);
  if(t < 0.75) return mix(c2, c3, (t - 0.4) / 0.35);
  return mix(c3, c4, (t - 0.75) / 0.25);
}

vec3 diskEmit(float r, float a, float rin, float rout){
  if(r < rin || r > rout) return vec3(0.0);
  float u = (r - rin) / (rout - rin);
  float edge = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.5, 1.0, u));
  float aa = a + uPhase * 0.5 / (r * sqrt(r));            // Keplerian: inner gas spins faster
  vec2 q = vec2(cos(aa), sin(aa)) * r * 4.5;
  float n = fbm(q);
  float n2 = fbm(q * 3.1 + 7.3);
  float dens = edge * (0.35 + 1.1 * n) * (0.55 + 0.9 * n2);
  float dop = 1.0 - 0.65 * cos(a);                       // relativistic beaming: one side brighter
  return ramp(clamp(1.0 - u, 0.0, 1.0)) * dens * dop * (0.9 + 2.6 * pow(1.0 - u, 2.2));
}

void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  float Rs = 0.30 * (1.0 + 0.10 * uPull);               // event horizon grows while held
  float r = length(p);
  float pa = atan(p.y, p.x);
  vec2 d = vec2(p.x, p.y / uIncl);                       // inclined disk plane
  float rd = length(d);
  float ad = atan(d.y, d.x);

  float ring = exp(-pow((r - Rs * 1.1) / 0.012, 2.0)) * 2.4;                       // photon ring
  float swirl = 0.45 + 0.55 * fbm(vec2(cos(pa + uTime * 0.25), sin(pa + uTime * 0.25)) * 2.0 + r * 6.0);
  float halo = exp(-pow((r - Rs * (1.55 + 0.25 * uPull)) / 0.14, 2.0)) * swirl * (0.7 + 0.5 * sin(pa + 1.57)); // lensed light
  vec3 base = vec3(1.0, 0.86, 0.62) * ring + ramp(0.62) * halo * 1.1 + vec3(1.0, 0.45, 0.12) * exp(-r * 2.6) * 0.07;
  if(uBurst >= 0.0){                                     // shockwave released when you let go
    float rr = Rs * 1.1 + uBurst * 0.62;
    float w = 0.03 + uBurst * 0.05;
    base += ramp(0.85) * exp(-pow((r - rr) / w, 2.0)) * (1.0 - uBurst) * 2.4;
    base += vec3(1.0, 0.7, 0.4) * exp(-r * 3.0) * (1.0 - uBurst) * 0.6;
  }
  base *= smoothstep(Rs * 0.99, Rs * 1.01, r);

  vec3 e = base;
  vec3 ds = diskEmit(rd, ad, 0.42, 1.0);
  if(d.y < 0.0 || r > Rs) e += ds;                       // near half crosses the hole, far half is hidden by it

  e *= 1.0 - smoothstep(0.80, 1.0, r);                   // fade to nothing before the plane edge (no visible square)
  e *= 1.0 + 1.1 * uPull;                                // brighter while held
  e = 1.0 - exp(-e * 1.25);                              // soft tone-map
  float lum = max(e.r, max(e.g, e.b));
  float hole = 1.0 - smoothstep(Rs * 0.985, Rs, r);
  float alpha = clamp(max(lum, hole), 0.0, 1.0);
  gl_FragColor = vec4(e / max(alpha, 0.001), alpha);
}
`

function Hole({ mobile, press }) {
  const roll = useRef(), tilt = useRef(), spin = useRef(), hole = useRef(), pmat = useRef()
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uIncl: { value: 0.26 }, uPull: { value: 0 }, uPhase: { value: 0 }, uBurst: { value: -1 } }), [])
  const N = mobile ? 650 : 1500
  const pos = useMemo(() => {
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const r = 1.35 + Math.pow(Math.random(), 1.5) * 1.5, th = Math.random() * Math.PI * 2
      a[i * 3] = Math.cos(th) * r; a[i * 3 + 1] = (Math.random() - 0.5) * 0.09 * r; a[i * 3 + 2] = Math.sin(th) * r
    }
    return a
  }, [N])
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime
    uniforms.uTime.value = t
    uniforms.uIncl.value = MathUtils.damp(uniforms.uIncl.value, 0.26 + mouse.y * 0.07, 3, dt)
    tilt.current.rotation.x = Math.asin(uniforms.uIncl.value)          // particle disk follows the shader's inclination
    roll.current.rotation.z = MathUtils.damp(roll.current.rotation.z, mouse.x * 0.12 + Math.sin(t * 0.35) * 0.05, 2.5, dt)
    // ---- press & hold: gravity pulls everything in, release throws a shockwave ----
    const P = press.current
    P.pull = MathUtils.damp(P.pull, P.down ? 1 : 0, P.down ? 3.5 : 5, dt)
    P.phase += dt * (1 + 3.5 * P.pull)
    if (P.burst >= 0) { P.burst += dt * 0.85; if (P.burst > 1) P.burst = -1 }
    P.scale = MathUtils.damp(P.scale, P.down ? 0.6 : 1, P.down ? 3 : 4, dt)       // particles sucked in / flung out
    uniforms.uPull.value = P.pull; uniforms.uPhase.value = P.phase; uniforms.uBurst.value = P.burst
    spin.current.scale.setScalar(P.scale)
    pmat.current.opacity = 0.85 * MathUtils.clamp(1 - (P.scale - 1) * 1.6, 0.25, 1)
    spin.current.rotation.y -= dt * 0.28 * (1 + 4 * P.pull)
    hole.current.scale.setScalar(1 + 0.10 * P.pull)
    const j = P.pull * 0.015; roll.current.position.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0)   // rumble
  })
  return (
    <group ref={roll}>
      <mesh ref={hole}><circleGeometry args={[0.9, 64]} /><meshBasicMaterial color="#000" /></mesh>
      <mesh position={[0, 0, -0.01]} renderOrder={0}>
        <planeGeometry args={[6, 6]} />
        <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthTest={false} depthWrite={false} />
      </mesh>
      <group ref={tilt}>
        <points ref={spin} renderOrder={1}>
          <bufferGeometry><bufferAttribute attach="attributes-position" array={pos} count={N} itemSize={3} /></bufferGeometry>
          <pointsMaterial ref={pmat} size={mobile ? 0.05 : 0.038} color="#ffb36b" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} sizeAttenuation />
        </points>
      </group>
    </group>
  )
}

export default function BlackHole() {
  const wrap = useRef(), [vis, setVis] = useState(true), [used, setUsed] = useState(false)
  const press = useRef({ down: false, pull: 0, phase: 0, burst: -1, scale: 1 })
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 860px)').matches)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { threshold: 0 }); io.observe(wrap.current)
    const mq = window.matchMedia('(max-width: 860px)'), f = () => setMobile(mq.matches); mq.addEventListener('change', f)
    return () => { io.disconnect(); mq.removeEventListener('change', f) }
  }, [])
  useEffect(() => {            // make the canvas re-measure once the page has settled (fixes the off-centre first paint on phones)
    const t1 = setTimeout(() => window.dispatchEvent(new Event('resize')), 120), t2 = setTimeout(() => window.dispatchEvent(new Event('resize')), 1400)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])
  useEffect(() => {            // long-press anywhere over the black hole (window listeners, so text on top never blocks it)
    let timer, sx = 0, sy = 0
    const inside = (e) => { const r = wrap.current?.getBoundingClientRect(); return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }
    const start = (e) => {
      if (e.target.closest?.('a,button,input,textarea,select') || !inside(e)) return
      sx = e.clientX; sy = e.clientY; clearTimeout(timer)
      timer = setTimeout(() => { press.current.down = true; setUsed(true); navigator.vibrate?.(15) }, 260)
    }
    const end = () => { clearTimeout(timer); const P = press.current; if (P.down) { P.down = false; P.burst = 0; P.scale = 1.3; navigator.vibrate?.(25) } }
    const move = (e) => { if (!press.current.down && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) clearTimeout(timer) }
    window.addEventListener('pointerdown', start); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('pointermove', move, { passive: true })
    return () => { clearTimeout(timer); window.removeEventListener('pointerdown', start); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('pointermove', move) }
  }, [])
  return (
    <div ref={wrap} className="bhWrap">
      <Canvas dpr={[1, mobile ? 1.5 : 1.75]} camera={{ position: [0, 0, 11], fov: 35 }} frameloop={vis ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <Hole mobile={mobile} press={press} />
      </Canvas>
      <span className={`bhHint ${used ? 'used' : ''}`}>Press &amp; hold</span>
    </div>
  )
}
