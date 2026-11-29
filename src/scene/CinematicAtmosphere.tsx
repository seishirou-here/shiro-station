import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useAppStore, isInsideTrainZone } from '../store/useAppStore'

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
    // Soft vertical fade from top (source) down to floor, and feathered horizontal edges
    float edgeX = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);
    float edgeY = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.78, vUv.y);

    // Subtle multi-wave Makoto Shinkai light-ray striations & slow golden shimmer
    float rays = 0.68
      + 0.20 * sin(vUv.x * 16.0 + uSeed * 3.1 + uTime * 0.25)
      + 0.12 * sin(vUv.x * 31.0 - uSeed * 2.3 - uTime * 0.18 + vUv.y * 2.5);

    // View-angle grazing fade so planes never reveal harsh edges during 360° look-around
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = pow(abs(dot(normalize(vNormalW), viewDir)), 0.75);

    float alpha = edgeX * edgeY * rays * facing * uOpacity;
    if (alpha < 0.002) discard;

    // Slightly warmer cream core toward top of beam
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
    // Warm sunlit golden-cream dust mote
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

// Exterior sunset shafts slicing diagonally from Mt. Fuji sunset across platform & canopy edge
const EXTERIOR_BEAMS: SunbeamSpec[] = [
  { pos: [21.5, 3.0, -3.2], rot: [0.38, 0.45, -0.46], scale: [4.2, 8.8], opacity: 0.11, seed: 1.1 },
  { pos: [14.0, 3.1, -2.8], rot: [0.36, 0.45, -0.46], scale: [4.8, 9.2], opacity: 0.10, seed: 2.4 },
  { pos: [5.5, 3.2, -2.5], rot: [0.36, 0.45, -0.46], scale: [5.2, 9.5], opacity: 0.09, seed: 3.7 },
  { pos: [24.2, 2.9, -6.2], rot: [0.34, 0.38, -0.42], scale: [3.6, 8.0], opacity: 0.10, seed: 4.9 },
]

// Interior warm sunset rays streaming diagonally through Mt. Fuji-side train windows onto oak floor
const INTERIOR_BEAMS: SunbeamSpec[] = [
  // Car 2 (Projects seats)
  { pos: [9.4, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.35, 3.1], opacity: 0.13, seed: 1.3 },
  { pos: [7.6, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.35, 3.1], opacity: 0.13, seed: 2.1 },
  { pos: [5.8, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.25, 3.0], opacity: 0.11, seed: 3.4 },
  // Car 3 (Vintage Turntable Lounge)
  { pos: [1.5, 1.95, 0.48], rot: [0.62, 0.16, 0.0], scale: [1.5, 3.2], opacity: 0.15, seed: 4.2 },
  { pos: [-0.3, 1.95, 0.48], rot: [0.62, 0.16, 0.0], scale: [1.45, 3.1], opacity: 0.14, seed: 5.5 },
  { pos: [-2.0, 1.95, 0.48], rot: [0.62, 0.16, 0.0], scale: [1.3, 3.0], opacity: 0.12, seed: 6.1 },
  // Car 4 (Mt. Fuji Corridor)
  { pos: [-6.4, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.4, 3.1], opacity: 0.13, seed: 7.3 },
  { pos: [-8.6, 1.92, 0.45], rot: [0.62, 0.16, 0.0], scale: [1.4, 3.1], opacity: 0.13, seed: 8.6 },
]

function VolumetricSunbeams() {
  const cameraZone = useAppStore((s) => s.cameraZone)
  const inside = isInsideTrainZone(cameraZone)
  const matsRef = useRef<THREE.ShaderMaterial[]>([])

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

  matsRef.current = [...exteriorMats, ...interiorMats]

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    for (const m of matsRef.current) {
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
  const count = qualityTier === 'low' ? 70 : 170

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const scales = new Float32Array(count)
    const phases = new Float32Array(count)

    // Deterministic LCG so positions are stable across mounts
    let seed = 4219
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }

    for (let i = 0; i < count; i++) {
      if (i < Math.floor(count * 0.6)) {
        // Interior cabin dust motes across Cars 2..5
        positions[i * 3 + 0] = -16.0 + rand() * 27.5
        positions[i * 3 + 1] = 1.15 + rand() * 1.75
        positions[i * 3 + 2] = -1.15 + rand() * 2.3
        scales[i] = 1.6 + rand() * 2.2
      } else {
        // Platform golden sunbeam motes under canopy & near sakura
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
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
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
 * V3 Cinematic Makoto Shinkai x Bliss/Complementary Atmosphere Stack:
 * - Zero-network procedural Golden-Hour IBL (<Environment> + <Lightformer>) for glossy train/rail/glass reflections
 * - Custom GLSL Volumetric God Rays (Station Canopy + Train Cabin Windows)
 * - Floating Golden Dust Motes
 * - HDR Mipmap Selective Bloom + Cinematic Vignette + ACES Filmic ToneMapping
 */
export function CinematicAtmosphere() {
  const qualityTier = useAppStore((s) => s.qualityTier)

  return (
    <>
      {/* Procedural Golden-Hour Sunset IBL Reflection Cubemap (0 KB download!) */}
      <Environment resolution={256} frames={1} environmentIntensity={0.78}>
        {/* Cool Makoto Shinkai twilight blue-violet sky dome overhead */}
        <Lightformer
          form="ring"
          intensity={1.15}
          color="#5575b8"
          scale={45}
          position={[0, 26, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Luminous sunset peach-gold horizon band */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#ff9b54"
          scale={[70, 14, 1]}
          position={[-38, 6, 26]}
          target={[0, 2, 0]}
        />
        {/* Brilliant golden sun disc specular hotspot (reflected on N700S nose, rails, vinyl & glass!) */}
        <Lightformer
          form="circle"
          intensity={7.5}
          color="#ffe6a8"
          scale={18}
          position={[-48, 12, 28]}
          target={[0, 1, 0]}
        />
        {/* Soft sakura-pink atmospheric fill on station platform side */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#ffb7c5"
          scale={[38, 10, 1]}
          position={[15, 7, -26]}
          target={[12, 2, 0]}
        />
        {/* Warm wooden station ground bounce */}
        <Lightformer
          form="rect"
          intensity={0.65}
          color="#9c6c4d"
          scale={[55, 55, 1]}
          position={[0, -14, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      {/* Custom GLSL Volumetric Sunbeams & Floating Golden Dust Motes */}
      <VolumetricSunbeams />
      <GoldenDustMotes />

      {/* HDR Selective Mipmap Bloom + Cinematic Vignette + ACES Filmic ToneMapping */}
      <EffectComposer
        multisampling={qualityTier === 'high' ? 2 : 0}
        frameBufferType={THREE.HalfFloatType}
      >
        <Bloom
          mipmapBlur
          luminanceThreshold={1.22}
          luminanceSmoothing={0.25}
          intensity={qualityTier === 'high' ? 0.48 : 0.35}
          radius={0.62}
        />
        <Vignette eskil={false} offset={0.30} darkness={0.32} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  )
}
