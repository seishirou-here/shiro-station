import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { useAppStore, isInsideTrainZone } from '../store/useAppStore'
import { soundEngine } from '../utils/soundEngine'
import {
  getPlatformTilePBRTextures,
  getWoodPBRTextures,
  setObjectHighlight,
} from '../utils/proceduralTextures'

const STATION_SHADOW_CASTERS = new Set([
  'Station_Canopy_Roof',
  'Station_Canopy_Wood',
  'Station_Pillar_Sage',
  'Bench_WarmWood',
  'Vending_Body_Cream',
  'Corkboard_WoodFrame',
  'Signboard_Frame',
])

function drawShiroSignboard(
  ctx: CanvasRenderingContext2D,
  timeStr: string,
  arrivalDone: boolean,
) {
  const w = 1024
  const h = 340
  ctx.save()
  ctx.scale(0.5, 0.5)

  ctx.fillStyle = '#fff8ea'
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = '#2c2523'
  ctx.fillRect(0, 0, w, 10)
  ctx.fillRect(0, h - 10, w, 10)

  ctx.fillStyle = '#5c9b6b'
  ctx.fillRect(0, h * 0.63, w, h * 0.14)
  ctx.fillStyle = '#f4a236'
  ctx.fillRect(0, h * 0.77, w, h * 0.045)

  ctx.fillStyle = '#2c2523'
  ctx.fillRect(w * 0.44, h * 0.59, w * 0.12, h * 0.24)
  ctx.fillStyle = '#fff8ea'
  ctx.font = '900 32px "Archivo Black", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SR 01', w * 0.5, h * 0.715)

  ctx.fillStyle = '#2b211c'
  ctx.font = '900 102px "Noto Sans JP", sans-serif'
  ctx.fillText('シロ駅', w * 0.5, h * 0.27)

  ctx.fillStyle = '#5c4033'
  ctx.font = '900 44px "Archivo Black", sans-serif'
  ctx.fillText('SHIRO STATION', w * 0.5, h * 0.49)

  ctx.fillStyle = '#fff8ea'
  ctx.font = '700 22px "Space Grotesk", sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('◀ TOKYO', 28, h * 0.705)
  ctx.textAlign = 'right'
  ctx.fillText('KYOTO ▶', w - 28, h * 0.705)

  ctx.font = '700 24px "Space Grotesk", monospace'
  ctx.textAlign = 'left'
  const statusText = arrivalDone ? '● NOZOMI 01 BOARDING' : '▸ EXPRESS APPROACHING...'
  ctx.fillStyle = arrivalDone ? '#3f7d4d' : '#d96b27'
  ctx.fillText(statusText, 28, h * 0.90)

  ctx.textAlign = 'right'
  ctx.fillStyle = '#2b211c'
  ctx.fillText(timeStr, w - 28, h * 0.90)
  ctx.restore()
}

/**
 * StationWorld (V3.3 Final Release Edition):
 * - Cycles Ray-Traced Lightmap + AO on UV1, Full PBR Stone/Wood on UV0
 * - Direct 2-step click & hover highlight on:
 *   1) Hanging SHIRO STATION Signboard -> About & Credits
 *   2) 3D Vending Machine -> Blogs
 *   3) 3D Station Corkboard -> Guestbook
 */
export function StationWorld() {
  const station = useGLTF('/models/station_platform.glb', false, true)
  const sakuraTall = useGLTF('/models/sakura_tree_tall.glb', false, true)
  const sakuraMed = useGLTF('/models/sakura_tree_medium.glb', false, true)
  const sakuraSmall = useGLTF('/models/sakura_tree_small.glb', false, true)

  const [stationLightmap, stationAO] = useTexture([
    '/textures/lightmaps/station_lightmap.webp',
    '/textures/lightmaps/station_ao.webp',
  ])

  const cameraZone = useAppStore((s) => s.cameraZone)
  const arrivalCompleted = useAppStore((s) => s.arrivalCompleted)
  const interactWithProp = useAppStore((s) => s.interactWithProp)
  const setHovered = useAppStore((s) => s.setHoveredInteractable)
  const setSceneLoaded = useAppStore((s) => s.setSceneLoaded)
  const guestbookNotes = useAppStore((s) => s.guestbookNotes)

  useEffect(() => {
    setSceneLoaded(true)
  }, [setSceneLoaded])

  useEffect(() => {
    stationLightmap.flipY = false
    stationLightmap.channel = 1
    stationLightmap.colorSpace = THREE.SRGBColorSpace
    stationLightmap.anisotropy = 4
    stationLightmap.needsUpdate = true

    stationAO.flipY = false
    stationAO.channel = 1
    stationAO.colorSpace = THREE.NoColorSpace
    stationAO.anisotropy = 4
    stationAO.needsUpdate = true

    const platPBR = getPlatformTilePBRTextures()
    const woodPBR = getWoodPBRTextures()

    station.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      mesh.castShadow = Boolean(mat && STATION_SHADOW_CASTERS.has(mat.name))
      mesh.receiveShadow = Boolean(
        mesh.name.includes('Platform_Deck_Top') ||
          (mat && (mat.name === 'Station_Platform_Cream' || mat.name === 'Track_Ballast')),
      )

      if (!mat || mat.userData.__v3Applied) return

      const hasUv1 = Boolean(mesh.geometry?.attributes?.uv1)
      if (hasUv1 && !mesh.name.includes('Sign_Face_Front')) {
        mat.lightMap = stationLightmap
        mat.lightMapIntensity = 0.85
        mat.aoMap = stationAO
        mat.aoMapIntensity = 0.78
      }

      if (mesh.name.includes('Platform_Deck_Top')) {
        mat.map = platPBR.map
        mat.roughnessMap = platPBR.roughnessMap
        mat.bumpMap = platPBR.bumpMap
        mat.bumpScale = 0.025
        mat.roughness = 0.92
        mat.envMapIntensity = 1.15
      } else if (
        mesh.name.includes('Bench_') ||
        mesh.name.includes('Canopy_Wood') ||
        mat.name === 'Station_Canopy_Wood' ||
        mat.name === 'Bench_WarmWood'
      ) {
        mat.map = woodPBR.map
        mat.roughnessMap = woodPBR.roughnessMap
        mat.bumpMap = woodPBR.bumpMap
        mat.bumpScale = 0.02
        mat.roughness = 0.88
        mat.envMapIntensity = 0.95
      } else if (mat.name === 'Track_Steel' || mesh.name.includes('Track_Rail')) {
        mat.roughness = 0.28
        mat.metalness = 0.82
        mat.envMapIntensity = 1.1
      } else if (mat.name === 'Station_Lamp_WarmGlow' || mesh.name.includes('Station_LampGlow')) {
        mat.emissive = new THREE.Color('#ffbd59')
        mat.emissiveIntensity = 2.6
        mat.toneMapped = false
      } else if (mat.name === 'Vending_Window_Glow') {
        mat.emissive = new THREE.Color('#ffd082')
        mat.emissiveIntensity = 1.45
        mat.toneMapped = false
      } else if (mat.name === 'Vending_Body_Cream' || mat.name === 'Vending_Accent_Terracot') {
        mat.roughness = 0.28
        mat.envMapIntensity = 1.1
      } else if (mat.name === 'Station_Pillar_Sage' || mat.name === 'Platform_Fence_Metal') {
        mat.envMapIntensity = 1.1
      }

      mat.needsUpdate = true
      mat.userData.__v3Applied = true
    })

    ;[sakuraTall.scene, sakuraMed.scene, sakuraSmall.scene].forEach((root) => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.castShadow = mesh.name.includes('CanopyCore') || mesh.name.includes('Trunk')
        mesh.receiveShadow = false
        const mat = mesh.material as THREE.MeshStandardMaterial
        if (mat && !mat.userData.__v3SakuraApplied) {
          if (mesh.name.includes('Blossoms_Top')) {
            mat.emissive = new THREE.Color('#ff9eb4')
            mat.emissiveIntensity = 0.26
          } else if (mesh.name.includes('Blossoms_Mid')) {
            mat.emissive = new THREE.Color('#f27d9b')
            mat.emissiveIntensity = 0.14
          }
          mat.roughness = 0.78
          mat.needsUpdate = true
          mat.userData.__v3SakuraApplied = true
        }
      })
    })
  }, [
    station.scene,
    sakuraTall.scene,
    sakuraMed.scene,
    sakuraSmall.scene,
    stationLightmap,
    stationAO,
  ])

  const vendingObj = useMemo(
    () => station.scene.getObjectByName('Interact_VendingMachine'),
    [station.scene],
  )
  const corkboardObj = useMemo(
    () => station.scene.getObjectByName('Interact_Corkboard'),
    [station.scene],
  )
  const signboardObj = useMemo(
    () => station.scene.getObjectByName('Interact_ShiroSignboard'),
    [station.scene],
  )
  const signFaceMeshRef = useRef<THREE.Mesh>(null)

  const signCanvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 170
    return c
  }, [])

  const signTexture = useMemo(() => {
    const tex = new THREE.CanvasTexture(signCanvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [signCanvas])

  const lastSecondRef = useRef(-1)
  useFrame(() => {
    const now = new Date()
    const sec = now.getSeconds()
    if (sec !== lastSecondRef.current) {
      lastSecondRef.current = sec
      const timeStr = now.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      const ctx = signCanvas.getContext('2d')
      if (ctx) {
        drawShiroSignboard(ctx, `${timeStr} JST`, arrivalCompleted)
        signTexture.needsUpdate = true
      }
    }
  })

  const insideTrain = isInsideTrainZone(cameraZone)

  // Cull exterior props when inside train & reset stale hover highlights on zone switch
  useEffect(() => {
    if (vendingObj) vendingObj.visible = !insideTrain
    if (corkboardObj) corkboardObj.visible = !insideTrain
    setObjectHighlight(vendingObj, false)
    setObjectHighlight(corkboardObj, false)
    setObjectHighlight(signboardObj, false)
    if (signFaceMeshRef.current) setObjectHighlight(signFaceMeshRef.current, false)
  }, [vendingObj, corkboardObj, signboardObj, insideTrain, cameraZone])

  const tallRef = useRef<THREE.Group>(null)
  const medRef = useRef<THREE.Group>(null)
  const smallRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    if (insideTrain) return
    const t = clock.getElapsedTime()
    if (tallRef.current) tallRef.current.rotation.z = Math.sin(t * 0.7) * 0.014
    if (medRef.current) medRef.current.rotation.z = Math.sin(t * 0.85 + 1.4) * 0.018
    if (smallRef.current) smallRef.current.rotation.z = Math.sin(t * 1.05 + 2.6) * 0.022
  })

  const canClickPlatformProps =
    arrivalCompleted &&
    (cameraZone === 'platform' ||
      cameraZone === 'vending' ||
      cameraZone === 'corkboard' ||
      cameraZone === 'signboard')

  return (
    <group>
      <primitive object={station.scene} />

      {/* Live SHIRO STATION (シロ駅) Signboard Surface (proud of 3D stripe so SR 01 is razor crisp!) */}
      <mesh ref={signFaceMeshRef} position={[14.648, 3.62, -4.05]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.94, 0.92]} />
        <meshStandardMaterial
          map={signTexture}
          emissiveMap={signTexture}
          emissive="#fff6e2"
          emissiveIntensity={0.28}
          roughness={0.48}
        />
      </mesh>

      {/* 3 Varied-Height Cozy Sakura Trees */}
      <group ref={tallRef} position={[9.5, 0.35, -10.4]}>
        <primitive object={sakuraTall.scene} />
      </group>
      <group ref={medRef} position={[-3.5, 0.35, -10.6]}>
        <primitive object={sakuraMed.scene} />
      </group>
      <group ref={smallRef} position={[21.5, 0.35, -9.8]}>
        <primitive object={sakuraSmall.scene} />
      </group>

      {/* Direct Click Hitbox: HANGING SHIRO STATION SIGNBOARD (1st Click = Focus -> 2nd Click = About & Credits!) */}
      {canClickPlatformProps && (
        <mesh
          position={[14.55, 3.62, -4.05]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playStationChime()
            interactWithProp('signboard', 'about')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(signboardObj, true)
            if (signFaceMeshRef.current) setObjectHighlight(signFaceMeshRef.current, true)
            setHovered({
              id: 'signboard',
              label: 'SHIRO STATION SIGNBOARD · ABOUT & CREDITS',
              jpLabel: 'シロ駅・クレジット',
              action:
                cameraZone === 'signboard'
                  ? 'CLICK AGAIN TO OPEN ABOUT SHIRO & CREDITS'
                  : 'CLICK TO FOCUS ON STATION SIGNBOARD',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(signboardObj, false)
            if (signFaceMeshRef.current) setObjectHighlight(signFaceMeshRef.current, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[0.55, 1.15, 3.15]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Direct Click Hitbox: 3D VENDING MACHINE (1st Click = Focus -> 2nd Click = Open Blogs!) */}
      {canClickPlatformProps && (
        <mesh
          position={[19.4, 2.05, -5.95]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            interactWithProp('vending', 'blogs')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(vendingObj, true)
            setHovered({
              id: 'vending',
              label: 'VENDING MACHINE · BLOGS',
              jpLabel: '自販機・ブログ',
              action:
                cameraZone === 'vending'
                  ? 'CLICK AGAIN TO OPEN DEVLOG DRINKS'
                  : 'CLICK TO FOCUS ON VENDING MACHINE',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(vendingObj, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[1.6, 2.3, 1.4]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Direct Click Hitbox: 3D STATION CORKBOARD (1st Click = Focus -> 2nd Click = Open Guestbook!) */}
      {canClickPlatformProps && (
        <mesh
          position={[13.4, 2.45, -5.65]}
          onClick={(e) => {
            e.stopPropagation()
            soundEngine.playClick()
            interactWithProp('corkboard', 'guestbook')
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setObjectHighlight(corkboardObj, true)
            setHovered({
              id: 'corkboard',
              label: `STATION CORKBOARD · GUESTBOOK (${guestbookNotes.length})`,
              jpLabel: '掲示板',
              action:
                cameraZone === 'corkboard'
                  ? 'CLICK AGAIN TO READ & PIN STICKY NOTES'
                  : 'CLICK TO FOCUS ON CORKBOARD',
            })
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
            setObjectHighlight(corkboardObj, false)
            setHovered(null)
          }}
        >
          <boxGeometry args={[1.55, 1.9, 2.35]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

useGLTF.preload('/models/station_platform.glb', false, true)
useGLTF.preload('/models/sakura_tree_tall.glb', false, true)
useGLTF.preload('/models/sakura_tree_medium.glb', false, true)
useGLTF.preload('/models/sakura_tree_small.glb', false, true)
