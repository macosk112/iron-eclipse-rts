# IRON ECLIPSE: Shattered Front

A fast-paced, single-player **3D Asymmetric Real-Time Strategy (RTS)** game built directly from [DesignWishlist.md](DesignWishlist.md) and [Faction Art - Unit Design Pattern.md](Faction%20Art%20-%20Unit%20Design%20Pattern.md), featuring **3 distinct factions**, **10 built-in story campaign missions**, and a **Custom Skirmish mode** — powered by a zero-dependency WebGL 3D engine and procedural Web Audio synthesizer.

## Quick Start

- **Option A (Direct):** Open `index.html` directly in any modern browser (Chrome, Edge, Safari, Firefox).
- **Option B (Local Server):**
  ```bash
  python3 -m http.server 8765
  ```
  Then open `http://localhost:8765`.

---

## Faction Art & Unit Design Bible Implementation

| Design Pillar | Terran Vanguard | Hellborn Swarm | Aetherian Synod |
| :--- | :--- | :--- | :--- |
| **Palette & Materials** | Charcoal, gunmetal steel & drab olive with **Hazard Orange**, **Caution Yellow** & **Cyan/Amber LEDs** | Deep obsidian-purple, dried-blood crimson & charred bone with **Acidic Neon Green**, **Toxic Orange** & **Magenta** bioluminescence | Iridescent pearl white, celestial gold & twilight indigo with **Radiant Cerulean Blue** & **Shimmering Violet** |
| **Primary 3D Shapes** | Blocky squares, sloped armor, hydraulic struts & rear steam cylinders | Jagged off-axis bone spikes, asymmetrical rams & translucent pulsing fluid sacs | Floating octahedral diamonds, sweeping crescents & gyroscopic tilted rings |
| **Movement & Physics** | Heavy accel/decel inertia, tread marks, dust/sparks on sharp turns, snappy servo-overshoot turrets & roll-banking VTOL rotors | Low-slung sinuous skittering, tight water-like pack flow, glistening slime trails, dragged Creep-secreting abdomens & undulating Mantas | Frictionless zero-contact hover, concentric ground ripples, gyroscopic weapon alignment & zero-bank dime-turning Warp-Craft |
| **Weaponry & VFX** | Ballistic tracers, muzzle flashes, ejected brass shell casings, recoil shudder, steam vents & amber repair beams | Pressurized acid globules, barbed bio-spines, rending claws, spore clouds & bubbling Morphing Cocoons | Instant cerulean light beams, violet energy orbs, golden shield-tethers, aurora wakes & geometric Blink portals |
| **Damage & Audio** | Metallic sparks, rising diesel smoke; ballistic cracks, clanks & hydraulic hisses | Green/crimson ichor splashes, bone/chitin bursts; wet guttural chitters & acid spits | Flickering Hexagonal Forcefields, shattering light shards; harmonic fifth chimes & resonant hums |

---

## Core RTS Mechanics (`DesignWishlist.md`)

- **3D Camera Perspective:** Smooth 360° yaw rotation (`[` / `]` or `Alt + Drag`), dynamic scroll-wheel zoom, and instant camera snap-back (`Backspace` / `Home` or HUD `⌖ Snap`).
- **Garrison-Adaptive Modular Defenses:** *Modular Bunker / Symbiotic Spine-Pod / Prism Citadel* transforms its 3D turret & weapon by garrisoned unit (*Infantry* = Rotary Gatling, *Raider* = Slow Missile/Flak, *Caster* = Heal/Shield Aura + Emitter, *Worker* = +4 Armor & Auto-Repair).
- **Fast Raiders with Late-Game Scaling:** *Outrider Strike Rover* (`EMP Mag-Mines`), *Razorback Skitterer* (`Rending Claws -3 Armor`), and *Phase-Light Skimmer* (`Spatial Warp-Blink & Bastion Null-Disruptor`).
- **Active Map Control & Flexible Macro:** Neutral **Creep Camps** drop Alloy/Flux/Energy crates; capturable **Control Relays** grant passive income & vision; **75% Structure Salvage (`V`)** enables rapid mid-game tech transitions.
- **Grid Hotkeys & Smart Casters:** Positional 3×4 Grid (`Q W E R` / `A S D F` / `Z X C V`) + Global `Select [F5] / Build [F6] / Train [F7] / Tech [F8]` tabs (`Tab` cycles) + Top-Bar `F1–F3` + built-in **`[D] Keep Distance`** smart kiting AI on all Spellcasters.

---

## 10 Built-In Single-Player Campaigns

- **Act I — Ashes of Helios (Terran Vanguard):** `M01 Outpost Lazarus` • `M02 Convoy on Ash Highway` • `M03 Iron Hammer Protocol`
- **Act II — Hunger of the Rift (Hellborn Swarm):** `M04 Blight Rising` • `M05 Crimson Tide` • `M06 Skyfire Over New Eden`
- **Act III — Golden Convergence (Aetherian Synod):** `M07 Prism Awakening` • `M08 Phase Shift` (3-Faction Clash) • `M09 Twilight of the Archons`
- **Act IV — Reckoning (Grand Finale):** `M10 Omega Eclipse` (**Choose Your Faction** in a 3-way Starforge war!)
