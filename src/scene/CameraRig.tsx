import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useAppStore, type CameraZone, isInsideTrainZone } from '../store/useAppStore'

interface CameraPreset {
  pos: [number, number, number]
  target: [number, number, number]
  parallax: number
  freeLook?: boolean
}

const CAMERA_PRESETS: Record<CameraZone, CameraPreset> = {
  // Right-side Station POV: N700S huge on LEFT, SHIRO STATION top-center, Vending & Corkboard & Sakura on RIGHT, 3D Mt. Fuji in horizon!
  platform: {
    pos: [30.2, 2.55, -4.35],
    target: [11.2, 2.12, -2.25],
    parallax: 0.45,
  },
  // 2-Step Focus Views on Platform Landmarks (Step 1 Focus -> Step 2 Open!)
  vending: {
    pos: [22.1, 2.22, -4.75],
    target: [19.4, 2.12, -5.95],
    parallax: 0.1,
  },
  corkboard: {
    pos: [16.3, 2.42, -4.48],
    target: [13.4, 2.45, -5.65],
    parallax: 0.1,
  },
  signboard: {
    pos: [18.9, 3.46, -4.05],
    target: [14.63, 3.56, -4.05],
    parallax: 0.08,
  },

  // === TRUE INSIDE-THE-TRAIN EXPLORATION (360° Smooth Drag-Look, 3 Curated Cars!) ===
  // Car 2 (Projects): Pulled cleanly back to front doorway so ALL 4 seats & tablets shine symmetrically!
  'car-2': {
    pos: [11.22, 2.08, 0.0],
    target: [7.6, 1.44, 0.0],
    parallax: 0.10,
    freeLook: true,
  },
  // Car 3 (Vinyl Lounge): Cozy lounge facing Vintage Turntable, Sofa & Mt. Fuji panorama window
  'car-3': {
    pos: [-2.15, 2.02, -0.15],
    target: [1.15, 1.58, 0.72],
    parallax: 0.12,
    freeLook: true,
  },
  // Rear Car (Car 5 Observation Finale): Cozy Traveler's Journal & JR Pass Desk framed cleanly
  'car-5': {
    pos: [-13.35, 2.06, 0.22],
    target: [-15.65, 1.56, 0.0],
    parallax: 0.10,
    freeLook: true,
  },

  // === 2-STEP FOCUSED CLOSE-UPS INSIDE TRAIN ===
  // 4 Clickable Modern Shinkansen Project Seats in Car 2 (aligned with 8.88 & 6.58 world X!)
  'seat-1': {
    pos: [9.95, 1.88, 0.08],
    target: [8.88, 1.50, 0.82],
    parallax: 0.08,
  },
  'seat-2': {
    pos: [7.65, 1.88, 0.08],
    target: [6.58, 1.50, 0.82],
    parallax: 0.08,
  },
  'seat-3': {
    pos: [9.95, 1.88, -0.08],
    target: [8.88, 1.50, -0.82],
    parallax: 0.08,
  },
  'seat-4': {
    pos: [7.65, 1.88, -0.08],
    target: [6.58, 1.50, -0.82],
    parallax: 0.08,
  },
  // Cozy Anime Vintage Turntable close-up in Car 3 (vinyl-only hover highlight!)
  turntable: {
    pos: [0.95, 2.04, -0.08],
    target: [1.02, 1.72, 1.02],
    parallax: 0.08,
  },
  // Rear Car Traveler's Journal & JR Pass close-up (journal-only hover highlight!)
  credits: {
    pos: [-14.70, 2.02, 0.02],
    target: [-15.62, 1.68, 0.02],
    parallax: 0.06,
  },
}

const INTERIOR_CAR_ORDER: CameraZone[] = ['car-2', 'car-3', 'car-5']

export function CameraRig() {
  const { camera, gl } = useThree()
  const cameraZone = useAppStore((s) => s.cameraZone)
  const setCameraZone = useAppStore((s) => s.setCameraZone)
  const stepBack = useAppStore((s) => s.stepBack)

  const currentLookAt = useRef(new THREE.Vector3(11.2, 2.12, -2.25))
  const desiredPos = useMemo(() => new THREE.Vector3(), [])
  const desiredLook = useMemo(() => new THREE.Vector3(), [])
  const baseDir = useMemo(() => new THREE.Vector3(), [])
  const rotatedDir = useMemo(() => new THREE.Vector3(), [])
  const euler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), [])

  const pointer = useRef({ x: 0, y: 0 })
  const lookOffset = useRef({ yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 })
  const draggingRef = useRef(false)
  const lastDragPos = useRef({ x: 0, y: 0 })

  const prevZoneRef = useRef<CameraZone>('platform')
  useEffect(() => {
    lookOffset.current.targetYaw = 0
    lookOffset.current.targetPitch = 0
    const prev = prevZoneRef.current
    prevZoneRef.current = cameraZone

    const prevPreset = CAMERA_PRESETS[prev]
    const nextPreset = CAMERA_PRESETS[cameraZone]
    const dist = Math.hypot(
      nextPreset.pos[0] - prevPreset.pos[0],
      nextPreset.pos[1] - prevPreset.pos[1],
      nextPreset.pos[2] - prevPreset.pos[2],
    )
    if (dist > 5.0) {
      const dirX = nextPreset.target[0] - nextPreset.pos[0]
      const dirZ = nextPreset.target[2] - nextPreset.pos[2]
      const len = Math.hypot(dirX, dirZ) || 1
      camera.position.set(
        nextPreset.pos[0] - (dirX / len) * 0.55,
        nextPreset.pos[1],
        nextPreset.pos[2] - (dirZ / len) * 0.55,
      )
      currentLookAt.current.set(nextPreset.target[0], nextPreset.target[1], nextPreset.target[2])
    }
  }, [camera, cameraZone])

  useEffect(() => {
    const dom = gl.domElement

    const onPointerDown = (e: PointerEvent) => {
      if (!CAMERA_PRESETS[useAppStore.getState().cameraZone].freeLook) return
      draggingRef.current = true
      lastDragPos.current = { x: e.clientX, y: e.clientY }
    }

    const onPointerMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1

      if (draggingRef.current && CAMERA_PRESETS[useAppStore.getState().cameraZone].freeLook) {
        const dx = e.clientX - lastDragPos.current.x
        const dy = e.clientY - lastDragPos.current.y
        lastDragPos.current = { x: e.clientX, y: e.clientY }
        lookOffset.current.targetYaw += dx * 0.0045
        lookOffset.current.targetPitch = THREE.MathUtils.clamp(
          lookOffset.current.targetPitch + dy * 0.0032,
          -0.52,
          0.55,
        )
      }
    }

    const onPointerUp = () => {
      draggingRef.current = false
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.key === 'Escape') {
        stepBack()
        return
      }

      const curZone = useAppStore.getState().cameraZone
      const carIdx = INTERIOR_CAR_ORDER.indexOf(curZone)
      if (carIdx !== -1) {
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 's' || e.key === 'S') {
          const next = INTERIOR_CAR_ORDER[Math.min(INTERIOR_CAR_ORDER.length - 1, carIdx + 1)]
          setCameraZone(next)
        } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'w' || e.key === 'W') {
          const prev = INTERIOR_CAR_ORDER[Math.max(0, carIdx - 1)]
          setCameraZone(prev)
        }
      }
    }

    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [gl.domElement, setCameraZone, stepBack])

  useFrame(({ clock }, delta) => {
    const preset = CAMERA_PRESETS[cameraZone]
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)
    const lerpSpeed = 1 - Math.exp(-5.8 * dt)

    lookOffset.current.yaw = THREE.MathUtils.lerp(
      lookOffset.current.yaw,
      lookOffset.current.targetYaw,
      1 - Math.exp(-9 * dt),
    )
    lookOffset.current.pitch = THREE.MathUtils.lerp(
      lookOffset.current.pitch,
      lookOffset.current.targetPitch,
      1 - Math.exp(-9 * dt),
    )

    const inside = isInsideTrainZone(cameraZone)
    const px = pointer.current.x * preset.parallax
    const py = pointer.current.y * preset.parallax * 0.45

    desiredPos.set(
      preset.pos[0] + (inside ? 0 : Math.sin(t * 0.45) * 0.05),
      preset.pos[1] - (preset.freeLook ? 0 : py) + Math.cos(t * 0.55) * 0.02,
      preset.pos[2] - (preset.freeLook ? 0 : px),
    )

    if (preset.freeLook) {
      baseDir
        .set(
          preset.target[0] - preset.pos[0],
          preset.target[1] - preset.pos[1],
          preset.target[2] - preset.pos[2],
        )
        .normalize()
      euler.set(lookOffset.current.pitch - py * 0.2, lookOffset.current.yaw - px * 0.25, 0)
      rotatedDir.copy(baseDir).applyEuler(euler)
      desiredLook.copy(desiredPos).addScaledVector(rotatedDir, 4.0)
    } else {
      desiredLook.set(
        preset.target[0],
        preset.target[1] - py * 0.3,
        preset.target[2] - px * 0.2,
      )
    }

    camera.position.lerp(desiredPos, lerpSpeed)
    currentLookAt.current.lerp(desiredLook, lerpSpeed)
    camera.lookAt(currentLookAt.current)
  })

  return null
}
