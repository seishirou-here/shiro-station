import * as THREE from 'three'

/**
 * V3 Full PBR Zero-Network Procedural Texture Library:
 * Generates crisp albedo (map), roughnessMap, and bumpMap sets for HD Cozy Anime surface richness,
 * plus the Car 5 glowing observation console telemetry CanvasTexture.
 * Requires clean UV0 on meshes (baked in V3 Blender pipeline).
 */
export interface PBRTextureSet {
  map: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
}

let cachedWood: PBRTextureSet | null = null
let cachedWalnut: PBRTextureSet | null = null
let cachedPlatform: PBRTextureSet | null = null
let cachedFabric: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null
let cachedValleyTex: THREE.CanvasTexture | null = null
let cachedCreditsScreenTex: THREE.CanvasTexture | null = null

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Warm anime oak planks (train cabin floors, station benches, canopy soffit)
 * with satin varnished sheen & recessed plank grooves.
 */
export function getWoodPBRTextures(): PBRTextureSet {
  if (cachedWood) return cachedWood

  const size = 512
  const mapC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  mapC.width = roughC.width = bumpC.width = size
  mapC.height = roughC.height = bumpC.height = size

  const mCtx = mapC.getContext('2d')!
  const rCtx = roughC.getContext('2d')!
  const bCtx = bumpC.getContext('2d')!

  mCtx.fillStyle = '#cfa984'
  mCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = 'rgb(112,112,112)' // ~0.44 base satin varnish
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = 'rgb(155,155,155)'
  bCtx.fillRect(0, 0, size, size)

  const plankCount = 8
  const plankH = size / plankCount
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH
    // Subtle plank-to-plank warm tone shift
    const delta = ((i * 37) % 5) - 2
    const r = Math.min(255, Math.max(0, 206 + delta * 6))
    const g = Math.min(255, Math.max(0, 162 + delta * 5))
    const b = Math.min(255, Math.max(0, 122 + delta * 4))
    mCtx.fillStyle = `rgb(${r},${g},${b})`
    mCtx.fillRect(0, y, size, plankH)

    // Satin roughness variation per plank (0.36..0.52 -> catches golden sunbeam reflections!)
    const rv = 94 + ((i * 23) % 38)
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`
    rCtx.fillRect(0, y, size, plankH)

    // Flowing anime wood grain lines
    for (let gIdx = 0; gIdx < 9; gIdx++) {
      const gy = y + 5 + gIdx * ((plankH - 10) / 8)
      const wave = ((i + gIdx) % 3 - 1) * 4.5
      mCtx.strokeStyle = gIdx % 2 === 0 ? 'rgba(84, 46, 22, 0.16)' : 'rgba(255, 232, 202, 0.11)'
      mCtx.lineWidth = 1.6
      mCtx.beginPath()
      mCtx.moveTo(0, gy)
      mCtx.bezierCurveTo(170, gy + wave, 340, gy - wave, size, gy)
      mCtx.stroke()

      bCtx.strokeStyle = 'rgba(115, 115, 115, 0.45)'
      bCtx.lineWidth = 1.2
      bCtx.beginPath()
      bCtx.moveTo(0, gy)
      bCtx.bezierCurveTo(170, gy + wave, 340, gy - wave, size, gy)
      bCtx.stroke()
    }

    // Horizontal plank seam + staggered vertical end-joint
    mCtx.fillStyle = 'rgba(54, 28, 14, 0.34)'
    mCtx.fillRect(0, y, size, 2.5)
    rCtx.fillStyle = 'rgb(225,225,225)' // rough inside seams
    rCtx.fillRect(0, y, size, 3)
    bCtx.fillStyle = 'rgb(40,40,40)' // deep recessed seam
    bCtx.fillRect(0, y, size, 3)

    const jointX = ((i * 173 + 96) % (size - 80)) + 40
    mCtx.fillRect(jointX, y, 2, plankH)
    rCtx.fillRect(jointX, y, 2.5, plankH)
    bCtx.fillRect(jointX, y, 2.5, plankH)
  }

  cachedWood = {
    map: configureTex(mapC, 1.4, 1.4, true),
    roughnessMap: configureTex(roughC, 1.4, 1.4, false),
    bumpMap: configureTex(bumpC, 1.4, 1.4, false),
  }
  return cachedWood
}

/**
 * Rich satin vintage walnut wood grain (Car 3 Turntable console, Car 2 tray tables, bar counter)
 */
export function getWalnutPBRTextures(): PBRTextureSet {
  if (cachedWalnut) return cachedWalnut

  const size = 512
  const mapC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  mapC.width = roughC.width = bumpC.width = size
  mapC.height = roughC.height = bumpC.height = size

  const mCtx = mapC.getContext('2d')!
  const rCtx = roughC.getContext('2d')!
  const bCtx = bumpC.getContext('2d')!

  mCtx.fillStyle = '#6f3e26'
  mCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = 'rgb(88,88,88)' // glossy lacquered walnut (~0.34)
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = 'rgb(148,148,148)'
  bCtx.fillRect(0, 0, size, size)

  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size
    const amp = ((i * 19) % 7) - 3
    mCtx.strokeStyle = i % 3 === 0 ? 'rgba(34, 15, 7, 0.28)' : 'rgba(155, 92, 54, 0.18)'
    mCtx.lineWidth = 2.2 + (i % 3)
    mCtx.beginPath()
    mCtx.moveTo(0, y)
    mCtx.bezierCurveTo(160, y + amp * 3, 350, y - amp * 3, size, y)
    mCtx.stroke()

    bCtx.strokeStyle = 'rgba(110,110,110,0.4)'
    bCtx.lineWidth = 1.5
    bCtx.beginPath()
    bCtx.moveTo(0, y)
    bCtx.bezierCurveTo(160, y + amp * 3, 350, y - amp * 3, size, y)
    bCtx.stroke()

    const rv = 72 + ((i * 13) % 36)
    rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`
    rCtx.lineWidth = 3
    rCtx.beginPath()
    rCtx.moveTo(0, y)
    rCtx.bezierCurveTo(160, y + amp * 3, 350, y - amp * 3, size, y)
    rCtx.stroke()
  }

  cachedWalnut = {
    map: configureTex(mapC, 1.2, 1.2, true),
    roughnessMap: configureTex(roughC, 1.2, 1.2, false),
    bumpMap: configureTex(bumpC, 1.2, 1.2, false),
  }
  return cachedWalnut
}

/**
 * Japanese station platform stone tiles with crisp grout grooves AND
 * subtle golden-hour semi-glossy sheen variation (Complementary/Bliss shader vibe!).
 */
export function getPlatformTilePBRTextures(): PBRTextureSet {
  if (cachedPlatform) return cachedPlatform

  const size = 512
  const mapC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  const bumpC = document.createElement('canvas')
  mapC.width = roughC.width = bumpC.width = size
  mapC.height = roughC.height = bumpC.height = size

  const mCtx = mapC.getContext('2d')!
  const rCtx = roughC.getContext('2d')!
  const bCtx = bumpC.getContext('2d')!

  mCtx.fillStyle = '#e6dac8'
  mCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = 'rgb(142,142,142)'
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = 'rgb(165,165,165)'
  bCtx.fillRect(0, 0, size, size)

  const step = 64
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const x = gx * step
      const y = gy * step
      const h = (gx * 31 + gy * 17) % 11
      const shade = 224 + (h - 5) * 2
      mCtx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 26})`
      mCtx.fillRect(x + 2, y + 2, step - 4, step - 4)

      // Subtle glossy sheen variation per tile (0.30..0.62) so sunset & canopy lamps reflect alive!
      const roughVal = 84 + ((gx * 29 + gy * 47) % 72)
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`
      rCtx.fillRect(x + 2, y + 2, step - 4, step - 4)

      // Delicate stone micro-speckle
      for (let s = 0; s < 14; s++) {
        const sx = x + 4 + ((gx * 53 + gy * 19 + s * 37) % (step - 8))
        const sy = y + 4 + ((gx * 13 + gy * 41 + s * 23) % (step - 8))
        mCtx.fillStyle = s % 2 === 0 ? 'rgba(95,78,66,0.08)' : 'rgba(255,248,236,0.09)'
        mCtx.fillRect(sx, sy, 2, 2)
      }
    }
  }

  // Broad gentle sheen bands (like polished evening platform walkways catching golden light)
  const sheenGrad = rCtx.createRadialGradient(256, 256, 30, 256, 256, 240)
  sheenGrad.addColorStop(0, 'rgba(42, 42, 42, 0.36)')
  sheenGrad.addColorStop(0.6, 'rgba(95, 95, 95, 0.14)')
  sheenGrad.addColorStop(1, 'rgba(175, 175, 175, 0.0)')
  rCtx.fillStyle = sheenGrad
  rCtx.fillRect(0, 0, size, size)

  // Crisp grout grid lines
  mCtx.strokeStyle = 'rgba(92, 74, 62, 0.30)'
  mCtx.lineWidth = 2.5
  rCtx.strokeStyle = 'rgb(235,235,235)' // matte grout lines
  rCtx.lineWidth = 3.5
  bCtx.strokeStyle = 'rgb(36,36,36)' // deeply carved tile joints
  bCtx.lineWidth = 3.5

  for (let i = 0; i <= size; i += step) {
    for (const ctx of [mCtx, rCtx, bCtx]) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, size)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(size, i)
      ctx.stroke()
    }
  }

  cachedPlatform = {
    map: configureTex(mapC, 1.35, 1.35, true),
    roughnessMap: configureTex(roughC, 1.35, 1.35, false),
    bumpMap: configureTex(bumpC, 1.35, 1.35, false),
  }
  return cachedPlatform
}

/**
 * Tactile woven upholstery bump & roughness for Shinkansen plush seats
 */
export function getSeatFabricMaps(): {
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
} {
  if (cachedFabric) return cachedFabric

  const size = 256
  const bumpC = document.createElement('canvas')
  const roughC = document.createElement('canvas')
  bumpC.width = roughC.width = size
  bumpC.height = roughC.height = size

  const bCtx = bumpC.getContext('2d')!
  const rCtx = roughC.getContext('2d')!
  bCtx.fillStyle = 'rgb(128,128,128)'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = 'rgb(212,212,212)'
  rCtx.fillRect(0, 0, size, size)

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0
      bCtx.fillStyle = alt ? 'rgb(162,162,162)' : 'rgb(102,102,102)'
      bCtx.fillRect(x, y, 3, 2)
      rCtx.fillStyle = alt ? 'rgb(198,198,198)' : 'rgb(228,228,228)'
      rCtx.fillRect(x, y, 4, 4)
    }
  }

  cachedFabric = {
    bumpMap: configureTex(bumpC, 4, 4, false),
    roughnessMap: configureTex(roughC, 4, 4, false),
  }
  return cachedFabric
}

/**
 * Soft painterly sunset meadow / twilight valley texture for the open terrain left of the tracks
 */
export function getValleyMeadowTexture(): THREE.CanvasTexture {
  if (cachedValleyTex) return cachedValleyTex

  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, size, size)
  grad.addColorStop(0.0, '#6e6552')
  grad.addColorStop(0.45, '#8a7a5c')
  grad.addColorStop(0.8, '#a68868')
  grad.addColorStop(1.0, '#786858')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Soft painterly brush patches of twilight grass & warm golden moss
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % size
    const y = (i * 151) % size
    const r = 10 + (i % 28)
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(116, 134, 86, 0.14)'
        : i % 3 === 1
          ? 'rgba(214, 164, 102, 0.12)'
          : 'rgba(72, 62, 54, 0.13)'
    ctx.beginPath()
    ctx.ellipse(x, y, r * 1.4, r * 0.7, (i % 6) * 0.5, 0, Math.PI * 2)
    ctx.fill()
  }

  cachedValleyTex = configureTex(canvas, 9, 9, true)
  return cachedValleyTex
}

/**
 * Crisp warm glowing observation console UI texture for Car 5 Finale screen
 */
export function getCar5CreditsScreenTexture(): THREE.CanvasTexture {
  if (cachedCreditsScreenTex) return cachedCreditsScreenTex

  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const ctx = c.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, 1024, 512)
  bg.addColorStop(0, '#2a1f1c')
  bg.addColorStop(0.55, '#3b2922')
  bg.addColorStop(1, '#241a18')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1024, 512)

  // Golden border & header stripe
  ctx.strokeStyle = '#ffb347'
  ctx.lineWidth = 8
  ctx.strokeRect(20, 20, 984, 472)

  ctx.fillStyle = '#ffb347'
  ctx.fillRect(44, 44, 936, 56)
  ctx.fillStyle = '#241a18'
  ctx.font = '900 30px "Space Grotesk", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('SHIRO STATION · NOZOMI N700S OBSERVATION DECK', 68, 74)

  ctx.fillStyle = '#fff3d6'
  ctx.font = '900 72px "Noto Sans JP", sans-serif'
  ctx.fillText('シロ · ABOUT & CREDITS', 68, 192)

  ctx.fillStyle = '#ff9cbd'
  ctx.font = '700 30px "Space Grotesk", sans-serif'
  ctx.fillText('✦ JR PASS PROFILE  ·  SKILLSET  ·  ANIME ENDING CREDITS', 68, 272)

  // Subtle decorative rail telemetry bars
  const bars = [
    ['ROUTE', 'TOKYO ◀ ━━━━━●━━━━━ ▶ KYOTO', '#7bae7f'],
    ['STATUS', 'GOLDEN HOUR EXPRESS · READY FOR DEPARTURE', '#ffb347'],
    ['ACTION', 'CLICK CONSOLE TO OPEN FULL PROFILE & CREDITS', '#fff3d6'],
  ]
  bars.forEach(([k, v, col], idx) => {
    const y = 338 + idx * 46
    ctx.fillStyle = 'rgba(255, 179, 71, 0.14)'
    ctx.fillRect(68, y - 16, 888, 34)
    ctx.fillStyle = '#ffb347'
    ctx.font = '900 22px monospace'
    ctx.fillText(k, 84, y + 2)
    ctx.fillStyle = col
    ctx.font = '700 22px "Space Grotesk", sans-serif'
    ctx.fillText(v, 220, y + 2)
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  cachedCreditsScreenTex = tex
  return cachedCreditsScreenTex
}

// Legacy single-map aliases kept for backwards compatibility
export function getWoodGrainTexture(): THREE.CanvasTexture {
  return getWoodPBRTextures().map
}

export function getPlatformTileTexture(): THREE.CanvasTexture {
  return getPlatformTilePBRTextures().map
}

/**
 * Applies a subtle warm golden hover highlight directly to all meshes in a Three.js Object3D subtree
 * without mutating shared materials across unrelated objects (clones on first hover).
 */
const HIGHLIGHT_COLOR = new THREE.Color('#ffbe55')

export function setObjectHighlight(root: THREE.Object3D | null | undefined, active: boolean) {
  if (!root) return
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return

    if (!mesh.userData.__clonedForHighlight) {
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m.clone())
        : mesh.material.clone()
      mesh.userData.__clonedForHighlight = true
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial
      if (!std.emissive) continue
      if (std.userData.__origEmissive === undefined) {
        std.userData.__origEmissive = std.emissive.clone()
        std.userData.__origEmissiveIntensity = std.emissiveIntensity ?? 1
      }
      if (active) {
        std.emissive.copy(std.userData.__origEmissive as THREE.Color).lerp(HIGHLIGHT_COLOR, 0.55)
        std.emissiveIntensity = Math.max(
          0.55,
          (std.userData.__origEmissiveIntensity as number) + 0.45,
        )
      } else {
        std.emissive.copy(std.userData.__origEmissive as THREE.Color)
        std.emissiveIntensity = std.userData.__origEmissiveIntensity as number
      }
    }
  })
}
