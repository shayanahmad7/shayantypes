// US ANSI key centers, in key widths. Four reference points correct for perspective.
export const anchors = ['1', '0', 'z', '/']
const keyPositions = {}
for (const [keys, start, row] of [
  ['`1234567890-=', -1, 0],
  ['qwertyuiop[]\\', 0.5, 1],
  ["asdfghjkl;'", 0.75, 2],
  ['zxcvbnm,./', 1.25, 3],
]) {
  Array.from(keys).forEach((key, i) => {
    keyPositions[key] = [start + i, row]
  })
}
export function calibrate(points) {
  if (points.length !== 4) return null
  const perimeter = [points[0], points[1], points[3], points[2]]
  const turns = perimeter.map(([x, y], i) => {
    const [bx, by] = perimeter[(i + 1) % 4],
      [cx, cy] = perimeter[(i + 2) % 4]
    return (bx - x) * (cy - by) - (by - y) * (cx - bx)
  })
  if (!turns.every((v) => v > 0.007) && !turns.every((v) => v < -0.007))
    return null
  const equations = points.flatMap(([x, y], i) => {
    const [u, v] = keyPositions[anchors[i]]
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let i = 0; i < 8; i++) {
    let pivot = i
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(equations[j][i]) > Math.abs(equations[pivot][i])) pivot = j
    ;[equations[i], equations[pivot]] = [equations[pivot], equations[i]]
    const divisor = equations[i][i]
    if (Math.abs(divisor) < 1e-9) return null
    equations[i] = equations[i].map((v) => v / divisor)
    for (let j = 0; j < 8; j++) {
      if (j === i) continue
      const scale = equations[j][i]
      equations[j] = equations[j].map((v, k) => v - scale * equations[i][k])
    }
  }
  return equations.map((row) => row[8])
}
export function checkFingertip(matrix, hands, key) {
  const position = keyPositions[key]
  if (!position || !matrix) return 'Check camera setup'
  const [a, b, c, d, e, f, g, h] = matrix
  const candidates = hands
    .flatMap((hand) =>
      [4, 8, 12, 16, 20].map((id) => {
        const { x, y } = hand[id],
          scale = g * x + h * y + 1
        return {
          id,
          distance: Math.hypot(
            (a * x + b * y + c) / scale - position[0],
            (d * x + e * y + f) / scale - position[1],
          ),
        }
      }),
    )
    .filter((point) => Number.isFinite(point.distance))
    .sort((x, y) => x.distance - y.distance)
  if (!candidates.length) return 'Bring your hand into view'
  const [first, second] = candidates
  if (
    first.distance > 0.85 ||
    (second && second.distance - first.distance < 0.17)
  )
    return 'Pinky unclear · try again'
  return first.id === 20 ? '' : 'Use your pinky'
}
