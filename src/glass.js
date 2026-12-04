// «Жидкое стекло»: SVG-фильтры с displacement-картой для каждой карточки (Chrome).
// Логика перенесена из оригинала без изменений.
const CH = /Chrome\//.test(navigator.userAgent)
const FL = []
const M = {
  r: '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0',
  g: '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0',
  b: '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0',
}
let gid = 0
let held = false
let vel = 0
let boost = 0
let raf = 0
let gp = null
let lt = 0

function dmap(w, h, r, B) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')
  const im = x.createImageData(w, h)
  const d = im.data
  const hx = w / 2
  const hy = h / 2
  r = Math.min(r, hx, hy)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = i + 0.5 - hx
      const py = j + 0.5 - hy
      const qx = Math.abs(px) - (hx - r)
      const qy = Math.abs(py) - (hy - r)
      let nx, ny, o
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy)
        nx = (qx / l) * Math.sign(px)
        ny = (qy / l) * Math.sign(py)
        o = l - r
      } else if (qx > qy) {
        nx = Math.sign(px)
        ny = 0
        o = qx - r
      } else {
        nx = 0
        ny = Math.sign(py)
        o = qy - r
      }
      const dd = -o
      let m = 0
      if (dd < B) {
        const t = 1 - Math.max(dd, 0) / B
        m = t * t
      }
      const k = (j * w + i) * 4
      d[k] = 128 - 127 * nx * m
      d[k + 1] = 128 - 127 * ny * m
      d[k + 2] = 128
      d[k + 3] = 255
    }
  x.putImageData(im, 0, 0)
  return c.toDataURL()
}

export function glassify() {
  if (!CH) return
  const sv = document.getElementById('gf')
  if (!sv) return
  const L = []
  let h = ''
  FL.length = 0
  document.querySelectorAll('.card,.sw,.nav,.seg,.fly').forEach((el) => {
    const w = Math.round(el.offsetWidth)
    const ht = Math.round(el.offsetHeight)
    if (w < 20 || ht < 20) return
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 14
    const k = 'gl' + gid++
    const c = (s, ch) =>
      '<feDisplacementMap in="SourceGraphic" in2="m" scale="' + s + '" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix type="matrix" values="' + M[ch] + '" result="' + ch + '"/>'
    h +=
      '<filter id="' + k + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + w + '" height="' + ht + '" color-interpolation-filters="sRGB"><feImage href="' +
      dmap(w, ht, r, Math.min(22, ht / 2.4)) +
      '" x="0" y="0" width="' + w + '" height="' + ht + '" preserveAspectRatio="none" result="m"/>' +
      c(30, 'r') + c(36, 'g') + c(42, 'b') +
      '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/></filter>'
    L.push([el, k])
  })
  sv.innerHTML = h
  L.forEach(([el, k]) => {
    FL.push({ n: [...sv.querySelectorAll('#' + k + ' feDisplacementMap')], b: [30, 36, 42] })
    el.style.backdropFilter = el.style.webkitBackdropFilter = 'url(#' + k + ') blur(1.5px) saturate(160%) brightness(1.06)'
  })
}

function tick() {
  const t = Math.max(held ? 0.6 : 0, vel)
  vel *= 0.9
  boost += (t - boost) * 0.2
  const m = 1 + boost * 1.2
  FL.forEach((f) => f.n.forEach((e, i) => e.setAttribute('scale', (f.b[i] * m).toFixed(1))))
  if (held || vel > 0.01 || boost > 0.01) raf = requestAnimationFrame(tick)
  else raf = 0
}

function kick() {
  if (!raf && FL.length) raf = requestAnimationFrame(tick)
}

function mv(e) {
  if (!gp) return
  const r = gp.getBoundingClientRect()
  const f = (z) => Math.max(-9, Math.min(9, z * 0.06))
  gp.style.transform = 'translate(' + f(e.clientX - r.left - r.width / 2) + 'px,' + f(e.clientY - r.top - r.height / 2) + 'px) scale(1.035)'
}

function up() {
  held = false
  if (gp) {
    gp.classList.remove('gp')
    gp.style.transform = ''
    gp = null
  }
  kick()
}

function down(e) {
  held = true
  kick()
  gp = e.target.closest('.card,.sw,.nav')
  if (gp) {
    gp.classList.add('gp')
    mv(e)
  }
}

// Подписки на события; возвращает функцию отписки.
export function initGlass(view) {
  const onScroll = () => {
    vel = Math.min(1, Math.abs(view.scrollTop - lt) / 14 + vel * 0.5)
    lt = view.scrollTop
    kick()
  }
  document.addEventListener('pointerdown', down)
  document.addEventListener('pointermove', mv)
  document.addEventListener('pointerup', up)
  document.addEventListener('pointercancel', up)
  view.addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', glassify)
  if (document.fonts) document.fonts.ready.then(glassify)
  return () => {
    document.removeEventListener('pointerdown', down)
    document.removeEventListener('pointermove', mv)
    document.removeEventListener('pointerup', up)
    document.removeEventListener('pointercancel', up)
    view.removeEventListener('scroll', onScroll)
    removeEventListener('resize', glassify)
  }
}
