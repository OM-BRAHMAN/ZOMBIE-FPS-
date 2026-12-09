# MOBILE INDIA — Complete Godot 4.7 Android Project (Zombie Survival + Online TDM)

**Developer:** OM GAMES (`MADE BY OM BRAHMAN`)  
**Engine Target:** Godot **4.7** (`config_version=5`, `Mobile` renderer, Anti-Blur `scaling_3d/scale=1.0`)  
**Package ID:** `com.omgames.mobileindia`

---

## Included Features (100% Feature Parity)
1. **3-Stage BGMI Boot Intro (`res://data/scenes/boot_intro.tscn`)**
   - Stage 1: `OM GAMES` studio splash
   - Stage 2: Virtual World Disclaimer
   - Stage 3: `MOBILE INDIA` loading screen (`bgmi_loading_splash.jpg`)
2. **Real-Life Style Login & Confirmed Callsign Gate (`res://data/scenes/login_gate.tscn`)**
   - Persists your operative callsign, rank tier, graphics preset, and sensitivity in `user://mobile_india_profile.cfg`.
   - Confirmed callsign syncs across both Offline Zombie Survival and Online Multiplayer TDM.
3. **3D Rotating Character Lobby (`res://data/scenes/lobby.tscn`)**
   - Drag-to-rotate 3D showcase (`3rd_person_model.glb` with Spec-Ops & Diesel Heavy armor styling) and 4 tactical outfits (`Urban Ops`, `Desert Ghost`, `Crimson Viper`, `Cyber Gold`).
   - Armory (Heroes, Weapons, Outfits), Mode Selector (`Zombie Survival`, `Online TDM`, `Combat Tutorial`), Online Rooms modal (Cloud WebSocket TDM + Direct LAN Host/Join), and 5-Tier Anti-Blur Graphics Modes (`LOW`, `NORMAL`, `MAX`, `ULTRA`, `ADVANCED`).
4. **TDM Warehouse Arena (`res://data/scenes/main.tscn` + `tdm_map.gltf`)**
   - Exact 41 ground-level tactical cover collision AABBs + perimeter walls + 9 explosive chain-reaction barrels (`barrel.tscn`).
5. **Complete First-Person Combat System (`res://data/scenes/character.tscn`)**
   - 3 Real glTF Firearms: **MK 23**, **Glock 17**, **Kriss Vector** (auto-fire, ADS zoom, recoil, real `.ogg` fire/reload/draw/empty SFX, and **Auto-Reload** at `0` mag).
   - **Slot 4 Animated Tactical Combat Knife**: 75 melee damage (`4`/`V` or touch button) — **auto-equips when all 3 firearms reach `0/0` ammo**.
   - **V40 Mini Frag Grenade**: Pulls into hand with live **5.0-second cook timer** (`G` or touch button), throws ballistic `RigidBody3D` projectile with bounce, flash, and splash damage to zombies, barrels, and online players.
   - **BGMI Medkit (`Q` / touch button)**: 3.0-second heal channel restoring HP to `100`.
6. **Interactive Hinglish Combat Tutorial + Endless Zombie Survival**
   - 5-step Hinglish tutorial with golden-ring Practice Zombie and `SKIP` button, automatically launching Wave 1 on completion.
   - Endless waves with **Monster_001.fbx Boss**, Walkers, Runners, 2× Headshots, and Ammo/Medkit/Grenade loot pickups.
7. **Real Online Multiplayer TDM (`NetManager` Autoload)**
   - **Cloud Mode (`WebSocketPeer`)**: Connects directly to the live `/ws/game` TDM server with floating Callsign nameplates, Red vs Blue scoreboard, and Animated Kill Feed.
   - **LAN / Wi-Fi Mode (`ENetMultiplayerPeer`)**: Host or Join local multiplayer rooms directly on Android Wi-Fi / Hotspot without internet.
8. **BGMI Mobile HUD & True Multi-Touch Android Controls**
   - Live 360° Compass, Animated Slide-In/Fade-Out Kill Feed, Live Tactical Minimap Radar, 5.0s Grenade Timer Bar, Pause/Settings menu, and per-finger Multi-Touch Joystick + Sprint Lock + Look Pad + Fire/ADS/Jump/Crouch/Reload/Grenade/Knife/Medkit buttons.

---

## How to Export Your Android APK in Godot 4.7
1. Extract this ZIP and open `project.godot` in **Godot 4.7**.
2. Go to **Editor → Manage Export Templates** and download/install the Godot 4.7 export templates (if not installed).
3. Go to **Project → Export** — the **Android** preset (`export_presets.cfg`) is already pre-configured with `com.omgames.mobileindia`, `arm64-v8a` + `armeabi-v7a`, `INTERNET`, and `ACCESS_NETWORK_STATE`.
4. Click **Export Project...** → choose `.apk` → install and play on your Android device!
