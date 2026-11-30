import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { useAppStore, isInsideTrainZone, type CameraZone } from '../store/useAppStore'
import { getSoftGlowTexture } from '../utils/proceduralTextures'

declare global {
  interface Window {
    __SHIRO_PERF__?: {
      visibleMeshes: number
      shadowCasters: number
      activeLights: number
      geometries: number
      textures: number
      programs: number
      shadowAutoUpdate: boolean
      fps: number
    }
  }
}

const GODRAY_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const GODRAY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    float edgeX = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
    float edgeY = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.78, vUv.y);

    float rays = 0.68
      + 0.20 * sin(vUv.x * 16.0 + uSeed * 3.1 + uTime * 0.25)
      + 0.12 * sin(vUv.x * 31.0 - uSeed * 2.3 - uTime * 0.18 + vUv.y * 2.5);

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = pow(abs(dot(normalize(vNormalW), viewDir)), 0.75);

    float alpha = edgeX * edgeY * rays * facing * uOpacity;
    if (alpha < 0.002) discard;

    vec3 col = mix(uColor, vec3(1.0, 0.94, 0.80), vUv.y * 0.42);
    gl_FragColor = vec4(col, alpha);
  }
`

const DUST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aScale;
  attribute float aPhase;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.32 + aPhase) * 0.28;
    pos.y += cos(uTime * 0.26 + aPhase * 1.37) * 0.16;
    pos.z += sin(uTime * 0.22 + aPhase * 0.71) * 0.22;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * uPixelRatio * (18.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;

    vAlpha = 0.32 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.15 + aPhase * 2.7));
  }
`

const DUST_FRAG = /* glsl */ `
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 2.2);
    gl_FragColor = vec4(1.0, 0.88, 0.62, soft * vAlpha * 0.72);
  }
`

interface SunbeamSpec {
  pos: [number, number, number]
  rot: [number, number, number]
  scale: [number, number]
  opacity: number
  seed: number
}

const EXTERIOR_BEAMS: SunbeamSpec[] = [
  { pos: [21.5, 3.0, -3.2], rot: [0.38, 0.45, -0.46], scale: [4.2, 8.8], opacity: 0.12, seed: 1.1 },
  { pos: [14.0, 3.1, -2.8], rot: [0.36, 0.45, -0.46], scale: [4.8, 9.2], opacity: 0.11, seed: 2.4 },
  { pos: [5.5, 3.2, -2.5], rot: [0.36, 0.45, -0.46], scale: [5.2, 9.5], opacity: 0.10, seed: 3.7 },
  { pos: [24.2, 2.9, -6.2], rot: [0.34, 0.38, -0.42], scale: [3.6, 8.0], opacity: 0.10, seed: 4.9 },
]

const INTERIOR_BEAMS: SunbeamSpec[] = [
  { pos: [9.4, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.35, 3.1], opacity: 0.14, seed: 1.3 },
  { pos: [7.6, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.35, 3.1], opacity: 0.14, seed: 2.1 },
  { pos: [1.5, 1.95, 0.48], rot: [0.62, 0.16, 0.0], scale: [1.5, 3.2], opacity: 0.16, seed: 4.2 },
  { pos: [-0.3, 1.95, 0.48], rot: [0.62, 0.16, 0.0], scale: [1.45, 3.1], opacity: 0.15, seed: 5.5 },
  { pos: [-6.4, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.4, 3.1], opacity: 0.14, seed: 7.3 },
]

interface LightPreset {
  keyPos: [number, number, number]
  keyColor: string
  keyIntensity: number
  keyDist: number
  accentPos: [number, number, number]
  accentColor: string
  accentIntensity: number
  accentDist: number
}

function getZoneLightPreset(zone: CameraZone): LightPreset {
  if (zone === 'car-2' || zone === 'seat-1' || zone === 'seat-2' || zone === 'seat-3' || zone === 'seat-4') {
    return {
      keyPos: [8.2, 2.65, 0],
      keyColor: '#ffe2ae',
      keyIntensity: 4.2,
      keyDist: 12,
      accentPos: [7.4, 2.1, 0.75],
      accentColor: '#ffd290',
      accentIntensity: 1.8,
      accentDist: 8,
    }
  }
  if (zone === 'car-3' || zone === 'turntable') {
    return {
      keyPos: [-0.2, 2.65, 0],
      keyColor: '#ffda9e',
      keyIntensity: 3.6,
      keyDist: 12,
      accentPos: [0.49, 2.02, 1.08],
      accentColor: '#ffaa42',
      accentIntensity: 5.2,
      accentDist: 7,
    }
  }
  if (zone === 'car-4') {
    return {
      keyPos: [-7.8, 2.65, 0],
      keyColor: '#ffe2ae',
      keyIntensity: 4.0,
      keyDist: 12,
      accentPos: [-7.8, 2.0, 0.75],
      accentColor: '#ffc982',
      accentIntensity: 1.6,
      accentDist: 8,
    }
  }
  if (zone === 'car-5' || zone === 'credits') {
    return {
      keyPos: [-14.1, 2.45, 0],
      keyColor: '#ffe2ad',
      keyIntensity: 4.8,
      keyDist: 12,
      accentPos: [-15.6, 2.15, 0.2],
      accentColor: '#ffc470',
      accentIntensity: 3.2,
      accentDist: 9,
    }
  }
  // Platform, Vending, Corkboard
  return {
    keyPos: [15.5, 3.65, -3.7],
    keyColor: '#ffbe62',
    keyIntensity: 6.2,
    keyDist: 18,
    accentPos: [19.4, 2.35, -5.2],
    accentColor: '#ffd48e',
    accentIntensity: 4.2,
    accentDist: 14,
  }
}

/**
 * FIXED CONSTANT 2-PointLight Rig:
 * Never mounts/unmounts lights across camera transitions -> ZERO Direct3D/WebGL shader recompiles!
 */
function ZoneLightRig() {
  const cameraZone = useAppStore((s) => s.cameraZone)
  const keyRef = useRef<THREE.PointLight>(null)
  const accentRef = useRef<THREE.PointLight>(null)

  useEffect(() => {
    const p = getZoneLightPreset(cameraZone)
    if (keyRef.current) {
      keyRef.current.position.set(...p.keyPos)
      keyRef.current.color.set(p.keyColor)
      keyRef.current.intensity = p.keyIntensity
      keyRef.current.distance = p.keyDist
    }
    if (accentRef.current) {
      accentRef.current.position.set(...p.accentPos)
      accentRef.current.color.set(p.accentColor)
      accentRef.current.intensity = p.accentIntensity
      accentRef.current.distance = p.accentDist
    }
  }, [cameraZone])

  return (
    <>
      <pointLight ref={keyRef} position={[15.5, 3.65, -3.7]} color="#ffbe62" intensity={6.2} distance={18} decay={2} />
      <pointLight ref={accentRef} position={[19.4, 2.35, -5.2]} color="#ffd48e" intensity={4.2} distance={14} decay={2} />
    </>
  )
}

/**
 * Zero-cost Optical Bloom Halos (replaces 12-pass HalfFloat EffectComposer Bloom with 0.05ms additive sprites!)
 */
function OpticalGlowHalos() {
  const cameraZone = useAppStore((s) => s.cameraZone)
  const inside = isInsideTrainZone(cameraZone)
  const glowTex = useMemo(() => getSoftGlowTexture(), [])

  return (
    <group>
      {/* Exterior Platform Warm Lamp & Vending Halos */}
      {!inside && (
        <>
          <sprite position={[15.25, 4.08, -3.55]} scale={[3.4, 2.2, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffc76b"
              transparent
              opacity={0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
          <sprite position={[7.75, 4.08, -3.55]} scale={[3.2, 2.0, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffc76b"
              transparent
              opacity={0.42}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
          <sprite position={[19.3, 2.15, -5.22]} scale={[2.6, 2.2, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffd68a"
              transparent
              opacity={0.44}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </>
      )}

      {/* Car 3 Cozy Turntable Vintage Brass Lamp Halo */}
      {(cameraZone === 'car-3' || cameraZone === 'turntable') && (
        <sprite position={[0.49, 2.04, 1.08]} scale={[1.65, 1.65, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffba52"
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      )}

      {/* Car 5 Rear Credits Console Soft Golden Halo */}
      {(cameraZone === 'car-5' || cameraZone === 'credits') && (
        <sprite position={[-15.75, 1.62, 0]} scale={[2.4, 1.5, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffc266"
            transparent
            opacity={0.34}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      )}
    </group>
  )
}

/**
 * Freezes the real-time shadow map once the 2.8s N700S arrival settles at Platform 1
 */
function ShadowController() {
  const { gl } = useThree()
  const arrivalCompleted = useAppStore((s) => s.arrivalCompleted)
  const qualityTier = useAppStore((s) => s.qualityTier)

  useEffect(() => {
    if (qualityTier === 'low') {
      gl.shadowMap.autoUpdate = false
      return
    }
    if (!arrivalCompleted) {
      gl.shadowMap.autoUpdate = true
      gl.shadowMap.needsUpdate = true
      return
    }
    const timer = window.setTimeout(() => {
      gl.shadowMap.needsUpdate = true
      gl.shadowMap.autoUpdate = false
    }, 120)
    return () => window.clearTimeout(timer)
  }, [gl, arrivalCompleted, qualityTier])

  return null
}

/**
 * Lightweight read-only runtime telemetry probe exposed at window.__SHIRO_PERF__
 */
function PerfProbe() {
  const { gl, scene } = useThree()
  const framesRef = useRef(0)
  const lastSampleRef = useRef(performance.now())

  useFrame(() => {
    framesRef.current += 1
    const now = performance.now()
    const elapsed = now - lastSampleRef.current
    if (elapsed >= 500) {
      let visibleMeshes = 0
      let shadowCasters = 0
      let activeLights = 0
      scene.traverseVisible((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          visibleMeshes += 1
          if (obj.castShadow) shadowCasters += 1
        } else if ((obj as THREE.Light).isLight) {
          activeLights += 1
        }
      })
      const fps = Math.round((framesRef.current * 1000) / elapsed)
      window.__SHIRO_PERF__ = {
        visibleMeshes,
        shadowCasters,
        activeLights,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
        shadowAutoUpdate: gl.shadowMap.autoUpdate,
        fps,
      }
      framesRef.current = 0
      lastSampleRef.current = now
    }
  })

  return null
}

function VolumetricSunbeams() {
  const cameraZone = useAppStore((s) => s.cameraZone)
  const inside = isInsideTrainZone(cameraZone)

  const exteriorMats = useMemo(
    () =>
      EXTERIOR_BEAMS.map(
        (b) =>
          new THREE.ShaderMaterial({
            vertexShader: GODRAY_VERT,
            fragmentShader: GODRAY_FRAG,
            uniforms: {
              uTime: { value: 0 },
              uColor: { value: new THREE.Color('#ffbe6b') },
              uOpacity: { value: b.opacity },
              uSeed: { value: b.seed },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
      ),
    [],
  )

  const interiorMats = useMemo(
    () =>
      INTERIOR_BEAMS.map(
        (b) =>
          new THREE.ShaderMaterial({
            vertexShader: GODRAY_VERT,
            fragmentShader: GODRAY_FRAG,
            uniforms: {
              uTime: { value: 0 },
              uColor: { value: new THREE.Color('#ffc470') },
              uOpacity: { value: b.opacity },
              uSeed: { value: b.seed },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
      ),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const activeMats = inside ? interiorMats : exteriorMats
    for (const m of activeMats) {
      m.uniforms.uTime.value = t
    }
  })

  return (
    <group>
      {!inside &&
        EXTERIOR_BEAMS.map((b, i) => (
          <mesh key={`ext-beam-${i}`} position={b.pos} rotation={b.rot} material={exteriorMats[i]}>
            <planeGeometry args={b.scale} />
          </mesh>
        ))}

      {inside &&
        INTERIOR_BEAMS.map((b, i) => (
          <mesh key={`int-beam-${i}`} position={b.pos} rotation={b.rot} material={interiorMats[i]}>
            <planeGeometry args={b.scale} />
          </mesh>
        ))}
    </group>
  )
}

function GoldenDustMotes() {
  const qualityTier = useAppStore((s) => s.qualityTier)
  const count = qualityTier === 'low' ? 40 : 96

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const scales = new Float32Array(count)
    const phases = new Float32Array(count)

    let seed = 4219
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }

    for (let i = 0; i < count; i++) {
      if (i < Math.floor(count * 0.6)) {
        positions[i * 3 + 0] = -16.0 + rand() * 27.5
        positions[i * 3 + 1] = 1.15 + rand() * 1.75
        positions[i * 3 + 2] = -1.15 + rand() * 2.3
        scales[i] = 1.6 + rand() * 2.2
      } else {
        positions[i * 3 + 0] = 4.0 + rand() * 22.0
        positions[i * 3 + 1] = 1.2 + rand() * 3.1
        positions[i * 3 + 2] = -6.8 + rand() * 4.5
        scales[i] = 2.0 + rand() * 2.8
      }
      phases[i] = rand() * Math.PI * 2
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))

    const mat = new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.25) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })

    return { geometry: geo, material: mat }
  }, [count])

  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.getElapsedTime()
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

/**
 * V3.2 60-FPS Turbo Makoto Shinkai Atmosphere Stack:
 * - Zero offscreen EffectComposer (renders directly to native hardware MSAA swapchain!)
 * - Fast 64px PMREM procedural Golden-Hour IBL (<Environment resolution={64} frames={1}>)
 * - Fixed-count ZoneLightRig (0 shader recompiles when switching train cars!)
 * - Zero-cost Additive Optical Bloom Halos + GLSL Volumetric God Rays + Golden Dust Motes
 */
export function CinematicAtmosphere() {
  return (
    <>
      <ShadowController />
      <PerfProbe />
      <ZoneLightRig />
      <OpticalGlowHalos />

      <Environment resolution={64} frames={1} environmentIntensity={0.82}>
        <Lightformer
          form="ring"
          intensity={1.15}
          color="#5575b8"
          scale={45}
          position={[0, 26, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#ff9b54"
          scale={[70, 14, 1]}
          position={[-38, 6, 26]}
          target={[0, 2, 0]}
        />
        <Lightformer
          form="circle"
          intensity={7.5}
          color="#ffe6a8"
          scale={18}
          position={[-48, 12, 28]}
          target={[0, 1, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#ffb7c5"
          scale={[38, 10, 1]}
          position={[15, 7, -26]}
          target={[12, 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.65}
          color="#9c6c4d"
          scale={[55, 55, 1]}
          position={[0, -14, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      <VolumetricSunbeams />
      <GoldenDustMotes />
    </>
  )
}
