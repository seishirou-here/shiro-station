# Changelog

All notable changes to **Shiro Station (`シロ駅`) — Shinkansen 3D Anime Portfolio** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and commits follow [Conventional Commits](https://www.conventionalcommits.org/).

---

## [0.3.2] - 2026-11-30

### Performance (Intel Iris Xe Verified — Locked 60 FPS Interior, 2.3× Faster Startup)
- **Native Hardware MSAA + Zero-Cost Optical Glow Halos:** Replaced the 12-pass 64-bit `HalfFloatType` `@react-three/postprocessing` `EffectComposer` + `MipmapBloom` with native WebGL `antialias: true` + `ACESFilmicToneMapping`, lightweight additive radial bloom sprites (`OpticalGlowHalos`), and a zero-GPU CSS vignette — cutting app bundle size by **-59%** (`219.7 KB → 97.9 KB` / `29 KB` gzip) and removing unused post-processing dependencies.
- **Zero-Stutter Constant Light Rig (`ZoneLightRig`):** Replaced conditionally mounted zone `<pointLight>`s with 2 persistent reusable point lights repositioned per camera zone, eliminating Direct3D11/ANGLE shader recompilation stalls when boarding or walking between cars (`Car 02`: `21 → 60 FPS`, `Car 03`: `2 FPS stall → 60 FPS`).
- **Local Meshopt GLB Compression (`-60%` Total Assets):** Re-exported all 6 GLBs with Blender 5.3 `EXT_meshopt_compression` decoded via Three.js's locally bundled `MeshoptDecoder` (zero external CDN), reducing total `public/` payload from `6.95 MB` (V3.0) → `4.50 MB` (V3.1) → **`2.76 MB`** (`shinkansen.glb` `2.6 MB → 1.09 MB`, `mount_fuji.glb` `315 KB → 67 KB`).
- **Per-Car Interior Culling & Faster Startup:** Culled off-zone interior furniture (`Car2_Interior`..`Car5_CreditsLounge`) and exterior platform props per zone (`visibleMeshes` down to `98` on Platform), disabled `receiveShadow` on Cycles-lit train meshes, lowered frozen shadow map to `1024px`, PMREM `<Environment>` to `64px`, `dpr={1}`, and procedural textures to `256×256` — cutting Intel Iris Xe startup time by **2.3×** (`10.65s → 4.69s`) with **0 console/page errors**.

---

## [0.3.1] - 2026-11-30

### Performance
- **Runtime Static Mesh Merging (`-76%` Draw Calls):** Merged static non-interactive meshes by material during GLB export while preserving `UV0` + `UV1` and keeping the master `assets/shiro_station_models.blend` modular (`Station_Platform`: 93 → 29 meshes; `Shinkansen_Train`: 543 → 101 meshes; visible scene meshes: ~668 → 161).
- **Frozen Static Shadows & Selective Casters (`-94%` Shadow Casters → `0` Passes/Frame Parked):** Added `ShadowController` to automatically freeze `gl.shadowMap.autoUpdate` once the 2.8s N700S arrival completes, and restricted `castShadow` strictly to exterior silhouettes (`658 → 42` casters).
- **Light & VRAM Optimization (`-35%` Payload, `4×` Lower Train Lightmap VRAM):** Downscaled `train_lightmap.webp` & `train_ao.webp` from `2048×2048` → `1024×1024` (`2.54 MB → 660 KB`, `-24 MB` GPU VRAM), simplified distant `mount_fuji.glb` horizon clouds (`13.4k → 4.6k` tris), and shrunk total public assets from `6.95 MB → 4.50 MB`.
- **Zone-Scoped Lighting & Early-Z Sky Culling:** Disabled exterior station/headlight point lights and paused drifting sakura animations while inside enclosed train cars, scoped interior point lights per active car (`14–16 → 5–6` active lights), set Sky Dome `renderOrder={100}` for Early-Z overdraw rejection, and trimmed sky cirrus FBM from 4 → 2 octaves.
- **Lean HDR Post-Processing:** Switched `EffectComposer` to `multisampling={0}` with half-resolution mipmap `<Bloom resolutionScale={0.5} />`, tuned `dpr={[1, 1.25]}` (desktop) / `[1, 1.0]` (low), `128px` PMREM `<Environment>`, and halved live signboard `CanvasTexture` upload size (`512×170`).

---

## [0.3.0] - 2026-11-29

### Added
- **Hybrid Blender Cycles Ray-Traced Lightmaps & AO:** Generated dual-UV maps (`UV0` meter-scale box projection + `UV1` non-overlapping packed atlas) across `Station_Platform` and `Shinkansen_Train`, baked with Blender 5.3 Cycles + OpenImageDenoise into lightweight `.webp` maps (`station_lightmap.webp`, `station_ao.webp`, `train_lightmap.webp`, `train_ao.webp`).
- **Makoto Shinkai Atmospheric Sunset Sky Shader:** Replaced flat sky gradient with a custom GLSL sunset sky dome featuring twilight-to-gold vertical scattering, Mie solar aureole behind Mount Fuji, and animated high-altitude cirrus wisps (`src/scene/AnimeSkyBackdrop.tsx`).
- **Procedural Golden-Hour IBL Reflections:** Added zero-network `<Environment>` + `<Lightformer>` cubemap reflections (`src/scene/CinematicAtmosphere.tsx`) for glossy N700S bodywork, dark aerodynamic cockpit visor, steel rails, window glass, brass accents, and spinning vinyl.
- **HDR Post-Processing & Volumetric Atmosphere:** Integrated `@react-three/postprocessing` with HDR `HalfFloatType` Mipmap Selective Bloom, subtle cinematic Vignette, and single-pass ACES Filmic tone mapping, paired with custom GLSL diagonal volumetric god rays (station canopy + cabin windows) and floating golden dust motes.
- **Full PBR Zero-Network Procedural Textures:** Expanded `src/utils/proceduralTextures.ts` with coordinated albedo (`map`), `roughnessMap`, and `bumpMap` sets for platform stone tiles (with subtle golden-hour sheen), satin oak cabin floors, lacquered walnut turntable/tray furniture, woven seat fabric, and sunlit valley meadow terrain.

### Changed
- **Sun-Aligned Golden-Hour Relighting:** Aligned directional shadow light with the sunset behind Mount Fuji and lowered flat ambient fill to achieve high-contrast cool twilight shadows vs warm golden sunlight.
- **Balanced Interior Shading & Performance:** Kept full ray-traced Cycles GI + contact AO on floors, furniture, and seats while keeping smooth painted cabin walls clean and silky; tuned `multisampling={2}` and `dpr={[1, 1.5]}` for smooth desktop & Intel Iris Xe playback with adaptive mobile fallback.

### Fixed
- **Car 02 Project Seat Tablets:** Corrected `Car2_ProjectSeat_1..4_TabletScreen` placement in Blender so all four colorful project displays sit proud facing the aisle camera and glow softly under Selective Bloom.

---

## [0.2.0] - 2026-11-27

### Added
- **3D Mount Fuji & Volumetric Clouds:** Added custom Blender `mount_fuji.glb` with multi-puff sunset clouds framed cleanly from Platform 1 and train windows.
- **Enclosed 360° Interior Exploration:** Upgraded Car 02 (4 clickable project seats), Car 03 (Vintage Vinyl Turntable lounge with live spinning disc), Car 04 (Mt. Fuji corridor), and Car 05 (Rear Observation Credits finale) with smooth drag-to-look and walkable gangway doorways.
- **Clutter-Free 2-Step Diegetic UX:** Replaced floating `<Html>` button labels with isolated hover highlight glow and `1st Click: Focus Zoom → 2nd Click: Open Content`, paired with a minimalist Cozy Persona HUD.
- **Documentation:** Added cozy anime `README.md`.

---

## [0.1.0] - 2026-11-27

### Added
- Initialized Vite 6 + React 19 + TypeScript + Tailwind CSS 4 + React Three Fiber 9 + Zustand project (`da908b0`).
- Created custom Blender 3D diorama models: 5-car N700S Shinkansen (`shinkansen.glb`), Japanese railway station (`station_platform.glb`), and 3 varied-height sakura trees (`sakura_tree_*.glb`).
- Built live real-time `SHIRO STATION (シロ駅)` signboard clock, 2.8s N700S arrival animation, instanced drifting sakura petals, zero-dependency Web Audio API synth/chimes, and interactive portfolio sections (About, Projects, Blogs, Music Player, Guestbook).
