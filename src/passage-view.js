import { escapeHtml } from './ui.js'

// Keep scoring and text feedback synchronous. Only measure and position the
// caret once per browser frame, even if several input events arrive together.
export function createPassageView(prompt, showNextKey) {
  const caret = document.createElement('i')
  caret.id = 'caret'
  caret.setAttribute('aria-hidden', 'true')
  const targets = []
  let current,
    measuredWord,
    lineHeight,
    previousRow,
    previousX,
    scrollOffset,
    lastMove
  let positions = new Map()
  let frame = 0

  function append(text) {
    if (targets.length) {
      const gap = document.createElement('span')
      gap.className = 'char gap'
      gap.textContent = ' '
      targets.at(-1).parentNode.append(gap)
      targets.push(gap)
      measuredWord = null
    }
    const template = document.createElement('template')
    const words = text.split(' ')
    template.innerHTML = words
      .map((word, index) => {
        const letters = [...word]
          .map((char) => '<span class="char">' + escapeHtml(char) + '</span>')
          .join('')
        const gap =
          index + 1 < words.length ? '<span class="char gap"> </span>' : ''
        return '<span class="word">' + letters + gap + '</span>'
      })
      .join('')
    targets.push(...template.content.querySelectorAll('.char'))
    prompt.append(template.content)
  }

  function position() {
    frame = 0
    if (!current) return
    if (current.parentNode !== measuredWord) {
      measuredWord = current.parentNode
      const bounds = prompt.getBoundingClientRect()
      lineHeight ??= parseFloat(getComputedStyle(prompt).lineHeight)
      positions = new Map()
      for (const child of measuredWord.children) {
        if (!child.classList.contains('char')) continue
        const rect = child.getBoundingClientRect()
        const row = Math.max(
          0,
          Math.floor((rect.top + rect.height / 2 - bounds.top) / lineHeight),
        )
        positions.set(child, { x: rect.left - bounds.left - 1, row })
      }
    }
    const { x, row } = positions.get(current)
    const y = row * lineHeight
    const now = performance.now()
    // The return to the left margin is instantaneous. The text and caret then
    // travel upward together on one compositor layer as the next line arrives.
    const adjacent =
      previousRow === row && Math.abs(x - previousX) < lineHeight * 2
    const duration = adjacent
      ? Math.min(72, Math.max(26, (now - lastMove) * 0.8))
      : 0
    if (previousRow !== row || previousX !== x) {
      caret.style.transitionDuration = duration + 'ms'
      caret.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
      previousRow = row
      previousX = x
      lastMove = now
    }
    const offset = Math.max(0, row - 1) * lineHeight
    if (offset !== scrollOffset) {
      prompt.style.transform = 'translate3d(0,' + -offset + 'px,0)'
      scrollOffset = offset
    }
    showNextKey(current.textContent)
  }

  function queuePosition() {
    if (!frame && current) frame = requestAnimationFrame(position)
  }
  function invalidate() {
    measuredWord = null
    lineHeight = undefined
    previousRow = undefined
    queuePosition()
  }
  function move(index) {
    const next = targets[index]
    if (next !== current) {
      if (next?.parentNode !== current?.parentNode) {
        current?.parentNode.classList.remove('active-word')
        next?.parentNode.classList.add('active-word')
      }
      current?.classList.remove('current')
      current = next
    }
    current?.classList.add('current')
    queuePosition()
  }
  function reset(text) {
    cancelAnimationFrame(frame)
    frame = 0
    targets.length = 0
    current = undefined
    measuredWord = null
    previousRow = undefined
    scrollOffset = 0
    prompt.style.transform = ''
    prompt.replaceChildren(caret)
    append(text)
    move(0)
    cancelAnimationFrame(frame)
    position()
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
    measuredWord = null
  }
  return {
    reset,
    append,
    move,
    invalidate,
    paintRange,
    paintExtras,
    get current() {
      return current
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      current = null
    },
  }
}
