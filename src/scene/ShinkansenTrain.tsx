import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { useAppStore, isInsideTrainZone } from '../store/useAppStore'
import { PROJECTS_DATA } from '../data/portfolioData'
import { soundEngine } from '../utils/soundEngine'
import {
  getJRPassCardTexture,
  getSeatFabricMaps,
  getSoftGlowTexture,
  getTravelerJournalTexture,
  getWalnutPBRTextures,
  getWoodPBRTextures,
  setObjectHighlight,
} from '../utils/proceduralTextures'

const ARRIVAL_START_X = -92
const ARRIVAL_DURATION_MS = 2800

// Aligned with Blender shifted 4-seat hero framing (world X = 8.88 & 6.58!)
const PROJECT_SEAT_SLOTS = [
  {
    zone: 'seat-1' as const,
    meshName: 'Car2_ProjectSeat_1',
    pos: [8.88, 1.50, 0.82] as [number, number, number],
    projectIndex: 0,
  },
  {
    zone: 'seat-2' as const,
    meshName: 'Car2_ProjectSeat_2',
    pos: [6.58, 1.50, 0.82] as [number, number, number],
    projectIndex: 1,
  },
  {
    zone: 'seat-3' as const,
    meshName: 'Car2_ProjectSeat_3',
    pos: [8.88, 1.50, -0.82] as [number, number, number],
    projectIndex: 2,
  },
  {
    zone: 'seat-4' as const,
    meshName: 'Car2_ProjectSeat_4',
    pos: [6.58, 1.50, -0.82] as [number, number, number],
    projectIndex: 3,
  },
]

const SMOOTH_LIGHT_MAT_NAMES = new Set([
  'Interior_Wall_Cream',
  'Seat_Headrest_Cream',
  'Seat_Shell_WarmWhite',
  'Shinkansen_Body_Cream',
  'Shinkansen_Roof_Gray',
  'Ceramic_Cream',
  'Journal_Pages_Cream',
  'Polaroid_Paper',
])

const TRAIN_SHADOW_CASTERS = new Set([
  'Shinkansen_Body_Cream',
  'Shinkansen_Roof_Gray',
  'Shinkansen_Skirt_Dark',
  'Shinkansen_Stripe_Sage',
])

const TRAIN_EXTERIOR_HIGHLIGHT_MATS = new Set([
  'Shinkansen_Body_Cream',
  'Shinkansen_Stripe_Sage',
  'Shinkansen_Accent_Amber',
])

/**
 * ShinkansenTrain (V3.3 Final Release Edition):
 * - Waits for ENTER STATION before gliding N700S into Platform 1 with music & JR chime
 * - Hover highlight on exterior N700S body when parked at Platform 1
 * - Car 02: 4 symmetrically framed Project Seats + glowing tablets
 * - Car 03: Desk hover -> Zoom in -> Vinyl-only hover highlight on Car3_Vinyl_Disc
 * - Rear Car (Car 05): Cozy Traveler's Journal Desk hover -> Zoom in -> Journal/JR Pass-only hover highlight
 */
export function ShinkansenTrain() {
  const { scene } = useGLTF('/models/shinkansen.glb', false, true)
  const [trainLightmap, trainAO] = useTexture([
    '/textures/lightmaps/train_lightmap.webp',
    '/textures/lightmaps/train_ao.webp',
  ])
  const glowTex = useMemo(() => getSoftGlowTexture(), [])
  const journalTex = useMemo(() => getTravelerJournalTexture(), [])
  const jrPassTex = useMemo(() => getJRPassCardTexture(), [])

  const cameraZone = useAppStore((s) => s.cameraZone)
  const sceneLoaded = useAppStore((s) => s.sceneLoaded)
  const stationEntered = useAppStore((s) => s.stationEntered)
  const arrivalCompleted = useAppStore((s) => s.arrivalCompleted)
  const setArrivalProgress = useAppStore((s) => s.setArrivalProgress)
  const setArrivalCompleted = useAppStore((s) => s.setArrivalCompleted)
  const trainDoorsOpen = useAppStore((s) => s.trainDoorsOpen)
  const musicPlaying = useAppStore((s) => s.musicPlaying)
  const boardTrain = useAppStore((s) => s.boardTrain)
  const setCameraZone = useAppStore((s) => s.setCameraZone)
  const interactWithProp = useAppStore((s) => s.interactWithProp)
  const setHovered = useAppStore((s) => s.setHoveredInteractable)

  const trainRef = useRef<THREE.Group>(null)
  const journalOverlayRef = useRef<THREE.Mesh>(null)
  const startTimeRef = useRef<number | null>(null)
  const doorSlideRef = useRef(0)

  const parts = useMemo(() => {
    const car2DoorL = scene.getObjectByName('Car2_Door_Left')
    const car2DoorR = scene.getObjectByName('Car2_Door_Right')
    const car3DoorL = scene.getObjectByName('Car3_Door_Left')
    const car3DoorR = scene.getObjectByName('Car3_Door_Right')
    const vinylDisc = scene.getObjectByName('Car3_Vinyl_Disc')
    const turntable = scene.getObjectByName('Car3_TurntableStation')
    const travelerDesk = scene.getObjectByName('Car5_TravelerDesk')
    const journalGroup = scene.getObjectByName('Car5_JournalGroup')
    const seats = PROJECT_SEAT_SLOTS.map((slot) => scene.getObjectByName(slot.meshName))

    // Collect exterior body meshes so hovering the train on Platform 1 softly highlights the N700S!
    const exteriorHighlightTargets: THREE.Object3D[] = []
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh
      if (!m.isMesh || !m.material) return
      const mat = m.material as THREE.MeshStandardMaterial
      if (
        TRAIN_EXTERIOR_HIGHLIGHT_MATS.has(mat.name) &&
        m.name !== 'Car1_DriverCab_Body_Shell'
      ) {
        exteriorHighlightTargets.push(m)
      }
    })

    return {
      car2DoorL,
      car2DoorR,
      car3DoorL,
      car3DoorR,
      vinylDisc,
      turntable,
      travelerDesk,
      journalGroup,
      seats,
      exteriorHighlightTargets,
      baseDoorPositions: {
        c2L: car2DoorL?.position.x ?? -2.0,
        c2R: car2DoorR?.position.x ?? -1.3,
        c3L: car3DoorL?.position.x ?? -2.0,
        c3R: car3DoorR?.position.x ?? -1.3,
      },
    }
  }, [scene])

  const setTrainExteriorHover = (active: boolean) => {
    for (const target of parts.exteriorHighlightTargets) {
      setObjectHighlight(target, active)
    }
  }

  // Apply V3 Cycles Lightmaps + AO + Full PBR Textures & Per-Car Culling
  useEffect(() => {
    trainLightmap.flipY = false
    trainLightmap.channel = 1
    trainLightmap.colorSpace = THREE.SRGBColorSpace
    trainLightmap.anisotropy = 4
    trainLightmap.needsUpdate = true

    trainAO.flipY = false
    trainAO.channel = 1
    trainAO.colorSpace = THREE.NoColorSpace
    trainAO.anisotropy = 4
    trainAO.needsUpdate = true

    const woodPBR = getWoodPBRTextures()
    const walnutPBR = getWalnutPBRTextures()
    const fabricMaps = getSeatFabricMaps()

    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      mesh.castShadow = Boolean(
        (mat && TRAIN_SHADOW_CASTERS.has(mat.name)) || mesh.name === 'Car1_DriverCab_Body_Shell',
      )
      mesh.receiveShadow = false

      if (!mat || mat.userData.__v3Applied) return

      const isGlass =
        mat.name === 'Window_ClearTint' ||
        mat.name === 'Turntable_DustCover' ||
        mesh.name.includes('DustCover') ||
        (mesh.name.includes('_Glass_') && mat.name !== 'Shinkansen_Glass_Visor')

      const isSmoothLight =
        SMOOTH_LIGHT_MAT_NAMES.has(mat.name) || mesh.name === 'Car1_DriverCab_Body_Shell'

      const hasUv1 = Boolean(mesh.geometry?.attributes?.uv1)
      if (hasUv1 && !isGlass) {
        if (isSmoothLight) {
          mat.aoMap = trainAO
          mat.aoMapIntensity =
            mat.name === 'Interior_Wall_Cream' || mesh.name === 'Car1_DriverCab_Body_Shell'
              ? 0.14
              : 0.24
          mat.lightMap = null
        } else {
          mat.aoMap = trainAO
          mat.aoMapIntensity = 0.72
          mat.lightMap = trainLightmap
          mat.lightMapIntensity = 0.78
        }
      }

      if (isGlass) {
        mat.transparent = true
        mat.opacity = mat.name === 'Turntable_DustCover' ? 0.22 : 0.20
        mat.depthWrite = false
        mat.roughness = 0.04
        mat.metalness = 0.12
        mat.envMapIntensity = 1.65
      } else if (mesh.name.includes('_Floor') || mat.name === 'Interior_Floor_Oak') {
        mat.map = woodPBR.map
        mat.roughnessMap = woodPBR.roughnessMap
        mat.bumpMap = woodPBR.bumpMap
        mat.bumpScale = 0.022
        mat.roughness = 0.85
        mat.envMapIntensity = 1.15
      } else if (
        mesh.name.includes('TT_Cabinet') ||
        mesh.name.includes('TrayTable') ||
        mat.name === 'Furniture_Walnut'
      ) {
        mat.map = walnutPBR.map
        mat.roughnessMap = walnutPBR.roughnessMap
        mat.bumpMap = walnutPBR.bumpMap
        mat.bumpScale = 0.018
        mat.roughness = 0.82
        mat.envMapIntensity = 1.25
      } else if (mat.name === 'Seat_Fabric_Sage' || mat.name === 'Seat_Headrest_Cream') {
        mat.bumpMap = fabricMaps.bumpMap
        mat.bumpScale = 0.014
        mat.roughnessMap = fabricMaps.roughnessMap
        mat.roughness = 0.90
      } else if (mat.name === 'Interior_Wall_Cream') {
        mat.roughness = 0.74
        mat.envMapIntensity = 0.75
      } else if (mat.name === 'Shinkansen_Body_Cream') {
        mat.roughness = 0.24
        mat.metalness = 0.06
        mat.envMapIntensity = 1.15
      } else if (mat.name === 'Shinkansen_Stripe_Sage' || mat.name === 'Shinkansen_Accent_Amber') {
        mat.roughness = 0.26
        mat.metalness = 0.10
        mat.envMapIntensity = 1.15
      } else if (mat.name === 'Shinkansen_Glass_Visor') {
        mat.roughness = 0.06
        mat.metalness = 0.24
        mat.envMapIntensity = 1.65
      } else if (mat.name === 'Vintage_Brass' || mat.name === 'Vintage_Chrome') {
        mat.roughness = 0.18
        mat.envMapIntensity = 1.75
      } else if (mat.name === 'Vinyl_Black') {
        mat.roughness = 0.16
        mat.metalness = 0.18
        mat.envMapIntensity = 1.55
      } else if (mat.name === 'Shinkansen_Headlight') {
        mat.emissive = new THREE.Color('#fff0b3')
        mat.emissiveIntensity = 4.5
        mat.toneMapped = false
      } else if (mat.name === 'Shinkansen_Taillight') {
        mat.emissive = new THREE.Color('#ff2e3d')
        mat.emissiveIntensity = 3.2
        mat.toneMapped = false
      } else if (mat.name === 'Cozy_Lamp_Shade') {
        mat.emissive = new THREE.Color('#ffb854')
        mat.emissiveIntensity = 2.6
        mat.toneMapped = false
      } else if (mat.name === 'Interior_Ceil_Light') {
        mat.emissive = new THREE.Color('#ffe5b4')
        mat.emissiveIntensity = 1.55
        mat.toneMapped = false
      } else if (mesh.name.includes('TabletScreen')) {
        mat.side = THREE.DoubleSide
        mat.emissiveIntensity = 1.65
        mat.toneMapped = false
      } else if (mesh.name.includes('TabletBody')) {
        mat.roughness = 0.22
        mat.envMapIntensity = 1.3
      } else if (mat.name === 'JRPass_Gold_Ticket') {
        mat.roughness = 0.34
        mat.metalness = 0.16
        mat.envMapIntensity = 1.3
      } else if (mesh.name === 'Car1_DriverCab_Body_Shell') {
        mat.side = THREE.DoubleSide
        mat.color = new THREE.Color('#f4e6d2')
        mat.emissive = new THREE.Color('#6b4d38')
        mat.emissiveIntensity = 0.32
        mat.roughness = 0.72
      }

      mat.needsUpdate = true
      mat.userData.__v3Applied = true
    })

    // Clear any stale hover highlight cleanly when switching camera zones!
    for (const target of parts.exteriorHighlightTargets) setObjectHighlight(target, false)
    setObjectHighlight(parts.turntable, false)
    setObjectHighlight(parts.vinylDisc, false)
    setObjectHighlight(parts.travelerDesk, false)
    setObjectHighlight(parts.journalGroup, false)
    if (journalOverlayRef.current) setObjectHighlight(journalOverlayRef.current, false)
    for (const s of parts.seats) setObjectHighlight(s, false)

    // Hide solid end-cap / gangway when standing inside Car 5
    const rearGangway = scene.getObjectByName('Gangway_-11.7')
    if (rearGangway) {
      rearGangway.visible = cameraZone !== 'car-5' && cameraZone !== 'credits'
    }
    const car5Shell = scene.getObjectByName('Car1_DriverCab_Body_Shell')
    if (car5Shell) {
      car5Shell.visible = true
    }

    // Per-car interior culling (Car 4 interior stays hidden since navigation uses Cars 2, 3, 5!)
    const showCar2 =
      cameraZone === 'car-2' ||
      cameraZone === 'seat-1' ||
      cameraZone === 'seat-2' ||
      cameraZone === 'seat-3' ||
      cameraZone === 'seat-4'
    const showCar3 = cameraZone === 'car-3' || cameraZone === 'turntable'
    const showCar5 = cameraZone === 'car-5' || cameraZone === 'credits'
    const carMap: [string, boolean][] = [
      ['Car2_Interior', showCar2],
      ['Car3_Interior', showCar3],
      ['Car4_Interior', false],
      ['Car5_CreditsLounge', showCar5],
    ]
    for (const [groupName, vis] of carMap) {
      const grp = scene.getObjectByName(groupName)
      if (grp) grp.visible = vis
    }
  }, [scene, cameraZone, trainLightmap, trainAO, parts])

  useEffect(() => {
    if (!arrivalCompleted) {
      startTimeRef.current = null
      if (trainRef.current) {
        trainRef.current.position.x = ARRIVAL_START_X
      }
    }
  }, [arrivalCompleted])

  const insideTrain = isInsideTrainZone(cameraZone)

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)

    // 1. Wall-Clock 2.8s N700S Arrival Animation (starts right when user clicks ENTER STATION!)
    if (sceneLoaded && stationEntered && !arrivalCompleted && trainRef.current) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

      if (prefersReduced) {
        trainRef.current.position.x = 0
        setArrivalProgress(1)
        setArrivalCompleted(true)
      } else {
        if (startTimeRef.current === null) {
          startTimeRef.current = performance.now()
        }
        const rawT = Math.min(1, (performance.now() - startTimeRef.current) / ARRIVAL_DURATION_MS)
        const eased = 1 - Math.pow(1 - rawT, 4)
        trainRef.current.position.x = ARRIVAL_START_X * (1 - eased)
        const settle = rawT > 0.85 ? Math.sin(((rawT - 0.85) / 0.15) * Math.PI) * 0.004 : 0
        trainRef.current.rotation.z = -settle
        setArrivalProgress(rawT)

        if (rawT >= 1) {
          trainRef.current.position.x = 0
          trainRef.current.rotation.z = 0
          setArrivalCompleted(true)
        }
      }
    }

    // 2. Gentle idle rail air-suspension hum
    if (arrivalCompleted && trainRef.current) {
      trainRef.current.position.y = Math.sin(clock.getElapsedTime() * 1.8) * 0.003
    }

    // 3. Smooth Pneumatic Sliding Doors
    const targetOpen = trainDoorsOpen ? 0.56 : 0
    doorSlideRef.current = THREE.MathUtils.lerp(
      doorSlideRef.current,
      targetOpen,
      1 - Math.exp(-8 * dt),
    )
    const off = doorSlideRef.current
    if (parts.car2DoorL) parts.car2DoorL.position.x = parts.baseDoorPositions.c2L - off
    if (parts.car2DoorR) parts.car2DoorR.position.x = parts.baseDoorPositions.c2R + off
    if (parts.car3DoorL) parts.car3DoorL.position.x = parts.baseDoorPositions.c3L - off
    if (parts.car3DoorR) parts.car3DoorR.position.x = parts.baseDoorPositions.c3R + off

    // 4. Spin the Vintage Vinyl Record smoothly when viewing Car 3!
    if (parts.vinylDisc && (cameraZone === 'car-3' || cameraZone === 'turntable')) {
      const spinSpeed = musicPlaying ? 2.4 : cameraZone === 'turntable' ? 0.55 : 0.18
      parts.vinylDisc.rotation.y += spinSpeed * dt
    }
  })

  const handleBoardTrain = () => {
    if (!arrivalCompleted) return
    setTrainExteriorHover(false)
    soundEngine.playDoorSlide()
    boardTrain('car-2')
  }

  return (
    <group ref={trainRef} position={[ARRIVAL_START_X, 0, 0]}>
      {/* Full Enclosed 5-Car HD N700S Shinkansen with Exterior Hover Highlight */}
      <primitive
        object={scene}
        onClick={(e: { stopPropagation: () => void }) => {
          if (cameraZone === 'platform' && arrivalCompleted) {
            e.stopPropagation()
            handleBoardTrain()
          }
        }}
        onPointerOver={(e: { stopPropagation: () => void }) => {
          if (cameraZone === 'platform' && arrivalCompleted) {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setTrainExteriorHover(true)
            setHovered({
              id: 'train-board',
              label: 'SHINKANSEN N700S · BOARD CAR 02',
              jpLabel: '新幹線に乗車する',
              action: 'CLICK TO STEP INSIDE & EXPLORE',
            })
          }
        }}
        onPointerOut={() => {
          if (cameraZone === 'platform') {
            document.body.style.cursor = 'auto'
            setTrainExteriorHover(false)
            setHovered(null)
          }
        }}
      />

      {/* Lightweight Additive Headlight Optical Halo (glides with train) */}
      {!insideTrain && (
        <sprite position={[20.1, 1.52, -0.92]} scale={[1.8, 1.4, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#fff0b8"
            transparent
            opacity={0.38}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      )}

      {/* === CAR 2: 4 SYMMETRICALLY FRAMED CLICKABLE SHINKANSEN PROJECT SEATS === */}
      {(cameraZone === 'car-2' ||
        cameraZone === 'seat-1' ||
        cameraZone === 'seat-2' ||
        cameraZone === 'seat-3' ||
        cameraZone === 'seat-4') &&
        PROJECT_SEAT_SLOTS.map((slot, idx) => {
          const proj = PROJECTS_DATA[slot.projectIndex]
          if (!proj) return null
          const isFocused = cameraZone === slot.zone
          return (
            <mesh
              key={slot.zone}
              position={slot.pos}
              onClick={(e) => {
                e.stopPropagation()
                soundEngine.playClick()
                interactWithProp(slot.zone, 'projects', proj.id)
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                setObjectHighlight(parts.seats[idx], true)
                setHovered({
                  id: slot.zone,
                  label: `SEAT 0${idx + 1} · ${proj.title.toUpperCase()}`,
                  jpLabel: proj.jpTitle,
                  action: isFocused
                    ? 'CLICK AGAIN TO OPEN PROJECT DETAILS'
                    : 'CLICK TO FOCUS ON SEAT DISPLAY',
                })
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto'
                setObjectHighlight(parts.seats[idx], false)
                setHovered(null)
              }}
            >
              <boxGeometry args={[1.15, 1.35, 1.05]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )
        })}

      {/* === CAR 3: 2-STEP ISOLATED HOVER (Desk from Car 3 -> Vinyl Record ONLY when zoomed in!) === */}
      {cameraZone === 'car-3' && (
        <mesh
          position={[1.15, 1.65, 1.02]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            interactWithProp('turntable', 'music')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(parts.turntable, true)
            setHovered({
              id: 'turntable-desk',
              label: 'VINTAGE VINYL TURNTABLE · MUSIC',
              jpLabel: 'レコードプレーヤー',
              action: 'CLICK TO ZOOM IN TO TURNTABLE',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(parts.turntable, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[1.85, 1.35, 0.85]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {cameraZone === 'turntable' && (
        <mesh
          position={[0.91, 1.84, 1.0]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            interactWithProp('turntable', 'music')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(parts.vinylDisc, true)
            setHovered({
              id: 'vinyl-disc',
              label: 'SPINNING VINYL RECORD · MUSIC DECK',
              jpLabel: 'レコード盤',
              action: 'CLICK VINYL TO PLAY / SWITCH TRACKS',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(parts.vinylDisc, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[0.54, 0.30, 0.54]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* === REAR CAR (CAR 5): TRAVELER'S JOURNAL & JR PASS DESK === */}
      {(cameraZone === 'car-5' || cameraZone === 'credits') && (
        <>
          {/* Crisp Open Journal + 3D JR Pass Printed Overlays proud of spine crease */}
          <group position={[-15.596, 1.744, 0.02]} rotation={[0, Math.PI / 2, 0]}>
            <mesh ref={journalOverlayRef} rotation={[-(Math.PI / 2 - 0.42), 0, 0]}>
              <planeGeometry args={[0.47, 0.285]} />
              <meshStandardMaterial
                map={journalTex}
                emissiveMap={journalTex}
                emissive="#fff6e3"
                emissiveIntensity={0.22}
                roughness={0.62}
              />
            </mesh>
          </group>
          <group position={[-15.580, 1.751, -0.14]} rotation={[0, Math.PI / 2 - 0.16, 0]}>
            <mesh rotation={[-(Math.PI / 2 - 0.42), 0, 0]}>
              <planeGeometry args={[0.186, 0.126]} />
              <meshStandardMaterial
                map={jrPassTex}
                emissiveMap={jrPassTex}
                emissive="#ffdf9e"
                emissiveIntensity={0.24}
                roughness={0.42}
              />
            </mesh>
          </group>

          {/* Step 1 (Standing in Car 5): Hover highlights whole Traveler's Desk */}
          {cameraZone === 'car-5' && (
            <mesh
              position={[-15.65, 1.48, 0.0]}
              onClick={(e) => {
                e.stopPropagation()
                soundEngine.playClick()
                interactWithProp('credits', 'about')
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                setObjectHighlight(parts.travelerDesk, true)
                if (journalOverlayRef.current) setObjectHighlight(journalOverlayRef.current, true)
                setHovered({
                  id: 'traveler-desk',
                  label: "TRAVELER'S JOURNAL DESK · ABOUT & CREDITS",
                  jpLabel: '旅のノート・プロフィール',
                  action: 'CLICK TO ZOOM IN TO JOURNAL & JR PASS',
                })
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto'
                setObjectHighlight(parts.travelerDesk, false)
                if (journalOverlayRef.current) setObjectHighlight(journalOverlayRef.current, false)
                setHovered(null)
              }}
            >
              <boxGeometry args={[0.92, 1.25, 1.72]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}

          {/* Step 2 (Zoomed in to Credits): Hover highlights ONLY the Open Journal & JR Pass! */}
          {cameraZone === 'credits' && (
            <mesh
              position={[-15.61, 1.72, 0.02]}
              onClick={(e) => {
                e.stopPropagation()
                soundEngine.playStationChime()
                interactWithProp('credits', 'about')
              }}
              onPointerOver={(e) => {
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                setObjectHighlight(parts.journalGroup, true)
                if (journalOverlayRef.current) setObjectHighlight(journalOverlayRef.current, true)
                setHovered({
                  id: 'journal-book',
                  label: "TRAVELER'S JOURNAL & JR PASS",
                  jpLabel: 'プロフィール・クレジット',
                  action: 'CLICK JOURNAL TO OPEN ABOUT SHIRO & CREDITS',
                })
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto'
                setObjectHighlight(parts.journalGroup, false)
                if (journalOverlayRef.current) setObjectHighlight(journalOverlayRef.current, false)
                setHovered(null)
              }}
            >
              <boxGeometry args={[0.46, 0.36, 0.66]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}
        </>
      )}

      {/* === DIEGETIC WALKABLE GANGWAY DOORWAYS (3 Curated Cars: Car 2 <-> Car 3 <-> Rear Car) === */}
      {cameraZone === 'car-2' && (
        <mesh
          position={[4.05, 1.85, 0]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            setCameraZone('car-3')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setHovered({
              id: 'gangway-2-3',
              label: 'WALK TO CAR 03 · VINTAGE TURNTABLE LOUNGE',
              jpLabel: '3号車へ移動',
              action: 'CLICK DOORWAY TO ENTER CAR 03',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setHovered(null)
          }}
        >
          <boxGeometry args={[0.5, 2.0, 1.1]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {cameraZone === 'car-3' && (
        <>
          <mesh
            position={[3.75, 1.85, 0]}
            onClick={(e) => {
              e.stopPropagation()
              soundEngine.playClick()
              setCameraZone('car-2')
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
              setHovered({
                id: 'gangway-3-2',
                label: 'WALK TO CAR 02 · PROJECTS SEATS',
                jpLabel: '2号車へ移動',
                action: 'CLICK DOORWAY TO ENTER CAR 02',
              })
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
              setHovered(null)
            }}
          >
            <boxGeometry args={[0.5, 2.0, 1.1]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh
            position={[-3.75, 1.85, 0]}
            onClick={(e) => {
              e.stopPropagation()
              soundEngine.playClick()
              setCameraZone('car-5')
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
              setHovered({
                id: 'gangway-3-5',
                label: "WALK TO REAR CAR · TRAVELER'S JOURNAL & CREDITS",
                jpLabel: '展望室へ移動',
                action: 'CLICK DOORWAY TO ENTER REAR OBSERVATION CAR',
              })
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
              setHovered(null)
            }}
          >
            <boxGeometry args={[0.5, 2.0, 1.1]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </>
      )}
    </group>
  )
}

useGLTF.preload('/models/shinkansen.glb', false, true)
