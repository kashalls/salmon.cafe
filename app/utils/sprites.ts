/**
 * Pixel sprites, one grid per species.
 *
 * `.` is empty; every other character indexes the species palette. Rows are
 * drawn as run-length rectangles with `shape-rendering: crispEdges`, so the art
 * stays hard-edged at any board size instead of resampling.
 *
 * Species with a `cross` frame swap to it when patience runs low — a second
 * frame reads far better than a tween at this resolution, and it is how a game
 * of this vintage would have done it anyway.
 */

export interface Sprite {
  w: number
  h: number
  palette: Record<string, string>
  /** Drawn one cell outside the body on all four sides. */
  outline?: string
  calm: string[]
  cross?: string[]
}

const INK = '#221e19'

const salmonPalette = { b: '#f18a6d', d: '#d9694f', l: '#ffd0bd', e: '#2b2118' }

export const SPRITES: Record<string, Sprite> = {
  salmon: {
    w: 16,
    h: 12,
    palette: salmonPalette,
    calm: [
      '................',
      '..........ddd...',
      'd........dbbd...',
      'dd....bbbbbbbb..',
      'ddd..bbbbbbbbbb.',
      'dddd.bbbbbbbbbbb',
      'dddd.bbllbbbebbb',
      'dddd.bbllbbbbbbb',
      'ddd..bbbbbbbbbbb',
      'dd....bbbbbbbb..',
      'd........dbbd...',
      '..........ddd...',
    ],
  },

  flounder: {
    w: 16,
    h: 12,
    palette: { b: '#c9ac7a', d: '#a98d5e', l: '#e6d2ab', e: '#2b2118' },
    calm: [
      '................',
      '......bbbbbb....',
      '....bbbbbbbbbb..',
      '..bbbbbebbbebbb.',
      '.bbbbbbbbbbbbbbb',
      'dbbbbbbbbbbbbbbb',
      'dbbbbllbbbbbbbbb',
      '.bbbbllbbbbbbbbb',
      '..bbbbbbbbbbbbb.',
      '....bbbbbbbbbb..',
      '......bbbbbb....',
      '................',
    ],
  },

  pufferfish: {
    w: 16,
    h: 12,
    palette: { b: '#f2c552', d: '#d9a52f', l: '#ffe9a8', e: '#2b2118' },
    calm: [
      '................',
      '.....bbbbbb.....',
      '...bbbbbbbbbb...',
      '..bbbbbbbbbbbb..',
      '.bbbbbbbbbbbbbb.',
      '.bbbbllbbbebbbb.',
      '.bbbbllbbbbbbbb.',
      '..bbbbbbbbbbbb..',
      '...bbbbbbbbbb...',
      '....bbbbbbbb....',
      '.....dd..dd.....',
      '................',
    ],
    cross: [
      '......d..d......',
      '...d.bbbbbb.d...',
      '..dbbbbbbbbbbd..',
      '.dbbbbbbbbbbbbd.',
      'dbbbbbbbbbbbbbbd',
      '.bbbbllbbbebbbb.',
      'dbbbbllbbbbbbbbd',
      '.dbbbbbbbbbbbbd.',
      '..dbbbbbbbbbbd..',
      '...d.bbbbbb.d...',
      '......d..d......',
      '................',
    ],
  },

  eel: {
    w: 20,
    h: 12,
    palette: { b: '#7ba87f', d: '#5d8862', l: '#b8d6ba', e: '#20180f' },
    calm: [
      '....................',
      '.............bbbbb..',
      '............bbbbbbb.',
      '...........bbbbbebb.',
      '..........bbbbbbbbb.',
      '.........bbbbbb.....',
      '.......bbbbbb.......',
      '.....bbbbbb.........',
      '...bbbbbb...........',
      '.bbbbbb.............',
      'dbbbb...............',
      'dd..................',
    ],
  },

  sardines: {
    w: 16,
    h: 12,
    palette: { b: '#aec0cd', d: '#8ba0b0', l: '#e2ecf2', e: '#20180f' },
    calm: [
      '................',
      '.bbbb.....bbbb..',
      'dbbbeb...dbbbeb.',
      '.bbbb.....bbbb..',
      '................',
      '....bbbb........',
      '...dbbbeb.......',
      '....bbbb........',
      '................',
      '.......bbbb.....',
      '......dbbbeb....',
      '.......bbbb.....',
    ],
  },
}

export interface PixelRect {
  x: number
  y: number
  w: number
  fill: string
}

export interface SpriteArt {
  /** Padded by one cell on every side to make room for the outline. */
  w: number
  h: number
  outline: PixelRect[]
  body: PixelRect[]
}

const artCache = new Map<string, SpriteArt>()

/** Run-length encode one layer of a boolean/char grid. */
function encode(
  rows: string[],
  fillOf: (ch: string) => string | null,
): PixelRect[] {
  const rects: PixelRect[] = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const fill = fillOf(row[x]!)
      if (!fill) {
        x++
        continue
      }
      let run = 1
      while (x + run < row.length && fillOf(row[x + run]!) === fill) run++
      rects.push({ x, y, w: run, fill })
      x += run
    }
  })
  return rects
}

/**
 * A dark outline is what makes pixel art readable against any background — pale
 * fish on a pale floor is otherwise a blob. It is derived from the grid rather
 * than drawn by hand: every empty cell touching a filled one, four-way.
 */
export function spriteArt(speciesId: string, frame: 'calm' | 'cross'): SpriteArt {
  const key = `${speciesId}:${frame}`
  const cached = artCache.get(key)
  if (cached) return cached

  const sprite = SPRITES[speciesId] ?? SPRITES.salmon!
  const rows = (frame === 'cross' ? sprite.cross : sprite.calm) ?? sprite.calm
  const w = sprite.w + 2
  const h = sprite.h + 2

  // Pad by one cell so the outline has somewhere to live.
  const padded: string[] = [
    '.'.repeat(w),
    ...rows.map((r) => `.${r}.`),
    '.'.repeat(w),
  ]

  const filled = (x: number, y: number): boolean => {
    const ch = padded[y]?.[x]
    return !!ch && ch !== '.'
  }

  const outlineRows = padded.map((row, y) =>
    row
      .split('')
      .map((ch, x) =>
        ch === '.' &&
        (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
          ? 'o'
          : '.',
      )
      .join(''),
  )

  const art: SpriteArt = {
    w,
    h,
    outline: encode(outlineRows, (ch) => (ch === 'o' ? sprite.outline ?? INK : null)),
    body: encode(padded, (ch) => (ch === '.' ? null : sprite.palette[ch] ?? '#000')),
  }
  artCache.set(key, art)
  return art
}

const runCache = new Map<string, PixelRect[]>()

/**
 * Horizontal run-length encoding: a row of eight body pixels becomes one rect
 * instead of eight, which keeps the node count low enough to re-render at 10Hz.
 */
export function spriteRects(speciesId: string, frame: 'calm' | 'cross'): PixelRect[] {
  const key = `${speciesId}:${frame}`
  const cached = runCache.get(key)
  if (cached) return cached

  const sprite = SPRITES[speciesId] ?? SPRITES.salmon!
  const rows = (frame === 'cross' ? sprite.cross : sprite.calm) ?? sprite.calm
  const rects: PixelRect[] = []

  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]!
      if (ch === '.') {
        x++
        continue
      }
      let run = 1
      while (row[x + run] === ch) run++
      rects.push({ x, y, w: run, fill: sprite.palette[ch] ?? '#000' })
      x += run
    }
  })

  runCache.set(key, rects)
  return rects
}

export function spriteBox(speciesId: string): { w: number; h: number } {
  const sprite = SPRITES[speciesId] ?? SPRITES.salmon!
  return { w: sprite.w + 2, h: sprite.h + 2 }
}
