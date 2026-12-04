import { P, GL } from './sprites.js'

export function Px({ m, s, pal = P }) {
  const rects = []
  m.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (pal[c]) rects.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" fill={pal[c]} />)
    })
  )
  return (
    <svg
      viewBox={'0 0 ' + m[0].length + ' ' + m.length}
      width={m[0].length * s}
      height={m.length * s}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects}
    </svg>
  )
}

export function PixText({ lines, s }) {
  const rows = []
  let W = 0
  lines.forEach((w, li) => {
    for (let r = 0; r < 7; r++) {
      let t = ''
      ;[...w].forEach((ch, ci) => {
        t += (ci ? '.' : '') + GL[ch][r]
      })
      rows[li * 9 + r] = t
      W = Math.max(W, t.length)
    }
  })
  const H = lines.length * 9 - 2
  const a = []
  const b = []
  rows.forEach((t, y) => {
    ;[...t].forEach((c, x) => {
      if (c === 'X') {
        a.push(<rect key={'a' + x + '-' + y} x={x + 1} y={y + 1} width="1" height="1" fill="#d6402f" />)
        b.push(<rect key={'b' + x + '-' + y} x={x} y={y} width="1" height="1" fill="#f3eedc" />)
      }
    })
  })
  return (
    <svg
      viewBox={'0 0 ' + (W + 1) + ' ' + (H + 1)}
      width={(W + 1) * s}
      height={(H + 1) * s}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {a}
      {b}
    </svg>
  )
}
