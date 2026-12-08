import { useRef, useMemo, useEffect, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, MathUtils } from 'three'
import * as sfx from './sound'

const TAU = Math.PI * 2
const mouse = { x: 0, y: 0 }
if (typeof window !== 'undefined')
  window.addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -((e.clientY / innerHeight) * 2 - 1) }, { passive: true })

/* ---------- 1) lensing layer: dark void + geodesic wireframe + photon ring + warped halo ---------- */
const lensVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const lensFrag = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uIncl;
uniform float uGamma;   // 0..1 gamma-burst progress, -1 = none
uniform float uCharge;  // 0..1 build-up while holding

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float v = 0.0; float a = 0.5; for(int i = 0; i < 3; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
float gauss(float x, float c, float w){ float t = (x - c) / w; return exp(-t * t); }
float gridLine(float x, float w){ float d = abs(fract(x + 0.5) - 0.5); return 1.0 - smoothstep(0.0, w, d); }

void main(){
  vec2 w = (vUv - 0.5) * 12.0;                         // world units (plane is 12 x 12)
  float Rs = 1.0;                                      // shadow radius
  float r = length(w);
  float pa = atan(w.y, w.x);
  float s = sin(pa);
  vec3 whiteC = vec3(0.92, 0.97, 1.0);
  vec3 cyanC  = vec3(0.45, 0.82, 1.0);

  // inside the shadow: faint geodesic wireframe sphere
  vec2 n2 = w / Rs;
  float z = sqrt(max(1.0 - dot(n2, n2), 0.0));
  float lon = atan(n2.x, z) + uTime * 0.12;
  float lat = asin(clamp(n2.y, -1.0, 1.0));
  float g = max(gridLine(lon * 5.0 / 3.14159265, 0.04), gridLine(lat * 6.0 / 3.14159265, 0.04));
  float rim = 1.0 - z; rim = rim * rim;
  vec3 inner = cyanC * g * (0.05 + 0.40 * rim);

  // outside: photon ring + lensed halo arching over the top and under the bottom
  float topW = smoothstep(-0.35, 1.0, s);
  float botW = 1.0 - smoothstep(-1.0, 0.2, s);
  float ring = gauss(r, Rs * 1.035, 0.022) * (1.0 + 2.2 * uCharge * (0.65 + 0.35 * sin(uTime * (10.0 + 40.0 * uCharge))));
  float dop = 1.0 - 0.25 * cos(pa);
  float streak = 0.65 + 0.35 * fbm(vec2(cos(pa + uTime * 0.15), sin(pa + uTime * 0.15)) * 3.0 + r * 7.0);
  float halo = gauss(r, Rs * 1.30, 0.20 * Rs) * (0.35 + 1.15 * topW + 0.45 * botW) * dop;
  float arch = gauss(r, Rs * 1.78, 0.42 * Rs) * topW * 0.35;
  vec3 outer = whiteC * ring * 2.2 + mix(cyanC, whiteC, topW) * (halo * streak * 1.25 + arch);
  outer += cyanC * gridLine(log(max(r, 0.001)) * 4.0, 0.03) * exp(-(r - Rs) * 0.6) * 0.07;   // faint lensed grid
  outer += vec3(0.35, 0.6, 1.0) * exp(-(r - Rs) * 1.6) * 0.10;

  // near side of the disk sweeping across the front / bottom (inclined ellipse)
  float e = length(vec2(w.x, w.y / uIncl));
  float sweep = gauss(e, Rs * 1.62, 0.07) * (1.0 - smoothstep(-0.45 * Rs, 0.05 * Rs, w.y));
  vec3 sweepCol = mix(cyanC, whiteC, 0.6) * sweep * 1.1;

  float outside = smoothstep(Rs - 0.012, Rs, r);       // 0 inside the void
  vec3 col = mix(inner, outer, outside) + sweepCol;
  if(uGamma >= 0.0){                                   // gamma-ray burst: twin relativistic jets out of the poles
    float ay = abs(w.y);
    float prog = 1.0 - (1.0 - uGamma) * (1.0 - uGamma) * (1.0 - uGamma);
    float L = prog * 8.0;                              // jet front races outward
    float env = 1.0 - smoothstep(0.25, 1.0, uGamma);
    float along = smoothstep(Rs * 0.9, Rs * 1.25, ay) * (1.0 - smoothstep(L - 1.2, L, ay));
    float bw = 0.05 + 0.045 * ay;                      // beam widens slowly with distance
    float core = exp(-(w.x * w.x) / (bw * bw));
    float glow = exp(-(w.x * w.x) / (bw * bw * 14.0));
    vec3 jc = mix(vec3(0.62, 0.52, 1.0), vec3(0.96, 0.98, 1.0), core);
    col += jc * (core * 2.6 + glow * 0.9) * along * exp(-ay * 0.18) * env;
    col += whiteC * pow(1.0 - uGamma, 3.0) * exp(-r * 0.45) * 0.9;     // flash
  }
  col *= 1.0 - smoothstep(4.8, 6.0, r);                // fade out well before the plane edge (never a visible square)
  col = 1.0 - exp(-col * 1.3);
  float lum = max(col.r, max(col.g, col.b));
  float alpha = clamp(max(lum, 1.0 - outside), 0.0, 1.0);
  gl_FragColor = vec4(col / max(alpha, 0.001), alpha);
}
`

/* ---------- 2) particle accretion disk: inner orbits faster, white / silver-blue / pale-cyan ---------- */
const ptsVert = `
uniform float uPhase; uniform float uPx; uniform float uScale;
attribute float aR; attribute float aTh; attribute float aY; attribute float aRand;
varying float vR; varying float vRand;
void main(){
  float r = aR * uScale;
  float om = 1.0 / (r * sqrt(r));                      // Keplerian: inner particles rotate faster
  float ang = aTh + uPhase * om * 2.2;
  vec3 pos = vec3(r * cos(ang), aY, r * sin(ang));
  vR = aR; vRand = aRand;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = (0.9 + 2.1 * aRand) * uPx * (22.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`
const ptsFrag = `
precision highp float;
varying float vR; varying float vRand;
uniform float uOpacity;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  if(d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  float t = clamp((vR - 1.7) / 3.7, 0.0, 1.0);
  vec3 white = vec3(0.96, 0.98, 1.0), silver = vec3(0.70, 0.78, 0.95), cyan = vec3(0.55, 0.90, 1.0);
  vec3 col = mix(white, silver, smoothstep(0.0, 0.65, t));
  col = mix(col, cyan, step(0.74, vRand) * 0.85);
  float fade = 1.0 - smoothstep(0.65, 1.0, t);
  gl_FragColor = vec4(col, a * fade * uOpacity * (0.40 + 0.60 * vRand));
}`

/* ---------- 3) glowing orbital trails / streaks ---------- */
const lineVert = `
uniform float uPhase; uniform float uScale; uniform float uSpeed;
attribute float aR; attribute float aTh; attribute float aY; attribute float aK; attribute float aRand;
varying float vA; varying float vT;
void main(){
  float r = aR * uScale;
  float om = 1.0 / (r * sqrt(r));
  float ang = aTh + uPhase * om * 2.2 - aK * (1.5 / aR) * (1.0 + 0.3 * (uSpeed - 1.0));   // tail trails behind the head
  vec3 pos = vec3(r * cos(ang), aY, r * sin(ang));
  vA = pow(1.0 - aK, 1.6) * (0.35 + 0.65 * aRand);
  vT = clamp((aR - 1.7) / 3.7, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`
const lineFrag = `
precision highp float;
varying float vA; varying float vT;
uniform float uOpacity;
void main(){
  vec3 col = mix(vec3(0.95, 0.98, 1.0), vec3(0.50, 0.85, 1.0), vT);
  gl_FragColor = vec4(col, vA * 0.85 * (1.0 - smoothstep(0.7, 1.0, vT)) * uOpacity);
}`

function sampleR() {
  let r = 1.75 + Math.pow(Math.random(), 1.35) * 3.7                         // denser toward the centre
  if (Math.random() < 0.28) r = 1.75 + Math.round((r - 1.75) / 0.5) * 0.5 + (Math.random() - 0.5) * 0.07   // faint orbital lanes
  return r
}

function Stars({ count }) {
  const ref = useRef()
  const pos = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 30 + Math.random() * 25, th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1)
      a[i * 3] = r * Math.sin(ph) * Math.cos(th); a[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th); a[i * 3 + 2] = r * Math.cos(ph)
    }
    return a
  }, [count])
  useFrame((s) => { ref.current.rotation.y = mouse.x * 0.04 + s.clock.elapsedTime * 0.004; ref.current.rotation.x = mouse.y * 0.03 })
  return (
    <points ref={ref} renderOrder={-1}>
      <bufferGeometry><bufferAttribute attach="attributes-position" array={pos} count={count} itemSize={3} /></bufferGeometry>
      <pointsMaterial size={1.3} sizeAttenuation={false} color="#cfe0ff" transparent opacity={0.75} depthWrite={false} />
    </points>
  )
}

function Hole({ mobile, press }) {
  const roll = useRef(), yaw = useRef(), tilt = useRef(), hole = useRef()
  const { camera } = useThree()
  const U = useMemo(() => ({ uTime: { value: 0 }, uIncl: { value: 0.33 }, uPhase: { value: 0 }, uGamma: { value: -1 }, uSpeed: { value: 1 }, uCharge: { value: 0 }, uPx: { value: 1 }, uScale: { value: 1 }, uOpacity: { value: 1 } }), [])

  const pts = useMemo(() => {
    const n = mobile ? 7000 : 18000
    const R = new Float32Array(n), T = new Float32Array(n), Y = new Float32Array(n), Rn = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const r = sampleR(); R[i] = r; T[i] = Math.random() * TAU + Math.sin(r * 2.4) * 0.5      // spiral density bands
      Y[i] = (Math.random() + Math.random() - 1) * 0.06 * r; Rn[i] = Math.random()
    }
    return { n, R, T, Y, Rn, dummy: new Float32Array(n * 3) }
  }, [mobile])

  const trails = useMemo(() => {
    const m = mobile ? 200 : 480, S = 8, V = S + 1, n = m * V
    const R = new Float32Array(n), T = new Float32Array(n), Y = new Float32Array(n), K = new Float32Array(n), Rn = new Float32Array(n)
    const idx = new Uint32Array(m * S * 2)
    for (let i = 0; i < m; i++) {
      const r = sampleR(), th = Math.random() * TAU + Math.sin(r * 2.4) * 0.5, y = (Math.random() + Math.random() - 1) * 0.05 * r, rn = Math.random()
      for (let j = 0; j < V; j++) {
        const k = i * V + j; R[k] = r; T[k] = th; Y[k] = y; K[k] = j / S; Rn[k] = rn
        if (j < S) { const q = (i * S + j) * 2; idx[q] = k; idx[q + 1] = k + 1 }
      }
    }
    return { n, R, T, Y, K, Rn, idx, dummy: new Float32Array(n * 3) }
  }, [mobile])

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime, P = press.current
    // long-press: orbits spin up faster and faster (with a rising hum) -> gamma-ray burst at the end
    const k = MathUtils.clamp(P.held / 2.8, 0, 1)          // ~3 s from press to gamma burst
    P.speed = MathUtils.damp(P.speed, P.down && !P.fired ? 1 + 7 * (1 - (1 - k) * (1 - k)) : 1, 3, dt)   // ramps up fast, then keeps climbing
    P.phase += dt * 0.9 * P.speed
    P.scale = MathUtils.damp(P.scale, 1, 4, dt)
    if (P.down) {
      P.held += dt
      if (!P.whined && P.held > 2.56) { P.whined = true; sfx.gamma() }          // sound leads the flash by ~0.24s
      if (!P.fired && P.held > 2.8) { P.fired = true; P.gamma = 0; P.shake = 1; P.scale = 1.5; navigator.vibrate?.([30, 40, 70]); sfx.holdStop(true); P.onGamma?.() }
    } else P.held = 0
    P.charge = MathUtils.damp(P.charge, P.down && !P.fired ? MathUtils.clamp((P.held - 0.8) / 2.0, 0, 1) : 0, 6, dt)
    if (P.gamma >= 0) { P.gamma += dt / 1.6; if (P.gamma > 1) P.gamma = -1 }
    P.shake = Math.max(0, P.shake - dt * 1.4)
    // mouse parallax: camera drifts, disk swings and tilts
    camera.position.x = MathUtils.damp(camera.position.x, mouse.x * 0.9, 3, dt)
    camera.position.y = MathUtils.damp(camera.position.y, mouse.y * 0.6, 3, dt)
    camera.position.z = MathUtils.damp(camera.position.z, mobile ? 18 : 16.5, 4, dt)
    camera.lookAt(0, 0, 0)
    yaw.current.rotation.y = MathUtils.damp(yaw.current.rotation.y, mouse.x * 0.28 + Math.sin(t * 0.3) * 0.04, 2.5, dt)
    tilt.current.rotation.x = MathUtils.damp(tilt.current.rotation.x, 0.34 + mouse.y * 0.14, 2.5, dt)
    roll.current.rotation.z = MathUtils.damp(roll.current.rotation.z, 0.2 + mouse.x * -0.06, 2.5, dt)
    const j = P.shake * 0.1; roll.current.position.set((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0)   // rumble
    U.uTime.value = t; U.uPhase.value = P.phase; U.uScale.value = P.scale; U.uSpeed.value = P.speed; U.uGamma.value = P.gamma; U.uCharge.value = P.charge
    U.uIncl.value = Math.max(0.12, Math.sin(tilt.current.rotation.x))
    U.uOpacity.value = MathUtils.clamp(1 - (P.scale - 1) * 1.6, 0.25, 1)
    U.uPx.value = s.gl.getPixelRatio()
  })

  return (
    <group ref={roll}>
      <Stars count={mobile ? 500 : 1200} />
      <mesh ref={hole}><circleGeometry args={[1, 64]} /><meshBasicMaterial color="#000" /></mesh>
      <mesh position={[0, 0, -0.01]} renderOrder={0}>
        <planeGeometry args={[12, 12]} />
        <shaderMaterial vertexShader={lensVert} fragmentShader={lensFrag} uniforms={U} transparent depthTest={false} depthWrite={false} />
      </mesh>
      <group ref={yaw}>
        <group ref={tilt}>
          <points frustumCulled={false} renderOrder={1}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" array={pts.dummy} count={pts.n} itemSize={3} />
              <bufferAttribute attach="attributes-aR" array={pts.R} count={pts.n} itemSize={1} />
              <bufferAttribute attach="attributes-aTh" array={pts.T} count={pts.n} itemSize={1} />
              <bufferAttribute attach="attributes-aY" array={pts.Y} count={pts.n} itemSize={1} />
              <bufferAttribute attach="attributes-aRand" array={pts.Rn} count={pts.n} itemSize={1} />
            </bufferGeometry>
            <shaderMaterial vertexShader={ptsVert} fragmentShader={ptsFrag} uniforms={U} transparent depthWrite={false} blending={AdditiveBlending} />
          </points>
          <lineSegments frustumCulled={false} renderOrder={1}>
            <bufferGeometry>
              <bufferAttribute attach="index" array={trails.idx} count={trails.idx.length} itemSize={1} />
              <bufferAttribute attach="attributes-position" array={trails.dummy} count={trails.n} itemSize={3} />
              <bufferAttribute attach="attributes-aR" array={trails.R} count={trails.n} itemSize={1} />
              <bufferAttribute attach="attributes-aTh" array={trails.T} count={trails.n} itemSize={1} />
              <bufferAttribute attach="attributes-aY" array={trails.Y} count={trails.n} itemSize={1} />
              <bufferAttribute attach="attributes-aK" array={trails.K} count={trails.n} itemSize={1} />
              <bufferAttribute attach="attributes-aRand" array={trails.Rn} count={trails.n} itemSize={1} />
            </bufferGeometry>
            <shaderMaterial vertexShader={lineVert} fragmentShader={lineFrag} uniforms={U} transparent depthWrite={false} blending={AdditiveBlending} />
          </lineSegments>
        </group>
      </group>
    </group>
  )
}

export default function BlackHole() {
  const wrap = useRef(), [vis, setVis] = useState(true), [used, setUsed] = useState(false), [gammaSeen, setGammaSeen] = useState(false)
  const press = useRef({ down: false, phase: 0, speed: 1, scale: 1, held: 0, fired: false, whined: false, gamma: -1, charge: 0, shake: 0 })
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 860px)').matches)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { threshold: 0 }); io.observe(wrap.current)
    const mq = window.matchMedia('(max-width: 860px)'), f = () => setMobile(mq.matches); mq.addEventListener('change', f)
    return () => { io.disconnect(); mq.removeEventListener('change', f) }
  }, [])
  useEffect(() => {            // re-measure once the page has settled (keeps the canvas centred on phones)
    const t1 = setTimeout(() => window.dispatchEvent(new Event('resize')), 120), t2 = setTimeout(() => window.dispatchEvent(new Event('resize')), 1400)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [])
  useEffect(() => {            // long-press anywhere over the black hole
    let timer, sx = 0, sy = 0
    const inside = (e) => { const r = wrap.current?.getBoundingClientRect(); return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }
    const start = (e) => {
      if (e.target.closest?.('a,button,input,textarea,select') || !inside(e)) return
      sfx.unlock()
      sx = e.clientX; sy = e.clientY; clearTimeout(timer)
      timer = setTimeout(() => { const P = press.current; P.down = true; P.held = 0; P.fired = false; P.whined = false; P.onGamma = () => setGammaSeen(true); setUsed(true); sfx.holdStart() }, 260)
    }
    const end = () => { clearTimeout(timer); const P = press.current; if (P.down) { P.down = false; if (P.whined && !P.fired) { P.fired = true; P.gamma = 0; P.shake = 1; P.scale = 1.5; sfx.holdStop(true); P.onGamma?.() } else sfx.holdStop() } }   // sound already started -> show the flash too
    const move = (e) => { if (!press.current.down && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) clearTimeout(timer) }
    window.addEventListener('pointerdown', start); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('pointermove', move, { passive: true })
    return () => { clearTimeout(timer); sfx.holdStop(true); window.removeEventListener('pointerdown', start); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('pointermove', move) }
  }, [])
  const label = !used ? 'Press & hold' : !gammaSeen ? 'Hold longer for a gamma burst' : ''
  return (
    <div ref={wrap} className="bhWrap">
      <Canvas dpr={[1, mobile ? 1.5 : 2]} camera={{ position: [0, 0, 18], fov: 35 }} frameloop={vis ? 'always' : 'never'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <Hole mobile={mobile} press={press} />
      </Canvas>
      <span className={`bhHint ${label ? '' : 'used'}`}>{label}</span>
    </div>
  )
}
