import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { COZY_ANIME_THEME } from '../data/themes'
import { useAppStore, isInsideTrainZone } from '../store/useAppStore'
import { getValleyMeadowTexture } from '../utils/proceduralTextures'

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  varying vec3 vWorldDir;

  // Lightweight procedural value noise for delicate Makoto Shinkai cirrus wisps
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    // 2-octave painterly cirrus wisps (2x faster GPU ALU while staying soft!)
    float v = 0.55 * noise(p);
    v += 0.45 * noise(p * 2.09 + vec2(13.4, 7.1));
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = clamp(dir.y, -0.25, 1.0);
    float up = clamp(dir.y, 0.0, 1.0);

    // Makoto Shinkai twilight-to-golden-hour atmospheric palette (linear space)
    vec3 colGround  = vec3(0.58, 0.36, 0.25);
    vec3 colHorizon = vec3(1.05, 0.66, 0.34);
    vec3 colPeach   = vec3(0.95, 0.38, 0.26);
    vec3 colViolet  = vec3(0.32, 0.22, 0.40);
    vec3 colZenith  = vec3(0.07, 0.14, 0.34);

    vec3 sky = mix(colHorizon, colPeach, smoothstep(0.0, 0.16, up));
    sky = mix(sky, colViolet, smoothstep(0.14, 0.44, up));
    sky = mix(sky, colZenith, smoothstep(0.38, 0.85, up));
    sky = mix(colGround, sky, smoothstep(-0.14, 0.02, y));

    // Mie forward scattering around sunset sun behind Mount Fuji
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonFactor = 1.0 - smoothstep(0.0, 0.48, up);

    // Broad warm golden twilight glow across the sunset horizon
    sky += vec3(0.75, 0.34, 0.12) * pow(sunDot, 3.0) * (0.45 + 0.55 * horizonFactor);
    // Tight luminous solar corona (crosses Bloom threshold gently)
    sky += vec3(1.25, 0.78, 0.36) * pow(sunDot, 28.0) * 0.85;
    // HDR solar disc core for crisp Makoto Shinkai bloom
    float sunDisc = smoothstep(0.9960, 0.9988, sunDot);
    sky += vec3(2.4, 1.95, 1.25) * sunDisc;

    // Delicate drifting high-altitude cirrus cloud wisps lit by golden sun
    if (dir.y > 0.03) {
      vec2 cloudUv = dir.xz / (dir.y + 0.26) * 0.85 + vec2(uTime * 0.0045, -uTime * 0.002);
      float c = fbm(cloudUv * vec2(1.4, 2.2));
      float wisps = smoothstep(0.52, 0.80, c) * smoothstep(0.03, 0.22, dir.y) * smoothstep(0.82, 0.30, dir.y);
      vec3 cloudCol = mix(vec3(0.75, 0.44, 0.46), vec3(1.28, 0.86, 0.50), pow(sunDot, 2.0));
      sky = mix(sky, cloudCol, wisps * 0.48);
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`

const SUN_WORLD_POS: [number, number, number] = [-96, 22, 52]

/**
 * V3 Makoto Shinkai Atmospheric Sunset Sky + 3D Stylized Mount Fuji +
 * Sun-Aligned Dramatic Golden-Hour Lighting + Instanced Drifting Sakura Petals
 */
export function AnimeSkyBackdrop() {
  const fuji = useGLTF('/models/mount_fuji.glb')
  const qualityTier = useAppStore((s) => s.qualityTier)
  const cameraZone = useAppStore((s) => s.cameraZone)
  const insideTrain = isInsideTrainZone(cameraZone)
  const petalCount =
    qualityTier === 'low'
      ? COZY_ANIME_THEME.scene.petalCountMobile
      : COZY_ANIME_THEME.scene.petalCountDesktop

  const valleyTex = useMemo(() => getValleyMeadowTexture(), [])

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: new THREE.Vector3(...SUN_WORLD_POS).normalize() },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  )

  // Enhance Mount Fuji & Volumetric Clouds with subtle Makoto Shinkai golden sunset rim kiss
  useEffect(() => {
    fuji.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || !mesh.material) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (mat.userData.__v3FujiApplied) return
      if (mesh.name.includes('Snowcap')) {
        mat.emissive = new THREE.Color('#ffbe88')
        mat.emissiveIntensity = 0.22
        mat.roughness = 0.55
      } else if (mesh.name.includes('Clouds_SunlitTop')) {
        mat.emissive = new THREE.Color('#ffd096')
        mat.emissiveIntensity = 0.34
        mat.roughness = 0.88
      } else if (mesh.name.includes('Clouds_SunsetBase')) {
        mat.emissive = new THREE.Color('#c4746a')
        mat.emissiveIntensity = 0.16
        mat.roughness = 0.92
      } else if (mesh.name.includes('Fuji_Body')) {
        mat.roughness = 0.92
      }
      mat.needsUpdate = true
      mat.userData.__v3FujiApplied = true
    })
  }, [fuji.scene])

  // Distant twilight hills silhouette backdrop blending seamlessly into horizon haze
  const horizonTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 384
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 1024, 384)

    // Layered atmospheric twilight mountain ridge
    ctx.fillStyle = 'rgba(84, 62, 86, 0.52)'
    ctx.beginPath()
    ctx.moveTo(0, 384)
    ctx.lineTo(0, 290)
    ctx.quadraticCurveTo(220, 248, 440, 282)
    ctx.quadraticCurveTo(700, 304, 1024, 266)
    ctx.lineTo(1024, 384)
    ctx.closePath()
    ctx.fill()

    // Soft golden valley mist blending hills smoothly into terrain
    const mist = ctx.createLinearGradient(0, 285, 0, 384)
    mist.addColorStop(0, 'rgba(255, 198, 138, 0.0)')
    mist.addColorStop(1, 'rgba(248, 186, 132, 0.88)')
    ctx.fillStyle = mist
    ctx.fillRect(0, 285, 1024, 99)

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])

  // Gentle cloud rotation around 3D Mount Fuji + Instanced Drifting Sakura Petals
  const fujiCloudsRef = useRef<THREE.Object3D | null>(null)
  const petalsRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const petalSeeds = useMemo(() => {
    const arr = []
    for (let i = 0; i < 120; i++) {
      arr.push({
        x: -18 + Math.random() * 48,
        y: 1.2 + Math.random() * 5.8,
        z: -10.5 + Math.random() * 11.5,
        speedX: 0.45 + Math.random() * 0.75,
        speedY: 0.22 + Math.random() * 0.35,
        swayAmp: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        scale: 0.65 + Math.random() * 0.75,
      })
    }
    return arr
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()
    const dt = Math.min(delta, 0.05)

    skyMat.uniforms.uTime.value = t

    if (!fujiCloudsRef.current) {
      fujiCloudsRef.current = fuji.scene.getObjectByName('Fuji_CloudRing') ?? null
    }
    if (fujiCloudsRef.current) {
      fujiCloudsRef.current.rotation.y = t * 0.018
    }

    const mesh = petalsRef.current
    if (!mesh || insideTrain) return
    for (let i = 0; i < petalCount; i++) {
      const p = petalSeeds[i]
      p.x += p.speedX * dt
      p.y -= p.speedY * dt
      p.z += Math.sin(t * 1.1 + p.phase) * 0.16 * dt

      if (p.y < 0.8 || p.x > 34) {
        p.x = -12 + Math.random() * 34
        p.y = 5.4 + Math.random() * 2.4
        p.z = -10.2 + Math.random() * 7.5
      }

      dummy.position.set(p.x, p.y, p.z + Math.cos(t * 0.9 + p.phase) * p.swayAmp * 0.3)
      dummy.rotation.set(t * 1.3 + p.phase, t * 0.9 + p.phase, Math.sin(t + p.phase) * 1.4)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      {/* V3 Custom GLSL Makoto Shinkai Sky Dome (renderOrder=100 so Early-Z skips hidden pixels!) */}
      <mesh material={skyMat} renderOrder={100}>
        <sphereGeometry args={[185, 24, 18]} />
      </mesh>

      {/* 3D Stylized Mount Fuji + Volumetric Clouds framed in golden-hour sky & train windows */}
      <primitive object={fuji.scene} position={[-68, -2.2, 42]} scale={[1.1, 1.1, 1.1]} />

      {/* Distant Atmospheric Twilight Ridge & Horizon Mist */}
      <mesh position={[-85, 8.2, 12]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[145, 48]} />
        <meshBasicMaterial map={horizonTexture} transparent fog={false} depthWrite={false} />
      </mesh>

      {/* Painterly Sunset Meadow Ground Valley below tracks */}
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial map={valleyTex} roughness={0.94} metalness={0.0} />
      </mesh>

      {/* V3 Dramatic Makoto Shinkai Golden-Hour Lighting (Cool Twilight Shadow vs Warm Sunset Sun) */}
      <ambientLight color="#9fb4e0" intensity={0.22} />
      <hemisphereLight args={['#85a1db', '#9c6b4e', 0.48]} />

      {/* Primary Golden-Hour Sun aligned directly with Sunset behind Mt. Fuji! */}
      <directionalLight
        position={[-52, 24, 30]}
        color="#ffad5a"
        intensity={3.0}
        castShadow={qualityTier === 'high'}
        shadow-mapSize={qualityTier === 'high' ? [2048, 2048] : [1024, 1024]}
        shadow-bias={-0.00035}
        shadow-normalBias={0.035}
        shadow-radius={3}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={22}
        shadow-camera-bottom={-14}
        shadow-camera-near={10}
        shadow-camera-far={130}
      />

      {/* Delicate Sakura-Side Twilight Bounce Rim Light (no shadows, adds depth on platform faces) */}
      <directionalLight position={[26, 11, -20]} color="#ffd2dc" intensity={0.48} />

      {/* Zone-Scoped Exterior Station Lights (disabled inside train to cut fragment lighting cost!) */}
      {!insideTrain && (
        <>
          <pointLight position={[15.25, 3.65, -3.55]} color="#ffbe62" intensity={5.4} distance={15} decay={2} />
          <pointLight position={[19.4, 2.2, -5.0]} color="#ffd48a" intensity={3.4} distance={9} decay={2} />
          <pointLight position={[14.0, 4.4, -9.4]} color="#ffc8d8" intensity={5.2} distance={20} decay={2} />
        </>
      )}

      {/* Instanced Drifting Sakura Petals (1 Draw Call, paused & hidden inside enclosed train!) */}
      <instancedMesh
        ref={petalsRef}
        args={[undefined, undefined, petalCount]}
        visible={!insideTrain}
        frustumCulled={false}
      >
        <planeGeometry args={[0.14, 0.09]} />
        <meshBasicMaterial color="#ffc4d2" side={THREE.DoubleSide} transparent opacity={0.92} />
      </instancedMesh>
    </group>
  )
}

useGLTF.preload('/models/mount_fuji.glb')
