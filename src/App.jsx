import { cloneElement, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Px, PixText } from './Px.jsx'
import { glassify, initGlass } from './glass.js'
import { ELF, DEER, GNOME, TREE, GIFT, MOOSE, FAC2, IC, TABS, SF } from './sprites.js'

const people = [['Ты', 'А', 1], ['Данияр', 'Д', 1], ['Айгерим', 'Ай', 1], ['Тимур', 'Т', 0], ['Мадина', 'М', 1], ['Ерлан', 'Е', 1]]

const b5 = { fontWeight: 500, color: '#fff' }

function Sleigh({ n, t }) {
  const p = Math.round((n / t) * 100)
  const trail = []
  for (let i = 0; i < 14; i++)
    trail.push(<i key={i} style={{ left: ((i * 37) % 80) + 'px', top: ((i * 11) % 28) + 'px', animationDelay: (-(i * 0.1)).toFixed(2) + 's' }} />)
  return (
    <div className="fly">
      <div className="trk">
        <div className="path" />
        <div className="pdone" style={{ width: p + '%' }} />
        <div className="rider" style={{ '--p': p }}>
          <div className="tl">{trail}</div>
          <div className="spin"><Px m={MOOSE} s={3} /></div>
          <div className="ho"><PixText lines={['HO HO']} s={2} /></div>
          <div className="ho"><PixText lines={['XMAS']} s={2} /></div>
          <div className="ho"><PixText lines={['HO HO HO']} s={2} /></div>
        </div>
      </div>
      <div className="fac">
        <Px m={FAC2} s={4} pal={{ W: '#f3eedc', D: '#8aa597' }} />
        <b /><b /><b />
      </div>
    </div>
  )
}

const hero = (t, sub, art, c) => (
  <div className="hero">
    <div>
      <h1 className={c || ''} aria-label={c ? 'Gnome Alone' : undefined}>{t}</h1>
      <div className="sub">{sub}</div>
    </div>
    {art}
  </div>
)

function Snow() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        s: 2 + (i % 3),
        left: Math.random() * 96 + '%',
        dur: 7 + Math.random() * 9 + 's',
        delay: -Math.random() * 14 + 's',
      })),
    []
  )
  return (
    <div className="snow">
      {flakes.map((f, i) => (
        <FlakeSvg key={i} f={f} />
      ))}
    </div>
  )
}

// Снежинка: тот же svg, что и в оригинале (px(SF, 2 + i % 3)), со стилями анимации на самом svg.
function FlakeSvg({ f }) {
  const rects = []
  SF.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === 'W') rects.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" fill="#f3eedc" />)
    })
  )
  return (
    <svg
      viewBox={'0 0 ' + SF[0].length + ' ' + SF.length}
      width={SF[0].length * f.s}
      height={SF.length * f.s}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ left: f.left, animationDuration: f.dur, animationDelay: f.delay }}
    >
      {rects}
    </svg>
  )
}

function Garland({ bottom }) {
  const cols = ['#d6402f', '#e9c46a', '#5fb67f', '#f3eedc']
  const bulbs = []
  for (let i = 0; i < 14; i++)
    bulbs.push(
      <i
        key={i}
        style={{
          color: cols[i % 4],
          animationDelay: (-(i * 0.37) % 2).toFixed(2) + 's',
          animationDuration: 1.6 + (i % 3) * 0.5 + 's',
        }}
      />
    )
  return <div className={bottom ? 'gar b' : 'gar'}>{bulbs}</div>
}

function Storm() {
  const drops = useMemo(
    () =>
      Array.from({ length: 80 }, () => {
        const z = 2 + Math.floor(Math.random() * 4)
        return {
          left: Math.random() * 100 + '%',
          w: z,
          h: z * 3,
          dur: 0.7 + Math.random() * 0.9 + 's',
          delay: Math.random() * 0.35 + 's',
        }
      }),
    []
  )
  return (
    <div className="storm">
      {drops.map((d, i) => (
        <span key={i} style={{ left: d.left, width: d.w + 'px', height: d.h + 'px', animationDuration: d.dur, animationDelay: d.delay }} />
      ))}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState(0)
  const [mode, setMode] = useState('santa')
  const [del, setDel] = useState(false)
  const [sent, setSent] = useState(false)
  const [lang, setLang] = useState('RU')
  const [items, setItems] = useState([
    { t: 'Книга «Атомные привычки»', c: 'Мягкая обложка', l: 'kaspi.kz/shop/p/atomic' },
    { t: 'Термокружка 400 мл', c: 'Тёмных цветов', l: 'wildberries.kz/mug' },
  ])
  const [no, setNo] = useState('Парфюм, свечи, носки')
  const [chat, setChat] = useState({
    santa: [{ w: 'th', t: 'Привет! Я твой Санта. Какой размер перчаток?' }, { w: 'me', t: 'Привет! Размер M.' }],
    gift: [{ w: 'me', t: 'Привет! Какой у тебя размер перчаток?' }, { w: 'th', t: 'Привет! Размер S, цвет любой.' }],
  })
  const [notif, setNotif] = useState({ d: true, m: true, r: false })

  // tick: каждая перерисовка пересобирает содержимое экрана заново (как innerHTML в оригинале)
  const [tick, setTick] = useState(0)
  const [go, setGo] = useState(false)
  const [dx, setDx] = useState(0)
  const [storms, setStorms] = useState([])
  const [toasts, setToasts] = useState([])
  const nid = useRef(0)

  const vRef = useRef(null)
  const ni = useRef(null)
  const nc = useRef(null)
  const nl = useRef(null)
  const noRef = useRef(null)
  const mi = useRef(null)

  useEffect(() => initGlass(vRef.current), [])
  useLayoutEffect(() => {
    glassify()
  }, [tick])
  useEffect(() => {
    try {
      if (window.Telegram && window.Telegram.WebApp) {
        window.Telegram.WebApp.expand()
        window.Telegram.WebApp.setHeaderColor('#0e2a1e')
      }
    } catch (x) {}
  }, [])

  const draw = () => {
    setGo(false)
    setTick((t) => t + 1)
  }

  const toast = (text) => {
    const id = ++nid.current
    setToasts((a) => [...a, { id, text }])
    setTimeout(() => setToasts((a) => a.filter((x) => x.id !== id)), 1600)
  }

  const storm = () => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
    const id = ++nid.current
    setStorms((a) => [...a, id])
    setTimeout(() => setStorms((a) => a.filter((x) => x !== id)), 2100)
  }

  const goTab = (t) => {
    if (t === tab) return
    const d = t > tab ? 1 : -1
    setTab(t)
    vRef.current.scrollTop = 0
    setDx(d * 44)
    setGo(true)
    setTick((x) => x + 1)
    storm()
    try {
      window.Telegram.WebApp.HapticFeedback.selectionChanged()
    } catch (x) {}
  }

  const act = {
    mode: (m) => { setMode(m); draw() },
    send: () => {
      const t = mi.current.value.trim()
      if (!t) return
      setChat((c) => ({ ...c, [mode]: [...c[mode], { w: 'me', t }] }))
      draw()
    },
    add: () => {
      const t = ni.current.value.trim()
      if (!t) { toast('Введите название'); return }
      const c = nc.current.value || 'Без комментария'
      const l = nl.current.value || 'Без ссылки'
      setItems((a) => [...a, { t, c, l }])
      toast('Добавлено')
      draw()
    },
    saveno: () => { setNo(noRef.current.value); toast('Сохранено'); draw() },
    sent: () => { setSent((s) => !s); draw() },
    lang: (l) => { setLang(l); draw() },
    tg: (k) => { setNotif((n) => ({ ...n, [k]: !n[k] })); draw() },
    del: () => { setDel(true); draw() },
    deln: () => { setDel(false); draw() },
    delo: () => { setDel(false); toast('Демо: аккаунт не удалён'); draw() },
    copy: () => {
      try { navigator.clipboard.writeText('SANTA-7K2Q') } catch (x) {}
      toast('Код скопирован')
      draw()
    },
  }

  // свайп между вкладками
  const touch = useRef({ x: 0, y: 0 })
  const onTouchStart = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
  const onTouchEnd = (e) => {
    const dX = e.changedTouches[0].clientX - touch.current.x
    const dY = e.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dX) > 70 && Math.abs(dY) < 40) goTab(Math.max(0, Math.min(4, tab + (dX < 0 ? 1 : -1))))
  }

  const views = [
    () => [
      hero(<PixText lines={['GNOME ALONE']} s={4} />, 'Офис, Новый год', <Px m={GNOME} s={6} />, 'caps'),
      <div className="card" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end', marginBottom: 8 }}>
        <Px m={ELF} s={5} /><Px m={DEER} s={5} /><Px m={ELF} s={5} /><Px m={DEER} s={5} /><Px m={ELF} s={5} />
      </div>,
      <div className="card row">
        <div className="stat"><b>15 000 ₸</b><span>бюджет</span></div>
        <div className="stat"><b>15 дек</b><span>жеребьёвка</span></div>
        <div className="stat"><b>25 дек</b><span>вручение</span></div>
      </div>,
      <h2>Прогресс</h2>,
      <div className="card">
        <div className="row">
          <div className="stat"><b>3 из 6</b><span>куплено</span></div>
          <div className="stat"><b>1</b><span>в пути</span></div>
          <div className="stat"><b>0</b><span>получено</span></div>
        </div>
        <Sleigh n={3} t={6} />
      </div>,
      <h2>Участники</h2>,
      <div className="card">
        {people.map((p) => (
          <div className="pl" key={p[0]}>
            <span className="av">{p[1]}</span>
            <div>{p[0]}</div>
            <span className={'chip ' + (p[2] ? 'ok' : '')}>{p[2] ? 'вишлист готов' : 'ждём'}</span>
          </div>
        ))}
      </div>,
      <button className="btn iv" onClick={act.copy}>Код приглашения: SANTA-7K2Q</button>,
    ],
    () => [
      hero('Вишлист', 'Что хочу получить', <Px m={TREE} s={6} />),
      <div className="card">
        {items.map((i, k) => (
          <div className="item" key={k}><b>{i.t}</b><p>{i.c}</p><a>{i.l}</a></div>
        ))}
      </div>,
      <h2>Добавить</h2>,
      <div className="card">
        <input id="ni" ref={ni} placeholder="Название" />
        <input id="nc" ref={nc} placeholder="Комментарий" />
        <input id="nl" ref={nl} placeholder="Ссылка" />
        <button className="btn" onClick={act.add}>Добавить</button>
      </div>,
      <h2>Что не дарить</h2>,
      <div className="card">
        <textarea id="no" ref={noRef} rows={2} defaultValue={no} />
        <button className="btn iv" onClick={act.saveno}>Сохранить</button>
      </div>,
    ],
    () => [
      hero('Айгерим', 'Твой получатель', <Px m={ELF} s={7} />),
      <div className="ban"><Px m={GIFT} s={3} /><span>Отправьте до 20 декабря</span></div>,
      <h2>Её вишлист</h2>,
      <div className="card">
        <div className="item"><b>Плед флисовый</b><p>Серый или бежевый</p></div>
        <div className="item"><b>Набор акварели</b><p>12 цветов</p></div>
        <div className="item"><b>Не дарить</b><p>Сладости, кружки, косметику</p></div>
      </div>,
      <h2>Куда отправлять</h2>,
      <div className="card">
        <b style={b5}>Алматы, постамат Kazpost</b>
        <div className="sub" style={{ marginTop: 2 }}>пр. Абая, 12</div>
        <input placeholder="Трек-номер" />
      </div>,
      <h2>Статус</h2>,
      <div className="card">
        <div className="step on"><i />Куплен</div>
        <div className={'step ' + (sent ? 'on' : '')}><i />Отправлен</div>
        <div className="step"><i />Получен</div>
      </div>,
      <button className="btn" onClick={act.sent}>{sent ? 'Снять отметку «отправлен»' : 'Отметить: отправлен'}</button>,
    ],
    () => [
      hero('Чат', 'Имена скрыты', <Px m={DEER} s={6} />),
      <div className="sw">
        <button className={mode === 'santa' ? 'on' : ''} onClick={() => act.mode('santa')}>Мой Санта</button>
        <button className={mode === 'gift' ? 'on' : ''} onClick={() => act.mode('gift')}>Мой получатель</button>
      </div>,
      <div className="msgs">
        {chat[mode].map((m, k) => (
          <div className={'m ' + m.w} key={k}>
            <small>{m.w === 'me' ? (mode === 'gift' ? 'Эльф №7' : 'Ты') : mode === 'santa' ? 'Твой Санта' : 'Получатель'}</small>
            {m.t}
          </div>
        ))}
      </div>,
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <input id="mi" ref={mi} placeholder="Сообщение" />
        <button className="btn" style={{ flex: 'none', width: 'auto', padding: '0 18px' }} onClick={act.send}>Отправить</button>
      </div>,
    ],
    () => [
      hero('Алия', 'Telegram', <Px m={ELF} s={7} />),
      <h2 style={{ marginTop: 6 }}>Язык</h2>,
      <div className="sw">
        {['KZ', 'RU', 'EN'].map((l) => (
          <button key={l} className={lang === l ? 'on' : ''} onClick={() => act.lang(l)}>{l}</button>
        ))}
      </div>,
      <h2>Уведомления</h2>,
      <div className="card">
        {[['d', 'Жеребьёвка'], ['m', 'Новое сообщение'], ['r', 'Дата вручения']].map((n) => (
          <div className="tog" key={n[0]}>
            {n[1]}
            <button className={notif[n[0]] ? 'on' : ''} onClick={() => act.tg(n[0])} aria-label={n[1]} />
          </div>
        ))}
      </div>,
      <h2>Раскрытие</h2>,
      <div className="card">
        <b style={b5}>25 декабря, 18:00</b>
        <button className="btn iv" disabled style={{ opacity: 0.5 }}>Раскрыть пары</button>
      </div>,
      del ? (
        <div className="card" style={{ marginTop: 16 }}>
          <b style={b5}>Удалить аккаунт?</b>
          <div className="sub">Данные будут стёрты безвозвратно.</div>
          <div className="row">
            <button className="btn ol" onClick={act.deln}>Отмена</button>
            <button className="btn" onClick={act.delo}>Удалить</button>
          </div>
        </div>
      ) : (
        <button className="btn ol" style={{ marginTop: 16 }} onClick={act.del}>Удалить аккаунт</button>
      ),
    ],
  ]

  const children = views[tab]().map((el, i) => cloneElement(el, { key: i, style: { ...(el.props.style || {}), '--i': i } }))

  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="lg" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <svg id="gf" width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" />
      <div className="app">
        <Snow />
        <Garland />
        <main className={'view' + (go ? ' go' : '')} id="v" ref={vRef} style={{ '--dx': dx }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <Fragment key={tick}>{children}</Fragment>
        </main>
        <nav className="nav" id="n">
          <Fragment key={tick}>
            {TABS.map((t, i) => (
              <button key={i} className={'tab ' + (tab === i ? 'on' : '')} onClick={() => goTab(i)}>
                <Px m={IC[t[0]]} s={3} />
                {t[1]}
              </button>
            ))}
          </Fragment>
        </nav>
        <Garland bottom />
        {storms.map((id) => <Storm key={id} />)}
        {toasts.map((t) => (
          <div
            key={t.id}
            style={{ position: 'absolute', zIndex: 7, left: 18, right: 18, bottom: 90, background: '#f3eedc', color: '#0a0a0a', padding: 12, borderRadius: 12, fontWeight: 500, fontSize: 14, textAlign: 'center' }}
          >
            {t.text}
          </div>
        ))}
      </div>
    </>
  )
}
