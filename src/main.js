import {
  account,
  refreshAccount,
  onAccountChange,
  paintAccountButton,
  openAccount,
  actOnAccount,
  saveAccountResult,
  accountHistory,
} from './accounts.js'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import {
  defaults,
  drillKeys,
  passage,
  createRun,
  accept,
  undo,
  metrics,
} from './practice.js'
import { keyboardHTML, baseKey, finger } from './keyboard.js'
import { icon, logo, escapeHtml as esc, readSaved, save } from './ui.js'
import { anchors, calibrate } from './finger-check.js'

const $ = (q) => document.querySelector(q)
const options = { ...defaults, ...readSaved('settings', {}) }
let pinky = location.pathname.replace(/\/$/, '') === '/pinky'
let run,
  tick,
  targets = [],
  keys = new Map(),
  audio
let previousTarget,
  notice = '',
  noticeUntil = 0,
  camera = null,
  cameraAbort = null,
  matrix = null,
  points = []
let cameraSetup = false
const allowed = () => drillKeys(options.hand, options.drill)
const duration = () => (pinky ? options.pinkyTime : options.time)
const timed = () => pinky || options.mode === 'time'
const setting = (name, value) => {
  options[name] = value
  save('settings', options)
}
const group = (name, choices, format = String) =>
  '<div class="choices" role="group" aria-label="' +
  name +
  '">' +
  choices
    .map(
      (value) =>
        '<button type="button" data-set="' +
        name +
        '" data-value="' +
        value +
        '" aria-pressed="' +
        (options[name] === value) +
        '">' +
        format(value) +
        '</button>',
    )
    .join('') +
  '</div>'
function shell() {
  document.title = (pinky ? 'Pinky Lab' : 'Typing test') + ' · ShayanTypes'
  $('#app').innerHTML = `
    <header class="top"><div class="top-inner">
      <a class="brand" href="/" aria-label="ShayanTypes home"><b>${logo}</b><span>shayan<strong>types</strong></span></a>
      <nav aria-label="Practice modes"><a href="/" data-page ${pinky ? '' : 'aria-current="page"'}>${icon('keyboard')}Typing test</a><a href="/pinky" data-page ${pinky ? 'aria-current="page"' : ''}>${icon('hand')}Pinky Lab</a></nav>
      <div class="utilities"><button class="icon-button" id="sound"></button><i></i><button id="history" class="utility-btn" aria-label="History" title="Practice history">${icon('history')}<span>History</span></button><button id="account-button" class="utility-btn account-button" aria-label="Sign in">Sign in</button></div>
    </div></header>
    <main>
      <div class="page-heading"><h1>${pinky ? 'Pinky Lab' : 'Typing test'}<em>.</em></h1>${pinky ? '<button id="camera-button" class="subtle">' + icon('camera') + '<span>Finger check</span></button>' : '<span class="locale">' + icon('globe') + 'English</span>'}</div>
      <div id="controls" class="controls"></div>
      <section class="practice" aria-label="Typing workspace">
        <div class="session-head"><div class="metrics">
          <div class="primary-metric" id="counter"></div><i></i>
          <div>${icon('activity')}<b id="speed">—</b><span>wpm</span></div>
          <div>${icon('target')}<b id="accuracy">—</b><span>acc</span></div>
        </div><div class="state" id="state"></div></div>
        <div class="type-area" id="type-area"><textarea class="capture" aria-label="Typing practice input" aria-describedby="read-prompt" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" rows="1"></textarea><span class="sr" id="read-prompt"></span><div class="viewport" aria-hidden="true"><div id="prompt"></div></div></div>
        <div class="practice-foot"><span id="hint"></span><button class="subtle" data-action="restart" title="Restart (Esc)">${icon('reset')}Restart</button></div>
      </section>
      <section id="results" class="results" aria-label="Test results" hidden></section>
      <section class="guide" aria-label="Keyboard guide">
        <div class="guide-head"><button id="guide-toggle" class="guide-toggle">${icon('keyboard')}<span>Key guide</span>${icon('chevron')}</button><div id="key-hint" class="key-hint"></div></div>
        <div id="desk" class="desk"><div class="board" aria-hidden="true">${keyboardHTML()}</div></div>
      </section>
      <div class="bottom"><div><span class="layout-label">${icon('keyboard')}US QWERTY</span></div><span class="shortcut"><kbd>esc</kbd> restart</span></div>
    </main>
    <dialog id="account-dialog" aria-labelledby="account-title"><div class="modal-head"><h2 id="account-title">Sign in</h2><button class="icon-button" data-close aria-label="Close account">${icon('close')}</button></div><div id="account-content"></div><p id="account-note" role="status"></p></dialog>
    <dialog id="history-dialog" aria-labelledby="history-title"><div class="modal-head"><h2 id="history-title">Practice history</h2><button class="icon-button" data-close aria-label="Close history">${icon('close')}</button></div><div id="history-content"></div></dialog>
    <dialog id="camera-dialog" aria-labelledby="camera-title"><div class="modal-head"><h2 id="camera-title">Finger check</h2><button data-close class="icon-button" aria-label="Close finger check">${icon('close')}</button></div>
      <p class="modal-copy" id="cam-copy"></p><div id="cam-frame" hidden><video id="video" muted playsinline></video><div id="markers"></div></div><div class="cam-status" id="cam-status" role="status"></div><div id="cam-actions"></div>
    </dialog><div id="video-dock"></div><div class="sr" role="status" id="announcement"></div>`
  keys = new Map(
    [...document.querySelectorAll('.key[data-key]')].map((el) => [
      el.dataset.key,
      el,
    ]),
  )
  bind()
  controls()
  soundUI()
  guideUI()
  reset()
}
function controls() {
  const times = [15, 30, 60, 120],
    words = [10, 25, 50, 100]
  if (pinky) {
    $('#controls').innerHTML =
      group(
        'hand',
        ['left', 'both', 'right'],
        (v) => ({ left: 'Left', both: 'Both hands', right: 'Right' })[v],
      ) +
      '<i></i><label class="select-wrap"><select id="drill" aria-label="Pinky key set">' +
      [
        ['home', 'Home row'],
        ['reach', 'Letter rows'],
        ['full', 'Full reach'],
      ]
        .map(
          ([v, l]) =>
            '<option value="' +
            v +
            '" ' +
            (options.drill === v ? 'selected' : '') +
            '>' +
            l +
            '</option>',
        )
        .join('') +
      '</select>' +
      icon('chevron') +
      '</label><i></i>' +
      group('pinkyTime', times, (v) => v + 's') +
      '<i></i><button class="toggle" data-toggle="strict" aria-pressed="' +
      Boolean(options.strict || matrix) +
      (matrix
        ? '" disabled title="Finger check requires the correct key and pinky">'
        : '" title="Wait for the correct key before advancing">') +
      'Strict keys</button>'
  } else {
    $('#controls').innerHTML =
      group(
        'mode',
        ['time', 'words'],
        (v) =>
          icon(v === 'time' ? 'timer' : 'words') +
          (v === 'time' ? 'Time' : 'Words'),
      ) +
      '<i></i>' +
      group(
        options.mode,
        options.mode === 'time' ? times : words,
        (v) => v + (options.mode === 'time' ? 's' : ''),
      ) +
      '<i></i><div class="toggles">' +
      [
        ['punctuation', '@', 'Punctuation'],
        ['numbers', '#', 'Numbers'],
      ]
        .map(
          ([k, s, l]) =>
            '<button class="toggle" data-toggle="' +
            k +
            '" aria-pressed="' +
            options[k] +
            '"><b>' +
            s +
            '</b>' +
            l +
            '</button>',
        )
        .join('') +
      '</div>'
  }
}
function focusInput(force = false) {
  if (run?.finished || $('dialog[open]')) return
  if (force || matchMedia('(pointer:fine)').matches)
    $('.capture').focus({ preventScroll: true })
}
function reset(focus = true) {
  clearInterval(tick)
  notice = ''
  previousTarget = undefined
  run = createRun(passage(options, pinky, timed() ? 100 : options.words))
  $('.practice').hidden = false
  $('#results').hidden = true
  $('.practice').classList.remove('running')
  $('#prompt').style.transform = ''
  renderPrompt()
  $('.capture').value = '\u200b'
  for (const [key, el] of keys)
    el.classList.toggle('allowed', pinky && allowed().includes(key))
  progress()
  clock()
  if (focus) focusInput()
}
function renderPrompt() {
  $('#read-prompt').textContent = run.prompt
  $('#prompt').innerHTML = run.prompt
    .split(' ')
    .map(
      (word, i) =>
        (i ? '<span class="char gap"> </span>' : '') +
        '<span class="word">' +
        [...word]
          .map((ch) => '<span class="char">' + esc(ch) + '</span>')
          .join('') +
        '</span>',
    )
    .join('')
  targets = [...$('#prompt').querySelectorAll('.char')]
  paintRange(0, run.entered.length)
  for (const idx of run.extras.keys()) paintExtras(idx)
  $('#prompt').insertAdjacentHTML(
    'beforeend',
    '<i id="caret" aria-hidden="true"></i>',
  )
}
function paintRange(start, end) {
  for (let i = start; i < end; i++) {
    const state = run.entered[i]
    targets[i].className =
      'char' +
      (run.prompt[i] === ' ' ? ' gap' : '') +
      (state === undefined
        ? ''
        : state === null
          ? ' skipped'
          : state
            ? ' correct'
            : ' wrong')
  }
}
function paintExtras(index) {
  const word = targets[index]?.previousElementSibling
  if (!word?.classList.contains('word')) return
  let extra = word.querySelector('.extra')
  const text = run.extras.get(index)
  if (!text) {
    extra?.remove()
    return
  }
  if (!extra) {
    extra = document.createElement('span')
    extra.className = 'extra'
    word.append(extra)
  }
  extra.textContent = text
}
function progress() {
  const idx = run.entered.length,
    ch = run.prompt[idx]
  $('#prompt .current')?.classList.remove('current')
  if (targets[idx]) {
    targets[idx].classList.add('current')
    const prompt = $('#prompt')
    const rect = targets[idx].getBoundingClientRect()
    const bounds = prompt.getBoundingClientRect()
    const rowHeight = parseFloat(getComputedStyle(prompt).lineHeight)
    const top = rect.top - bounds.top
    const offset = Math.max(0, Math.floor(top / rowHeight) - 1) * rowHeight
    const caret = $('#caret')
    caret.style.height = rect.height + 'px'
    caret.style.transform =
      'translate3d(' + (rect.left - bounds.left - 1) + 'px,' + top + 'px,0)'
    prompt.style.transform = 'translateY(-' + offset + 'px)'
  }
  const key = baseKey(ch)
  if (previousTarget !== key || previousTarget === undefined) {
    document.querySelector('.key.next')?.classList.remove('next')
    keys.get(key)?.classList.add('next')
    $('#key-hint').innerHTML = ch
      ? '<span class="legend-dot"></span>Next key <b>' +
        esc(ch === ' ' ? 'Space' : ch.toUpperCase()) +
        '</b><i></i>' +
        finger(ch)
      : ''
    previousTarget = key
  }
}
function elapsed(now = performance.now()) {
  return run.started === null ? 0 : (now - run.started) / 1000
}
function clock() {
  if (run.finished) return
  const seconds = elapsed()
  if (timed() && seconds >= duration()) {
    finish(duration())
    return
  }
  const live = run.started !== null,
    stats = metrics(run, seconds)
  $('#counter').innerHTML = timed()
    ? icon('timer') +
      '<b>' +
      Math.ceil(duration() - seconds) +
      '</b><span>s</span>'
    : icon('words') +
      '<b>' +
      Math.min(
        options.words,
        run.prompt.slice(0, run.entered.length).split(' ').length - 1,
      ) +
      '</b><span>/ ' +
      options.words +
      '</span>'
  $('#speed').textContent = live && seconds >= 1 ? stats.wpm : '—'
  $('#accuracy').textContent = live ? stats.accuracy + '%' : '—'
  $('#state').innerHTML = '<i></i>' + (live ? 'Typing' : 'Ready')
  if (notice && performance.now() >= noticeUntil) notice = ''
  $('#hint').className = notice ? 'feedback' : ''
  $('#hint').innerHTML = notice
    ? esc(notice)
    : pinky
      ? matrix
        ? 'Camera check on · use your thumb for spaces'
        : 'Use your pinkies · thumb for spaces'
      : live
        ? 'Keep typing'
        : icon('keyboard') + 'Type to start'
}
function feedback(message) {
  notice = message
  noticeUntil = performance.now() + 1400
  $('#announcement').textContent = message
}
function inputChar(ch) {
  if (!ch || ch.length !== 1 || run.finished || $('dialog[open]')) return
  const now = performance.now()
  if (timed() && elapsed(now) >= duration()) {
    finish(duration())
    return
  }
  if (run.started === null) {
    if (ch === ' ' && !(pinky && (options.strict || matrix))) return
    run.started = now
    tick = setInterval(clock, 150)
    $('.practice').classList.add('running')
    clock()
  }
  const idx = run.entered.length,
    expected = run.prompt[idx]
  let cameraIssue = ''
  if (pinky && matrix && expected === ch && ch !== ' ') {
    try {
      cameraIssue = camera.check(matrix, ch)
    } catch {
      cameraIssue = 'Camera unavailable · check setup'
    }
  }
  const strict = pinky && (options.strict || Boolean(matrix))
  const ok = accept(run, ch, strict, cameraIssue)
  if (ok === undefined) return
  const cap = keys.get(baseKey(ch))
  if (cap && cap.animate)
    cap.animate(
      [
        {
          filter: ok ? 'brightness(1.35)' : 'brightness(1.1)',
          borderColor: ok ? 'var(--accent)' : 'var(--error)',
          transform: 'translateY(2px)',
        },
        { filter: 'brightness(1)', transform: 'translateY(0)' },
      ],
      { duration: 180 },
    )
  clickSound(ok)
  if (strict && !ok) {
    feedback(
      cameraIssue ||
        (ch !== ' ' && !allowed().includes(ch)
          ? 'Outside this drill · try ' + displayKey(expected)
          : 'Try ' + displayKey(expected)),
    )
    targets[idx]?.animate?.(
      [{ color: 'var(--error)' }, { color: 'var(--pending)' }],
      { duration: 300 },
    )
    clock()
    return
  }
  notice = ''
  paintRange(idx, run.entered.length)
  if (run.entered.length === idx) paintExtras(idx)
  if (timed() && run.prompt.length - run.entered.length < 60) {
    run.prompt += ' ' + passage(options, pinky, 60)
    renderPrompt()
  }
  if (run.entered.length === run.prompt.length) {
    finish(Math.max(elapsed(), 0.001))
    return
  }
  progress()
}
const displayKey = (ch) => (ch === ' ' ? 'Space' : ch.toUpperCase())
function backspace(word = false) {
  if (run.finished || !run.edits.length) return
  if (timed() && elapsed() >= duration()) {
    finish(duration())
    return
  }
  const end = run.entered.length
  do {
    const edit = undo(run)
    if (edit.extra) paintExtras(edit.start)
  } while (
    word &&
    run.edits.length &&
    run.prompt[run.entered.length - 1] !== ' '
  )
  paintRange(run.entered.length, end)
  notice = ''
  progress()
  clock()
}
function finish(seconds) {
  if (run.finished) return
  clearInterval(tick)
  run.finished = true
  const result = {
    id: crypto.randomUUID(),
    ...metrics(run, seconds),
    seconds: Math.round(seconds * 10) / 10,
    at: Date.now(),
    label: pinky ? 'Pinky Lab' : 'Typing test',
    detail: pinky
      ? options.hand +
        ' · ' +
        options.drill +
        ' · ' +
        duration() +
        's' +
        (matrix ? ' · finger check' : '')
      : timed()
        ? duration() + 's'
        : options.words + ' words',
  }
  if (account.user) saveAccountResult(account.user.id, result)
  else {
    save('history', [result, ...readSaved('history', [])].slice(0, 100))
  }
  $('.practice').hidden = true
  $('#results').hidden = false
  $('#key-hint').textContent = ''
  document.querySelector('.key.next')?.classList.remove('next')
  const misses = [...run.misses].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const review = misses.length
    ? '<div class="miss-review">Missed keys ' +
      misses
        .map(
          ([key, count]) =>
            '<span><kbd>' +
            esc(displayKey(key)) +
            '</kbd> ×' +
            count +
            '</span>',
        )
        .join('') +
      '</div>'
    : ''
  $('#results').innerHTML =
    '<div class="result-top"><div><div class="result-label">' +
    icon('bars') +
    'Test complete</div><h2>' +
    result.wpm +
    ' <span>wpm</span></h2></div><div class="result-stats"><div><b>' +
    result.accuracy +
    '%</b>Accuracy</div><div><b>' +
    result.errors +
    '</b>Errors</div><div><b>' +
    result.seconds +
    's</b>Time</div></div></div>' +
    review +
    '<div class="result-foot"><span>' +
    esc(result.label) +
    ' · ' +
    esc(result.detail) +
    '</span><button class="accent-btn" data-action="restart">' +
    icon('reset') +
    'Try again</button></div>'
  $('#results button').focus({ preventScroll: true })
  $('#announcement').textContent =
    'Test complete. ' +
    result.wpm +
    ' words per minute, ' +
    result.accuracy +
    ' percent accuracy.'
}
function guideUI() {
  $('#desk').hidden = !options.guide
  $('#guide-toggle').setAttribute('aria-expanded', String(options.guide))
  $('#guide-toggle').setAttribute('aria-controls', 'desk')
}
function soundUI() {
  $('#sound').innerHTML = icon(options.sound ? 'sound' : 'mute')
  $('#sound').setAttribute('aria-label', 'Typing sound')
  $('#sound').title = options.sound
    ? 'Mute typing sound'
    : 'Enable typing sound'
  $('#sound').setAttribute('aria-pressed', String(options.sound))
}
function clickSound(ok) {
  if (!options.sound) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
    const tone = audio.createOscillator(),
      gain = audio.createGain(),
      now = audio.currentTime
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(ok ? 560 : 150, now)
    tone.frequency.exponentialRampToValueAtTime(ok ? 180 : 85, now + 0.035)
    gain.gain.setValueAtTime(0.1, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045)
    tone.connect(gain).connect(audio.destination)
    tone.start(now)
    tone.stop(now + 0.05)
  } catch {
    /* Audio support is optional. */
  }
}
let historyRevision = 0
async function renderHistory() {
  const ticket = ++historyRevision
  const owner = account.user?.id
  let rows = readSaved('history', [])
  let status = 'On this device'
  if (owner) {
    $('#history-content').textContent = 'Loading history…'
    const remote = await accountHistory(owner)
    if (
      ticket !== historyRevision ||
      account.user?.id !== owner ||
      !$('#history-dialog').open
    )
      return
    rows = remote.rows
    status = remote.offline
      ? 'Cloud history is unavailable.'
      : remote.pending
        ? 'Some results are waiting to sync.'
        : 'Saved to your account'
  }
  const dates = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  $('#history-content').innerHTML = rows.length
    ? '<div class="history-list">' +
      rows
        .map(
          (r) =>
            '<div class="history-row"><div><strong>' +
            esc(r.label) +
            '</strong><small>' +
            esc(r.detail) +
            ' · ' +
            dates.format(r.at) +
            '</small></div><div><b>' +
            esc(r.wpm) +
            '</b> wpm <small>' +
            esc(r.accuracy) +
            '% acc</small></div></div>',
        )
        .join('') +
      '</div>'
    : '<div class="empty">' +
      icon('history') +
      '<p>No completed tests yet.</p></div>'
  $('#history-content').insertAdjacentHTML(
    'afterbegin',
    '<p class="history-scope">' + status + '</p>',
  )
}
function openHistory() {
  $('#history-dialog').showModal()
  void renderHistory()
}
function bind() {
  $('#sound').onclick = () => {
    setting('sound', !options.sound)
    soundUI()
    if (options.sound) clickSound(true)
    focusInput()
  }
  $('#history').onclick = openHistory
  paintAccountButton()
  $('#account-button').onclick = openAccount
  $('#account-dialog').addEventListener('close', () => focusInput())
  $('#account-content').onclick = (e) => {
    const action = e.target.closest('[data-auth]')?.dataset.auth
    if (action) void actOnAccount(action)
  }
  $('#guide-toggle').onclick = () => {
    setting('guide', !options.guide)
    guideUI()
    focusInput()
  }
  if (pinky) $('#camera-button').onclick = openCamera
  $('#camera-dialog').addEventListener('close', () => {
    if (cameraSetup && !matrix) stopCamera()
    focusInput()
  })
  $('#history-dialog').addEventListener('close', () => focusInput())
  $('#type-area').onclick = () => focusInput(true)
  const input = $('.capture')
  input.onkeydown = (e) => {
    if (e.key === 'Backspace' && !e.isComposing && (e.ctrlKey || e.altKey)) {
      e.preventDefault()
      backspace(true)
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    if (e.key === 'Backspace') {
      e.preventDefault()
      backspace()
      return
    }
    if (e.key.length === 1) {
      e.preventDefault()
      if (!e.repeat) inputChar(e.key)
    }
  }
  const clearCapture = () => {
    input.value = '\u200b'
  }
  const typeText = (text) => {
    for (const char of text || '') if (!/[\r\n\t]/.test(char)) inputChar(char)
  }
  input.onbeforeinput = (e) => {
    if (e.isComposing || e.inputType === 'insertCompositionText') return
    if (!e.cancelable) return
    e.preventDefault()
    if (
      e.inputType === 'deleteContentBackward' ||
      e.inputType === 'deleteWordBackward'
    )
      backspace(e.inputType === 'deleteWordBackward')
    if (e.inputType === 'insertText' || e.inputType === 'insertReplacementText')
      typeText(e.data)
    clearCapture()
  }
  input.oncompositionend = (e) => {
    typeText(e.data)
    clearCapture()
  }
  input.oninput = (e) => {
    if (e.isComposing) return
    if (e.inputType === 'insertText' || e.inputType === 'insertReplacementText')
      typeText(e.data ?? input.value.replace('\u200b', ''))
    else if (
      e.inputType === 'deleteContentBackward' ||
      e.inputType === 'deleteWordBackward'
    )
      backspace(e.inputType === 'deleteWordBackward')
    clearCapture()
  }
  input.onpaste = input.ondrop = (e) => e.preventDefault()
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('[data-page]')
  if (link && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    if (location.pathname !== link.pathname) {
      history.pushState({}, '', link.pathname)
      navigate()
    } else if (run.finished) reset()
    else focusInput()
    return
  }
  const button = e.target.closest('button')
  if (button?.hasAttribute('data-close')) {
    button.closest('dialog').close()
    return
  }
  if (button?.dataset.action === 'restart') {
    reset(true)
    return
  }
  if (button?.dataset.set) {
    const name = button.dataset.set,
      val = button.dataset.value
    setting(name, /^\d+$/.test(val) ? Number(val) : val)
    controls()
    reset()
  }
  if (button?.dataset.toggle) {
    const name = button.dataset.toggle
    setting(name, !options[name])
    controls()
    reset()
  }
  if (e.target instanceof HTMLDialogElement) {
    const r = e.target.getBoundingClientRect()
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      e.target.close()
  }
})
document.addEventListener('change', (e) => {
  if (e.target.id === 'drill') {
    setting('drill', e.target.value)
    reset()
  }
})
document.addEventListener('keydown', (e) => {
  if ($('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.isComposing)
    return
  if (e.key === 'Escape') {
    e.preventDefault()
    reset(true)
    return
  }
  if (e.target === document.body && e.key.length === 1 && !run.finished) {
    e.preventDefault()
    focusInput(true)
    inputChar(e.key)
  }
})
function navigate() {
  stopCamera()
  pinky = location.pathname.replace(/\/$/, '') === '/pinky'
  shell()
}
window.addEventListener('popstate', navigate)
window.addEventListener('resize', () => {
  if (!run.finished) progress()
})
window.addEventListener('pagehide', () => {
  stopCamera()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) clock()
})
function cameraButton() {
  const button = $('#camera-button')
  if (button) {
    button.querySelector('span').textContent = matrix
      ? 'Finger check on'
      : 'Finger check'
    button.classList.toggle('on', Boolean(matrix))
    controls()
  }
}
function stopCamera() {
  cameraAbort?.abort()
  cameraAbort = null
  camera?.stop()
  camera = null
  matrix = null
  cameraSetup = false
  points = []
  cameraButton()
}
function openCamera() {
  const dialog = $('#camera-dialog')
  dialog.showModal()
  $('#cam-copy').textContent =
    'Aim a camera at your keyboard and fingertips. Finger check estimates which fingertip is over each key. Video stays on this device.'
  $('#cam-frame').hidden = true
  if (matrix) {
    $('#cam-status').textContent = 'Finger check is on.'
    $('#cam-actions').innerHTML =
      '<button class="accent-btn" id="cam-disable">Turn off</button><button class="subtle" id="cam-recalibrate">Recalibrate</button>'
    $('#cam-disable').onclick = () => {
      stopCamera()
      dialog.close()
      reset()
    }
    $('#cam-recalibrate').onclick = () => {
      stopCamera()
      reset(false)
      startCamera()
    }
  } else {
    $('#cam-status').textContent = ''
    $('#cam-actions').innerHTML =
      '<button class="accent-btn" id="cam-start">' +
      icon('camera') +
      'Enable camera</button>'
    $('#cam-start').onclick = startCamera
  }
}
async function startCamera() {
  const dialog = $('#camera-dialog')
  cameraAbort?.abort()
  const controller = new AbortController()
  cameraAbort = controller
  cameraSetup = true
  const frame = $('#cam-frame'),
    video = $('#video')
  frame.prepend(video)
  frame.hidden = true
  points = []
  $('#markers').replaceChildren()
  $('#cam-status').textContent = 'Opening camera and loading hand tracking…'
  $('#cam-actions').replaceChildren()
  try {
    const { createCamera } = await import('./camera.js')
    if (controller.signal.aborted) return
    const session = await createCamera(video, controller.signal)
    if (controller.signal.aborted) {
      session.stop()
      return
    }
    camera = session
    frame.hidden = false
    $('#cam-copy').textContent =
      'Tap the center of each named key in the camera image. Keep the camera fixed while you practice.'
    const prompt = () => {
      $('#cam-status').textContent =
        'Tap ' +
        anchors[points.length].toUpperCase() +
        ' on your keyboard (' +
        (points.length + 1) +
        ' of 4).'
    }
    prompt()
    frame.onclick = (e) => {
      if (points.length >= 4 || !cameraSetup) return
      const r = video.getBoundingClientRect()
      if (!r.width || !r.height) return
      points.push([
        (e.clientX - r.left) / r.width,
        (e.clientY - r.top) / r.height,
      ])
      $('#markers').innerHTML = points
        .map(
          ([x, y], i) =>
            '<b style="left:' +
            x * 100 +
            '%;top:' +
            y * 100 +
            '%">' +
            esc(anchors[i].toUpperCase()) +
            '</b>',
        )
        .join('')
      if (points.length < 4) {
        prompt()
        return
      }
      matrix = calibrate(points)
      if (!matrix) {
        points = []
        $('#markers').replaceChildren()
        $('#cam-status').textContent =
          'The key positions overlapped. Start again with 1.'
        return
      }
      cameraSetup = false
      cameraButton()
      $('#video-dock').append(video)
      dialog.close()
      reset()
    }
  } catch (error) {
    if (controller.signal.aborted) return
    stopCamera()
    $('#cam-status').textContent =
      error.name === 'NotAllowedError'
        ? 'Camera access was denied. Allow it in your browser to use finger check.'
        : error.name === 'NotFoundError'
          ? 'No camera found. Connect a camera to enable finger check.'
          : 'The camera or hand tracker could not start. Check the camera and try again.'
    $('#cam-actions').innerHTML =
      '<button class="accent-btn" id="cam-start">Try again</button>'
    $('#cam-start').onclick = startCamera
  }
}
shell()
onAccountChange(() => {
  if ($('#history-dialog').open) void renderHistory()
})
void refreshAccount()
if (new URLSearchParams(location.search).get('signin') === 'failed') {
  const url = new URL(location.href)
  url.searchParams.delete('signin')
  history.replaceState(null, '', url)
  void openAccount().then(() => {
    $('#account-note').textContent =
      'Google sign-in did not finish. Please try again.'
  })
}
document.fonts.ready.then(() => {
  if (!run.finished) progress()
})
