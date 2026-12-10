const paths = {
  check: '<path d="m5 12 4 4L19 6"/>',
  user: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9m-3 0v3m-3-3v2"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/>',
  hand: '<path d="M8 13V7a1.5 1.5 0 0 1 3 0v4-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5c0 4-2.5 7-7 7h-1c-2 0-4-1.1-5.2-2.8l-3.4-4.9a1.6 1.6 0 0 1 2.4-2.1L8 13Z"/>',
  history: '<path d="M3 11a9 9 0 1 1 2.6 7M3 4v7h7m2-4v5l3 2"/>',
  sound:
    '<path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4zM16 9l5 6m0-6-5 6"/>',
  timer:
    '<circle cx="12" cy="14" r="7.5"/><path d="M10 2h4m-2 1v3m0 8 3-3m2.5-4.5L19 5"/>',
  words: '<path d="m3 17 4-11 4 11m-6.5-4h5M14 9h7m-7 4h5m-5 4h7"/>',
  reset: '<path d="M3 10a8.5 8.5 0 1 1 .8 7M3 4v6h6"/>',
  target:
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  activity: '<path d="M2 14h4l3-8 5 13 3-8 2 3h3"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  click: '<path d="m5 3 13 9-6 1-3 5z"/>',
  camera:
    '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="m8 7 2-3h4l2 3"/><circle cx="12" cy="13" r="3.5"/>',
  command:
    '<path d="M8 8h8v8H8zM8 8H5.5A2.5 2.5 0 1 1 8 5.5zm8 0V5.5A2.5 2.5 0 1 1 18.5 8zm0 8h2.5a2.5 2.5 0 1 1-2.5 2.5zm-8 0v2.5A2.5 2.5 0 1 1 5.5 16z"/>',
  enter: '<path d="M20 6v8H4m5-5-5 5 5 5"/>',
  shift: '<path d="m12 4 8 8h-4v7H8v-7H4z"/>',
  delete: '<path d="M9 6h11v12H9l-6-6zM12 9l5 6m0-6-5 6"/>',
  bars: '<path d="M5 19v-5m7 5V5m7 14V9"/>',
}
export const icon = (n) =>
  '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  paths[n] +
  '</svg>'
export const logo =
  '<svg aria-hidden="true" viewBox="0 0 28 24" fill="currentColor"><g transform="skewX(-15)"><rect x="5" y="11" width="4.6" height="9" rx="1.4"/><rect x="12" y="3" width="4.6" height="17" rx="1.4"/><rect x="19" y="7" width="4.6" height="13" rx="1.4"/></g></svg>'
export const escapeHtml = (str) =>
  String(str).replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ],
  )
export const readSaved = (name, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('shayantypes.' + name)) ?? fallback
  } catch {
    return fallback
  }
}
export const save = (name, value) => {
  try {
    localStorage.setItem('shayantypes.' + name, JSON.stringify(value))
  } catch {
    /* Practice also works without storage access. */
  }
}
