// Shared by the T3 build, the switcher and the T3 scene adapters in t3/scenes/.
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const T3_DIR = dirname(fileURLToPath(import.meta.url))

// T3 caps a theme's CSS at 50,000 characters. The backdrop rules around the image take about
// 1,500, so a scene's data: URL must stay at or under this.
export const CSS_LIMIT = 50_000
export const SCENE_BUDGET = 47_000

// ---------- the T3 layout ----------
//
// T3 draws the chat in a centered column, var(--chat-content-max-width) wide (46rem by default,
// 72rem on Wide). A frosted panel sits behind that column so text reads over any scene: fully
// frosted over the column plus PANEL_PAD, then fading out over PANEL_FADE on each side along an
// eased curve, so it has no visible edge. The scene is a center/cover background of the chat
// area, so in the scene's own 1600×1000 units the full frost covers about 800 ± 408 at a
// 1460×1000 chat area, fading out by about 800 ± 520. Keep a scene's main subjects in the side
// margins: x 200–392 and 1208–1400 stay in view with the sidebar open, and x 90–392 and
// 1208–1510 at a full-width window.
export const PANEL_PAD = '3rem'
// Per-look panel tint where the default is too heavy, by request.
export const PANEL_TINT = { 'neon-tokyo': 0.14, 'marina-bay': 0.14, 'kyoto-sakura': 0.24, 'christmas-eve': 0.22 }
// Per-look panel blur in px where the default 6 is too much, by request: the scene's own veil
// already dims the middle enough.
export const PANEL_BLUR = { 'marina-bay': 1.5, 'kyoto-sakura': 2 }
export const PANEL_FADE = '7rem'

// Per-look rules added after the backdrop, for type the colors alone can't give.
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'
export const EXTRA_CSS = {
  // A terminal: mono type everywhere in the workspace, and a green block cursor where you type
  // (caret-shape, Chromium 134 and later; T3 ships a newer one). The message box gets mono type
  // of its own: in a proportional font the block is only about 4px wide while the box is
  // empty and 9px once there is text, in mono it is one character wide either way.
  'wasteland-terminal': [
    `[data-workspace-area]{font-family:${MONO} !important}`,
    `textarea,input,[contenteditable="true"]{caret-shape:block;caret-color:#1aff80}`,
    `.composer-tiptap{font-family:${MONO} !important;color:#1aff80}`,
    // Sidebar titles switch to the chat's text color on hover and on the open chat; keep them
    // green there, brighter on the open chat, which also gets a thin phosphor bar at its left.
    `[data-slot="sidebar"]{--contrast-foreground:#a6f5c6}`,
    `[data-slot="sidebar"] .bg-sidebar-row-active{--contrast-foreground:#7dffb5;box-shadow:inset 2px 0 0 #1aff80}`,
  ].join('\n'),
}

// Per-look T3 colors that replace the ones build.mjs works out from the look's palette.
export const T3_COLORS = {
  // The sidebar's titles in a pale tint of the phosphor green, its secondary lines dimmer, and
  // faint green rows for the open chat, a selected one and the pointer.
  'wasteland-terminal': {
    sidebarRowActive: '#0f2b1a',
    sidebarRowSelected: '#0c2215',
    sidebarRowHover: '#0a1910',
    sidebarForeground: '#a6f5c6',
    sidebarMutedForeground: '#5f9c76',
    placeholder: '#4f8f66',
  },
}

// Looks shown in T3 with no scene, by request: colors and EXTRA_CSS only, a plain chat area.
export const PLAIN = new Set(['wasteland-terminal'])

// Looks whose T3 scene is shown still, by request. T3 paints the scene as an SVG background
// image, and the GPU redraws an animated one every frame, which drains power. A page CSS rule
// can't reach inside a background image, so the pause goes into the SVG's own <style>.
export const STILL = new Set(['neon-tokyo', 'kyoto-sakura'])
const PAUSE = '*{animation-play-state:paused!important}'

/** The SVG with its CSS animations paused, so it draws one frame and stays put. */
export function pauseSvg(svg) {
  const end = svg.lastIndexOf('</style>')
  if (end === -1) throw new Error('no <style> to pause the animations in')
  return `${svg.slice(0, end)}${PAUSE}${svg.slice(end)}`
}

const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`

/**
 * The theme CSS for a look's backdrop: the scene behind the chat under the look's glass tint, as
 * the Claude apps frost it, and a frosted, feathered panel behind the chat column.
 */
export function backdropCss(look, scene, canvas) {
  const glass = look.theme.backdrop?.glass
  const tint = glass?.tint && glass.opacity !== undefined ? rgba(glass.tint, glass.opacity) : undefined
  const layers = [tint && `linear-gradient(${tint},${tint})`, `${svgToCssUrl(scene)} center/cover no-repeat`].filter(Boolean)
  // A light frost, close to the Claude apps' glass: the scene's own tint already covers the
  // whole area, so the panel only adds a little more and a soft blur. Light scenes sit under
  // dark text, so theirs is slightly denser.
  const panel = rgba(canvas, PANEL_TINT[look.id] ?? (look.theme.colors.inputs.dark ? 0.28 : 0.36))
  // An eased ramp (roughly smoothstep) at each side instead of a straight one.
  const ramp = [[0, 0], [0.25, 0.1], [0.5, 0.4], [0.75, 0.78], [1, 1]]
  const at = f => `calc(${PANEL_FADE} * ${f})`
  const left = ramp.map(([f, a]) => `rgba(0,0,0,${a}) ${at(f)}`)
  const right = ramp.map(([f, a]) => `rgba(0,0,0,${a}) calc(100% - ${at(f)})`).reverse()
  const fade = `linear-gradient(90deg,${[...left, ...right].join(',')})`
  return [
    `[data-workspace-area="conversation"]{background:${layers.join(',')} !important;isolation:isolate}`,
    `[data-workspace-area="conversation"]::before{content:"";position:absolute;inset:0 auto 0 50%;width:min(100%,calc(var(--chat-content-max-width,46rem) + ${PANEL_PAD} + 2 * ${PANEL_FADE}));transform:translateX(-50%);z-index:-1;pointer-events:none;background:${panel};backdrop-filter:blur(${PANEL_BLUR[look.id] ?? 6}px);-webkit-backdrop-filter:blur(${PANEL_BLUR[look.id] ?? 6}px);mask-image:${fade};-webkit-mask-image:${fade}}`,
    // The chat scroller paints the canvas over the area; let the scene show through it.
    `.messages-timeline-scroll{background:transparent !important}`,
    EXTRA_CSS[look.id],
  ].filter(Boolean).join('\n')
}

let hooked = false

/** The looks, as /custom-theme lists them. */
export async function loadLooks() {
  if (!hooked) {
    // The looks import each other without extensions; let Node find the .ts files.
    registerHooks({
      resolve(specifier, context, next) {
        if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier) && context.parentURL?.endsWith('.ts')) {
          try {
            return next(`${specifier}.ts`, context)
          } catch {
            // Not a .ts file: resolve it as written.
          }
        }
        return next(specifier, context)
      },
    })
    hooked = true
  }
  return import(pathToFileURL(join(T3_DIR, '../hooks/looks/index.ts')).href)
}

/** A look's backdrop scene: the SVG source the Claude apps draw. */
export function sceneOf(look) {
  const named = look.theme.backdrop?.scene
  const scene = (named && look.scenes[named]) ?? Object.values(look.scenes)[0]
  return scene?.source
}

/** Whitespace, comments and number precision trimmed; the drawing is unchanged to the eye. */
export function minifySvg(svg) {
  return svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .replace(/(\d+\.\d{2})\d+/g, '$1')
    .replace(/(^|[^\d.])0\.(\d)/g, '$1.$2')
    .replace(/"/g, "'")
    .trim()
}

/** An SVG as a CSS url() value: a data: URL, percent-encoding only what CSS and URLs need. */
export function svgToCssUrl(svg) {
  const encoded = svg
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/"/g, "'")
  return `url("data:image/svg+xml,${encoded}")`
}

/**
 * The scene T3 shows for a look: its T3 version from t3/scenes/<id>.mjs when there is one,
 * else the original. Minified either way, and paused for a look in STILL. Returns the SVG and
 * the length of its url().
 */
export async function t3SceneOf(look) {
  const source = sceneOf(look)
  if (source === undefined) return undefined
  const adapter = join(T3_DIR, 'scenes', `${look.id}.mjs`)
  const svg = existsSync(adapter) ? (await import(pathToFileURL(adapter).href)).default(source) : source
  const min = STILL.has(look.id) ? pauseSvg(minifySvg(svg)) : minifySvg(svg)
  return { svg: min, length: svgToCssUrl(min).length, adapted: existsSync(adapter) }
}
