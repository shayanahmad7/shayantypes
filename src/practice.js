const wordBank =
  `about above across after again air also always another answer any apart apple area around art ask autumn away back bank base beach bear beat become bed been before begin below best better between beyond big bird black blue board boat body book both bowl box branch bread break breath bridge bright bring broad brown brush build burn busy but by call calm came camp can carry case cast catch cause center certain chair chance change chart check clear climb clock close cloud coast cold color come common cool copper corner could count course cover craft create cross crowd cup current cut dark dawn day deep desk detail did different direction distant do door down draw dream dress drift drive drop dry dune during dust each early earth east easy echo edge eight either else end enough enter equal even evening ever every exact example eye face fact fade fair fall far farm fast father feel feet fell felt few field figure fill final find fine finger finish fire first fish fit five flame flat floor flow flower fly focus fold follow food foot forest form found four frame free fresh friend from front frost full fun garden gate gave gentle get glass glide glow goal gold gone good got grain grass gray great green grew ground group grow guide had half hall hand happen happy hard harm has hat have head hear heart heat heavy held help here high hill hold home hope hour house how huge idea image inch into iron island item join jump just keep kept key kind king kite knew know known lake land lane large last late later laugh lay layer lead leaf lean learn least leave led left length less let letter level lift light like line link list listen little live load local lock log lone long look loop loose lost loud love low luck made main make many map mark market match may mean measure meet melt metal middle might mile milk mind mine minute mirror mist mix model moment month moon more morning most mother motion mountain mouth move much music must name narrow near neat need nest never new next nice night nine noise noon north note notice now number ocean odd off often oil old once one only open order other our out outer over own pack page paint pair pale palm panel paper park part pass past path pause pay peak pen people phase pick piece pine pink place plain plan plant play point pond pool porch port pose post power press pretty price print prize proof proud pull pure push put quick quiet quite race rain raise range rare rate reach read ready real reason red reed reflect region relax reply rest return rice rich ride ridge right ring rise river road rock roll roof room root rope rose rough round route row rule run rush rust safe said sail salt same sand save saw say scale scan scene school score sea search seat second secret see seed seek seem seen self send sense sent series serve set seven shade shake shape share sharp she sheet shelf shell shine ship shirt shoe shop shore short shot should show side sight sign silver simple since sing single sit site six size skill skin sky sleep slide slow small smart smell smile smoke smooth snow soft soil solid some song soon sort soul sound south space spare speak speed spell spent spin spoke sport spot spring square stack stage stand star start state stay steam steel steep stem step stick still stone stood stop store storm story stream street stretch string strong study such sudden sugar suit summer sun sure surface sweet swift swim swing table take tale talk tall tape task taste teach team tear tell ten term test text than that the their them then there these they thick thin thing think third this those though thought thread three through throw tide tight tile time tiny tip tired title today together told tone took tool top total touch tour town trace track trade trail train travel treat tree trend trial trick tried trip true trunk trust try tune turn twice twin type under unit until upon use usual valley value vast view visit voice wait wake walk wall warm was wash watch water wave way weak wear weave week weight well went were west wet what wheel when where which while white who whole wide width wild will wind wing winter wire wise wish with within wood word work world worn worth would wrap write wrong yard year yellow yes yet you young your zero zone`.split(
    /\s+/,
  )
const choose = (values) => values[Math.floor(Math.random() * values.length)]
export const defaults = {
  mode: 'time',
  time: 30,
  words: 25,
  hand: 'both',
  drill: 'reach',
  pinkyTime: 30,
  strict: false,
  numbers: false,
  punctuation: false,
  sound: false,
}

const sets = {
  home: { left: 'a', right: ';' },
  reach: { left: 'qaz', right: 'p;/' },
  full: { left: '`1qaz', right: "0-=p[]\\;'/" },
}
export function drillKeys(hand, drill) {
  const set = sets[drill]
  return hand === 'both' ? set.left + set.right : set[hand]
}
export const pinkyGroupSize = 4
export function passage(options, pinky, count) {
  if (pinky) {
    const keys = drillKeys(options.hand, options.drill)
    return Array.from({ length: count * pinkyGroupSize }, () =>
      choose(keys),
    ).join('')
  }
  const output = []
  for (let i = 0; i < count; i++) {
    let word
    do {
      word = choose(wordBank)
    } while (word === output.at(-1))
    if (options.numbers && i % 7 === 3)
      word = String(
        choose([12, 24, 36, 48, 60, 72, 90, 120]) +
          Math.floor(Math.random() * 9),
      )
    if (options.punctuation && i % 5 === 2) word += choose([',', '.', '?', '!'])
    output.push(word)
  }
  return output.join(' ')
}
export function createRun(prompt, pinky = false) {
  return {
    prompt,
    pinky,
    entered: [],
    correct: 0,
    completedWords: 0,
    extras: new Map(),
    edits: [],
    attempts: 0,
    hits: 0,
    misses: new Map(),
    started: null,
    finished: false,
  }
}
export function accept(run, char, strict = false, cameraIssue = '') {
  const start = run.entered.length
  const expected = run.prompt[start]
  if (!expected || run.finished || (run.pinky && char === ' ')) return
  const wordStart = start === 0 || run.prompt[start - 1] === ' '
  if (!strict && char === ' ' && wordStart) return

  if (!strict && !cameraIssue && char === ' ' && expected !== ' ') {
    const separator = run.prompt.indexOf(' ', start)
    const end = separator < 0 ? run.prompt.length : separator
    for (let i = start; i < end; i++) {
      run.entered.push(null)
      const missed = run.prompt[i]
      run.misses.set(missed, (run.misses.get(missed) || 0) + 1)
    }
    run.attempts += end - start
    if (separator >= 0) {
      run.entered.push(true)
      run.correct++
      run.completedWords++
      run.attempts++
      run.hits++
    }
    run.edits.push({ start, char })
    return true
  }

  const right = char === expected && !cameraIssue
  run.attempts++
  if (right) run.hits++
  else run.misses.set(expected, (run.misses.get(expected) || 0) + 1)
  if ((strict || cameraIssue) && !right) return false
  if (expected === ' ' && char !== ' ') {
    run.extras.set(start, (run.extras.get(start) || '') + char)
    run.edits.push({ start, char, extra: true })
  } else {
    if (right) run.correct++
    if (expected === ' ') run.completedWords++
    run.entered.push(right)
    run.edits.push({ start, char })
  }
  return right
}
export function undo(run) {
  const edit = run.edits.pop()
  if (!edit) return
  if (edit.extra) {
    const rest = run.extras.get(edit.start).slice(0, -1)
    if (rest) run.extras.set(edit.start, rest)
    else run.extras.delete(edit.start)
  } else {
    for (let i = edit.start; i < run.entered.length; i++) {
      if (run.entered[i] === true) run.correct--
      if (run.prompt[i] === ' ') run.completedWords--
    }
    run.entered.length = edit.start
  }
  return edit
}
export function metrics(run, seconds) {
  const correct = run.correct
  return {
    wpm: seconds > 0 ? Math.round((correct * 12) / seconds) : 0,
    accuracy: run.attempts ? Math.round((100 * run.hits) / run.attempts) : 100,
    errors: run.attempts - run.hits,
    correct,
  }
}
