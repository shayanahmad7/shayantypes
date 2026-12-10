import { escapeHtml, icon, logo } from './ui.js'

const special = (label, width, symbol = '') => ({ label, width, symbol })
const rows = [
  [...'`1234567890-=', special('delete', 2, 'delete')],
  [special('tab', 1.5), ...'qwertyuiop[]', { key: '\\', width: 1.5 }],
  [special('caps', 1.75), ..."asdfghjkl;'", special('return', 2.25, 'enter')],
  [
    special('shift', 2.25, 'shift'),
    ...'zxcvbnm,./',
    special('shift', 2.75, 'shift'),
  ],
  [
    special('ctrl', 1.25),
    special('opt', 1.25),
    special('cmd', 1.25, 'command'),
    { key: ' ', width: 6.25 },
    special('cmd', 1.25, 'command'),
    special('opt', 1.25),
    special('fn', 1.25),
    special('ctrl', 1.25),
  ],
]
const shifted = Object.fromEntries(
  [..."`1234567890-=[]\\;',./"].map((key, i) => [
    key,
    [...'~!@#$%^&*()_+{}|:"<>?'][i],
  ]),
)
export const baseKey = (ch) =>
  Object.keys(shifted).find((key) => shifted[key] === ch) ?? ch?.toLowerCase()
export function finger(ch) {
  const key = baseKey(ch)
  if (key === ' ') return 'Thumb'
  for (const [keys, name] of [
    ['`1qaz', 'Left pinky'],
    ['2wsx', 'Left ring'],
    ['3edc', 'Left middle'],
    ['45rtfgvb', 'Left index'],
    ['67yuhjnm', 'Right index'],
    ['8ik,', 'Right middle'],
    ['9ol.', 'Right ring'],
  ]) {
    if (keys.includes(key)) return name
  }
  return 'Right pinky'
}
export function keyboardHTML() {
  return rows
    .map(
      (row) =>
        '<div class="key-row">' +
        row
          .map((entry) => {
            const {
              key,
              label,
              width = 1,
              symbol,
            } = typeof entry === 'string' ? { key: entry } : entry
            let content = ''
            if (label)
              content =
                (symbol ? icon(symbol) : '') + '<span>' + label + '</span>'
            else if (key === ' ') content = logo
            else if (shifted[key])
              content =
                '<small>' +
                escapeHtml(shifted[key]) +
                '</small><span>' +
                escapeHtml(key) +
                '</span>'
            else content = '<span>' + escapeHtml(key.toUpperCase()) + '</span>'
            return (
              '<div class="key ' +
              (label ? 'modifier ' : '') +
              (key === ' ' ? 'space ' : '') +
              (label === 'return' ? 'return ' : '') +
              (['f', 'j'].includes(key) ? 'homing' : '') +
              '" ' +
              (key ? 'data-key="' + escapeHtml(key) + '"' : '') +
              ' style="--u:' +
              width +
              '">' +
              content +
              '</div>'
            )
          })
          .join('') +
        '</div>',
    )
    .join('')
}
