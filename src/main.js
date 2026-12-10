import { bindThemes, themePickerHTML } from './themes.js'
import { createPassageView } from './passage-view.js'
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
  pinkyGroupSize,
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
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const options = { ...defaults, ...readSaved('settings', {}) }
let pinky = location.pathname.replace(/\/$/, '') === '/pinky'
const guideShown = () =>
  (pinky ? options.pinkyGuide : options.testGuide) ?? options.guide ?? pinky
let typingFocus = false
function setTypingFocus(active) {
  if (typingFocus === active) return
  typingFocus = active
  $('#app').classList.toggle('typing-focus', active)
}
let run,
  tick,
  passageView,
  keys = new Map(),
  audio
let previousTarget,
  notice = '',
  noticeUntil = 0,
  camera = null,
  cameraAbort = null,
  matrix = null,
  points = []
let statsSecond = -1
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
      <div class="utilities"><div class="utility-tools"><button class="icon-button" id="sound"></button><i></i><button id="history" class="utility-btn" aria-label="History" title="Practice history">${icon('history')}<span>History</span></button></div><button id="account-button" class="utility-btn account-button"></button></div>
    </div></header>
    <main>
      <div class="page-heading"><h1>${pinky ? 'Pinky Lab' : 'Typing test'}<em>.</em></h1><div class="heading-tools"><button id="theme-button" class="subtle" aria-haspopup="dialog"><i aria-hidden="true"></i>Theme</button>${pinky ? '<button id="camera-button" class="subtle">' + icon('camera') + '<span>Finger check</span></button>' : '<span class="locale">' + icon('globe') + 'English</span>'}</div></div>
      <div id="controls" class="controls"></div>
      <section class="practice" aria-label="Typing workspace">
        <div class="session-head"><div class="metrics">
          <div class="primary-metric" id="counter"></div><i></i>
          <div>${icon('activity')}<b id="speed">—</b><span>wpm</span></div>
          <div>${icon('target')}<b id="accuracy">—</b><span>acc</span></div>
        </div><div class="state" id="state"></div></div>
        <div class="type-area" id="type-area"><textarea class="capture" aria-label="Typing practice input" aria-describedby="read-prompt" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" rows="1"></textarea><span class="sr" id="read-prompt"></span><div class="viewport" aria-hidden="true"><div id="prompt" class="${pinky ? 'pinky-stream' : ''}"></div></div></div>
        <div class="practice-foot"><span id="hint"></span><button class="subtle" data-action="restart" title="Restart (Esc)">${icon('reset')}Restart</button></div>
      </section>
      <section id="results" class="results" aria-label="Test results" hidden></section>
      <section class="guide" aria-label="Keyboard guide">
        <div class="guide-head"><button id="guide-toggle" class="guide-toggle">${icon('keyboard')}<span>Key guide</span>${icon('chevron')}</button><div id="key-hint" class="key-hint"><span class="legend-dot"></span>Next key <b id="next-letter"></b><i></i><span id="next-finger"></span></div></div>
        <div id="desk" class="desk"><div class="board" aria-hidden="true">${keyboardHTML()}</div></div>
      </section>
      <div class="bottom"><div><span class="layout-label">${icon('keyboard')}US QWERTY</span></div><span class="shortcut"><kbd>esc</kbd> restart</span></div>
    </main>
    <dialog id="theme-dialog" aria-labelledby="theme-title"><div class="modal-head"><h2 id="theme-title">Color theme</h2><button class="icon-button" data-close aria-label="Close themes">${icon('close')}</button></div>${themePickerHTML()}</dialog>
    <dialog id="account-dialog" aria-labelledby="account-title"><div class="modal-head"><h2 id="account-title">Sign in</h2><button class="icon-button" data-close aria-label="Close account">${icon('close')}</button></div><div id="account-content"></div><p id="account-note" role="status"></p></dialog>
    <dialog id="history-dialog" aria-labelledby="history-title"><div class="modal-head"><h2 id="history-title">Practice history</h2><button class="icon-button" data-close aria-label="Close history">${icon('close')}</button></div><div id="history-content"></div></dialog>
    <dialog id="camera-dialog" aria-labelledby="camera-title"><div class="modal-head"><h2 id="camera-title">Finger check</h2><button data-close class="icon-button" aria-label="Close finger check">${icon('close')}</button></div>
      <p class="modal-copy" id="cam-copy"></p><div id="cam-frame" hidden><video id="video" muted playsinline></video><div id="markers"></div></div><div class="cam-status" id="cam-status" role="status"></div><div id="cam-actions"></div>
    </dialog><div id="video-dock"></div><div class="sr" role="status" id="announcement"></div>`
  passageView?.stop()
  passageView = createPassageView($('#prompt'), showNextKey, pinky)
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
function currentWord() {
  const chars = []
  // A visual group bounds native word replacement and word deletion on mobile.
  const start = pinky
    ? run.edits.length - (run.edits.length % pinkyGroupSize)
    : 0
  for (
    let i = run.edits.length - 1;
    i >= start && run.edits[i].char !== ' ';
    i--
  )
    chars.push(run.edits[i].char)
  return chars.reverse().join('')
}
function syncNativeWord(input) {
  const value = '\u200b' + currentWord()
  if (input.value !== value) input.value = value
}
function focusInput(force = false) {
  if (run?.finished || $('dialog[open]')) return
  if (force || matchMedia('(pointer:fine)').matches)
    $('.capture').focus({ preventScroll: true })
}
function reset(focus = true) {
  setTypingFocus(false)
  clearInterval(tick)
  refillFor = null
  notice = ''
  keys.get(previousTarget)?.classList.remove('next')
  previousTarget = undefined
  run = createRun(passage(options, pinky, timed() ? 100 : options.words), pinky)
  statsSecond = -1
  $('#key-hint').hidden = !guideShown()
  $('.practice').hidden = false
  $('#results').hidden = true
  $('.practice').classList.remove('running')
  $('#prompt').style.transform = ''
  $('#read-prompt').textContent = run.prompt
  passageView.reset(run.prompt)
  $('.capture').value = '\u200b'
  for (const [key, el] of keys)
    el.classList.toggle('allowed', pinky && allowed().includes(key))
  prepareClock()
  clock()
  if (focus) focusInput()
}
function showNextKey(ch) {
  if (!guideShown()) return
  const key = baseKey(ch)
  if (previousTarget !== key || previousTarget === undefined) {
    keys.get(previousTarget)?.classList.remove('next')
    keys.get(key)?.classList.add('next')
    $('#next-letter').textContent = ch === ' ' ? 'Space' : ch.toUpperCase()
    $('#next-finger').textContent = finger(ch)
    previousTarget = key
  }
}
function elapsed(now = performance.now()) {
  return run.started === null ? 0 : (now - run.started) / 1000
}
function pinkyHint() {
  if (matrix) return 'Finger check on'
  return options.hand === 'both'
    ? 'Use your pinkies'
    : 'Use your ' + options.hand + ' pinky'
}
function prepareClock() {
  $('#counter').innerHTML =
    icon(timed() ? 'timer' : 'words') + '<b></b><span></span>'
  $('#counter span').textContent = timed() ? 's' : '/ ' + options.words
  $('#state').innerHTML = '<i></i><span>Ready</span>'
  $('#hint').className = ''
  $('#hint').innerHTML = pinky
    ? pinkyHint()
    : icon('keyboard') + 'Type to start'
}
function setText(selector, value) {
  const node = $(selector)
  if (node.textContent !== String(value)) node.textContent = value
}
function clock() {
  if (run.finished) return
  const seconds = elapsed()
  if (timed() && seconds >= duration()) {
    finish(duration())
    return
  }
  const live = run.started !== null
  setText(
    '#counter b',
    timed() ? Math.ceil(duration() - seconds) : run.completedWords,
  )
  const second = Math.floor(seconds)
  if (!live || second !== statsSecond) {
    const stats = metrics(run, seconds)
    setText('#speed', live && seconds >= 1 ? stats.wpm : '—')
    setText('#accuracy', live ? stats.accuracy + '%' : '—')
    if (live) statsSecond = second
  }
  if (notice && performance.now() >= noticeUntil) notice = ''
  if (live) {
    $('#hint').classList.toggle('feedback', Boolean(notice))
    setText('#hint', notice || (pinky ? pinkyHint() : 'Keep typing'))
  }
}
function feedback(message) {
  notice = message
  noticeUntil = performance.now() + 1400
  $('#announcement').textContent = message
}
// Timed tests keep a few lines ahead. Prepare the next block between inputs;
// very large composed inputs can still extend the passage synchronously.
let refillFor = null
function refillPassage() {
  const owner = run
  const remaining = owner.prompt.length - owner.entered.length
  if (remaining >= 160) return
  const append = () => {
    if (refillFor !== owner || run !== owner || owner.finished) return
    refillFor = null
    const extension = passage(options, pinky, 60)
    const addition = (pinky ? '' : ' ') + extension
    owner.prompt += addition
    passageView.append(extension)
    $('#read-prompt').append(addition)
  }
  if (remaining === 0) {
    refillFor = owner
    append()
    return
  }
  if (refillFor === owner) return
  refillFor = owner
  if (window.requestIdleCallback)
    window.requestIdleCallback(append, { timeout: 180 })
  else setTimeout(append, 0)
}
function inputChar(ch) {
  if (!ch || ch.length !== 1 || run.finished || $('dialog[open]')) return
  if (pinky && ch === ' ') return
  const now = performance.now()
  if (timed() && elapsed(now) >= duration()) {
    finish(duration())
    return
  }
  const starting = run.started === null
  if (starting) {
    if (ch === ' ') return
    run.started = now
    tick = setInterval(clock, 150)
    $('.practice').classList.add('running')
    setText('#state span', 'Typing')
  }
  setTypingFocus(true)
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
  if (starting) clock()
  const cap = keys.get(baseKey(ch))
  if (cap && guideShown() && !reduceMotion.matches && cap.animate)
    cap.animate(
      [
        {
          borderColor: ok ? 'var(--accent)' : 'var(--error)',
          transform: 'translateY(1px)',
        },
        { transform: 'translateY(0)' },
      ],
      { duration: 85, easing: 'ease-out' },
    )
  clickSound(ok)
  if (strict && !ok) {
    feedback(
      cameraIssue ||
        (ch !== ' ' && !allowed().includes(ch)
          ? 'Outside this drill · try ' + displayKey(expected)
          : 'Try ' + displayKey(expected)),
    )
    passageView.current?.animate?.(
      [{ color: 'var(--error)' }, { color: 'var(--pending)' }],
      { duration: 300 },
    )
    clock()
    return
  }
  notice = ''
  passageView.paintRange(run, idx, run.entered.length)
  if (run.entered.length === idx) passageView.paintExtras(run, idx)
  if (timed()) refillPassage()
  if (run.entered.length === run.prompt.length) {
    finish(Math.max(elapsed(), 0.001))
    return
  }
  passageView.move(run.entered.length)
}
const displayKey = (ch) => (ch === ' ' ? 'Space' : ch.toUpperCase())
function backspace(word = false) {
  if (run.finished || !run.edits.length) return
  if (timed() && elapsed() >= duration()) {
    finish(duration())
    return
  }
  const end = run.entered.length
  setTypingFocus(true)
  do {
    const edit = undo(run)
    if (edit.extra) passageView.paintExtras(run, edit.start)
  } while (
    word &&
    run.edits.length &&
    (pinky
      ? run.entered.length % pinkyGroupSize !== 0
      : run.prompt[run.entered.length - 1] !== ' ')
  )
  passageView.paintRange(run, run.entered.length, end)
  notice = ''
  passageView.move(run.entered.length)
  clock()
}
function finish(seconds) {
  if (run.finished) return
  setTypingFocus(false)
  clearInterval(tick)
  refillFor = null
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
  passageView.stop()
  $('#key-hint').hidden = true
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
  const shown = guideShown()
  $('#desk').hidden = !shown
  $('#key-hint').hidden = !shown || Boolean(run?.finished)
  $('#guide-toggle').setAttribute('aria-expanded', String(shown))
  $('#guide-toggle').setAttribute('aria-controls', 'desk')
  if (shown && passageView.current) showNextKey(passageView.current.textContent)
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
  bindThemes(() => focusInput())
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
    setting(pinky ? 'pinkyGuide' : 'testGuide', !guideShown())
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
  input.onblur = () => setTypingFocus(false)
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return
    if (e.key === 'Backspace' && (e.ctrlKey || e.altKey)) {
      e.preventDefault()
      backspace(true)
      syncNativeWord(input)
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Backspace') {
      e.preventDefault()
      backspace()
      syncNativeWord(input)
      return
    }
    if (e.key.length === 1) {
      e.preventDefault()
      if (!e.repeat || !(pinky && (options.strict || matrix))) inputChar(e.key)
      syncNativeWord(input)
    }
  }
  function commitNativeWord(inputType) {
    if (!input.isConnected || run.finished) return
    const previous = currentWord()
    const next = input.value.replace(/^\u200b/, '')
    if (!previous && !input.value && inputType === 'deleteContentBackward') {
      backspace()
    } else {
      // A mobile keyboard can replace a provisional word in one operation.
      // Keep its unchanged prefix, roll back the old ending, then score the new one.
      let common = 0
      while (
        common < previous.length &&
        common < next.length &&
        previous[common] === next[common]
      )
        common++
      for (let i = previous.length; i > common; i--) backspace()
      for (const char of next.slice(common))
        if (!/[\r\n\t]/.test(char)) inputChar(char)
    }
    syncNativeWord(input)
  }
  let composing = false
  input.oncompositionstart = () => {
    composing = true
  }
  input.oncompositionend = () => {
    composing = false
    queueMicrotask(() => {
      if (!composing) commitNativeWord('compositionend')
    })
  }
  input.onbeforeinput = (e) => {
    if (
      [
        'insertLineBreak',
        'insertParagraph',
        'insertFromPaste',
        'insertFromDrop',
        'historyUndo',
        'historyRedo',
      ].includes(e.inputType)
    )
      e.preventDefault()
  }
  input.oninput = (e) => {
    if (!e.isComposing && !composing) commitNativeWord(e.inputType)
  }
  input.onpaste = input.ondrop = (e) => e.preventDefault()
}
document.addEventListener('pointermove', () => setTypingFocus(false), {
  passive: true,
})
document.addEventListener('pointerdown', () => setTypingFocus(false), {
  passive: true,
})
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
    syncNativeWord($('.capture'))
  }
})
function navigate() {
  stopCamera()
  pinky = location.pathname.replace(/\/$/, '') === '/pinky'
  shell()
}
window.addEventListener('popstate', navigate)
window.addEventListener('resize', () => {
  if (!run.finished) passageView.invalidate()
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
  if (!run.finished) passageView.invalidate()
})
