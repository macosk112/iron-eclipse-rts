// ============================================================================
// IRON ECLIPSE — 10 Built-In Single-Player Campaigns + Skirmish Generator
// ============================================================================

window.RTS_CAMPAIGNS = (() => {
  const MISSIONS = [
    // ========================================================================
    // ACT I — ASHES OF HELIOS (Play as Terran Vanguard)
    // ========================================================================
    {
      id: 1,
      code: 'M01',
      act: 'Act I: Ashes of Helios',
      title: 'Outpost Lazarus',
      playerFaction: 'vanguard',
      enemyFactions: ['hellborn'],
      biome: 'ash_wastes',
      layout: 'canyon_pass',
      commander: 'Marshal Elena Vance',
      briefing: 'Biological fissures have torn open outside Colony Lazarus. Re-ignite our Alloy & Flux economy, garrison Exo-Suit Troopers or Outrider Rovers inside Modular Bunkers at Lazarus Pass, clear nearby Scrap-Stalker Creep Camps for emergency crates, and incinerate the forward Overmind Hive-Maw.',
      featuredMechanics: [
        'Modular Bunkers (servo turret retools by garrisoned unit!)',
        'SCV Exo-Rig Hydraulic Overdrive [Q] & Orbital Calldowns [F1-F3]',
        'Neutral Creep Camps drop Alloy/Flux crates + Orbital Energy'
      ],
      startResources: { alloy: 420, flux: 120, energy: 45 },
      aiProfile: { aggression: 0.72, waveInterval: 62, maxTier: 1, harass: false },
      objectives: [
        { id: 'garrison_bunker', text: 'Bonus: Garrison any unit inside a Modular Bunker', bonus: true },
        { id: 'destroy_hq', text: 'Destroy the Hellborn Overmind Hive-Maw in the northeast', primary: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Marshal Vance', text: 'Commander, Hellborn Spine-Swarmers are probing the pass! Put Exo-Rigs on Alloy & a Thermal Flux Rig, and man that Modular Bunker!' },
        { time: 48, speaker: 'Tactical AI', text: 'Tip: Garrisoning Infantry mounts a Rotary Gatling; garrisoning an Outrider Rover switches the Bunker to a Concussive Slow Missile Pod!' },
        { time: 105, speaker: 'Marshal Vance', text: 'Hammer Thermal Strike online [F3]. Clear the neutral Creep Camp in the west basin for bonus crates, then push their Hive-Maw!' }
      ]
    },

    {
      id: 2,
      code: 'M02',
      act: 'Act I: Ashes of Helios',
      title: 'Convoy on Ash Highway',
      playerFaction: 'vanguard',
      enemyFactions: ['hellborn'],
      biome: 'ash_wastes',
      layout: 'twin_highways',
      commander: 'Marshal Elena Vance',
      briefing: 'Hellborn brood-trains are funneling volatile Flux down the scorched Ash Highway while contesting our Signal Relays. Deploy treaded Outrider Strike Rovers, research EMP Mag-Mines so they scale against heavy broods, seize 2 Control Relays, and raze the Brood Stronghold.',
      featuredMechanics: [
        'Outrider Strike Rovers + EMP Mag-Mines mid-game upgrade',
        'Capturable Control Relays grant passive income & vision',
        'Intercept periodic Hellborn Harvest Convoys for huge bounties'
      ],
      startResources: { alloy: 440, flux: 150, energy: 40 },
      aiProfile: { aggression: 0.88, waveInterval: 54, maxTier: 2, harass: true },
      specialEvent: 'convoys',
      objectives: [
        { id: 'capture_relays', text: 'Hold at least 2 Map Control Relays simultaneously', primary: true },
        { id: 'destroy_hq', text: 'Eliminate all Hellborn command structures', primary: true },
        { id: 'raider_upg', text: 'Bonus: Research EMP Mag-Mines & High-Torque Treads', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Marshal Vance', text: 'The Ash Highway is wide open. Roll Outrider Strike Rovers to outflank the Swarm and claim the central Control Relays!' },
        { time: 55, speaker: 'Outrider Kael', text: 'Hellborn Harvest Convoy spotted crossing the mid-highway! Intercept it for +180 Alloy & +90 Flux!' }
      ]
    },

    {
      id: 3,
      code: 'M03',
      act: 'Act I: Ashes of Helios',
      title: 'Iron Hammer Protocol',
      playerFaction: 'vanguard',
      enemyFactions: ['hellborn'],
      biome: 'volcanic_rift',
      layout: 'caldera_fortress',
      commander: 'Marshal Elena Vance',
      briefing: 'Overlord Malakor commands a fortified volcanic plateau defended by Venom Bio-Mantas and Acid-Ram Behemoths. Branch into steam-venting Titan Siege Walkers, banking Valkyrie VTOL Gunships, and Field-Engineer Rovers (with amber repair rigs & Smart "Keep Distance" kiting), salvage obsolete structures, and crush Malakor\'s Hive.',
      featuredMechanics: [
        'Branching Tier-2 Tech (Heavy Armor Foundry vs. VTOL Airfield)',
        '75% Structure Salvage [V] for rapid mid-game tech pivots',
        'Field-Engineer Rovers with Amber Repair Beams & Keep Distance [D]'
      ],
      startResources: { alloy: 480, flux: 190, energy: 50 },
      aiProfile: { aggression: 1.0, waveInterval: 48, maxTier: 2, harass: true },
      specialEvent: 'meteor_tremors',
      objectives: [
        { id: 'destroy_hq', text: 'Shatter Overlord Malakor\'s Overmind Hive-Maw', primary: true },
        { id: 'field_tier2', text: 'Bonus: Deploy a Field-Engineer Rover or Titan Walker', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Marshal Vance', text: 'Malakor holds the high plateau! Use Salvage [V] on early bunkers once you push out, and keep Field-Engineer Rovers on "Keep Distance" [D] behind your Walkers.' },
        { time: 75, speaker: 'Seismic Sensor', text: 'Warning: Volcanic Rift eruption! Watch for crimson AoE telegraph rings and micro your squads clear!' }
      ]
    },

    // ========================================================================
    // ACT II — HUNGER OF THE RIFT (Play as Hellborn Swarm)
    // ========================================================================
    {
      id: 4,
      code: 'M04',
      act: 'Act II: Hunger of the Rift',
      title: 'Blight Rising',
      playerFaction: 'hellborn',
      enemyFactions: ['vanguard'],
      biome: 'volcanic_rift',
      layout: 'tarsis_basin',
      commander: 'Brood-Herald Xylar',
      briefing: 'Now command the Hellborn Swarm! Awaken the subterranean brood in Tarsis Basin. Spread viscous bioluminescent Creep using Biomass Cyst-Spires and Creep Cyst calldowns (+28% smooth Swarm glide speed & rapid regeneration on Creep!), hunt Rogue Automaton camps, and consume the Vanguard garrison.',
      featuredMechanics: [
        'Viscous Living Creep network (+28% glide speed & regen)',
        'Bubbling Morphing Cocoons & Chitin Thrall Metabolic Spasm [Q]',
        'Creep Cyst Eruption [F1] & Adrenal Mutation Surge [F2]'
      ],
      startResources: { alloy: 420, flux: 130, energy: 45 },
      aiProfile: { aggression: 0.82, waveInterval: 56, maxTier: 1, harass: true },
      objectives: [
        { id: 'spread_spires', text: 'Bonus: Morph at least 3 Biomass Cyst-Spires to spread Creep', bonus: true },
        { id: 'destroy_hq', text: 'Overrun the Vanguard Command Bastion', primary: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Herald Xylar', text: 'Feed the biomass! Brood-Pits and Mutation Caverns must be morphed on viscous Creep secreted by our Hive-Maw or Cyst-Spires!' },
        { time: 60, speaker: 'Herald Xylar', text: 'Use [F1] Creep Cyst Eruption forward so our Spine-Swarmers glide across living slime straight into human gunlines!' }
      ]
    },

    {
      id: 5,
      code: 'M05',
      act: 'Act II: Hunger of the Rift',
      title: 'Crimson Tide',
      playerFaction: 'hellborn',
      enemyFactions: ['vanguard'],
      biome: 'ash_wastes',
      layout: 'iron_bridges',
      commander: 'Brood-Herald Xylar',
      briefing: 'Vanguard artillery and garrisoned Modular Bunkers have locked down the twin Iron Bridges. Evolve multi-limbed Razorback Skitterers with Rending Claws (-3 armor shred!), starve enemy expansions, and hurl asymmetrical Acid-Ram Behemoths through their shattered line.',
      featuredMechanics: [
        'Razorback Skitterers + Rending Claws (-3 Armor corrosive shred!)',
        'Water-like overlapping Swarmer pack flow & slime trails',
        'Acid-Ram Behemoth telegraphed dorsal acid-sac splash'
      ],
      startResources: { alloy: 460, flux: 175, energy: 45 },
      aiProfile: { aggression: 0.96, waveInterval: 50, maxTier: 2, harass: true },
      enemyFortified: true,
      objectives: [
        { id: 'destroy_hq', text: 'Break the Vanguard Bridgehead & destroy their Command Bastion', primary: true },
        { id: 'clear_camps', text: 'Bonus: Clear 2 Neutral Creep Camps for Biomass crates', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Herald Xylar', text: 'Humans hide behind steel bunkers and Titan Walkers. Evolve Rending Claws so Razorback Skitterers dissolve their sloped armor!' },
        { time: 80, speaker: 'Vanguard Broadcast', text: 'All batteries, hold the central bridges! Do not let those Skitterers reach our eastern Flux rigs!' }
      ]
    },

    {
      id: 6,
      code: 'M06',
      act: 'Act II: Hunger of the Rift',
      title: 'Skyfire Over New Eden',
      playerFaction: 'hellborn',
      enemyFactions: ['aetherian'],
      biome: 'crystal_basin',
      layout: 'mesa_uplinks',
      commander: 'Brood-Herald Xylar',
      briefing: 'Celestial Aetherian Warp-Craft have descended upon Crystal Gorge to power orbital purifiers. Breed undulating Venom Bio-Mantas to cross the chasm cliffs, deploy bloated Blight Creep-Weavers secreting Creep & launching corrosive bio-spores, and tear down the Celestial Nexus.',
      featuredMechanics: [
        'Undulating Venom Bio-Mantas trailing venom mist across cliffs',
        'Blight Creep-Weavers passively secreting Creep + Spore Clouds [Q/W]',
        'Countering Aetherian flickering Hex-Shields'
      ],
      startResources: { alloy: 480, flux: 200, energy: 50 },
      aiProfile: { aggression: 1.05, waveInterval: 46, maxTier: 2, harass: true, preferAir: true },
      objectives: [
        { id: 'destroy_hq', text: 'Destroy the Aetherian Celestial Nexus on the high mesa', primary: true },
        { id: 'hatch_air', text: 'Bonus: Breed at least 3 Venom Bio-Mantas or Blight Weavers', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Herald Xylar', text: 'The pearl-and-gold Synod hovers behind crystal cliffs! Breed Venom Bio-Mantas at the Venom Spire-Roost to glide across the gorge!' },
        { time: 70, speaker: 'Archon Vael', text: 'Unclean swarm! Our Crescent Warp-Craft will purge you from the skies!' }
      ]
    },

    // ========================================================================
    // ACT III — GOLDEN CONVERGENCE (Play as Aetherian Synod)
    // ========================================================================
    {
      id: 7,
      code: 'M07',
      act: 'Act III: Golden Convergence',
      title: 'Prism Awakening',
      playerFaction: 'aetherian',
      enemyFactions: ['vanguard'],
      biome: 'crystal_basin',
      layout: 'sacred_lattice',
      commander: 'Executor Seraphis',
      briefing: 'Assume command of the Aetherian Synod! Human scavengers are strip-mining the Sacred Lattice. Project Resonance Pylon matrices so frictionless Acolyte Conduits open autonomous Warp-Ins without pausing harvest, accelerate production with Chrono Resonance, capture 2 Astral Relays, and expel the Vanguard.',
      featuredMechanics: [
        'Frictionless hovering units & gyroscopic orbiting weapons!',
        'Instant Autonomous Warp-In inside Resonance Pylon matrices',
        'Chrono Resonance [F1] (+100% production speed) & Hex-Shields'
      ],
      startResources: { alloy: 440, flux: 150, energy: 50 },
      aiProfile: { aggression: 0.88, waveInterval: 54, maxTier: 2, harass: true },
      objectives: [
        { id: 'capture_relays', text: 'Synchronize at least 2 Astral Control Relays', primary: true },
        { id: 'destroy_hq', text: 'Purge the Vanguard Command Bastion', primary: true },
        { id: 'chrono_use', text: 'Bonus: Cast Chrono Resonance [F1] on any Synod structure', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Executor Seraphis', text: 'En Taro Solaris! Warp in Resonance Pylons first—our Gateways materialize autonomously within their cerulean-gold matrix while Acolytes keep siphoning!' },
        { time: 65, speaker: 'Executor Seraphis', text: 'Damaged Ascended Vanguards regenerate Hex-Shields once clear of fire. Glide back low-shield warriors and re-engage!' }
      ]
    },

    {
      id: 8,
      code: 'M08',
      act: 'Act III: Golden Convergence',
      title: 'Phase Shift',
      playerFaction: 'aetherian',
      enemyFactions: ['vanguard', 'hellborn'],
      biome: 'ash_wastes',
      layout: 'crossroads_three',
      commander: 'Executor Seraphis',
      briefing: 'Three-way battleground! A Vanguard Armor Foundry to the northwest and a Hellborn Brood-Pit to the northeast both vie for the central Crossroads. Upgrade crescent Phase-Light Skimmers with Spatial Blink & Null-Harmonics (steps through light portals & disables Bastions!), trade on both fronts, and defeat both rival HQs.',
      featuredMechanics: [
        'All 3 Asymmetric Factions & Art Silhouettes clashing simultaneously!',
        'Phase-Light Skimmer Spatial Warp-Blink & Bastion Null-Disruptor [Q]',
        'Two-front map vision & expansion control'
      ],
      startResources: { alloy: 500, flux: 210, energy: 55 },
      aiProfile: { aggression: 1.05, waveInterval: 52, maxTier: 2, harass: true },
      objectives: [
        { id: 'destroy_hq', text: 'Defeat BOTH the Vanguard Bastion and Hellborn Hive-Maw', primary: true },
        { id: 'blink_upg', text: 'Bonus: Research Spatial Blink & Null-Harmonics', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Executor Seraphis', text: 'Terran steel to the west, Hellborn chitin to the east—and they will clash with each other as well as us! Strike whichever rival overextends!' },
        { time: 68, speaker: 'Phase-Captain Orin', text: 'With Spatial Blink researched, our Skimmers dissolve into streaks of light right past choke walls and shut down Modular Bunkers!' }
      ]
    },

    {
      id: 9,
      code: 'M09',
      act: 'Act III: Golden Convergence',
      title: 'Twilight of the Archons',
      playerFaction: 'aetherian',
      enemyFactions: ['hellborn'],
      biome: 'omega_starforge',
      layout: 'rift_conduits',
      commander: 'Executor Seraphis',
      briefing: 'Deep inside the Shattered Approach, mutated Hellborn broods guard the Starforge threshold while unstable Rift Anomalies discharge across the map. Command monolithic Solaris Wardens (with layered rotating rings & Hex-Auras) alongside crystal-haloed High Astral Conduits, and obliterate the Twin Hive-Maws.',
      featuredMechanics: [
        'High Astral Conduit Warp-Storm [Q], Shield-Tethers [W] & Keep Distance [D]',
        'Solaris Warden gyroscopic ring convergence & Hexagonal Aura-Shields',
        'Thrusterless Crescent Warp-Craft trailing aurora wake ribbons'
      ],
      startResources: { alloy: 540, flux: 250, energy: 65 },
      aiProfile: { aggression: 1.18, waveInterval: 44, maxTier: 2, harass: true },
      specialEvent: 'rift_anomalies',
      enemyTwinBases: true,
      objectives: [
        { id: 'destroy_hq', text: 'Purify all Hellborn Hive-Maws guarding the Gate', primary: true },
        { id: 'storm_cast', text: 'Bonus: Open a Geometric Warp-Storm with a High Conduit', bonus: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Executor Seraphis', text: 'High Conduits and Solaris Wardens await your command. Keep Conduits on "Keep Distance" [D] to tether shields and open Warp-Storms!' },
        { time: 72, speaker: 'Astral Sensor', text: 'Rift Anomaly surging in the central corridor—watch the cerulean ground telegraphs!' }
      ]
    },

    // ========================================================================
    // ACT IV — RECKONING (Mission 10 Grand Finale: Choose Your Faction!)
    // ========================================================================
    {
      id: 10,
      code: 'M10',
      act: 'Act IV: Reckoning (Finale)',
      title: 'Omega Eclipse',
      playerFaction: 'vanguard', // Player can freely pick Vanguard, Hellborn, or Aetherian in Briefing!
      allowFactionChoice: true,
      enemyFactions: ['hellborn', 'aetherian'],
      biome: 'omega_starforge',
      layout: 'omega_ring',
      commander: 'Supreme Commander',
      briefing: 'GRAND FINALE: All three civilizations converge upon the Omega Starforge! Choose which faction to lead into the final reckoning against entrenched strongholds of the OTHER TWO factions. Seize the Starforge Relays to supercharge your Top-Bar Calldowns, transition cleanly across your tech tree, and conquer the sector!',
      featuredMechanics: [
        'Commander\'s Choice: Lead Vanguard, Hellborn, OR Aetherian in the Finale!',
        'Central Omega Starforge Relays double Commander Energy regen',
        'Full Asymmetric Tech Trees, Raiders, Flyers, Mechs & Casters'
      ],
      startResources: { alloy: 580, flux: 260, energy: 70 },
      aiProfile: { aggression: 1.25, waveInterval: 42, maxTier: 2, harass: true },
      specialEvent: 'starforge_pulses',
      objectives: [
        { id: 'capture_relays', text: 'Control at least 2 Omega Starforge Relays at any point', bonus: true },
        { id: 'destroy_hq', text: 'Conquer all rival Faction Strongholds on the Omega Ring', primary: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Starforge Core', text: 'OMEGA ECLIPSE PROTOCOL ENGAGED. Three armies detected on the Starforge Ring. Only one dominion will endure.' },
        { time: 60, speaker: 'Tactical Advisor', text: 'Both rival factions are clashing over the central Starforge Relays—use raiders to harass their mineral lines while building your decisive tech composition!' }
      ]
    }
  ];

  // Build custom skirmish mission config dynamically
  function createSkirmishConfig(opts = {}) {
    const playerFaction = opts.playerFaction || 'vanguard';
    const enemyCount = opts.enemyCount || 1;
    const allFactions = ['vanguard', 'hellborn', 'aetherian'];
    let enemies = [];
    if (opts.enemyFaction && opts.enemyFaction !== 'auto') {
      enemies.push(opts.enemyFaction);
      if (enemyCount > 1) {
        const other = allFactions.find(f => f !== playerFaction && f !== opts.enemyFaction) || 'hellborn';
        enemies.push(other);
      }
    } else {
      enemies = allFactions.filter(f => f !== playerFaction).slice(0, enemyCount);
    }

    const diffMap = {
      recruit: { aggression: 0.72, waveInterval: 62, maxTier: 2, harass: false },
      veteran: { aggression: 1.0, waveInterval: 48, maxTier: 2, harass: true },
      commander: { aggression: 1.32, waveInterval: 38, maxTier: 2, harass: true }
    };

    return {
      id: 0,
      code: 'SKIRMISH',
      act: 'Custom Skirmish Battle',
      title: opts.mapTitle || 'Contested Crucible',
      playerFaction,
      enemyFactions: enemies,
      biome: opts.biome || 'ash_wastes',
      layout: enemies.length > 1 ? 'omega_ring' : 'twin_highways',
      commander: 'Skirmish Tactical Link',
      briefing: 'Custom Skirmish engagement. Expand aggressively, clear Creep Camps, hold Control Relays, and destroy all opposing headquarters.',
      featuredMechanics: ['Full Tech Tree Unlocked', 'Active Map Relays & Creep Camps'],
      startResources: opts.highResources
        ? { alloy: 800, flux: 400, energy: 65 }
        : { alloy: 450, flux: 150, energy: 45 },
      aiProfile: diffMap[opts.difficulty || 'veteran'] || diffMap.veteran,
      objectives: [
        { id: 'destroy_hq', text: 'Destroy all enemy Headquarters structures', primary: true }
      ],
      dialogues: [
        { time: 2, speaker: 'Tactical Link', text: 'Skirmish initialized. Good hunting, Commander!' }
      ]
    };
  }

  // Generate 3D Heightmap, Cliffs, Ramps, Bases, Resources, Relays & Creep Camps for any layout!
  function buildMapData(mission) {
    const size = 112;
    const gridN = 64;
    const cellSize = size / gridN;
    const heights = new Float32Array((gridN + 1) * (gridN + 1));
    const tileTypes = new Uint8Array((gridN + 1) * (gridN + 1)); // 0=normal, 2=cliff, 3=hazard, 4=road/ramp

    const idx = (gx, gz) => gz * (gridN + 1) + gx;

    const paintPlateau = (cx, cz, rad, h, rampAngle = null) => {
      for (let gz = 0; gz <= gridN; gz++) {
        for (let gx = 0; gx <= gridN; gx++) {
          const wx = gx * cellSize, wz = gz * cellSize;
          const dx = wx - cx, dz = wz - cz;
          const d = Math.hypot(dx, dz);
          if (d <= rad - 2.4) {
            heights[idx(gx, gz)] = h;
            tileTypes[idx(gx, gz)] = 0;
          } else if (d <= rad + 2.4) {
            const ang = Math.atan2(dz, dx);
            let isRamp = false;
            if (rampAngle !== null) {
              const diff = Math.abs(window.RTS_MATH.angleDiff(ang, rampAngle));
              if (diff < 0.52) isRamp = true;
            }
            const t = 1.0 - (d - (rad - 2.4)) / 4.8;
            if (isRamp) {
              heights[idx(gx, gz)] = h * window.RTS_MATH.clamp(t, 0, 1);
              tileTypes[idx(gx, gz)] = 4; // Walkable ramp!
            } else {
              heights[idx(gx, gz)] = t > 0.5 ? h : 0;
              tileTypes[idx(gx, gz)] = 2; // Impassable cliff face!
            }
          }
        }
      }
    };

    const paintHazardCircle = (cx, cz, rad) => {
      for (let gz = 0; gz <= gridN; gz++) {
        for (let gx = 0; gx <= gridN; gx++) {
          const wx = gx * cellSize, wz = gz * cellSize;
          const d = Math.hypot(wx - cx, wz - cz);
          if (d <= rad) {
            heights[idx(gx, gz)] = -0.55;
            tileTypes[idx(gx, gz)] = 3; // Lava / Void hazard (impassable to ground, flyable by Air!)
          } else if (d <= rad + 1.8 && tileTypes[idx(gx, gz)] !== 4) {
            tileTypes[idx(gx, gz)] = 2;
          }
        }
      }
    };

    const paintRoad = (x1, z1, x2, z2, halfW = 3.6) => {
      const dx = x2 - x1, dz = z2 - z1;
      const lenSq = dx * dx + dz * dz || 1;
      for (let gz = 0; gz <= gridN; gz++) {
        for (let gx = 0; gx <= gridN; gx++) {
          const wx = gx * cellSize, wz = gz * cellSize;
          const t = Math.max(0, Math.min(1, ((wx - x1) * dx + (wz - z1) * dz) / lenSq));
          const px = x1 + t * dx, pz = z1 + t * dz;
          if (Math.hypot(wx - px, wz - pz) <= halfW) {
            heights[idx(gx, gz)] = Math.max(0, heights[idx(gx, gz)]);
            tileTypes[idx(gx, gz)] = 4;
          }
        }
      }
    };

    // Base spawn & layout geometry by mission.layout
    const layout = mission.layout || 'twin_highways';
    const playerStart = { x: 20, z: 92 };
    let enemyStarts = [{ x: 92, z: 20 }];
    let expansions = [
      { x: 24, z: 46 },
      { x: 88, z: 66 }
    ];
    let relays = [
      { x: 56, z: 56 },
      { x: 38, z: 72 },
      { x: 74, z: 40 }
    ];
    let camps = [
      { x: 24, z: 64, tier: 1 },
      { x: 64, z: 86, tier: 1 },
      { x: 48, z: 28, tier: 2 }
    ];

    // Raised base plateaus + layout-specific tactical terrain!
    if (layout === 'canyon_pass') {
      paintPlateau(20, 92, 16, 1.4, -0.78);
      paintPlateau(92, 20, 16, 1.4, 2.35);
      paintHazardCircle(42, 42, 7.5);
      paintHazardCircle(70, 70, 7.5);
      paintRoad(20, 92, 92, 20, 4.5);
      relays = [{ x: 56, z: 56 }];
      camps = [{ x: 22, z: 56, tier: 1 }, { x: 60, z: 88, tier: 1 }];
    } else if (layout === 'twin_highways') {
      paintPlateau(20, 92, 15, 1.5, -0.6);
      paintPlateau(92, 20, 15, 1.5, 2.5);
      paintHazardCircle(56, 56, 6.2);
      paintRoad(20, 88, 86, 86, 3.8);
      paintRoad(86, 86, 92, 20, 3.8);
      paintRoad(20, 92, 26, 26, 3.8);
      paintRoad(26, 26, 92, 20, 3.8);
      relays = [{ x: 32, z: 32 }, { x: 80, z: 80 }, { x: 56, z: 72 }];
    } else if (layout === 'caldera_fortress') {
      paintPlateau(20, 92, 15, 1.3, -0.8);
      paintPlateau(88, 24, 21, 2.5, 2.35); // High fortress plateau!
      paintHazardCircle(52, 46, 8.0);
      paintHazardCircle(36, 32, 6.0);
      paintRoad(20, 92, 68, 44, 4.2);
      relays = [{ x: 42, z: 68 }, { x: 74, z: 64 }];
      camps = [{ x: 22, z: 54, tier: 1 }, { x: 62, z: 88, tier: 2 }];
    } else if (layout === 'iron_bridges') {
      // River chasm across middle with two fortified bridges!
      for (let i = 0; i < 9; i++) {
        const pos = 12 + i * 11;
        paintHazardCircle(pos, pos, 5.5);
      }
      paintRoad(36, 64, 64, 36, 5.2); // Bridge 1
      paintRoad(62, 86, 86, 62, 5.2); // Bridge 2
      paintRoad(16, 40, 40, 16, 4.8); // Flanking Bridge 3!
      relays = [{ x: 50, z: 50 }, { x: 74, z: 74 }, { x: 28, z: 28 }];
    } else if (layout === 'mesa_uplinks') {
      paintPlateau(20, 92, 15, 1.6, -0.78);
      paintPlateau(90, 22, 19, 2.6, 2.45);
      paintHazardCircle(56, 56, 9.5); // Wide central crystal abyss (Doomwing Drakes fly right over!)
      paintRoad(20, 92, 28, 32, 4.0);
      paintRoad(28, 32, 90, 22, 4.0);
      paintRoad(20, 92, 84, 82, 4.0);
      paintRoad(84, 82, 90, 22, 4.0);
    } else if (layout === 'crossroads_three' || layout === 'omega_ring') {
      // 3-Faction Triangle Arena!
      playerStart.x = 56; playerStart.z = 95;
      enemyStarts = [
        { x: 20, z: 22 },
        { x: 92, z: 22 }
      ];
      expansions = [
        { x: 22, z: 74 },
        { x: 90, z: 74 },
        { x: 56, z: 18 }
      ];
      paintPlateau(56, 95, 14, 1.4, -Math.PI / 2);
      paintPlateau(20, 22, 14, 1.4, 0.75);
      paintPlateau(92, 22, 14, 1.4, 2.38);
      paintRoad(56, 95, 56, 56, 4.2);
      paintRoad(20, 22, 56, 56, 4.2);
      paintRoad(92, 22, 56, 56, 4.2);
      paintRoad(20, 22, 92, 22, 3.6);
      if (layout === 'omega_ring') {
        paintHazardCircle(38, 62, 5.2);
        paintHazardCircle(74, 62, 5.2);
      }
      relays = [
        { x: 56, z: 56 },
        { x: 34, z: 52 },
        { x: 78, z: 52 }
      ];
      camps = [
        { x: 24, z: 82, tier: 1 },
        { x: 88, z: 82, tier: 1 },
        { x: 56, z: 36, tier: 2 }
      ];
    } else if (layout === 'rift_conduits') {
      playerStart.x = 20; playerStart.z = 92;
      enemyStarts = mission.enemyTwinBases
        ? [{ x: 90, z: 22 }, { x: 88, z: 62 }]
        : [{ x: 90, z: 22 }];
      paintPlateau(20, 92, 15, 1.5, -0.78);
      paintPlateau(90, 22, 16, 2.2, 2.35);
      paintHazardCircle(48, 52, 6.5);
      paintRoad(20, 92, 90, 22, 4.5);
      paintRoad(20, 92, 88, 62, 4.0);
    } else {
      // tarsis_basin / sacred_lattice
      paintPlateau(20, 92, 15, 1.2, -0.78);
      paintPlateau(92, 20, 15, 1.2, 2.35);
      paintHazardCircle(38, 42, 5.8);
      paintHazardCircle(74, 70, 5.8);
      paintRoad(20, 92, 92, 20, 4.2);
    }

    // Ensure enemyStarts matches mission.enemyFactions count
    if (mission.enemyFactions.length === 1 && enemyStarts.length > 1 && !mission.enemyTwinBases) {
      enemyStarts = [enemyStarts[0]];
    } else if (mission.enemyFactions.length === 2 && enemyStarts.length < 2) {
      enemyStarts = [{ x: 22, z: 22 }, { x: 92, z: 22 }];
    }

    const getGridHeight = (gx, gz) => {
      const cx = Math.max(0, Math.min(gridN, gx));
      const cz = Math.max(0, Math.min(gridN, gz));
      return heights[idx(cx, cz)];
    };

    const getTileType = (gx, gz) => {
      const cx = Math.max(0, Math.min(gridN, gx));
      const cz = Math.max(0, Math.min(gridN, gz));
      return tileTypes[idx(cx, cz)];
    };

    const getHeight = (wx, wz) => {
      const fx = Math.max(0, Math.min(gridN - 0.001, wx / cellSize));
      const fz = Math.max(0, Math.min(gridN - 0.001, wz / cellSize));
      const x0 = Math.floor(fx), z0 = Math.floor(fz);
      const tx = fx - x0, tz = fz - z0;
      const h00 = getGridHeight(x0, z0);
      const h10 = getGridHeight(x0 + 1, z0);
      const h01 = getGridHeight(x0, z0 + 1);
      const h11 = getGridHeight(x0 + 1, z0 + 1);
      const hx0 = h00 + (h10 - h00) * tx;
      const hx1 = h01 + (h11 - h01) * tx;
      return hx0 + (hx1 - hx0) * tz;
    };

    const isWalkableGround = (wx, wz) => {
      if (wx < 2.5 || wz < 2.5 || wx > size - 2.5 || wz > size - 2.5) return false;
      const gx = Math.round(wx / cellSize);
      const gz = Math.round(wz / cellSize);
      const tt = getTileType(gx, gz);
      return tt !== 2 && tt !== 3;
    };

    return {
      size,
      gridN,
      cellSize,
      biome: mission.biome || 'ash_wastes',
      heights,
      tileTypes,
      getGridHeight,
      getTileType,
      getHeight,
      isWalkableGround,
      playerStart,
      enemyStarts,
      expansions,
      relays,
      camps
    };
  }

  return {
    MISSIONS,
    createSkirmishConfig,
    buildMapData
  };
})();
