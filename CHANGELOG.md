# Changelog

All notable changes to **Shiro Station (`シロ駅`) — Shinkansen 3D Anime Portfolio** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and commits follow [Conventional Commits](https://www.conventionalcommits.org/).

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
