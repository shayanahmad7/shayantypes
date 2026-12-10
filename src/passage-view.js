import { pinkyGroupSize } from './practice.js'
import { escapeHtml } from './ui.js'

// Measure a short stretch ahead. Ordinary keystrokes can then send the new
// transform straight to the compositor without waiting for another layout.
export function createPassageView(prompt, showNextKey, pinky) {
  const caret = document.createElement('i')
  caret.id = 'caret'
  caret.setAttribute('aria-hidden', 'true')
  const targets = []
  const positions = []
  let index = -1
  let lineHeight, previousRow, previousX, scrollOffset, lastMove
  let frame = 0
  let snapThisFrame = false

  function append(text) {
    if (!pinky && targets.length) {
      const gap = document.createElement('span')
      gap.className = 'char gap'
      gap.textContent = ' '
      targets.at(-1).parentNode.append(gap)
      targets.push(gap)
    }
    const template = document.createElement('template')
    const words = []
    if (pinky) {
      for (let i = 0; i < text.length; i += pinkyGroupSize)
        words.push(text.slice(i, i + pinkyGroupSize))
    } else words.push(...text.split(' '))
    template.innerHTML = words
      .map((word, index) => {
        const letters = [...word]
          .map((char) => '<span class="char">' + escapeHtml(char) + '</span>')
          .join('')
        const gap =
          !pinky && index + 1 < words.length
            ? '<span class="char gap"> </span>'
            : ''
        return '<span class="word">' + letters + gap + '</span>'
      })
      .join('')
    targets.push(...template.content.querySelectorAll('.char'))
    prompt.append(template.content)
  }

  function measureAhead() {
    const bounds = prompt.getBoundingClientRect()
    lineHeight ??= parseFloat(getComputedStyle(prompt).lineHeight)
    const end = Math.min(targets.length, index + 64)
    for (let i = Math.max(0, index - 12); i < end; i++) {
      if (positions[i]) continue
      const rect = targets[i].getBoundingClientRect()
      positions[i] = {
        x: rect.left - bounds.left - 1,
        row: Math.max(
          0,
          Math.floor((rect.top + rect.height / 2 - bounds.top) / lineHeight),
        ),
      }
    }
  }

  function position() {
    const { x, row } = positions[index]
    if (previousRow === row && previousX === x) return
    const now = performance.now()
    const adjacent =
      previousRow === row && Math.abs(x - previousX) < lineHeight * 2
    // A mobile keyboard may commit several characters across a wrap at once.
    // Keep that whole update at the left margin instead of animating across the row.
    if (!adjacent) snapThisFrame = true
    const duration = snapThisFrame
      ? 0
      : Math.min(108, Math.max(58, now - lastMove + 18))
    caret.style.transitionDuration = duration + 'ms'
    caret.style.transform =
      'translate3d(' + x + 'px,' + row * lineHeight + 'px,0)'
    previousRow = row
    previousX = x
    lastMove = now
    const offset = Math.max(0, row - 1) * lineHeight
    if (offset !== scrollOffset) {
      prompt.style.transform = 'translate3d(0,' + -offset + 'px,0)'
      scrollOffset = offset
    }
  }

  function prepareFrame() {
    frame = 0
    if (index < 0) return
    const ahead = Math.min(index + 12, targets.length - 1)
    if (!positions[index] || !positions[ahead]) measureAhead()
    position()
    showNextKey(targets[index].textContent)
    snapThisFrame = false
  }
  function queueFrame() {
    if (!frame && index >= 0) frame = requestAnimationFrame(prepareFrame)
  }
  function invalidate() {
    positions.length = 0
    lineHeight = undefined
    previousRow = undefined
    queueFrame()
  }
  function move(next) {
    if (next !== index) {
      const before = targets[index]
      const after = targets[next]
      if (before?.parentNode !== after.parentNode) {
        before?.parentNode.classList.remove('active-word')
        after.parentNode.classList.add('active-word')
      }
      before?.classList.remove('current')
      after.classList.add('current')
      index = next
    }
    if (positions[index]) position()
    queueFrame()
  }
  function reset(text) {
    cancelAnimationFrame(frame)
    frame = 0
    index = -1
    targets.length = positions.length = 0
    previousRow = lineHeight = undefined
    scrollOffset = 0
    prompt.style.transform = ''
    prompt.replaceChildren(caret)
    append(text)
    move(0)
    cancelAnimationFrame(frame)
    prepareFrame()
  }
  function paintRange(run, start, end) {
    for (let i = start; i < end; i++) {
      const state = run.entered[i]
      const target = targets[i]
      target.classList.toggle('correct', state === true)
      target.classList.toggle('wrong', state === false)
      target.classList.toggle('skipped', state === null)
    }
  }
  function paintExtras(run, index) {
    const gap = targets[index]
    let extra = gap.previousElementSibling
    if (!extra?.classList.contains('extra')) extra = null
    const text = run.extras.get(index)
    if (text) {
      if (!extra) {
        extra = document.createElement('span')
        extra.className = 'extra'
        gap.before(extra)
      }
      extra.textContent = text
    } else extra?.remove()
    // Extra letters can rewrap this word and change the rows of later words.
    positions.length = 0
  }
  return {
    reset,
    append,
    move,
    invalidate,
    paintRange,
    paintExtras,
    get current() {
      return targets[index]
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      index = -1
    },
  }
}
