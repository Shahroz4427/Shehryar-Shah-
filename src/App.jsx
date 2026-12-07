import { useEffect, useRef, useState, memo, lazy, Suspense } from 'react'
import { motion, AnimatePresence, useScroll, useTransform, useMotionValueEvent, useInView, animate } from 'framer-motion'
import Lenis from 'lenis'
import { SiWordpress, SiWoocommerce, SiShopify, SiReact, SiNodedotjs, SiMongodb, SiExpress } from 'react-icons/si'
import { ArrowUpRight, ArrowRight, Download, Mail, Phone, MapPin, Sun, Moon, Monitor, MessageCircle, Globe, ShoppingCart, ShoppingBag, Server, Palette, Gauge, CreditCard, Wrench, Send, Code2, Calendar, Menu, X, Volume2, VolumeX } from 'lucide-react'
import { isSoundOn, setSoundOn, unlock } from './sound'
import { profile, projects, experience, education, stack, steps, services, alsoComfortable } from './data'

const BlackHole = lazy(() => import('./BlackHole'))   // three.js is loaded only when needed
const WEBGL = (() => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))) } catch { return false } })()
const TECH_ICONS = { WordPress: SiWordpress, WooCommerce: SiWoocommerce, Shopify: SiShopify, React: SiReact, 'Node.js': SiNodedotjs, MongoDB: SiMongodb, Express: SiExpress }
const ease = [0.22, 1, 0.36, 1]
const IDS = ['top', 'about', 'work', 'portfolio', 'experience', 'skills', 'education', 'contact']
const LINKS = [['Home', 'top'], ['About', 'about'], ['Work', 'work'], ['Portfolio', 'portfolio'], ['Experience', 'experience'], ['Skills', 'skills'], ['Education', 'education'], ['Contact', 'contact']]
const SVC = [Globe, ShoppingCart, ShoppingBag, Server, Palette, Gauge, CreditCard, Wrench]

const Reveal = ({ children, delay = 0, y = 28, className }) => (
  <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, delay, ease }}>{children}</motion.div>
)
const Head = ({ eyebrow, title, sub, left }) => (
  <Reveal className={`head ${left ? '' : 'center'}`}><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{sub && <p className="muted">{sub}</p>}</Reveal>
)

function useMedia(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [q])
  return m
}

function Count({ to, suf = '+' }) {
  const ref = useRef(), inView = useInView(ref, { once: true }), [n, setN] = useState(0)
  useEffect(() => { if (!inView) return; const c = animate(0, to, { duration: 1.8, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) }); return () => c.stop() }, [inView, to])
  return <span ref={ref}>{n}{suf}</span>
}

function Typewriter({ words }) {
  const [i, setI] = useState(0), [t, setT] = useState(''), [del, setDel] = useState(false)
  useEffect(() => {
    const w = words[i]
    const id = setTimeout(() => {
      if (!del) { setT(w.slice(0, t.length + 1)); if (t.length + 1 === w.length) setTimeout(() => setDel(true), 1300) }
      else { setT(w.slice(0, t.length - 1)); if (t.length - 1 <= 0) { setDel(false); setI((i + 1) % words.length) } }
    }, del ? 35 : 75)
    return () => clearTimeout(id)
  }, [t, del, i])
  return <span>{t}<span className="caret">|</span></span>
}

const Thumb = memo(function Thumb({ p, big }) {
  if (p.image) return <img className="thumb" src={p.image} alt={p.t} />
  return (
    <div className="thumb mock" style={{ background: `linear-gradient(135deg, ${p.c1}, ${p.c2})` }}>
      <div className="dots"><i /><i /><i /></div>
      <div className="bars"><b style={{ width: '55%' }} /><b style={{ width: '80%' }} /><b style={{ width: '38%' }} /></div>
      <div className="tiles"><u /><u /><u /></div>
      {big && <span className="mockTitle">{p.t}</span>}
    </div>
  )
})

function Nav({ active, theme, setTheme }) {
  const [open, setOpen] = useState(false)
  return (
    <motion.header className="nav" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.9, ease, delay: 0.1 }}>
      <a href="#top" className="logo"><span className="lg"><Code2 size={14} /></span>{profile.name}</a>
      <nav>{LINKS.map(([l, id]) => <a key={l} href={`#${id}`} className={active === id ? 'on' : ''}>{l}</a>)}</nav>
      <div className="navR"><a href="#contact" className="navBtn">Let's Work</a>
        <div className="tog">{[['light', Sun], ['system', Monitor], ['dark', Moon]].map(([k, I]) => <button key={k} className={theme === k ? 'on' : ''} onClick={() => setTheme(k)} aria-label={k}><I size={12} /></button>)}</div>
        <button className="burger" onClick={() => setOpen((o) => !o)} aria-label="Menu">{open ? <X size={18} /> : <Menu size={18} />}</button></div>
      {open && <div className="mnav">{LINKS.map(([l, id]) => <a key={l} href={`#${id}`} onClick={() => setOpen(false)} className={active === id ? 'on' : ''}>{l}</a>)}
        <a href="#contact" className="mcta" onClick={() => setOpen(false)}>Let's Work</a></div>}
    </motion.header>
  )
}

function SoundToggle() {
  const [on, setOn] = useState(isSoundOn())
  return (
    <button className="bhSound" aria-label={on ? 'Mute black hole sound' : 'Unmute black hole sound'} aria-pressed={on} title={on ? 'Sound on' : 'Sound off'}
      onClick={() => { const v = !on; setOn(v); setSoundOn(v); if (v) unlock() }}>{on ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
  )
}

function Hero() {
  const fl = (d) => ({ animate: { y: [0, -10, 0] }, transition: { duration: 6 + d, repeat: Infinity, ease: 'easeInOut' } })
  const pos = ['hc0', 'hc1', 'hc2']
  return (
    <section id="top" className="hero wrap">
      <div className="heroL">
        <Reveal><span className="eyebrow"><i />WordPress <b>•</b> MERN <b>•</b> Vibe Coding</span></Reveal>
        <Reveal delay={0.08}><h1>I build websites & web apps that actually <em>ship.</em></h1></Reveal>
        <Reveal delay={0.16}><div className="type"><Typewriter words={profile.roles} /></div></Reveal>
        <Reveal delay={0.24}><p className="muted lead">WordPress developer, MERN stack developer and vibe coder. I build custom websites, WooCommerce & Shopify stores and full-stack apps — with a strong focus on collaboration, user experience and speed.</p></Reveal>
        <Reveal delay={0.32} className="stats">{profile.stats.map((s) => <div key={s.l}><b><Count to={s.n} suf={s.s} /></b><span>{s.l}</span></div>)}</Reveal>
        <Reveal delay={0.4} className="core"><span className="mini">Core stack</span>{profile.stack.map((s) => { const I = TECH_ICONS[s]; return <span key={s} className="core1">{I ? <I size={14} /> : <i />}{s}</span> })}</Reveal>
        <Reveal delay={0.48} className="ctas">
          <a href="#portfolio" className="btn">View My Work <ArrowRight size={15} /></a>
          <a href="#contact" className="btn ghost">Let's Work Together</a>
          <a href={profile.cv} className="btn ghost"><Download size={15} />Download CV</a>
        </Reveal>
      </div>
      <div className="heroR">
        {WEBGL ? <Suspense fallback={<div className="bhFallback" />}><BlackHole /></Suspense> : <div className="bhFallback" />}
        <p className="turn">Turning ideas<br />into real products<br />— {profile.name}.</p>
      </div>
      <SoundToggle />
    </section>
  )
}

function Laptop() {
  const ref = useRef(), [idx, setIdx] = useState(0), n = projects.length, mob = useMedia('(max-width: 860px)')
  const { scrollYProgress: sp } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  // GIF choreography: closed & diagonal (right) -> swings left & levels (title fades, slides right) -> lid opens -> projects flip -> scrolls on, never closes
  const tilt = useTransform(sp, [0, 0.2, 0.365], [-52, -26, -9])      // negative = camera looks DOWN on the laptop
  const yaw = useTransform(sp, [0, 0.2], [-30, 0])
  const lid = useTransform(sp, [0, 0.255, 0.383], [-90, -90, 6])
  const scale = useTransform(sp, [0, 0.22, 0.365], mob ? [0.86, 1, 1] : [1.15, 1, 1])
  const x = useTransform(sp, [0, 0.22], mob ? ['0vw', '0vw'] : ['12vw', '-15vw'])             // right -> left
  const y = useTransform(sp, [0, 0.2, 0.365], mob ? ['16svh', '4svh', '-12svh'] : ['-2vh', '10vh', '0vh'])
  const capO = useTransform(sp, [0.347, 0.42], [0, 1])
  const headO = useTransform(sp, [0, 0.037, 0.119], mob ? [1, 1, 0] : [0, 1, 0]), headX = useTransform(sp, [0, 0.119], mob ? ['0vw', '0vw'] : ['0vw', '9vw'])  // left -> right
  useMotionValueEvent(sp, 'change', (v) => setIdx(Math.min(n - 1, Math.max(0, Math.floor(((v - 0.42) / 0.58) * n)))))
  const p = projects[idx]
  return (
    <section id="showcase" className="laptopSec" ref={ref}>
      <div className="sticky">
        <motion.div className="lhead" style={{ opacity: headO, x: headX }}><span className="eyebrow">Selected work · in motion</span>
          <h2>Products that ship, <em>opened up.</em></h2><p className="muted">Scroll to open the laptop and flip through real projects.</p></motion.div>
        <motion.div className="stage3d" style={{ scale, x, y }}>
          <motion.div className="rig" style={{ rotateX: tilt, rotateY: yaw }}>
            <div className="deck"><div className="keys" /><div className="pad" /></div><div className="lip" />
            <motion.div className="lidw" style={{ rotateX: lid }}>
              <div className="lidFront"><div className="screen">
                <AnimatePresence><motion.div key={idx} className="slide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.55 }}><Thumb p={p} big /></motion.div></AnimatePresence>
              </div></div>
              <div className="lidBack"><span>{profile.initials}</span></div>
            </motion.div>
          </motion.div>
        </motion.div>
        <motion.div className="lcap" style={{ opacity: capO }}>
          <small className="count">{String(idx + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</small>
          <AnimatePresence mode="wait"><motion.div key={idx} initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }} transition={{ duration: 0.35 }}>
            <h3>{p.t}</h3><small className="tagsU">{p.tag}</small><p className="muted">{p.d}</p><a href={`#/work/${p.slug}`} className="link">View project <ArrowUpRight size={14} /></a></motion.div></AnimatePresence>
        </motion.div>
        <motion.div className="pdots" style={{ opacity: capO }}>{projects.map((_, k) => <i key={k} className={k === idx ? 'on' : ''} />)}</motion.div>
      </div>
    </section>
  )
}

function About() {
  const focus = ['Custom WordPress websites, themes and Elementor builds', 'WooCommerce, Shopify and OpenCart stores with payment gateways', 'MERN stack apps: MongoDB, Express, React and Node.js', 'Vibe coding: shipping fast with AI-assisted development', 'Speed optimization, SEO and ongoing maintenance']
  return (
    <section id="about" className="wrap sec">
      <Head eyebrow="About Me" title="Full-stack developer, product-minded." />
      <div className="aboutGrid">
        <Reveal className="aboutL">
          <div className="who"><img className="avatar" src={profile.photo} alt={profile.full} /><div><h3>{profile.full}</h3><span className="muted">WordPress · MERN · Vibe Coder</span></div></div>
          <p>Goal-oriented web developer with over 2 years of experience creating custom websites. Strong focus on collaboration, user experience and speed. Skilled in web design and SEO to enhance visibility.</p>
          <p className="muted">Beyond WordPress, I build full-stack MERN applications and use AI-assisted "vibe coding" to prototype and ship ideas faster, without losing quality.</p>
          <div className="tags"><span><MapPin size={12} />{profile.city}</span><span>WordPress</span><span>MERN</span><span>Vibe Coding</span></div></Reveal>
        <Reveal delay={0.12} className="card0 pad"><h4>What I focus on</h4><ul className="focus">{focus.map((f) => <li key={f}>{f}</li>)}</ul></Reveal>
      </div>
    </section>
  )
}

function ProjCard({ p, featured }) {
  return (
    <div className={`pc card0 ${featured ? 'feat' : ''}`}>
      <div className="pcImg"><Thumb p={p} /><span className="ovl">{featured ? 'Full-Stack' : p.label}</span></div>
      <div className="pcBody">
        <div className="stackRow"><span className="chip">{featured ? 'Featured · ' : ''}{p.label}</span><span className="chip">{p.cat}</span></div>
        {featured && <small className="fe">Featured · {p.cat}</small>}
        <div className="ptr"><h3>{p.t}</h3><span className="chip lbl">{p.label}</span></div><p className="muted">{p.d}</p>
        <div className="tags">{p.stack.map((x) => <span key={x}>{x}</span>)}</div>
        <div className="ctas">{p.url !== '#' && <a href={p.url} target="_blank" rel="noreferrer" className="btn sm">Live / Demo</a>}
          <a href={`#/work/${p.slug}`} className="btn sm ghost">Read Case Study</a><small className="muted">Code on request</small></div>
      </div>
    </div>
  )
}

function Work() {
  return (
    <section id="work" className="wrap sec">
      <Head eyebrow="Selected Work" title="Selected Production Work" sub="Websites, online stores and full-stack apps — from WordPress and Shopify to custom MERN builds." />
      <Reveal><ProjCard p={projects[0]} featured /></Reveal>
      <div className="workGrid">{projects.slice(1).map((p, k) => <Reveal key={p.slug} delay={(k % 2) * 0.08}><ProjCard p={p} /></Reveal>)}</div>
      <Reveal className="center"><a href="#/work" className="btn ghost" style={{ marginTop: 30 }}>View all case studies <ArrowUpRight size={15} /></a></Reveal>
    </section>
  )
}

function DeckCard({ p, i, sp, last, mob }) {
  const tr = useTransform(sp, (v) => {
    const d = i - Math.min(1, Math.max(0, v)) * last
    if (d < 0) { const q = Math.min(1, -d); return mob ? `translate3d(${-q * 30}px,${q * 150}px,${q * 280}px) rotateX(${q * 14}deg)` : `translate3d(${-q * 700}px,${-q * 30}px,${q * 320}px) rotateY(${-q * 12}deg)` }
    return mob ? `translate3d(${d * 10}px,${-d * 30}px,${-d * 110}px)` : `translate3d(${d * 80}px,${-d * 34}px,${-d * 190}px)`
  })
  const op = useTransform(sp, (v) => { const d = i - Math.min(1, Math.max(0, v)) * last; return d < 0 ? 1 - Math.min(1, -d) : Math.max(0, 1 - d * (mob ? 0.16 : 0.25)) })
  return <motion.div className="dc" style={{ transform: tr, opacity: op }}><Thumb p={p} big /></motion.div>
}

function Deck() {
  const [cat, setCat] = useState('All'), [mode, setMode] = useState('3d'), [cur, setCur] = useState(0), mob = useMedia('(max-width: 860px)')
  const list = cat === 'All' ? projects : projects.filter((p) => p.cat === cat)
  const last = Math.max(0, list.length - 1), ref = useRef()
  const { scrollYProgress: sp } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(sp, 'change', (v) => setCur(Math.round(Math.min(1, Math.max(0, v)) * last)))
  const barH = useTransform(sp, (v) => `${Math.min(1, Math.max(0, v)) * 100}%`)
  const ci = Math.min(cur, last), c = list[ci] || projects[0]
  return (
    <>
      <section id="portfolio" className="wrap sec deckHead">
        <Head eyebrow="My Portfolio" title="Featured Works" sub="Explore my work across different categories, from WordPress sites and online stores to full-stack MERN apps." />
        <Reveal className="ctrl">
          <div className="seg">{[['3d', 'Overview 3D'], ['index', 'Index']].map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div>
          <div className="seg cats">{['All', 'WordPress', 'Shopify', 'MERN'].map((k) => <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{k}</button>)}</div>
        </Reveal>
        {mode === 'index' && <div className="workGrid">{list.map((p) => <ProjCard key={p.slug} p={p} />)}</div>}
      </section>
      <div ref={ref} className="deckSec" style={{ height: mode === '3d' ? `${last * (mob ? 38 : 55) + 100}vh` : 0, overflow: mode === '3d' ? 'visible' : 'hidden' }}>
        <div className="deckSticky">
          <a href="#experience" className="skip">Skip projects <ArrowRight size={13} /></a>
          <div className="deckRig">{list.map((p, i) => <DeckCard key={p.slug} p={p} i={i} sp={sp} last={last} mob={mob} />)}</div>
          <div className="dcap"><small className="count">{String(ci + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</small>
            <h3>{c.t}</h3><small className="tagsU">{c.tag}</small><a href={`#/work/${c.slug}`} className="link">View project <ArrowUpRight size={14} /></a></div>
          <div className="vbar"><motion.i style={{ height: barH }} /></div>
        </div>
      </div>
    </>
  )
}

function Experience() {
  return (
    <section id="experience" className="wrap sec">
      <Head eyebrow="Experience" title="Professional Experience" sub="A concise history of where I've built websites in production." />
      <div className="tline">{experience.map((e, k) => (
        <Reveal key={e.co} delay={k * 0.1} className="tli"><i className="tdot" /><div className="card0 pad">
          <span className="chip"><Calendar size={12} />{e.y}</span><h3>{e.r} <span className="muted">— {e.co}</span></h3>
          <ul className="focus">{e.b.map((x) => <li key={x}>{x}</li>)}</ul><div className="tags">{e.tags.map((x) => <span key={x}>{x}</span>)}</div></div></Reveal>
      ))}</div>
    </section>
  )
}

function Skills() {
  return (
    <section id="skills" className="wrap sec">
      <Head eyebrow="Tech Stack" title="Technologies I ship with" sub="Organized by where each technology fits in the product stack — not by arbitrary percentages." />
      <div className="skillGrid">{Object.entries(stack).map(([g, items], k) => (
        <Reveal key={g} delay={k * 0.05}><div className="card0 pad"><h4>{g}</h4><div className="tags">{items.map((s) => <span key={s}>{s}</span>)}</div></div></Reveal>
      ))}</div>
      <Reveal><div className="card0 pad also"><h4>Also comfortable with</h4><p className="muted">{alsoComfortable}</p></div></Reveal>
    </section>
  )
}

function Process() {
  return (
    <section className="wrap sec">
      <Head eyebrow="Process" title="From Idea → Production" sub="A repeatable path I follow so projects move forward without guesswork." />
      <div className="steps">{steps.map(([t, d], k) => (
        <Reveal key={t} delay={k * 0.07}><div className="step"><span className="circ">{String(k + 1).padStart(2, '0')}</span><h4>{t}</h4><p className="muted">{d}</p></div></Reveal>
      ))}</div>
    </section>
  )
}

function Education() {
  return (
    <section id="education" className="wrap sec">
      <Head eyebrow="Education" title="Education" sub="Academic background — kept brief, professional in front." />
      <div className="eduGrid">{education.map((e, k) => (
        <Reveal key={e.t} delay={k * 0.1}><div className="card0 pad"><span className="chip">{e.y}</span><h3>{e.t}</h3><p className="muted">{e.s}</p></div></Reveal>
      ))}</div>
    </section>
  )
}

function Build() {
  return (
    <section className="wrap sec">
      <Head eyebrow="Let's Build" title="Have a product idea?" sub="I can help turn your idea, design or existing website into a polished web product." />
      <div className="svc">{services.map((x, k) => { const I = SVC[k % SVC.length]; return <Reveal key={x} delay={k * 0.04}><div className="card0 svc1"><I size={15} />{x}</div></Reveal> })}</div>
      <Reveal><div className="card0 cta"><h2>Have a website, store or web app that needs shipping?</h2>
        <p className="muted">I turn ideas, designs and existing websites into polished products — and I stay for the deployment and maintenance.</p>
        <div className="ctas c"><a href={`mailto:${profile.email}?subject=Project%20Inquiry`} className="btn"><Mail size={15} />Discuss Your Project</a><a href="#work" className="btn ghost">View My Work <ArrowRight size={15} /></a><a href={profile.cv} className="btn ghost"><Download size={15} />Download CV</a></div></div></Reveal>
    </section>
  )
}

function Contact() {
  const [sent, setSent] = useState(false)
  const submit = (e) => {
    e.preventDefault(); const f = new FormData(e.target)
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(f.get('subject') || 'Project Inquiry')}&body=${encodeURIComponent(`${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`)}`
    setSent(true)
  }
  return (
    <section id="contact" className="wrap sec">
      <Head eyebrow="Get In Touch" title="Let's Work Together" sub="Ready to bring your ideas to life? Let's discuss your project and create something outstanding together." />
      <div className="contactGrid">
        <Reveal className="card0 pad"><h3>Contact Info</h3><p className="muted">Fill out the form and I will get back to you within 24 hours.</p>
          <a className="link" href={`mailto:${profile.email}`}><Mail size={15} />{profile.email}</a>
          <a className="link" href={`tel:${profile.phone}`}><Phone size={15} />{profile.phone}</a>
          <span className="link"><MapPin size={15} />{profile.city}</span></Reveal>
        <Reveal delay={0.1} className="card0 pad"><form onSubmit={submit}>
          <div className="row2"><input name="name" placeholder="Your Name" required /><input name="email" type="email" placeholder="Email Address" required /></div>
          <input name="subject" placeholder="Subject" /><textarea name="message" rows="4" placeholder="Your Message" required />
          <button className="btn wide">{sent ? 'Opening your mail app…' : <>Send Message <Send size={14} /></>}</button>
          <small className="muted c">Quickest way to reach me is email — <a href={`mailto:${profile.email}`}><b>{profile.email}</b></a></small></form></Reveal>
      </div>
    </section>
  )
}

function WorkIndex() {
  return (
    <section className="wrap sec pageTop">
      <Head eyebrow="Case Studies" title="All case studies" sub="A closer look at the kinds of work I deliver." />
      <div className="workGrid">{projects.map((p) => <ProjCard key={p.slug} p={p} />)}</div>
      <a href="#top" className="btn ghost" style={{ marginTop: 28 }}>← Back home</a>
    </section>
  )
}

function CaseStudy({ slug }) {
  const p = projects.find((x) => x.slug === slug)
  if (!p) return <WorkIndex />
  return (
    <section className="wrap sec pageTop">
      <a className="link" href="#/work">← All case studies</a>
      <div className="head" style={{ marginTop: 18 }}><span className="chip">{p.tag}</span><h2>{p.t}</h2><p className="muted">{p.d}</p></div>
      <div className="card0 cs"><Thumb p={p} big /></div>
      <div className="aboutGrid" style={{ marginTop: 20 }}>
        <div className="card0 pad"><h4>What I built</h4><ul className="focus">{p.points.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div className="card0 pad"><h4>Tech used</h4><div className="tags" style={{ marginTop: 14 }}>{p.stack.map((x) => <span key={x}>{x}</span>)}</div>
          <div className="ctas" style={{ marginTop: 24 }}><a href="#contact" className="btn sm">Start a similar project</a></div></div>
      </div>
    </section>
  )
}

export default function App() {
  const { scrollYProgress: pg } = useScroll()
  const [theme, setTheme] = useState('dark'), [hash, setHash] = useState(window.location.hash), active = useSpy()
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const ap = () => { document.documentElement.dataset.theme = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme }
    ap(); mq.addEventListener('change', ap); return () => mq.removeEventListener('change', ap)
  }, [theme])
  useEffect(() => { const f = () => setHash(window.location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const route = hash.startsWith('#/work') ? hash.slice(2).split('/') : null
  useEffect(() => {
    if (route) window.scrollTo(0, 0)
    else if (hash.length > 1) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 80)
  }, [hash])
  useEffect(() => {   // 3D hover tilt for cards (mouse only; touch devices are skipped)
    const SEL = '.pc,.skillGrid .card0,.tli .card0,.eduGrid .card0,.svc1,.step'
    const move = (e) => {
      if (e.pointerType === 'touch') return
      const el = e.target.closest?.(SEL); if (!el) return
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
      el.style.setProperty('--ry', `${(x - 0.5) * 12}deg`); el.style.setProperty('--rx', `${-(y - 0.5) * 12}deg`)
      el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`)
    }
    const out = (e) => { const el = e.target.closest?.(SEL); if (el && !el.contains(e.relatedTarget)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') } }
    window.addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerout', out)
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerout', out) }
  }, [])
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.09 }); let id
    const raf = (t) => { lenis.raf(t); id = requestAnimationFrame(raf) }; id = requestAnimationFrame(raf)
    return () => { cancelAnimationFrame(id); lenis.destroy() }
  }, [])
  return (<>
    <div className="spots"><i /><i /></div>
    <Nav active={active} theme={theme} setTheme={setTheme} /><motion.div className="prog" style={{ scaleX: pg }} />
    {route ? (route[1] ? <CaseStudy slug={route[1]} /> : <WorkIndex />) : <><Hero /><Laptop /><About /><Work /><Deck /><Experience /><Skills /><Process /><Education /><Build /><Contact /></>}
    <footer className="wrap foot">
      <div className="footTop"><a href="#top" className="logo"><span className="lg"><Code2 size={14} /></span>{profile.name}</a>
        <nav className="footNav">{[['About', 'about'], ['Work', 'work'], ['Experience', 'experience'], ['Skills', 'skills'], ['Contact', 'contact']].map(([l, id]) => <a key={l} href={`#${id}`}>{l}</a>)}</nav></div>
      <p className="muted c">© 2026 {profile.full}. Crafting digital experiences with passion. · Made with ♥ in Karachi</p>
    </footer>
    <a className="chatFab" href="#contact" aria-label="Contact"><MessageCircle size={20} /></a>
    {!route && <div className="sdots">{IDS.map((id) => <a key={id} href={`#${id}`} className={active === id ? 'on' : ''} aria-label={id} />)}</div>}
  </>)
}

function useSpy() {
  const [a, setA] = useState('top')
  useEffect(() => {
    const on = () => { const y = innerHeight * 0.35; let cur = 'top'; IDS.forEach((id) => { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top <= y) cur = id }); setA(cur) }
    on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on)
  }, [])
  return a
}
