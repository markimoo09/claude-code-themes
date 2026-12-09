import type { Look } from './types'

import { makeColors } from '../make-colors.js'

// A green phosphor terminal on a black CRT, in the spirit of a post-war wrist computer.
// Body text is a pale phosphor white with a hint of green; the bright green is kept for accents
// and the drawing, so the screen reads as a terminal without being green all over.
// Amber is kept for warnings and red for errors, so meaning survives the monochrome.
const GREEN = '#1aff80'
const DIM = '#14c864'
const LOW = '#0f9a4d'
const DEEP = '#0a5c2e'

const { theme, problems } = makeColors({
  label: 'Wasteland terminal',
  only: 'dark',
  contrast: 'more',
  roles: {
    accent: GREEN,
    danger: '#ff5a3d',
    success: '#b4ff3a',
    warning: '#ffb642',
    pro: '#3de8ff',
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#050706',
        'surface-1': '#090c0a',
        'surface-2': '#0d100e',
        'surface-3': '#111512',
        'text-primary': '#d6eadb',
        'text-secondary': '#a3bfab',
        'text-muted': '#76967f',
      },
    },
  },
})

// ---------- backdrop scene ----------
//
// 1600×1000: a wrist computer's screen in the Fallout 4 spirit, kept plain. A flat dark CRT with
// scanlines, and two panels in the side margins (the chat column sits between them):
//   - left (x 110–392): GEAR, a list of supplies with one row selected (a filled green bar with
//     dark text, the classic look), and three stat boxes for the selected item;
//   - right (x 1208–1490): RADIO, a station list with one tuned in and its wave on a ticked grid.
// Along the bottom of each margin: HP and level on the left, AP and rads on the right.
// Everything sits between y 165 and y 830, the band a wide window shows.
// Every moving part rests visible in the plain markup, so reduced motion shows a full panel.

const W = 1600
const H = 1000
const f1 = (n: number): string => n.toFixed(1)
const FONT = `font-family="ui-monospace, Menlo, Consolas, monospace"`
const INK = '#04140a'

// A panel title in a gap of its header line, with short ticks down at both ends.
function header(x0: number, x1: number, y: number, title: string): string {
  const mid = (x0 + x1) / 2
  const half = title.length * 5.4 + 12

  return `<path d="M${x0} ${y + 12}V${y}H${f1(mid - half)}M${f1(mid + half)} ${y}H${x1}V${y + 12}" fill="none" stroke="${GREEN}" stroke-width="1.6"/>
<text x="${mid}" y="${y + 6}" text-anchor="middle" ${FONT} font-size="18" font-weight="bold" letter-spacing="2" fill="${GREEN}">${title}</text>`
}

// A row of sub-tabs: the active one bright, the rest dim.
function subTabs(x: number, y: number, tabs: string[], active: number): string {
  let out = ''
  let at = x

  tabs.forEach((tab, i) => {
    out += `<text x="${at}" y="${y}" ${FONT} font-size="13" letter-spacing="1" fill="${i === active ? GREEN : LOW}">${tab}</text>`
    at += tab.length * 8 + 22
  })

  return out
}

const GEAR: [string, string][] = [
  ['Purified Water', '4'],
  ['Canned Beans', '2'],
  ['Med Kit', '3'],
  ['Rad Tabs', '6'],
  ['Duct Tape', '5'],
  ['Batteries', '9'],
  ['Gas Mask', ''],
  ['Radio Tube', '2'],
]
const SELECTED = 2

// The supply list, the selected row a filled bar with dark text and a pointer.
function gearList(x0: number, x1: number, y: number): string {
  return GEAR.map(([name, count], i) => {
    const ry = y + i * 30
    const on = i === SELECTED
    const ink = on ? INK : GREEN
    const bar = on ? `<rect x="${x0}" y="${ry - 18}" width="${x1 - x0}" height="25" fill="${GREEN}" opacity="0.9"/>` : ''

    return `${bar}<text x="${x0 + 10}" y="${ry}" ${FONT} font-size="15" fill="${ink}">${on ? '&#9654; ' : ''}${name}</text>${count ? `<text x="${x1 - 10}" y="${ry}" text-anchor="end" ${FONT} font-size="15" fill="${ink}">(${count})</text>` : ''}`
  }).join('')
}

// A stat box: a dark green fill with the label left and the value right.
function statBox(x0: number, x1: number, y: number, label: string, value: string): string {
  return `<rect x="${x0}" y="${y - 17}" width="${x1 - x0}" height="24" fill="${GREEN}" opacity="0.14"/>
<text x="${x0 + 8}" y="${y}" ${FONT} font-size="14" fill="${DIM}">${label}</text><text x="${x1 - 8}" y="${y}" text-anchor="end" ${FONT} font-size="14" fill="${GREEN}">${value}</text>`
}

const STATIONS = ['Wasteland Swing', 'Classical Hour', 'Survivor Net', 'Distress Signal']
const TUNED = 0

function stationList(x0: number, y: number): string {
  return STATIONS.map((name, i) => {
    const ry = y + i * 30
    const on = i === TUNED

    return `<rect x="${x0 + 2}" y="${ry - 11}" width="11" height="11" fill="${on ? GREEN : 'none'}" stroke="${GREEN}" stroke-width="1.4"/><text x="${x0 + 24}" y="${ry}" ${FONT} font-size="15" fill="${on ? GREEN : DIM}">${name}</text>`
  }).join('')
}

// Two periods more than the window shows, so a shift of one period loops without a seam.
function wave(width: number, period: number, amp: number): string {
  let d = ''

  for (let x = 0; x <= width + period * 2; x += 4) {
    const y = Math.sin((x / period) * Math.PI * 2) * amp * (0.7 + 0.3 * Math.sin((x / period) * Math.PI * 0.5))
    d += `${x === 0 ? 'M' : 'L'}${x} ${f1(y)}`
  }

  return d
}

// The radio's graph: a box with tick marks along its bottom and right edges, the wave inside.
function radioGraph(x: number, y: number, w: number, h: number): string {
  let ticks = ''

  for (let tx = 0; tx <= w; tx += 10) {
    ticks += `M${x + tx} ${y + h}v${tx % 50 === 0 ? 9 : 5}`
  }
  for (let ty = 0; ty <= h; ty += 10) {
    ticks += `M${x + w} ${y + ty}h${ty % 50 === 0 ? 9 : 5}`
  }

  return `<path d="M${x} ${y + h}H${x + w}V${y}" fill="none" stroke="${GREEN}" stroke-width="1.4"/>
<path d="${ticks}" fill="none" stroke="${GREEN}" stroke-width="1"/>
<g transform="translate(${x} ${y + h / 2})"><g clip-path="url(#wave-window)"><path class="wave" d="${wave(w, 60, h * 0.32)}" fill="none" stroke="${GREEN}" stroke-width="2"/></g></g>`
}

// A status box along the bottom: label, a meter, and a value.
function statusBox(x0: number, x1: number, y: number, label: string, fill: number, value: string): string {
  const mx0 = x0 + label.length * 9 + 16
  const mx1 = x1 - value.length * 9 - 16

  return `<rect x="${x0}" y="${y - 18}" width="${x1 - x0}" height="26" fill="${GREEN}" opacity="0.14"/>
<text x="${x0 + 8}" y="${y}" ${FONT} font-size="14" font-weight="bold" fill="${GREEN}">${label}</text>
<rect x="${mx0}" y="${y - 10}" width="${mx1 - mx0}" height="9" fill="none" stroke="${GREEN}" stroke-width="1" opacity="0.6"/>
<rect x="${mx0}" y="${y - 10}" width="${f1((mx1 - mx0) * fill)}" height="9" fill="${GREEN}" opacity="0.85"/>
<text x="${x1 - 8}" y="${y}" text-anchor="end" ${FONT} font-size="14" fill="${GREEN}">${value}</text>`
}

const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
<defs>
  <radialGradient id="crt" cx="50%" cy="50%" r="70%">
    <stop offset="0" stop-color="#0a1a0f"/>
    <stop offset="0.6" stop-color="#050c07"/>
    <stop offset="1" stop-color="#010302"/>
  </radialGradient>
  <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
    <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.8"/>
  </radialGradient>
  <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${GREEN}" stop-opacity="0"/>
    <stop offset="0.5" stop-color="${GREEN}" stop-opacity="0.03"/>
    <stop offset="1" stop-color="${GREEN}" stop-opacity="0"/>
  </linearGradient>
  <pattern id="scan" width="8" height="4" patternUnits="userSpaceOnUse">
    <rect width="8" height="1.6" fill="#000" opacity="0.45"/>
  </pattern>
  <clipPath id="wave-window"><rect width="260" height="120" y="-60"/></clipPath>
</defs>
<style>
  .wave { animation: wave 4s steps(40) infinite; }
  @keyframes wave { to { transform: translateX(-60px); } }
  .pointer { animation: pointer 1.6s steps(1) infinite; }
  @keyframes pointer { 50% { opacity: 0.35; } }
  .roll { animation: roll 12s steps(120) infinite; }
  @keyframes roll { from { transform: translateY(-160px); } to { transform: translateY(${H + 40}px); } }
  .left, .right { opacity: 0.8; }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>

<rect width="${W}" height="${H}" fill="url(#crt)"/>

<!-- Left: the supply list, the selected item's stats, HP and level -->
<g class="left">
${header(110, 392, 180, 'GEAR')}
${subTabs(118, 214, ['AID', 'MISC', 'JUNK', 'AMMO'], 0)}
${gearList(110, 392, 256)}
${statBox(110, 392, 518, 'WEIGHT', '1.5')}
${statBox(110, 392, 546, 'VALUE', '25')}
${statBox(110, 392, 574, 'HP', '+40')}
${statusBox(110, 392, 812, 'HP', 0.86, '115/134')}
${statusBox(110, 392, 780, 'LVL 12', 0.62, '')}
</g>

<!-- Right: the radio, its wave, AP and rads -->
<g class="right">
${header(1208, 1490, 180, 'RADIO')}
${stationList(1216, 238)}
${radioGraph(1216, 360, 260, 110)}
<text x="1216" y="500" ${FONT} font-size="13" letter-spacing="1" fill="${DIM}">TUNED  98.6</text>
<text class="pointer" x="1476" y="500" text-anchor="end" ${FONT} font-size="13" fill="${GREEN}">&#9608;</text>
${statusBox(1208, 1490, 780, 'RADS', 0.12, '12')}
${statusBox(1208, 1490, 812, 'AP', 0.9, '90/100')}
</g>

<!-- The CRT itself: a slow refresh band, scanlines and a dark rim -->
<rect class="roll" width="${W}" height="140" fill="url(#band)"/>
<rect width="${W}" height="${H}" fill="url(#scan)"/>
<rect width="${W}" height="${H}" fill="url(#vignette)"/>
</svg>`

// Messages in mono type, the person's in a boxed readout like a terminal line.
export const wastelandTerminal: Look = {
  id: 'wasteland-terminal',
  label: 'Wasteland terminal',
  description: 'A plain green wrist-computer screen: a supply list, a radio with its wave, HP and AP bars, scanlines',
  problems,
  theme: {
    colors: theme,
    backdrop: { scene: 'wasteland-terminal', glass: { blur: 1, tint: '#050706', opacity: 0.45 } },
    style: {
      Text: { fontFamily: ['mono'] },
      Heading: { fontFamily: ['mono'], fontWeight: 'bold', letterSpacing: 1 },
      UserMessage: { backgroundColor: '#0b0f0c', borderColor: DIM, borderWidth: 1, radius: 0, padding: 12 },
      ToolUse: { fontFamily: ['mono'] },
    },
  },
  scenes: {
    'wasteland-terminal': {
      source: SCENE,
      alt: 'A green wrist-computer screen with a supply list, item stats, a radio station list with a moving wave, and HP and AP bars',
    },
  },
}
