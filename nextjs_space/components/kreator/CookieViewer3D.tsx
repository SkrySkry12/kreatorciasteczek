'use client'

import { Component, useEffect, useMemo, useRef, type ElementRef, type MutableRefObject, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  COOKIE_COLOR,
  COOKIE_SIZE_CM,
  COOKIE_THICKNESS_CM,
  SHAPE_VIEWBOX,
  STICKER_SIZE_CM,
  type CookieShape,
} from '@/lib/shapes'

export type CaptureFn = () => Promise<Blob | null>

interface CookieViewer3DProps {
  shape: CookieShape
  /** Gotowa naklejka (tło + logo) jako canvas — zamieniana na teksturę. */
  sticker: HTMLCanvasElement | null
  /** Ref, pod który viewer podpina funkcję zrzutu PNG aktualnego widoku. */
  captureRef?: MutableRefObject<CaptureFn | null>
  /** Wywoływane, gdy WebGL zawiedzie w trakcie działania (→ fallback 2D). */
  onError?: (err: unknown) => void
}

// Geometria: ścieżka SVG (0..100, oś Y w dół) → THREE.Shape w centymetrach,
// wyśrodkowany w (0,0), oś Y w górę.
const BEVEL = 0.1 // zaokrąglenie krawędzi (cm)
const CAMERA_POSITION: [number, number, number] = [0, 7.5, 9.5]

function svgPathToShapes(svgPath: string, sizeCm: number): THREE.Shape[] {
  const loader = new SVGLoader()
  const data = loader.parse(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHAPE_VIEWBOX} ${SHAPE_VIEWBOX}"><path d="${svgPath}"/></svg>`
  )
  const k = sizeCm / SHAPE_VIEWBOX
  const half = SHAPE_VIEWBOX / 2
  const toCm = (p: THREE.Vector2) => new THREE.Vector2((p.x - half) * k, -(p.y - half) * k)
  const out: THREE.Shape[] = []
  for (const path of data.paths) {
    for (const shape of SVGLoader.createShapes(path)) {
      const pts = shape.extractPoints(24)
      const s = new THREE.Shape(pts.shape.map(toCm))
      for (const hole of pts.holes) {
        s.holes.push(new THREE.Path(hole.map(toCm)))
      }
      out.push(s)
    }
  }
  return out
}

function useCookieGeometry(shape: CookieShape): THREE.BufferGeometry {
  const geometry = useMemo(() => {
    const shapes = svgPathToShapes(shape.svgPath, COOKIE_SIZE_CM - 2 * BEVEL)
    const depth = COOKIE_THICKNESS_CM - 2 * BEVEL
    const geo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 4,
      curveSegments: 12,
    })
    // Wyśrodkuj w pionie (ekstruzja idzie od -BEVEL do depth+BEVEL).
    geo.translate(0, 0, -depth / 2)
    geo.computeVertexNormals()
    return geo
  }, [shape])

  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

function useStickerGeometry(shape: CookieShape): THREE.BufferGeometry {
  const geometry = useMemo(() => {
    const shapes = svgPathToShapes(shape.svgPath, STICKER_SIZE_CM)
    const geo = new THREE.ShapeGeometry(shapes, 12)
    // UV = pozycja w kwadracie naklejki (6×6 cm) → tekstura z composeSticker.
    const pos = geo.attributes.position
    const uv = new Float32Array(pos.count * 2)
    const half = STICKER_SIZE_CM / 2
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + half) / STICKER_SIZE_CM
      uv[i * 2 + 1] = (pos.getY(i) + half) / STICKER_SIZE_CM
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return geo
  }, [shape])

  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

function useStickerTexture(sticker: HTMLCanvasElement | null): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    if (!sticker) return null
    const t = new THREE.CanvasTexture(sticker)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
    return t
  }, [sticker])

  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

function Cookie({ shape, sticker }: { shape: CookieShape; sticker: HTMLCanvasElement | null }) {
  const cookieGeo = useCookieGeometry(shape)
  const stickerGeo = useStickerGeometry(shape)
  const texture = useStickerTexture(sticker)
  const topY = COOKIE_THICKNESS_CM / 2

  return (
    <group>
      {/* Piernik: ekstruzja wzdłuż Z, obrócona tak, by leżał płasko (Z → Y). */}
      <mesh geometry={cookieGeo} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={COOKIE_COLOR} roughness={0.9} metalness={0} />
      </mesh>
      {/* Naklejka jadalna — cienka warstwa tuż nad górną powierzchnią. */}
      <mesh geometry={stickerGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, topY + 0.006, 0]} receiveShadow>
        {texture ? (
          <meshStandardMaterial map={texture} roughness={0.55} metalness={0} />
        ) : (
          <meshStandardMaterial color="#ffffff" roughness={0.55} metalness={0} />
        )}
      </mesh>
    </group>
  )
}

// Udostępnia funkcję zrzutu PNG — render wymuszany tuż przed odczytem,
// więc nie trzeba preserveDrawingBuffer.
function CaptureBridge({ captureRef }: { captureRef?: MutableRefObject<CaptureFn | null> }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    if (!captureRef) return
    captureRef.current = () =>
      new Promise<Blob | null>((resolve) => {
        try {
          gl.render(scene, camera)
          gl.domElement.toBlob((b) => resolve(b), 'image/png')
        } catch {
          resolve(null)
        }
      })
    return () => {
      captureRef.current = null
    }
  }, [captureRef, gl, scene, camera])
  return null
}

function Scene({ shape, sticker, captureRef, controlsRef }: {
  shape: CookieShape
  sticker: HTMLCanvasElement | null
  captureRef?: MutableRefObject<CaptureFn | null>
  controlsRef: MutableRefObject<ElementRef<typeof OrbitControls> | null>
}) {
  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#fff8ec', '#a8927a', 0.5]} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 0.5, 30]} />
      </directionalLight>
      <directionalLight position={[-6, 4, -4]} intensity={0.35} />
      <Cookie shape={shape} sticker={sticker} />
      <ContactShadows
        position={[0, -COOKIE_THICKNESS_CM / 2 - 0.01, 0]}
        opacity={0.45}
        scale={14}
        blur={2.2}
        far={3}
        resolution={512}
        color="#3b2612"
      />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={7}
        maxDistance={18}
        minPolarAngle={0.15}
        maxPolarAngle={Math.PI / 2 - 0.05}
        rotateSpeed={0.8}
        zoomSpeed={0.7}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
      <CaptureBridge captureRef={captureRef} />
    </>
  )
}

// Granica błędów: jeśli WebGL/Three wyrzuci wyjątek (np. utrata kontekstu),
// informujemy rodzica, który przełącza się na podgląd 2D.
class ViewerErrorBoundary extends Component<
  { onError?: (err: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('[kreator3d] błąd renderowania 3D:', error)
    this.props.onError?.(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function CookieViewer3D({ shape, sticker, captureRef, onError }: CookieViewer3DProps) {
  const controlsRef = useRef<ElementRef<typeof OrbitControls> | null>(null)

  const resetView = () => {
    const c = controlsRef.current
    if (!c) return
    c.reset()
    c.object.position.set(...CAMERA_POSITION)
    c.target.set(0, 0, 0)
    c.update()
  }

  return (
    <div className="relative h-full w-full touch-none">
      <ViewerErrorBoundary onError={onError}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: CAMERA_POSITION, fov: 32, near: 0.1, far: 100 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          className="rounded-xl [touch-action:none]"
          onCreated={({ gl }) => {
            // Pinch/przeciąganie obsługuje OrbitControls, przeglądarka nie zoomuje strony.
            gl.domElement.style.touchAction = 'none'
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              onError?.(new Error('Utracono kontekst WebGL'))
            })
          }}
        >
          <Scene shape={shape} sticker={sticker} captureRef={captureRef} controlsRef={controlsRef} />
        </Canvas>
      </ViewerErrorBoundary>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
        <span className="rounded-md bg-background/85 px-2.5 py-1.5 text-[11px] text-muted-foreground backdrop-blur">
          Obracaj przeciągając • przybliżaj kółkiem lub dwoma palcami
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="pointer-events-auto bg-background/90 backdrop-blur"
          onClick={resetView}
          aria-label="Resetuj widok"
        >
          <RotateCcw className="h-4 w-4" />
          <span className="hidden sm:inline">Resetuj widok</span>
        </Button>
      </div>
    </div>
  )
}
