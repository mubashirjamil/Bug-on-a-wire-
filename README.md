# Bug on a Wire 3D

A high-speed 3D endless runner built with **Three.js WebGL** and **Vite**, featuring a dynamic GTA-style third-person chase camera, HDR bloom, sky IBL reflections, custom GLSL ocean/lava waves, normal-mapped PBR materials, and sagging spring-physics power wires.

## Features
- **7 Action Modes (+ All-Modes Mashup):** Wire Run, Jet Ski Canal, Subway Trains (roof surfing!), Highway Supercar Drift, Sky Glider, Lava Canyon Hoverboard, and slippery Glacier Ice Slide.
- **12 Playable Core Crew Bugs:** Beetles (Ladybug, Rhino Beetle, Jewel Scarab, Neon Firefly), Fire Ant, Bumble Bee, Monarch Butterfly, House Fly, Mosquito, Cockroach, Cricket, and Grasshopper.
- **5 Upgradeable Power-Ups:** Jetpack, Coin Magnet, Super Sneakers, 2× Multiplier, and Pogo Stick (up to Lv 5).
- **Crash Protection & Revives:** Hoverboard shield (`B`) and Revive Keys.
- **Quests, Missions & Daily Word Hunt:** 15 Daily Quests (24h refresh), 45 Weekly Quests (7d refresh), Multiplier Missions (up to 30×), Mystery Boxes, and Daily Word Hunt.
- **Live High Score Table & Dynamic Weather:** Real-time top-left leaderboard across 5 levels.

## Controls
- **← / →** or **A / D:** Switch lane (swipe left/right)
- **↑ / W / Space:** Jump (swipe up / tap)
- **↓ / S:** Slide / fast-drop (swipe down)
- **B:** Activate Hoverboard crash shield
- **P / Esc:** Pause · **M:** Mute · **Enter:** Quick restart

## Run Locally
```bash
npm install
npm run dev
```

*(If `npm run dev` fails on Windows because `C:\WINDOWS\system32\cmd.exe` is missing, run `node .\node_modules\vite\bin\vite.js` directly.)*
