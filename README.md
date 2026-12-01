<div align="center">

```
   ╔═══════════════════════════════════════════════════════════════╗
   ║  🌸  SR 01  │  シロ駅  ·  SHIRO STATION  │  NOZOMI N700S  🚅  ║
   ╚═══════════════════════════════════════════════════════════════╝
```

# 🌸 SHIRO STATION `シロ駅`

**A cozy golden-hour 3D Shinkansen portfolio — crafted with sakura petals, vinyl lo-fi, and anime railway magic.**  
*(｡•̀ᴗ-)✧ step onto Platform 1, board the N700S, and explore every car!*

[![Live Station](https://img.shields.io/badge/LIVE_DEMO-shiro--station.pages.dev-d97724?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://shiro-station.pages.dev)
[![Built with React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-3D_World-7bae7f?style=for-the-badge&logo=threedotjs&logoColor=white)](https://r3f.docs.pmnd.rs/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-ffb347?style=for-the-badge&logo=typescript&logoColor=2b211c)](https://www.typescriptlang.org/)
[![Blender 3D](https://img.shields.io/badge/Blender-Custom_GLB-ff9cbd?style=for-the-badge&logo=blender&logoColor=2b211c)](https://www.blender.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-5c4033?style=for-the-badge)](./LICENSE)

**Live Site:** **[https://shiro-station.pages.dev](https://shiro-station.pages.dev)** 🚅🌸

---

*“ご乗車ありがとうございます — Welcome aboard Shiro’s little corner of the internet.”* 🍵📀

</div>

## ✨ What's Waiting at Platform 1?

Instead of a plain navbar, **Shiro Station** is a tiny playable 3D anime diorama where every landmark is clickable *(hover to glow → 1st click to focus → 2nd click to open)*:

| Location | Landmark | What's Inside |
| :--- | :--- | :--- |
| 🚉 **Platform 1** | **Hanging JR Signboard** `シロ駅` | Live real-time clock, boarding status & clickable **About / Credits** |
| 🥤 **Platform 1** | **Vending Machine** `自販機` | Pick a flavored drink can to read short **Devlogs & Blogs** |
| 📌 **Platform 1** | **Station Corkboard** `掲示板` | Pin a colorful sticky note on the **Visitor Guestbook** |
| 🗻 **Horizon** | **3D Mount Fuji & Sakura Grove** `桜` | Volumetric anime clouds, golden sunset & drifting cherry petals |
| 🚅 **Car 01** | **N700S Front Nose** | Modern Dual Supreme Wing aerodynamic nose *(clean cockpit)* |
| 💺 **Car 02** | **Clickable Shinkansen Seats** `プロジェクト` | Cozy front hero seats hosting clickable **Project Showcase** cards |
| 📀 **Car 03** | **Vintage Vinyl Turntable Lounge** `サウンド` | Spinning vinyl record, matcha cup, warm lamp & **Web Audio Lo-Fi** |
| 📓 **Rear Car** | **Traveler's Journal & JR Pass Desk** `プロフィール` | **About Shiro**, open journal & JR Pass card, polaroid & **Credits** |

---

## 🎮 Controls & Little Touches

- **Click Directly on 3D Objects** — no cluttered floating button bars; objects softly glow when hovered.
- **2-Step Focus UX** — `Click 1` zooms in to admire the prop, `Click 2` opens its content (`Esc` or `← Back` to step back).
- **360° Inside-Car Exploration** — click & drag (or swipe on mobile) inside any train car to look around every cozy corner.
- **Keyboard Friendly** — use `A` / `D` or `←` / `→` to walk through cars, and `Esc` to step back.
- **Zero-Weight Audio** — synthesized JR station chimes & cozy lo-fi chord loops built straight with Web Audio API (`0 KB` audio files!).

---

## 🛠️ Tech & Craft

- **Frontend:** React 19 + TypeScript + Vite 6 + Tailwind CSS 4 + Zustand
- **3D Engine:** Three.js + React Three Fiber (`@react-three/fiber` & `@react-three/drei`)
- **Custom 3D Models:** Modeled & exported in Blender (`shinkansen.glb`, `station_platform.glb`, `mount_fuji.glb`, and 3 varied-height `sakura_tree_*.glb`)
- **Performance:** Lightweight procedural textures, instanced drifting sakura petals, ACES Filmic tone mapping, and adaptive DPR/shadow quality for smooth desktop & mobile runs.

---

## 🚀 Run Locally

```bash
# 1. Clone the station
git clone https://github.com/seishirou-here/shiro-station.git
cd shiro-station

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

Want to customize the bio, projects, devlogs, or vinyl tracklist? Everything lives neatly in [`src/data/portfolioData.ts`](./src/data/portfolioData.ts) ✨

---

<div align="center">

Made with warm sunset light, sakura petals, and way too much attention to bullet train noses by **[@seishirou-here](https://github.com/seishirou-here)** 🚅🌸  
*Licensed under the [MIT License](./LICENSE) — feel free to explore & get inspired!* (っ´ω`c)♡

</div>
