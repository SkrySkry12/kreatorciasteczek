// Definicje kształtów pierników używane w kreatorze 3D.
//
// Każdy kształt to ścieżka SVG w układzie współrzędnych 100×100
// (viewBox "0 0 100 100"), wyśrodkowana w punkcie (50, 50) i dopasowana
// do kwadratu jednostkowego. Ta sama ścieżka służy do:
//   - ikon w selektorze kształtów (SVG),
//   - geometrii 3D (ExtrudeGeometry z THREE.Shape),
//   - podglądu 2D (Path2D na <canvas>) i generowania PNG,
//   - obszaru naklejki (ten sam kształt przeskalowany o margines 0,5 cm).
//
// Identyfikatory muszą być zgodne z MOLD_SHAPE_IDS w lib/constants.ts
// (dopłaty liczy serwer z ustawień admina — tu tylko wartości domyślne).

import type { MoldShapeId } from '@/lib/constants'

export const COOKIE_SIZE_CM = 7 // bok obrysu piernika (7×7 cm)
export const COOKIE_THICKNESS_CM = 0.8 // grubość piernika
export const STICKER_MARGIN_CM = 0.5 // margines naklejki od krawędzi
export const STICKER_SIZE_CM = COOKIE_SIZE_CM - 2 * STICKER_MARGIN_CM // 6×6 cm
export const COOKIE_COLOR = '#C4894D' // kolor piernika
export const SHAPE_VIEWBOX = 100 // rozmiar układu współrzędnych ścieżek

export interface CookieShape {
  id: MoldShapeId
  label: string
  /** Krótki opis widoczny pod nazwą w selektorze. */
  hint: string
  /** Ścieżka SVG w układzie 0..100, wyśrodkowana w (50,50). */
  svgPath: string
  /** Domyślna dopłata w zł (serwer może ją nadpisać z ustawień). */
  surcharge: number
  isThematic: boolean
}

// --- Generatory ścieżek (wszystkie wyśrodkowane w 50,50) ---

const K = 0.5522847498 // stała Béziera dla łuku 90°

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const ox = rx * K
  const oy = ry * K
  return [
    `M ${cx + rx} ${cy}`,
    `C ${cx + rx} ${cy + oy} ${cx + ox} ${cy + ry} ${cx} ${cy + ry}`,
    `C ${cx - ox} ${cy + ry} ${cx - rx} ${cy + oy} ${cx - rx} ${cy}`,
    `C ${cx - rx} ${cy - oy} ${cx - ox} ${cy - ry} ${cx} ${cy - ry}`,
    `C ${cx + ox} ${cy - ry} ${cx + rx} ${cy - oy} ${cx + rx} ${cy}`,
    'Z',
  ].join(' ')
}

function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const o = r * K
  return [
    `M ${x + r} ${y}`,
    `L ${x + w - r} ${y}`,
    `C ${x + w - r + o} ${y} ${x + w} ${y + r - o} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h - r}`,
    `C ${x + w} ${y + h - r + o} ${x + w - r + o} ${y + h} ${x + w - r} ${y + h}`,
    `L ${x + r} ${y + h}`,
    `C ${x + r - o} ${y + h} ${x} ${y + h - r + o} ${x} ${y + h - r}`,
    `L ${x} ${y + r}`,
    `C ${x} ${y + r - o} ${x + r - o} ${y} ${x + r} ${y}`,
    'Z',
  ].join(' ')
}

function polygonPath(points: Array<[number, number]>): string {
  return (
    points
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
      .join(' ') + ' Z'
  )
}

function starPath(cx: number, cy: number, outer: number, inner: number, n: number): string {
  const pts: Array<[number, number]> = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = -Math.PI / 2 + (i * Math.PI) / n
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return polygonPath(pts)
}

function regularPolygonPath(cx: number, cy: number, r: number, n: number, rotation = 0): string {
  const pts: Array<[number, number]> = []
  for (let i = 0; i < n; i++) {
    const a = rotation + (i * 2 * Math.PI) / n
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return polygonPath(pts)
}

// Koło zębate: naprzemienne łuki zewnętrzne/wewnętrzne (zęby trapezowe).
function gearPath(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const pts: Array<[number, number]> = []
  const step = (2 * Math.PI) / teeth
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step
    const a1 = a0 + step * 0.22
    const a2 = a0 + step * 0.5
    const a3 = a0 + step * 0.72
    pts.push([cx + inner * Math.cos(a0), cy + inner * Math.sin(a0)])
    pts.push([cx + outer * Math.cos(a1), cy + outer * Math.sin(a1)])
    pts.push([cx + outer * Math.cos(a2), cy + outer * Math.sin(a2)])
    pts.push([cx + inner * Math.cos(a3), cy + inner * Math.sin(a3)])
  }
  return polygonPath(pts)
}

// Serce (gładkie, z krzywych Béziera).
const HEART_PATH =
  'M 50 92 C 42 84 8 62 8 36 C 8 20 20 9 33 9 C 41 9 47 14 50 20 C 53 14 59 9 67 9 C 80 9 92 20 92 36 C 92 62 58 84 50 92 Z'

// Choinka: trzy warstwy gałęzi + pień.
const TREE_PATH = polygonPath([
  [50, 4], [68, 30], [60, 30], [78, 54], [68, 54], [90, 78], [60, 78],
  [60, 96], [40, 96], [40, 78], [10, 78], [32, 54], [22, 54], [40, 30], [32, 30],
])

// Klucz francuski (płaski klucz widełkowy, ułożony po przekątnej).
const WRENCH_PATH = polygonPath([
  [14, 6], [30, 6], [36, 18], [30, 30], [36, 36],
  [86, 86], [92, 72], [94, 94], [72, 92], [86, 86],
  [36, 36], [30, 30], [20, 34], [8, 26], [8, 10], [14, 18], [22, 20], [26, 14],
])

// Domek: dach + ściany + komin.
const HOUSE_PATH = polygonPath([
  [50, 6], [68, 22], [68, 12], [78, 12], [78, 31], [94, 46],
  [84, 46], [84, 94], [16, 94], [16, 46], [6, 46],
])

// Nożyczki (zamknięte) – dwa uchwyty u dołu, ostrza zbiegające się ku górze.
const SCISSORS_PATH =
  // prawe ostrze
  'M 54 10 L 66 14 L 58 54 ' +
  // prawy uchwyt (zewnętrzny obrys)
  'C 76 60 86 70 84 82 C 82 92 70 96 60 90 C 52 84 52 72 58 64 ' +
  // przejście do lewego uchwytu
  'L 50 60 L 42 64 ' +
  'C 48 72 48 84 40 90 C 30 96 18 92 16 82 C 14 70 24 60 42 54 ' +
  // lewe ostrze
  'L 34 14 L 46 10 L 50 44 Z'

export const COOKIE_SHAPES: CookieShape[] = [
  {
    id: 'kolo',
    label: 'Koło',
    hint: 'Standard — w cenie',
    svgPath: ellipsePath(50, 50, 48, 48),
    surcharge: 0,
    isThematic: false,
  },
  {
    id: 'kwadrat',
    label: 'Kwadrat',
    hint: 'Zaokrąglone rogi',
    svgPath: roundedRectPath(4, 4, 92, 92, 12),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'prostokat',
    label: 'Prostokąt',
    hint: 'Format wizytówki',
    svgPath: roundedRectPath(2, 17, 96, 66, 10),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'owal',
    label: 'Owal',
    hint: 'Elegancki, poziomy',
    svgPath: ellipsePath(50, 50, 49, 36),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'serce',
    label: 'Serce',
    hint: 'Wesela, walentynki',
    svgPath: HEART_PATH,
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'gwiazda',
    label: 'Gwiazda',
    hint: 'Święta, eventy',
    svgPath: starPath(50, 52, 48, 24, 5),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'szesciokat',
    label: 'Sześciokąt',
    hint: 'Nowoczesny, techniczny',
    svgPath: regularPolygonPath(50, 50, 48, 6, 0),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'choinka',
    label: 'Choinka',
    hint: 'Boże Narodzenie',
    svgPath: TREE_PATH,
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'klucz-francuski',
    label: 'Klucz francuski',
    hint: 'Warsztaty, mechanicy',
    svgPath: WRENCH_PATH,
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'kolo-zebate',
    label: 'Koło zębate',
    hint: 'Przemysł, technika',
    svgPath: gearPath(50, 50, 48, 39, 12),
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'domek',
    label: 'Domek',
    hint: 'Nieruchomości, budownictwo',
    svgPath: HOUSE_PATH,
    surcharge: 30,
    isThematic: true,
  },
  {
    id: 'nozyczki',
    label: 'Nożyczki',
    hint: 'Salony fryzjerskie, krawiectwo',
    svgPath: SCISSORS_PATH,
    surcharge: 30,
    isThematic: true,
  },
]

export const DEFAULT_SHAPE_ID: MoldShapeId = 'kolo'

export function getShape(id: string | null | undefined): CookieShape {
  return COOKIE_SHAPES.find((s) => s.id === id) ?? COOKIE_SHAPES[0]
}

/** Skala naklejki względem obrysu piernika (6 cm / 7 cm). */
export const STICKER_SCALE = STICKER_SIZE_CM / COOKIE_SIZE_CM

/**
 * Transformacja SVG, która zmniejsza kształt o margines naklejki,
 * zachowując środek w (50,50). Użycie: <path d={svgPath} transform={stickerTransform()} />
 */
export function stickerTransform(): string {
  const c = SHAPE_VIEWBOX / 2
  return `translate(${c} ${c}) scale(${STICKER_SCALE}) translate(${-c} ${-c})`
}

// --- Kolory tła naklejki ---
export const STICKER_COLORS = [
  { id: 'white', label: 'Biały', hex: '#FFFFFF' },
  { id: 'black', label: 'Czarny', hex: '#000000' },
  { id: 'cream', label: 'Kremowy', hex: '#FFF8DC' },
] as const

export type StickerColorId = (typeof STICKER_COLORS)[number]['id']
export const STICKER_COLOR_IDS = STICKER_COLORS.map((c) => c.id) as [StickerColorId, ...StickerColorId[]]

export function stickerColorHex(id: string | null | undefined): string {
  return STICKER_COLORS.find((c) => c.id === id)?.hex ?? '#FFFFFF'
}

export function stickerColorLabel(id: string | null | undefined): string {
  return STICKER_COLORS.find((c) => c.id === id)?.label ?? 'Biały'
}

// --- Ustawienia logo na naklejce (wspólny typ dla podglądów 2D/3D) ---
export interface LogoPlacement {
  /** Skala względem automatycznego dopasowania do naklejki (0.5–1.1). */
  scale: number
  /** Przesunięcie środka logo w jednostkach naklejki (-0.5..0.5 = cała szerokość). */
  offsetX: number
  offsetY: number
}

export const DEFAULT_PLACEMENT: LogoPlacement = { scale: 0.85, offsetX: 0, offsetY: 0 }
export const LOGO_SCALE_MIN = 0.5
export const LOGO_SCALE_MAX = 1.1
/** Promień (w jednostkach naklejki), poniżej którego logo przyciąga się do środka. */
export const SNAP_RADIUS = 0.03
/** Udział wymiaru naklejki, jaki logo zajmuje przy skali 1.0. */
export const LOGO_FIT_RATIO = 0.8
