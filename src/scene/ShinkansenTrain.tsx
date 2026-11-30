import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { useAppStore, isInsideTrainZone } from '../store/useAppStore'
import { PROJECTS_DATA } from '../data/portfolioData'
import { soundEngine } from '../utils/soundEngine'
import {
  getSeatFabricMaps,
  getWalnutPBRTextures,
  getWoodPBRTextures,
  setObjectHighlight,
} from '../utils/proceduralTextures'

const ARRIVAL_START_X = -92
const ARRIVAL_DURATION_MS = 2800

const PROJECT_SEAT_SLOTS = [
  {
    zone: 'seat-1' as const,
    meshName: 'Car2_ProjectSeat_1',
    pos: [9.75, 1.52, 0.82] as [number, number, number],
    projectIndex: 0,
  },
  {
    zone: 'seat-2' as const,
    meshName: 'Car2_ProjectSeat_2',
    pos: [7.25, 1.52, 0.82] as [number, number, number],
    projectIndex: 1,
  },
  {
    zone: 'seat-3' as const,
    meshName: 'Car2_ProjectSeat_3',
    pos: [9.75, 1.52, -0.82] as [number, number, number],
    projectIndex: 2,
  },
  {
    zone: 'seat-4' as const,
    meshName: 'Car2_ProjectSeat_4',
    pos: [7.25, 1.52, -0.82] as [number, number, number],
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
])

const TRAIN_SHADOW_CASTERS = new Set([
  'Shinkansen_Body_Cream',
  'Shinkansen_Roof_Gray',
  'Shinkansen_Skirt_Dark',
  'Shinkansen_Stripe_Sage',
])

/**
 * ShinkansenTrain (V3 Hybrid Cycles Ray-Traced GI + Full PBR + Glossy IBL Edition):
 * - Cycles Ray-Traced Indirect GI Lightmap + Ambient Occlusion mapped cleanly on UV1
 * - Full PBR Oak Planks, Lacquered Walnut Cabinet/Trays, Woven Plush Seat Fabric on UV0
 * - Glossy N700S paint & dark aerodynamic visor catching golden-hour sky IBL reflections
 * - Selective Bloom emissive triggers on Headlights, Car 2 Project Tablets, & Car 3 Cozy Lamp
 */
export function ShinkansenTrain() {
  const { scene } = useGLTF('/models/shinkansen.glb')
  const [trainLightmap, trainAO] = useTexture([
    '/textures/lightmaps/train_lightmap.webp',
    '/textures/lightmaps/train_ao.webp',
  ])

  const cameraZone = useAppStore((s) => s.cameraZone)
  const sceneLoaded = useAppStore((s) => s.sceneLoaded)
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
  const startTimeRef = useRef<number | null>(null)
  const doorSlideRef = useRef(0)

  const parts = useMemo(() => {
    const car2DoorL = scene.getObjectByName('Car2_Door_Left')
    const car2DoorR = scene.getObjectByName('Car2_Door_Right')
    const car3DoorL = scene.getObjectByName('Car3_Door_Left')
    const car3DoorR = scene.getObjectByName('Car3_Door_Right')
    const vinylDisc = scene.getObjectByName('Car3_Vinyl_Disc')
    const turntable = scene.getObjectByName('Car3_TurntableStation')
    const creditsConsole = scene.getObjectByName('Car5_CreditsLounge')
    const seats = PROJECT_SEAT_SLOTS.map((slot) => scene.getObjectByName(slot.meshName))

    return {
      car2DoorL,
      car2DoorR,
      car3DoorL,
      car3DoorR,
      vinylDisc,
      turntable,
      creditsConsole,
      seats,
      baseDoorPositions: {
        c2L: car2DoorL?.position.x ?? -2.0,
        c2R: car2DoorR?.position.x ?? -1.3,
        c3L: car3DoorL?.position.x ?? -2.0,
        c3R: car3DoorR?.position.x ?? -1.3,
      },
    }
  }, [scene])

  // Apply V3 Cycles Lightmaps + AO + Full PBR Textures & HDR Bloom Emissives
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
      // Only exterior train silhouettes cast shadows (interior furniture is grounded by Cycles AO!)
      mesh.castShadow = Boolean(
        (mat && TRAIN_SHADOW_CASTERS.has(mat.name)) || mesh.name === 'Car1_DriverCab_Body_Shell',
      )
      mesh.receiveShadow = true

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
          // Keep smooth painted anime walls, ceilings & white cushions silky clean (no OIDN mottling!)
          mat.aoMap = trainAO
          mat.aoMapIntensity =
            mat.name === 'Interior_Wall_Cream' || mesh.name === 'Car1_DriverCab_Body_Shell'
              ? 0.14
              : 0.26
          mat.lightMap = null
        } else {
          // Rich Cycles Ray-Traced GI + velvety contact AO on floors, walnut furniture, seats & underbody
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
      } else if (mat.name === 'Cab_Console_Dark') {
        // Warm satin espresso-walnut observation desk in Car 5
        mat.color = new THREE.Color('#4d3326')
        mat.map = walnutPBR.map
        mat.roughnessMap = walnutPBR.roughnessMap
        mat.bumpMap = walnutPBR.bumpMap
        mat.bumpScale = 0.015
        mat.roughness = 0.78
        mat.envMapIntensity = 1.1
      } else if (mat.name === 'Seat_Fabric_Sage' || mat.name === 'Seat_Headrest_Cream') {
        mat.bumpMap = fabricMaps.bumpMap
        mat.bumpScale = 0.014
        mat.roughnessMap = fabricMaps.roughnessMap
        mat.roughness = 0.90
      } else if (mat.name === 'Interior_Wall_Cream') {
        mat.roughness = 0.74
        mat.envMapIntensity = 0.75
      } else if (mat.name === 'Shinkansen_Body_Cream') {
        // Sleek aerodynamic N700S white lacquer catching golden-hour sky & sun reflections
        mat.roughness = 0.24
        mat.metalness = 0.06
        mat.envMapIntensity = 1.15
      } else if (mat.name === 'Shinkansen_Stripe_Sage' || mat.name === 'Shinkansen_Accent_Amber') {
        mat.roughness = 0.26
        mat.metalness = 0.10
        mat.envMapIntensity = 1.15
      } else if (mat.name === 'Shinkansen_Glass_Visor') {
        // Mirror-gloss aerodynamic cockpit visor reflecting sunset sky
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
        // Warm amber vintage lamp shade softly blooming onto Car 3 Turntable!
        mat.emissive = new THREE.Color('#ffb854')
        mat.emissiveIntensity = 2.6
        mat.toneMapped = false
      } else if (mat.name === 'Interior_Ceil_Light') {
        mat.emissive = new THREE.Color('#ffe5b4')
        mat.emissiveIntensity = 1.55
        mat.toneMapped = false
      } else if (mesh.name.includes('TabletScreen')) {
        // Vivid glowing Car 2 Project Seat tablets (fixed orientation facing camera!)
        mat.side = THREE.DoubleSide
        mat.emissiveIntensity = 1.65
        mat.toneMapped = false
      } else if (mat.name === 'Interior_Screen_Glow') {
        // Warm glowing amber observation screen in Car 5 Finale (clean bloom without UV tiling crop)
        mat.color = new THREE.Color('#ffdca3')
        mat.emissive = new THREE.Color('#ffb347')
        mat.emissiveIntensity = 1.45
        mat.roughness = 0.16
        mat.toneMapped = false
      } else if (mesh.name.includes('TabletBody')) {
        mat.roughness = 0.22
        mat.envMapIntensity = 1.3
      } else if (mesh.name === 'Car1_DriverCab_Body_Shell') {
        // Silky warm sunset-lit interior dome inside Car 5 Rear Observation Lounge
        mat.side = THREE.DoubleSide
        mat.color = new THREE.Color('#f4e6d2')
        mat.emissive = new THREE.Color('#6b4d38')
        mat.emissiveIntensity = 0.32
        mat.roughness = 0.72
      }

      mat.needsUpdate = true
      mat.userData.__v3Applied = true
    })

    // Hide solid end-cap / gangway only when standing inside Car 5 so view is 100% unobstructed
    const rearGangway = scene.getObjectByName('Gangway_-11.7')
    if (rearGangway) {
      rearGangway.visible = cameraZone !== 'car-5' && cameraZone !== 'credits'
    }
    const car5Shell = scene.getObjectByName('Car1_DriverCab_Body_Shell')
    if (car5Shell) {
      car5Shell.visible = true
    }
  }, [scene, cameraZone, trainLightmap, trainAO])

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

    // 1. Lightweight Wall-Clock 2.8s N700S Arrival Animation
    if (sceneLoaded && !arrivalCompleted && trainRef.current) {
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
    soundEngine.playDoorSlide()
    boardTrain('car-2')
  }

  return (
    <group ref={trainRef} position={[ARRIVAL_START_X, 0, 0]}>
      {/* Full Enclosed 5-Car HD N700S Shinkansen */}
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
            setHovered({
              id: 'train-board',
              label: 'SHINKANSEN N700S · BOARD CAR 02',
              jpLabel: '新幹線に乗車する',
              action: 'CLICK TO STEP INSIDE & EXPLORE ALL CARS',
            })
          }
        }}
        onPointerOut={() => {
          if (cameraZone === 'platform') {
            document.body.style.cursor = 'auto'
            setHovered(null)
          }
        }}
      />

      {/* Front N700S Headlight Warm Beam Pool (only active outside train!) */}
      {!insideTrain && (
        <pointLight position={[23.2, 1.65, 0]} color="#ffe9ad" intensity={4.8} distance={15} decay={2} />
      )}

      {/* Per-Car Scoped Interior Lights (only 1-2 active lights inside any car -> 3x faster fragment shader!) */}
      {(cameraZone === 'car-2' ||
        cameraZone === 'seat-1' ||
        cameraZone === 'seat-2' ||
        cameraZone === 'seat-3' ||
        cameraZone === 'seat-4') && (
        <pointLight position={[7.8, 2.65, 0]} color="#ffe2ae" intensity={3.8} distance={11} decay={2} />
      )}
      {(cameraZone === 'car-3' || cameraZone === 'turntable') && (
        <>
          <pointLight position={[0.0, 2.65, 0]} color="#ffda9e" intensity={3.4} distance={11} decay={2} />
          <pointLight position={[0.49, 2.02, 1.08]} color="#ffaa42" intensity={4.4} distance={6.5} decay={2} />
        </>
      )}
      {cameraZone === 'car-4' && (
        <pointLight position={[-7.8, 2.65, 0]} color="#ffe2ae" intensity={3.5} distance={11} decay={2} />
      )}
      {(cameraZone === 'car-5' || cameraZone === 'credits') && (
        <>
          <pointLight position={[-14.1, 2.45, 0]} color="#ffe2ad" intensity={4.6} distance={11} decay={2} />
          <pointLight position={[-15.6, 2.15, 0.2]} color="#ffc470" intensity={3.0} distance={8} decay={2} />
        </>
      )}

      {/* === CAR 2 (2nd from Front): 4 CLICKABLE MODERN SHINKANSEN PROJECT SEATS === */}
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

      {/* === CAR 3 (3rd from Front): CLICKABLE COZY ANIME VINTAGE TURNTABLE === */}
      {(cameraZone === 'car-3' || cameraZone === 'turntable') && (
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
              id: 'turntable',
              label: 'VINTAGE VINYL TURNTABLE · MUSIC',
              jpLabel: 'レコードプレーヤー',
              action:
                cameraZone === 'turntable'
                  ? 'CLICK AGAIN TO PLAY / SWITCH VINYL RECORDS'
                  : 'CLICK TO FOCUS ON TURNTABLE',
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

      {/* === CAR 5 (Rear Tail Car): CLICKABLE ABOUT ME & CREDITS CONSOLE === */}
      {(cameraZone === 'car-5' || cameraZone === 'credits') && (
        <mesh
          position={[-15.85, 1.55, 0]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playStationChime()
            interactWithProp('credits', 'about')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(parts.creditsConsole, true)
            setHovered({
              id: 'credits',
              label: 'REAR OBSERVATION · ABOUT SHIRO & CREDITS',
              jpLabel: 'プロフィール・クレジット',
              action:
                cameraZone === 'credits'
                  ? 'CLICK AGAIN TO VIEW PROFILE & CREDITS'
                  : 'CLICK TO FOCUS ON CREDITS CONSOLE',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(parts.creditsConsole, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[1.6, 1.55, 2.1]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* === DIEGETIC WALKABLE GANGWAY DOORWAY HITBOXES BETWEEN CARS === */}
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
              setCameraZone('car-4')
            }}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
              setHovered({
                id: 'gangway-3-4',
                label: 'WALK TO CAR 04 · PASSENGER CORRIDOR',
                jpLabel: '4号車へ移動',
                action: 'CLICK DOORWAY TO ENTER CAR 04',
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

      {cameraZone === 'car-4' && (
        <mesh
          position={[-11.55, 1.85, 0]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            setCameraZone('car-5')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setHovered({
              id: 'gangway-4-5',
              label: 'WALK TO CAR 05 · ABOUT SHIRO & CREDITS',
              jpLabel: '5号車へ移動',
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
      )}
    </group>
  )
}

useGLTF.preload('/models/shinkansen.glb')
