const $ = (id) => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children)
  return element
}

/* ---------- The hill: grass that bends to the pointer, and a walk to the offer ---------- */

const STOPS = [
  { at: .1, name: 'Practise', pose: 'wave', says: 'It starts small. Five questions, every day.' },
  { at: .3, name: 'Code', pose: 'read', says: 'Then code, right in the browser, checked against real tests.' },
  { at: .5, name: 'Squad', pose: 'wave', says: 'Never alone. Your squad and a senior are with you.' },
  { at: .7, name: 'Interview', pose: 'work', says: 'Read what seniors were asked. Record your answers.' },
  { at: .89, name: 'Offer', pose: 'jump', says: 'And one day, you are the senior who helps the next batch.' },
]

const stage = $('stage'), walker = $('walker'), bubble = $('bubble'), hero = $('hero')
const back = $('hills').getContext('2d'), front = $('grass').getContext('2d')
let width = 0, height = 0, blades = [], stop = 0, visible = true
const pointer = { x: -999, push: 0 }

const ridge = (x) => {
  const u = x / Math.max(width, 700)
  return height * .56 + Math.sin(u * 5.2 + .4) * height * .075 + Math.sin(u * 11 + 2) * height * .022 - u * height * .1
}

const posts = STOPS.map((entry, index) => {
  const button = make('button', { type: 'button', textContent: entry.name, onclick: () => { clearInterval(tour); walkTo(index) } })
  button.style.setProperty('--tilt', `${index % 2 ? 2.5 : -2.5}deg`)
  const item = make('li', {}, button)
  $('posts').append(item)
  return { item, button }
})

function layout() {
  const box = stage.getBoundingClientRect()
  width = box.width
  height = box.height
  const scale = Math.min(devicePixelRatio || 1, 1.75)
  for (const context of [back, front]) {
    context.canvas.width = Math.round(width * scale)
    context.canvas.height = Math.round(height * scale)
    context.setTransform(scale, 0, 0, scale, 0, 0)
  }
  // The same seed every time, so resizing does not reshuffle the meadow.
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  blades = []
  for (const [row, depth, size, spacing] of [[0, 0, 17, 5], [1, .13, 24, 6], [2, .27, 34, 8]]) {
    for (let x = -20; x < width + 20; x += spacing) {
      blades.push({ row, x: x + random() * spacing, dy: depth * height + random() * height * .07, size: size * (.6 + random() * .7), tone: Math.floor(random() * 3), phase: random() * 6 })
    }
  }
  posts.forEach(({ item }, index) => {
    const x = STOPS[index].at * width
    item.style.left = `${x}px`
    item.style.top = `${ridge(x) + 8}px`
  })
  place(walk.x || STOPS[stop].at * width, 0)
  draw(performance.now())
}

const TONES = [['#86B063', '#9BC174', '#74A155'], ['#6A9A4F', '#7DAC5C', '#5B8A45'], ['#47793B', '#578A45', '#D9A94E']]

function hill(context, top, fill) {
  context.beginPath()
  context.moveTo(0, height)
  for (let x = 0; x <= width + 12; x += 12) context.lineTo(x, top(x))
  context.lineTo(width, height)
  context.fillStyle = fill
  context.fill()
}

function blade(context, { x, dy, size, phase }, time) {
  const y = ridge(x) + dy
  const wind = Math.sin(x * .007 - time * .0013) * .34 + Math.sin(x * .021 - time * .0027 + phase) * .1
  const distance = x - pointer.x
  const near = Math.exp(-(distance * distance) / 14000)
  const lean = (wind + near * clamp(pointer.push, -1.3, 1.3)) * size
  context.moveTo(x, y)
  context.quadraticCurveTo(x + lean * .2, y - size * .62, x + lean, y - size * (1 - Math.abs(lean / size) * .22))
}

function meadow(context, row, time) {
  context.lineWidth = 2 + row * .5
  context.lineCap = 'round'
  TONES[row].forEach((color, tone) => {
    context.beginPath()
    for (const entry of blades) if (entry.row === row && entry.tone === tone) blade(context, entry, time)
    context.strokeStyle = color
    context.stroke()
  })
}

function draw(time) {
  back.clearRect(0, 0, width, height)
  front.clearRect(0, 0, width, height)
  const drift = pointer.x > 0 ? (pointer.x / width - .5) * 14 : 0
  hill(back, (x) => height * .4 + Math.sin((x + drift) / Math.max(width, 700) * 6.5 + 3) * height * .1, '#C5D8A2')
  hill(back, (x) => height * .5 + Math.sin((x + drift * 2) / Math.max(width, 700) * 4.4 + 5.2) * height * .11, '#A3C47E')
  hill(back, ridge, '#7BA859')
  meadow(back, 0, time)
  hill(front, (x) => ridge(x) + height * .13, '#5F9148')
  meadow(front, 1, time)
  hill(front, (x) => ridge(x) + height * .28, '#3F7236')
  meadow(front, 2, time)
}

const walk = { x: 0, from: 0, to: 0, start: 0, hops: 0 }

function place(x, lift, squash = 0, turn = 0) {
  walk.x = x
  const size = walker.offsetWidth
  walker.style.transform = `translate(${x - size / 2}px, ${ridge(x) - size * .86 - lift}px)`
  walker.firstElementChild.style.transform = `rotate(${turn}deg) scale(${1 + squash}, ${1 - squash})`
}

function arrive() {
  walker.firstElementChild.src = `/art/${STOPS[stop].pose}.webp`
  if (stop === STOPS.length - 1 && !calm) celebrate()
}

function walkTo(index) {
  stop = index
  const target = STOPS[index].at * width
  posts.forEach(({ button }, at) => (at === index ? button.setAttribute('aria-current', 'step') : button.removeAttribute('aria-current')))
  hero.style.setProperty('--day', index / (STOPS.length - 1))
  bubble.textContent = STOPS[index].says
  if (calm) {
    place(target, 0)
    return arrive()
  }
  walker.firstElementChild.src = '/art/wave.webp'
  Object.assign(walk, { from: walk.x, to: target, start: performance.now(), hops: Math.max(1, Math.round(Math.abs(target - walk.x) / 110)) })
}

function step(time) {
  if (!walk.start) return
  const progress = clamp((time - walk.start) / (walk.hops * 330), 0, 1)
  const beat = (progress * walk.hops) % 1
  const x = walk.from + (walk.to - walk.from) * progress
  place(x, Math.sin(beat * Math.PI) * 46, beat < .12 || beat > .88 ? .09 : -.05, Math.sign(walk.to - walk.from) * 5)
  if (progress === 1) {
    walk.start = 0
    place(walk.to, 0)
    arrive()
  }
}

function celebrate() {
  for (let index = 0; index < 34; index++) {
    const bit = make('i', { className: 'bit' })
    const x = walk.x + (Math.random() - .5) * 60, y = ridge(walk.x) - 90
    bit.style.background = ['#FF5A1F', '#FFC46B', '#2F6B3F', '#fff'][index % 4]
    stage.append(bit)
    bit.animate([
      { transform: `translate(${x}px, ${y}px)`, opacity: 1 },
      { transform: `translate(${x + (Math.random() - .5) * 380}px, ${y - 60 - Math.random() * 170}px) rotate(${Math.random() * 500}deg)`, opacity: 1, offset: .4 },
      { transform: `translate(${x + (Math.random() - .5) * 460}px, ${y + 200}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.5,1)' }).onfinish = () => bit.remove()
  }
}

hero.addEventListener('pointermove', (event) => {
  const x = event.clientX - stage.getBoundingClientRect().left
  if (pointer.x > -900) pointer.push = clamp(pointer.push + (x - pointer.x) * .018, -1.3, 1.3)
  pointer.x = x
})

function frame(time) {
  if (visible) {
    pointer.push *= .95
    step(time)
    draw(time)
  }
  requestAnimationFrame(frame)
}

new ResizeObserver(() => { walk.start = 0; walk.x = STOPS[stop].at * stage.clientWidth; layout() }).observe(stage)
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }).observe(hero)
for (const { pose } of STOPS) new Image().src = `/art/${pose}.webp`
layout()
walkTo(0)
// The mascot shows the way once by itself, until someone picks a sign.
const tour = calm ? 0 : setInterval(() => {
  if (document.hidden || !visible) return
  walkTo(stop + 1)
  if (stop === STOPS.length - 1) clearInterval(tour)
}, 4600)
if (!calm) requestAnimationFrame(frame)

/* ---------- Questions from the starter bank ---------- */

const QUESTIONS = [
  { text: 'A number is first increased by 20% and then decreased by 20%. What is the net percentage change?', options: ['No change', '4% decrease', '4% increase', '20% decrease'], right: 1, why: '1.2 × 0.8 = 0.96, so 4% is lost.' },
  { text: 'In an election between two candidates, the winner secures 56% of the total 4500 votes polled. What is the winning margin?', options: ['540', '450', '630', '360'], right: 0, why: '56% − 44% = 12%, and 12% of 4500 is 540.' },
  { text: 'If 60% of a number is 138, what is the number?', options: ['230', '225', '240', '210'], right: 0, why: '138 ÷ 0.6 = 230.' },
]
let asked = 0, correct = 0

function ask() {
  const quiz = $('quiz')
  if (asked === QUESTIONS.length) {
    quiz.replaceChildren(make('div', { className: 'done' },
      make('img', { src: '/art/jump.webp', alt: '', width: 150, height: 155 }),
      make('h3', { textContent: `${correct} of ${asked} right` }),
      make('p', { textContent: 'In the app, questions you miss come back until you get them.' }),
      make('button', { className: 'btn small', type: 'button', textContent: 'Again', onclick: () => { asked = correct = 0; ask() } })))
    return
  }
  const question = QUESTIONS[asked]
  const buttons = question.options.map((text, index) => make('button', { type: 'button', onclick: () => answer(index) }, make('span', { textContent: 'ABCD'[index] }), text))
  const options = make('div', { className: 'options' }, ...buttons)
  quiz.replaceChildren(make('p', { className: 'count', textContent: `Question ${asked + 1} of ${QUESTIONS.length}` }), make('h3', { textContent: question.text }), options)

  function answer(index) {
    const good = index === question.right
    buttons.forEach((button) => { button.disabled = true })
    buttons[question.right].classList.add('right')
    if (!good) buttons[index].classList.add('wrong')
    asked += 1
    correct += good
    const next = make('button', { className: 'btn small', type: 'button', textContent: asked === QUESTIONS.length ? 'See the result' : 'Next', onclick: ask })
    options.after(make('div', { className: 'why' }, make('p', {}, make('strong', { textContent: good ? 'Right. ' : 'Not quite. ' }), question.why), next))
    next.focus({ preventScroll: true })
  }
}
ask()

/* ---------- Roles ---------- */

const ROLES = [
  { name: 'Students', title: 'Open it, see what to do today', shot: 'student', tall: true, points: ['Which companies come, and whether you can apply', 'A clean one-page resume', 'Daily Five, coding problems and mock exams', 'Mock interviews with classmates'] },
  { name: 'Placement representative', title: 'You are the superadmin', shot: 'admin', points: ['Import the batch from a spreadsheet', 'Make any coordinator an admin and choose what they may do', 'Change names, colours, features and scoring', 'Hand over to the next batch in one step'] },
  { name: 'Faculty', title: 'See who needs a hand', shot: 'faculty', points: ['Progress of every batch', 'Review questions, exams and articles', 'Private requests for help from students'] },
  { name: 'Alumni', title: 'Give back in five minutes', shot: 'alumni', points: ['Answer the junior who has your number', 'Share how your interview went'] },
]

function showRole(index) {
  const role = ROLES[index]
  tabs.forEach((tab, at) => { tab.setAttribute('aria-selected', String(at === index)); tab.tabIndex = at === index ? 0 : -1 })
  $('role').replaceChildren(
    make('div', {}, make('h3', { textContent: role.title }), make('ul', {}, ...role.points.map((point) => make('li', { textContent: point })))),
    make('figure', {}, make('img', { src: `/shots/${role.shot}.webp`, alt: `The app as seen by: ${role.name}`, className: role.tall ? 'tall' : '', width: role.tall ? 390 : 1280, height: role.tall ? 844 : 800, loading: 'lazy' })))
}
const tabs = ROLES.map((role, index) => {
  const tab = make('button', { type: 'button', textContent: role.name, onclick: () => showRole(index) })
  tab.setAttribute('role', 'tab')
  tab.onkeydown = (event) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!move) return
    const next = (index + move + ROLES.length) % ROLES.length
    showRole(next)
    tabs[next].focus()
  }
  return tab
})
$('role-tabs').append(...tabs)
showRole(0)

/* ---------- Make it yours ---------- */

const COLORS = ['#FF5A1F', '#0F766E', '#1D4ED8', '#BE185D', '#4D7C0F']
const FEATURES = ['Daily Five', 'CodeBox', 'Mock exams', 'Squads', 'Mentors', 'AI Senior']
const look = { color: COLORS[0], features: new Set(FEATURES.slice(0, 4)) }

function preview() {
  const screen = $('screen')
  screen.style.setProperty('--app', look.color)
  screen.replaceChildren(
    make('header', {}, make('b', { textContent: $('in-app').value || 'App name' }), make('small', { textContent: $('in-college').value || 'College' })),
    make('div', { className: 'hello' }, make('b', { textContent: 'Good morning' }), make('br'), make('i', { textContent: 'Start today’s five' }), make('img', { src: '/art/wave.webp', alt: '' })),
    make('ul', {}, ...[...look.features].map((name) => make('li', { textContent: name }))))
}
$('swatches').append(...COLORS.map((color, index) => {
  const button = make('button', { type: 'button', ariaLabel: ['Orange', 'Teal', 'Blue', 'Pink', 'Green'][index], onclick: () => {
    look.color = color
    for (const other of $('swatches').children) other.setAttribute('aria-pressed', String(other === button))
    preview()
  } })
  button.style.setProperty('--c', color)
  button.setAttribute('aria-pressed', String(index === 0))
  return button
}))
$('switches').append(...FEATURES.map((name) => {
  const box = make('input', { type: 'checkbox', checked: look.features.has(name) })
  box.onchange = () => { look.features[box.checked ? 'add' : 'delete'](name); preview() }
  return make('label', {}, box, name)
}))
$('in-college').oninput = $('in-app').oninput = preview
preview()

/* ---------- Copy ---------- */

$('copy').onclick = async () => {
  const text = $('commands').textContent
  const done = await navigator.clipboard?.writeText(text).then(() => true, () => false)
  if (!done) getSelection().selectAllChildren($('commands'))
  $('copy').textContent = done ? 'Copied' : 'Press Ctrl+C'
  setTimeout(() => { $('copy').textContent = 'Copy' }, 2000)
}
