// The Christmas eve scene, made light enough for a T3 Code theme (its CSS is capped at 50,000
// characters). It transforms the original's SVG source rather than redrawing it, so later edits
// to hooks/looks/christmas-eve.ts flow through:
//
// - The per-aspect layout CSS is resolved to the one shape T3 shows. T3 paints the scene as a
//   center/cover background, so the SVG's viewport always has the scene's own 16:10 shape; the
//   rules that apply there are written onto the groups and the @media bands dropped. Then the
//   tree, the cabin, the moon and the corners move out from behind T3's centred chat column
//   (see T3_SPOTS).
// - The scene then fills the chat area at any shape instead of being cropped to 16:10 (see
//   ANCHORS): the land and sky fill it, cropped at the sides or the top, and each landmark is
//   pinned to its own edge or corner, sized to fit, so the moon, the star and the cabin stay
//   whole on a wide monitor and on a narrow window alike.
// - Every pixel-art path (rectangles written "Mx yhWvHh-Wz") is re-encoded with relative moves:
//   one-row runs become 1-unit strokes along the row, rows of evenly spaced single pixels become
//   dashed strokes, taller runs stay filled rectangles.
// - The art-pixel scale(5) wrapped round every sprite is folded into its placed group, and ids
//   (with the <use> references to them), classes and keyframe names are shortened.
//
// So every sprite is drawn pixel for pixel as in the original, with all of its animation and its
// prefers-reduced-motion rule; only the encoding is lighter and the subjects sit in the margins.
// If the source no longer has the shapes this relies on, it throws, naming what is missing.

const ASPECT = 1.6
const PX = 5

const need = (ok, what) => {
  if (!ok) throw new Error(`christmas-eve T3 scene: expected ${what} in the source scene`)
  return ok
}

// ---------- a minimal SVG tree ----------

function parse(svg) {
  const root = { tag: '#root', attrs: [], kids: [] }
  const stack = [root]
  for (const [tok] of svg.matchAll(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+/g)) {
    const top = stack[stack.length - 1]
    if (tok.startsWith('<!--')) continue
    if (tok.startsWith('</')) {
      need(top.tag === tok.slice(2, -1).trim(), `well-formed markup (stray ${tok})`)
      stack.pop()
    } else if (tok.startsWith('<')) {
      const [, tag, rest] = /^<([a-zA-Z]+)([\s\S]*?)\/?>$/.exec(tok)
      const node = { tag, attrs: [...rest.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]), kids: [] }
      top.kids.push(node)
      if (!tok.endsWith('/>')) stack.push(node)
    } else {
      top.kids.push(tok)
    }
  }
  need(stack.length === 1, 'well-formed markup (unclosed elements)')
  return root
}

const serialize = node =>
  typeof node === 'string'
    ? node
    : node.tag === '#root'
      ? node.kids.map(serialize).join('')
      : `<${node.tag}${node.attrs.map(([k, v]) => ` ${k}="${v}"`).join('')}${
          node.kids.length ? `>${node.kids.map(serialize).join('')}</${node.tag}>` : '/>'
        }`

const attr = (n, k) => n.attrs.find(a => a[0] === k)?.[1]
const setAttr = (n, k, v) => {
  const a = n.attrs.find(x => x[0] === k)
  if (v === undefined) n.attrs = n.attrs.filter(x => x[0] !== k)
  else if (a) a[1] = v
  else n.attrs.push([k, v])
}
const walk = (n, fn) => {
  if (typeof n === 'string') return
  fn(n)
  n.kids.forEach(k => walk(k, fn))
}
const elements = n => n.kids.filter(k => typeof k !== 'string' || k.trim() !== '')

// ---------- layout: resolve the per-aspect CSS to 16:10, then clear T3's chat column ----------

// T3 centres the chat in a frosted column, with the composer at the bottom. The subjects sit in
// the margins either side; the sky, the hills, the village, the snow on the ground and the falling
// snow span the whole width. [x, y, scale] in scene units, per placed group, inside the 1600×1000
// frame its anchor pins to an edge of the chat area (see ANCHORS).
const T3_SPOTS = {
  // Right: the tree, its star near the top, its boughs and presents clear of the right edge.
  tree: [1385, 935, 0.92],
  // Left: the cabin, its left wall clear of the edge, the snowman in front of it; the moon
  // above them. The sleigh starts off the right edge and flies left across the tree.
  cabin: [-45, 1000, 0.82],
  moon: [270, 200, 1],
  sleigh: [1660, 330, 1],
  // The corners: holly at the top left, the strand of bulbs along the top right.
  holly: [-20, -16, 1.15],
  strand: [1600, 0, 1],
}

// How each layer is fitted to the chat area, whatever its shape. T3 paints the scene as a
// background, and it has no viewBox of its own, so it is drawn at the chat area's own size; each
// layer is a nested 1600×1000 <svg> with its own preserveAspectRatio:
// - the land and sky fill the area, cropped at the sides (narrow) or the top (wide), kept on the
//   bottom so the snow on the ground stays in view under the cabin and the tree;
// - each landmark is pinned to its edge or corner and scaled to fit the area whole (meet): on a
//   wide monitor it takes the area's height, on a narrow window its width;
// - the veil stretches over the whole area.
// The moon, the sleigh and the corner pieces are drawn after the land (FRONT, just before the
// cabin): on an ultra-wide area the land is scaled up to fill the width and rises higher, and the
// moon must stay in front of its far hills; elsewhere they only overlap the sky, so nothing else
// changes but the far falling snow passing behind them. Groups with the same anchor share one <svg>.
const BACKDROP = 'xMidYMax slice'
const ANCHORS = {
  moon: 'xMinYMin',
  holly: 'xMinYMin',
  sleigh: 'xMaxYMin',
  strand: 'xMaxYMin',
  cabin: 'xMinYMax',
  tree: 'xMaxYMax',
  scrim: 'none',
}
const FRONT = ['moon', 'holly', 'sleigh', 'strand']

// Groups T3 leaves out.
const DROP = []

// The veil darkening the middle: lighter than the original's .66, since T3's frosted panel
// already sits over the chat column; lighter again than the other looks' .38, by request.
const SCRIM_DARKEST = '.3'

// Calmer effects for T3: [original, T3] edits to the scene's own CSS. The firelight flickers
// more slowly.
const CALMER = [
  ['.flame { animation: flame 5s', '.flame { animation: flame 8s'],
]

function drop(svg) {
  for (const name of DROP) {
    let found = 0
    walk(svg, n => {
      const before = n.kids.length
      n.kids = n.kids.filter(k => typeof k === 'string' || !(attr(k, 'class') ?? '').split(' ').includes(`at-${name}`))
      found += before - n.kids.length
    })
    need(found, `a <g class="at-${name}"> group to leave out`)
  }
}

function placeForT3(svg) {
  for (const [name, [x, y, s]] of Object.entries(T3_SPOTS)) {
    let found = 0
    walk(svg, n => {
      if (n.tag !== 'g' || !(attr(n, 'class') ?? '').split(' ').includes(`at-${name}`)) return
      found++
      setAttr(n, 'transform', `translate(${x} ${y}) scale(${s})`)
    })
    need(found, `a <g class="at-${name}"> group to move out of the chat column`)
  }
}

function resolveLayout(style, svg) {
  const css = style.kids[0]
  need(typeof css === 'string', 'CSS in the <style> element')
  let i = 0
  const rule = /\s*\.at-([\w-]+) \{([^}]*)\}/y
  const media = /\s*@media \(max-aspect-ratio: (\d+)\/(\d+)\) \{/y
  const close = /\s*\}/y
  // The rules for every shape first, then one band per @media, each narrower than the last.
  const rulesAt = rules => {
    for (let m; (rule.lastIndex = i), (m = rule.exec(css)); i = rule.lastIndex) rules.set(m[1], m[2])
    return rules
  }
  const blocks = [[Infinity, rulesAt(new Map())]]
  for (let m; (media.lastIndex = i), (m = media.exec(css)); ) {
    i = media.lastIndex
    blocks.push([Number(m[1]) / Number(m[2]), rulesAt(new Map())])
    close.lastIndex = i
    need(close.exec(css), 'a closing brace after each layout @media band')
    i = close.lastIndex
  }
  need(blocks[0][1].size > 0 && blocks.length > 1, 'the layout CSS (.at-* rules, then @media (max-aspect-ratio) bands)')
  style.kids[0] = css.slice(i)

  const final = new Map()
  for (const [ratio, rules] of blocks) if (ASPECT <= ratio) for (const [k, v] of rules) final.set(k, v)

  for (const [name, decl] of final) {
    const t = need(/transform:\s*translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([^)]*)\)/.exec(decl), `a transform in the .at-${name} rule`)
    const o = /opacity:\s*([\d.]+)/.exec(decl)
    let found = 0
    walk(svg, n => {
      if (n.tag !== 'g' || !(attr(n, 'class') ?? '').split(' ').includes(`at-${name}`)) return
      found++
      setAttr(n, 'transform', `translate(${t[1]} ${t[2]}) scale(${t[3].replace(/\s/g, '')})`)
      if (o && Number(o[1]) !== 1) setAttr(n, 'opacity', o[1])
    })
    need(found, `a <g class="at-${name}"> group`)
  }
}

// ---------- pixel paths: shorter encoding, same pixels ----------

const RECT = /M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g
const RECTS = /^(?:M-?\d+ -?\d+h\d+v\d+h-\d+z)+$/
const pair = (a, b) => `${a}${b < 0 ? '' : ' '}${b}`

// Horizontal strokes, one per [x, y, length], each a move relative to where the last ended.
function strokes(list) {
  let d = ''
  let cx = 0
  let cy = 0
  for (const [x, y, len] of list) {
    d += d === '' ? `M${pair(x, y + 0.5)}h${len}` : `m${pair(x - cx, y + 0.5 - cy)}h${len}`
    cx = x + len
    cy = y + 0.5
  }
  return d
}

// A color's rectangles as paths: filled boxes for the tall ones, strokes for one-row runs,
// and a dashed stroke per spacing for rows of evenly spaced single pixels.
function encode(color, rects) {
  const rows = new Map()
  for (const r of rects.filter(r => r.h === 1)) rows.set(r.y, [...(rows.get(r.y) ?? []), r])
  const plain = []
  const dashed = new Map() // spacing → [x, y, length, count]
  for (const [y, row] of [...rows].sort((a, b) => a[0] - b[0])) {
    row.sort((a, b) => a.x - b.x)
    for (let i = 0; i < row.length; ) {
      const s = row[i + 1] ? row[i + 1].x - row[i].x : 0
      let j = i + 1
      if (row[i].w === 1) while (j < row.length && row[j].w === 1 && row[j].x - row[j - 1].x === s) j++
      if (j - i >= 3) {
        dashed.set(s, [...(dashed.get(s) ?? []), [row[i].x, y, (j - i - 1) * s + 1, j - i]])
        i = j
      } else {
        plain.push([row[i].x, y, row[i].w])
        i++
      }
    }
  }
  let out = ''
  for (const [s, list] of dashed) {
    // A dashed path of its own pays off only if it replaces enough single pixels.
    if (list.reduce((sum, c) => sum + (c[3] - 1) * 6, 0) < 50) {
      for (const [x, y, , k] of list) for (let n = 0; n < k; n++) plain.push([x + n * s, y, 1])
      dashed.delete(s)
    }
  }
  plain.sort((a, b) => a[1] - b[1] || a[0] - b[0])

  let box = ''
  let cx = 0
  let cy = 0
  for (const { x, y, w, h } of rects.filter(r => r.h > 1)) {
    // Left open: filling closes each, and the pen ends at the bottom left.
    box += `${box === '' ? `M${pair(x, y)}` : `m${pair(x - cx, y - cy)}`}h${w}v${h}h-${w}`
    cx = x
    cy = y + h
  }
  if (box) out += `<path fill="${color}" d="${box}"/>`
  if (plain.length) out += `<path stroke="${color}" d="${strokes(plain)}"/>`
  for (const [s, list] of dashed) out += `<path stroke="${color}" stroke-dasharray="1 ${s - 1}" d="${strokes(list)}"/>`
  return out
}

function repath(svg) {
  let count = 0
  walk(svg, n => {
    n.kids = n.kids.flatMap(k => {
      if (typeof k === 'string' || k.tag !== 'path') return [k]
      const fill = attr(k, 'fill')
      const d = attr(k, 'd')
      if (k.attrs.length !== 2 || fill === undefined || !RECTS.test(d)) return [k]
      count++
      const rects = [...d.matchAll(RECT)].map(m => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }))
      return parse(encode(fill, rects)).kids
    })
  })
  need(count > 50, 'pixel-art paths (M x y h w v h h-w z rectangles)')
}

// ---------- fold the art-pixel scale ----------

const isPx = k => typeof k !== 'string' && k.tag === 'g' && attr(k, 'transform') === `scale(${PX})`
const unscale = k => {
  setAttr(k, 'transform', undefined)
  return k.attrs.length ? [k] : k.kids
}

function foldScale(svg) {
  const top = need(svg.kids.find(k => k.tag === 'svg'), 'an <svg> element')
  let folded = 0
  // A placed sprite: every part of it is drawn in art pixels, so its own scale takes the 5.
  walk(top, n => {
    const t = /^(translate\([^)]*\)) scale\(([\d.]+)\)$/.exec(attr(n, 'transform') ?? '')
    const kids = elements(n)
    if (!t || kids.length === 0 || !kids.every(isPx)) return
    setAttr(n, 'transform', `${t[1]} scale(${+(Number(t[2]) * PX).toFixed(3)})`)
    n.kids = kids.flatMap(unscale)
    folded++
  })
  // The unplaced layers (sky, stars, the far city, the water): each run of them shares one scale.
  const kids = []
  for (const k of top.kids) {
    if (!isPx(k)) {
      if (typeof k !== 'string' || k.trim() !== '') kids.push(k)
      continue
    }
    const last = kids[kids.length - 1]
    if (!(last && last.shared)) kids.push({ tag: 'g', attrs: [['transform', `scale(${PX})`]], kids: [], shared: true })
    kids[kids.length - 1].kids.push(...unscale(k))
  }
  top.kids = kids
  need(folded > 3, 'placed sprites drawn in scale(5) art pixels')
}

// ---------- fit each layer to the chat area ----------

const placedName = k => (typeof k !== 'string' && k.tag === 'g' ? /(?:^| )at-([\w-]+)/.exec(attr(k, 'class') ?? '')?.[1] : undefined)

function fitLayers(svg) {
  const top = need(svg.kids.find(k => k.tag === 'svg'), 'an <svg> element')
  // No viewBox and a 100% size: the image has no shape of its own, so it is drawn at the chat
  // area's size, and the nested <svg> layers fit themselves to it.
  setAttr(top, 'viewBox', undefined)
  setAttr(top, 'preserveAspectRatio', undefined)
  setAttr(top, 'width', '100%')
  setAttr(top, 'height', '100%')
  const head = top.kids.filter(k => k.tag === 'defs' || k.tag === 'style')
  let body = top.kids.filter(k => !head.includes(k))
  const front = FRONT.map(name => need(body.find(k => placedName(k) === name), `a <g class="at-${name}"> group`))
  body = body.filter(k => !front.includes(k))
  const at = body.findIndex(k => placedName(k) === 'cabin')
  need(at !== -1, 'a <g class="at-cabin"> group')
  body.splice(at, 0, ...front)
  const named = new Set(body.map(placedName).filter(Boolean))
  for (const name of Object.keys(ANCHORS)) need(named.has(name), `a <g class="at-${name}"> group to pin`)
  const layers = []
  for (const k of body) {
    const fit = ANCHORS[placedName(k)] ?? BACKDROP
    const last = layers[layers.length - 1]
    if (last && last.fit === fit) last.node.kids.push(k)
    else layers.push({ fit, node: { tag: 'svg', attrs: [['viewBox', `0 0 1600 1000`], ['preserveAspectRatio', fit]], kids: [k] } })
  }
  top.kids = [...head, ...layers.map(l => l.node)]
}

// ---------- names ----------

const short = n => {
  const abc = 'abcdefghijklmnopqrstuvwxyz'
  return n < 26 ? abc[n] : abc[Math.floor(n / 26) - 1] + abc[n % 26]
}

function rename(svg, style) {
  const ids = new Map()
  const classes = new Map()
  walk(svg, n => {
    const id = attr(n, 'id')
    if (id !== undefined) ids.set(id, `i${short(ids.size)}`)
    for (const c of (attr(n, 'class') ?? '').split(/\s+/).filter(Boolean)) if (!classes.has(c)) classes.set(c, short(classes.size))
  })
  need(ids.size > 0 && classes.size > 0, 'ids and classes')
  walk(svg, n => {
    for (const a of n.attrs) {
      if (a[0] === 'id') a[1] = ids.get(a[1])
      else if (a[0] === 'class') a[1] = a[1].split(/\s+/).map(c => classes.get(c)).join(' ')
      else if (a[0] === 'href' && a[1].startsWith('#')) a[1] = `#${need(ids.get(a[1].slice(1)), `the element #${a[1].slice(1)} that a <use> names`)}`
      else a[1] = a[1].replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${ids.get(id)})` : m))
    }
  })
  let css = style.kids[0]
  const frames = new Map([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m, n) => [m[1], `k${short(n)}`]))
  need(frames.size > 0, '@keyframes')
  css = css
    .replace(/@keyframes ([\w-]+)/g, (_, f) => `@keyframes ${frames.get(f)}`)
    .replace(/(animation(?:-name)?\s*:)([^;}]*)/g, (_, p, v) => p + v.replace(/[a-zA-Z][\w-]*/g, w => frames.get(w) ?? w))
    .replace(/\.([a-zA-Z][\w-]*)/g, (m, c) => `.${need(classes.get(c), `an element with class "${c}"`)}`)
  style.kids[0] = css
}

const tidyCss = style => {
  style.kids[0] = style.kids[0]
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim()
}

export default function christmasEveT3(source) {
  need(/<svg[^>]*viewBox="0 0 1600 1000"/.test(source), 'a 1600×1000 <svg>')
  const veil = /(<linearGradient id="g-scrim"[^>]*>(?:<stop [^>]*\/>){6})/.exec(source)
  need(veil, 'the g-scrim veil gradient')
  source = source.replace(veil[1], veil[1].replace(/stop-opacity="0?\.66"/g, `stop-opacity="${SCRIM_DARKEST}"`))
  for (const [from, to] of CALMER) {
    need(source.split(from).length === 2, `exactly one "${from}" in the scene's CSS`)
    source = source.replace(from, to)
  }
  const svg = parse(source)
  let style
  walk(svg, n => {
    if (n.tag === 'style') style = n
  })
  need(style && style.kids.length === 1, 'a <style> element')
  need(/prefers-reduced-motion/.test(style.kids[0]), 'the prefers-reduced-motion rule')
  resolveLayout(style, svg)
  drop(svg)
  placeForT3(svg)
  repath(svg)
  foldScale(svg)
  fitLayers(svg)
  rename(svg, style)
  tidyCss(style)
  return serialize(svg)
}
