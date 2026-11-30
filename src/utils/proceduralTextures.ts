import * as THREE from 'three'

/**
 * V3.2 Fast Zero-Network PBR Procedural Texture Library (256x256, anisotropy=2):
 * 4x faster startup generation & mipmap upload while keeping crisp tiled wood, stone, walnut & fabric detail.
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
let cachedGlowTex: THREE.CanvasTexture | null = null
let cachedJournalTex: THREE.CanvasTexture | null = null
let cachedJRPassTex: THREE.CanvasTexture | null = null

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
  tex.anisotropy = 2
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Soft smooth radial glow sprite texture for zero-cost additive optical bloom halos (128x128)
 */
export function getSoftGlowTexture(): THREE.CanvasTexture {
  if (cachedGlowTex) return cachedGlowTex
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64)
  g.addColorStop(0.0, 'rgba(255, 250, 232, 1.0)')
  g.addColorStop(0.22, 'rgba(255, 214, 138, 0.62)')
  g.addColorStop(0.55, 'rgba(255, 174, 82, 0.18)')
  g.addColorStop(1.0, 'rgba(255, 148, 56, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cachedGlowTex = tex
  return tex
}

/**
 * Crisp open Traveler's Journal & JR Pass CanvasTexture for the Rear Car (Car 5) Desk
 */
export function getTravelerJournalTexture(): THREE.CanvasTexture {
  if (cachedJournalTex) return cachedJournalTex
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 320
  const ctx = c.getContext('2d')!

  // Cream open notebook background with center spine crease
  ctx.fillStyle = '#fff6e3'
  ctx.fillRect(0, 0, 512, 320)

  const spineGrad = ctx.createLinearGradient(236, 0, 276, 0)
  spineGrad.addColorStop(0, 'rgba(92, 64, 51, 0.0)')
  spineGrad.addColorStop(0.5, 'rgba(92, 64, 51, 0.24)')
  spineGrad.addColorStop(1, 'rgba(92, 64, 51, 0.0)')
  ctx.fillStyle = spineGrad
  ctx.fillRect(236, 0, 40, 320)

  // Left page: ruled traveler notes + red Japanese hanko stamp
  ctx.strokeStyle = 'rgba(130, 104, 86, 0.20)'
  ctx.lineWidth = 1
  for (let y = 78; y <= 284; y += 22) {
    ctx.beginPath()
    ctx.moveTo(22, y)
    ctx.lineTo(234, y)
    ctx.stroke()
  }

  ctx.fillStyle = '#5c9b6b'
  ctx.font = '900 13px "Space Grotesk", sans-serif'
  ctx.fillText('TRAVELER JOURNAL // NOZOMI 01', 22, 36)

  ctx.fillStyle = '#2b211c'
  ctx.font = '900 28px "Archivo Black", sans-serif'
  ctx.fillText('SHIRO シロ', 22, 66)

  ctx.fillStyle = '#5c4033'
  ctx.font = '700 13px "Space Grotesk", sans-serif'
  ctx.fillText('Creative Developer & Builder', 24, 96)
  ctx.fillText('3D Web · React · Blender · C++', 24, 118)
  ctx.fillText('Exploring light & cozy worlds', 24, 140)
  ctx.fillText('from Shiro Station to Kyoto.', 24, 162)

  // Red Japanese circular hanko stamp (シロ駅)
  ctx.strokeStyle = '#d14343'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(194, 244, 28, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#d14343'
  ctx.font = '900 22px "Noto Sans JP", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('シロ', 194, 245)

  // Right page: JR Pass & Credits card layout
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#5c9b6b'
  ctx.fillRect(274, 22, 216, 36)
  ctx.fillStyle = '#fff8eb'
  ctx.font = '900 16px "Archivo Black", sans-serif'
  ctx.fillText('JR PASS · シロ駅', 286, 46)

  ctx.fillStyle = '#ffb347'
  ctx.fillRect(274, 58, 216, 7)

  ctx.fillStyle = '#2b211c'
  ctx.font = '900 20px "Archivo Black", sans-serif'
  ctx.fillText('ABOUT & CREDITS', 278, 96)

  ctx.fillStyle = '#5c4033'
  ctx.font = '700 13px "Space Grotesk", sans-serif'
  ctx.fillText('• Profile & Tech Stack', 278, 126)
  ctx.fillText('• Social Links & Contact', 278, 148)
  ctx.fillText('• Anime Ending Credits', 278, 170)

  // Route graphic
  ctx.strokeStyle = '#5c4033'
  ctx.lineWidth = 2
  ctx.strokeRect(276, 192, 212, 54)
  ctx.fillStyle = '#5c9b6b'
  ctx.font = '900 12px monospace'
  ctx.fillText('TOKYO ◀━━●━━▶ KYOTO', 292, 216)
  ctx.fillStyle = '#d96b27'
  ctx.font = '900 11px "Space Grotesk", sans-serif'
  ctx.fillText('THANK YOU FOR RIDING', 292, 236)

  // Callout footer
  ctx.fillStyle = '#2b211c'
  ctx.fillRect(276, 260, 212, 32)
  ctx.fillStyle = '#ffb347'
  ctx.font = '900 12px "Space Grotesk", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('✦ CLICK JOURNAL TO OPEN', 382, 281)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  cachedJournalTex = tex
  return tex
}

/**
 * Crisp miniature JAPAN RAIL PASS printed face for the 3D golden ticket sitting atop the journal
 */
export function getJRPassCardTexture(): THREE.CanvasTexture {
  if (cachedJRPassTex) return cachedJRPassTex
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 200
  const ctx = c.getContext('2d')!

  ctx.fillStyle = '#ffbe55'
  ctx.fillRect(0, 0, 320, 200)

  ctx.fillStyle = '#3f7d4d'
  ctx.fillRect(0, 0, 320, 46)
  ctx.fillStyle = '#fff8eb'
  ctx.font = '900 22px "Archivo Black", sans-serif'
  ctx.fillText('JAPAN RAIL PASS', 16, 31)

  ctx.strokeStyle = '#2b211c'
  ctx.lineWidth = 4
  ctx.strokeRect(10, 56, 300, 132)

  ctx.fillStyle = '#2b211c'
  ctx.font = '900 26px "Archivo Black", sans-serif'
  ctx.fillText('SHIRO · シロ駅', 22, 96)

  ctx.fillStyle = '#5c4033'
  ctx.font = '800 15px "Space Grotesk", sans-serif'
  ctx.fillText('ABOUT ME & CREDITS', 22, 126)

  ctx.fillStyle = '#2b211c'
  ctx.fillRect(22, 144, 276, 32)
  ctx.fillStyle = '#ffd27d'
  ctx.font = '900 14px "Space Grotesk", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('✦ CLICK TO OPEN PASS', 160, 165)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  cachedJRPassTex = tex
  return tex
}

/**
 * Warm anime oak planks (train cabin floors, station benches, canopy soffit)
 */
export function getWoodPBRTextures(): PBRTextureSet {
  if (cachedWood) return cachedWood

  const size = 256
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
  rCtx.fillStyle = 'rgb(112,112,112)'
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = 'rgb(155,155,155)'
  bCtx.fillRect(0, 0, size, size)

  const plankCount = 8
  const plankH = size / plankCount
  for (let i = 0; i < plankCount; i++) {
    const y = i * plankH
    const delta = ((i * 37) % 5) - 2
    const r = Math.min(255, Math.max(0, 206 + delta * 6))
    const g = Math.min(255, Math.max(0, 162 + delta * 5))
    const b = Math.min(255, Math.max(0, 122 + delta * 4))
    mCtx.fillStyle = `rgb(${r},${g},${b})`
    mCtx.fillRect(0, y, size, plankH)

    const rv = 94 + ((i * 23) % 38)
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`
    rCtx.fillRect(0, y, size, plankH)

    for (let gIdx = 0; gIdx < 5; gIdx++) {
      const gy = y + 3 + gIdx * ((plankH - 6) / 4)
      const wave = ((i + gIdx) % 3 - 1) * 2.4
      mCtx.strokeStyle = gIdx % 2 === 0 ? 'rgba(84, 46, 22, 0.16)' : 'rgba(255, 232, 202, 0.11)'
      mCtx.lineWidth = 1.1
      mCtx.beginPath()
      mCtx.moveTo(0, gy)
      mCtx.bezierCurveTo(85, gy + wave, 170, gy - wave, size, gy)
      mCtx.stroke()

      bCtx.strokeStyle = 'rgba(115, 115, 115, 0.42)'
      bCtx.lineWidth = 1.0
      bCtx.beginPath()
      bCtx.moveTo(0, gy)
      bCtx.bezierCurveTo(85, gy + wave, 170, gy - wave, size, gy)
      bCtx.stroke()
    }

    mCtx.fillStyle = 'rgba(54, 28, 14, 0.34)'
    mCtx.fillRect(0, y, size, 1.5)
    rCtx.fillStyle = 'rgb(225,225,225)'
    rCtx.fillRect(0, y, size, 2)
    bCtx.fillStyle = 'rgb(40,40,40)'
    bCtx.fillRect(0, y, size, 2)

    const jointX = ((i * 89 + 48) % (size - 40)) + 20
    mCtx.fillRect(jointX, y, 1.5, plankH)
    rCtx.fillRect(jointX, y, 2, plankH)
    bCtx.fillRect(jointX, y, 2, plankH)
  }

  cachedWood = {
    map: configureTex(mapC, 1.4, 1.4, true),
    roughnessMap: configureTex(roughC, 1.4, 1.4, false),
    bumpMap: configureTex(bumpC, 1.4, 1.4, false),
  }
  return cachedWood
}

/**
 * Rich satin vintage walnut wood grain (Car 3 Turntable console, Car 2 tray tables)
 */
export function getWalnutPBRTextures(): PBRTextureSet {
  if (cachedWalnut) return cachedWalnut

  const size = 256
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
  rCtx.fillStyle = 'rgb(88,88,88)'
  rCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = 'rgb(148,148,148)'
  bCtx.fillRect(0, 0, size, size)

  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * size
    const amp = ((i * 19) % 5) - 2
    mCtx.strokeStyle = i % 3 === 0 ? 'rgba(34, 15, 7, 0.28)' : 'rgba(155, 92, 54, 0.18)'
    mCtx.lineWidth = 1.6 + (i % 2)
    mCtx.beginPath()
    mCtx.moveTo(0, y)
    mCtx.bezierCurveTo(80, y + amp * 2, 175, y - amp * 2, size, y)
    mCtx.stroke()

    bCtx.strokeStyle = 'rgba(110,110,110,0.4)'
    bCtx.lineWidth = 1.2
    bCtx.beginPath()
    bCtx.moveTo(0, y)
    bCtx.bezierCurveTo(80, y + amp * 2, 175, y - amp * 2, size, y)
    bCtx.stroke()

    const rv = 72 + ((i * 13) % 36)
    rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`
    rCtx.lineWidth = 2
    rCtx.beginPath()
    rCtx.moveTo(0, y)
    rCtx.bezierCurveTo(80, y + amp * 2, 175, y - amp * 2, size, y)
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
 * Japanese station platform stone tiles with crisp grout grooves & golden-hour sheen variation
 */
export function getPlatformTilePBRTextures(): PBRTextureSet {
  if (cachedPlatform) return cachedPlatform

  const size = 256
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

  const step = 32
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const x = gx * step
      const y = gy * step
      const h = (gx * 31 + gy * 17) % 11
      const shade = 224 + (h - 5) * 2
      mCtx.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 26})`
      mCtx.fillRect(x + 1, y + 1, step - 2, step - 2)

      const roughVal = 84 + ((gx * 29 + gy * 47) % 72)
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`
      rCtx.fillRect(x + 1, y + 1, step - 2, step - 2)
    }
  }

  const sheenGrad = rCtx.createRadialGradient(128, 128, 16, 128, 128, 120)
  sheenGrad.addColorStop(0, 'rgba(42, 42, 42, 0.36)')
  sheenGrad.addColorStop(0.6, 'rgba(95, 95, 95, 0.14)')
  sheenGrad.addColorStop(1, 'rgba(175, 175, 175, 0.0)')
  rCtx.fillStyle = sheenGrad
  rCtx.fillRect(0, 0, size, size)

  mCtx.strokeStyle = 'rgba(92, 74, 62, 0.30)'
  mCtx.lineWidth = 1.5
  rCtx.strokeStyle = 'rgb(235,235,235)'
  rCtx.lineWidth = 2
  bCtx.strokeStyle = 'rgb(36,36,36)'
  bCtx.lineWidth = 2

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
 * Tactile woven upholstery bump & roughness for Shinkansen plush seats (128x128)
 */
export function getSeatFabricMaps(): {
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
} {
  if (cachedFabric) return cachedFabric

  const size = 128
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
 * Soft painterly sunset meadow / twilight valley texture (256x256)
 */
export function getValleyMeadowTexture(): THREE.CanvasTexture {
  if (cachedValleyTex) return cachedValleyTex

  const size = 256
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

  for (let i = 0; i < 140; i++) {
    const x = (i * 53) % size
    const y = (i * 89) % size
    const r = 6 + (i % 16)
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

export function getWoodGrainTexture(): THREE.CanvasTexture {
  return getWoodPBRTextures().map
}

export function getPlatformTileTexture(): THREE.CanvasTexture {
  return getPlatformTilePBRTextures().map
}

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
