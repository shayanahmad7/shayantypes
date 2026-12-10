import { icon, readSaved, save } from './ui.js'

// Background, panel, text and accent are the four colors shown in each swatch.
const palettes = {
  Dark: {
    Navy: ['#1a2e50', '#223b60', '#eff6ff', '#8be8ed'],
    Lagoon: ['#103338', '#184348', '#edf9f3', '#81eed0'],
    Pine: ['#172d25', '#21392e', '#eef6e9', '#b7dd88'],
    Aubergine: ['#302238', '#402c49', '#fbecfa', '#f4acd9'],
    'Night sky': ['#23253f', '#313452', '#efefff', '#bcb4ff'],
    Ember: ['#352825', '#47342e', '#fff1e6', '#ffaf7b'],
    Espresso: ['#2e2522', '#40332e', '#f7e9d9', '#e9c48e'],
    Graphite: ['#27292d', '#34363a', '#f3f3ef', '#eed16e'],
  },
  Light: {
    Porcelain: ['#f0f3f7', '#ffffff', '#24354a', '#145da3'],
    Seafoam: ['#e3f1eb', '#f4fcf7', '#1f3933', '#126955'],
    Parchment: ['#f2e9d8', '#fff8e9', '#3b3025', '#86511b'],
    Petal: ['#f5e5e9', '#fff4f7', '#432c38', '#9c365c'],
    Lavender: ['#ece8f7', '#f8f5ff', '#362e50', '#6843a2'],
    Glacier: ['#dfedf4', '#f2faff', '#213a46', '#146880'],
    Apricot: ['#f8e7d8', '#fff6ec', '#463329', '#a04520'],
    Olive: ['#eaedde', '#f9fbee', '#343a29', '#526620'],
  },
}

const themes = Object.assign({}, ...Object.values(palettes))
let current = 'Navy'

function apply(name) {
  current = Object.hasOwn(themes, name) ? name : 'Navy'
  const values = themes[current]
  const root = document.documentElement
  root.dataset.theme = current
  root.dataset.scheme = Object.hasOwn(palettes.Light, current)
    ? 'light'
    : 'dark'
  for (const [i, token] of ['bg', 'panel', 'text', 'accent'].entries())
    root.style.setProperty('--' + token, values[i])
  document.querySelector('meta[name="theme-color"]').content = values[0]
}

apply(readSaved('theme', 'Navy'))

export function themePickerHTML() {
  return Object.entries(palettes)
    .map(
      ([group, colors]) =>
        '<fieldset><legend>' +
        group +
        '</legend><div class="theme-options">' +
        Object.entries(colors)
          .map(
            ([name, [bg, panel, ink, accent]]) =>
              '<button type="button" data-theme-choice="' +
              name +
              '" aria-pressed="' +
              (name === current) +
              '">' +
              '<span class="swatch" aria-hidden="true" style="--sample-bg:' +
              bg +
              ';--sample-panel:' +
              panel +
              ';--sample-ink:' +
              ink +
              ';--sample-accent:' +
              accent +
              '"><i></i></span>' +
              name +
              icon('check') +
              '</button>',
          )
          .join('') +
        '</div></fieldset>',
    )
    .join('')
}

export function bindThemes(onClose) {
  const opener = document.querySelector('#theme-button')
  const dialog = document.querySelector('#theme-dialog')
  opener.title = 'Color theme · ' + current
  opener.onclick = () => {
    dialog.showModal()
    dialog.querySelector('[aria-pressed="true"]').focus()
  }
  dialog.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme-choice]')
    if (!button) return
    dialog
      .querySelector('[aria-pressed="true"]')
      .setAttribute('aria-pressed', 'false')
    apply(button.dataset.themeChoice)
    save('theme', current)
    button.setAttribute('aria-pressed', 'true')
    opener.title = 'Color theme · ' + current
    dialog.close()
  })
  dialog.addEventListener('close', onClose)
}
