import { useEffect, useRef, useState } from 'react'
import { Px } from './Px.jsx'
import { MOOSE, FAC2 } from './sprites.js'

const words = ['GNOME', 'GIFT', 'XMAS', 'HOHO', 'HAPPY NEW YEAR', 'ON MY WAY', 'SANTA CLAUS', 'DEDMOROZ', 'DEER', 'JINGLE BELLS', 'LET IT SNOW', 'MAGIC DELIVERY']
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export default function DeerProgress({ n, t }) {
  const root = useRef(null), deer = useRef(null), timer = useRef(null), last = useRef(-1), nextId = useRef(0)
  const [particles, setParticles] = useState([])
  useEffect(() => () => clearTimeout(timer.current), [])
  function explode() {
    const area = root.current.getBoundingClientRect(), origin = deer.current.querySelector('svg').getBoundingClientRect()
    // The deer occupies the right side of the combined sleigh/deer sprite.
    const x = origin.left - area.left + origin.width * .78, y = origin.top - area.top + origin.height * .52
    let start = Math.floor(Math.random() * words.length)
    if (start === last.current) start = (start + 1) % words.length
    last.current = start
    const batch = ++nextId.current
    const targets = [ { x: area.width * .25, y: 16 }, { x: area.width * .72, y: 36 }, { x: area.width * .29, y: area.height - 15 }, { x: area.width * .72, y: area.height - 39 } ]
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
    setParticles(targets.map((target, i) => {
      const text = words[(start + i * 3) % words.length]
      const size = [7, 10, 8, 9][(start + i) % 4]
      ctx.font = `400 ${size}px "Press Start 2P"`
      const half = Math.ceil(ctx.measureText(text).width / 2) + 4
      return { id: `${batch}-${i}`, text, x, y, size, dx: clamp(target.x, half, area.width - half) - x, dy: clamp(target.y, 11, area.height - 11) - y, delay: i * 25 }
    }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setParticles([]), 780)
  }
  const progress = t ? Math.round(n / t * 100) : 0
  return <div className="fly deer-progress" ref={root}>
    <div className="trk"><div className="path" /><div className="pdone" style={{ width: progress + '%' }} /><div className="rider" style={{ '--p': progress }}>
      <button ref={deer} className="spin" aria-label="Олень: праздничный взрыв" onClick={explode}><Px m={MOOSE} s={3} /></button>
    </div></div>
    <div className="fac"><Px m={FAC2} s={4} pal={{ W: '#f3eedc', D: '#8aa597' }} /><b /><b /><b /></div>
    <div className="deer-words" aria-hidden="true">{particles.map(p => <span className="deer-word" key={p.id} style={{ left: p.x, top: p.y, '--dx': p.dx + 'px', '--dy': p.dy + 'px', '--word-size': p.size + 'px', animationDelay: p.delay + 'ms' }}><span>{p.text}</span></span>)}</div>
  </div>
}
