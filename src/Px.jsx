import { P } from './sprites.js'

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

export function PixText({ lines, s = 4 }) {
  return <span className="inter-display" style={{ fontSize: s * 7 }}>{lines.map((line, i) => <span key={i} style={{ display: 'block' }}>{line}</span>)}</span>
}
