// ============================================================================
// IRON ECLIPSE: SHATTERED FRONT — Core Asymmetric Factions, Art Bible & Tech Config
// Aligned with DesignWishlist.md + Faction Art - Unit Design Pattern.md
// ============================================================================

window.RTS_CONFIG = (() => {
  const GRID_KEYS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];

  const FACTIONS = {
    vanguard: {
      id: 'vanguard',
      name: 'Terran Vanguard',
      subtitle: 'Industrial Resilience & Heavy Hardware',
      motto: 'Carbon steel, hydraulic thunder, human grit.',
      // Art Bible Palette: Charcoal/Steel/Drab Olive + Hazard Orange, Caution Yellow & Cyan/Amber LEDs
      color: '#f97316',                  // Hazard Orange UI/Team highlight
      colorHex: [0.98, 0.46, 0.10],      // High-visibility Hazard Orange
      accentHex: [0.98, 0.80, 0.12],     // Caution Yellow
      ledHex: [0.18, 0.88, 1.0],         // Crisp Cyan LED visor/sensor light
      amberLedHex: [1.0, 0.68, 0.14],    // Amber repair/warning LED
      metalHex: [0.27, 0.30, 0.33],      // Brushed & scratched gunmetal/industrial steel
      oliveHex: [0.28, 0.32, 0.23],      // Drab olive composite armor
      darkHex: [0.14, 0.15, 0.17],       // Matte carbon-fiber / gunmetal black
      rustHex: [0.46, 0.25, 0.17],       // Rusted iron accents
      uiBg: 'rgba(24, 26, 30, 0.93)',
      buildStyle: 'direct',
      energyName: 'Orbital Telemetry',
      energyColor: '#f97316',
      mechanicSummary: 'Heavy-inertia ballistic hardware, servo turrets, Multi-Rig Overdrive construction, 75% fast Salvage, Modular Bunkers, and Orbital Calldowns.',
      topBar: [
        {
          id: 'scanner_sweep',
          key: 'F1',
          name: 'Radar Telemetry Sweep',
          cost: 35,
          cooldown: 18,
          radius: 13,
          targetGround: true,
          desc: 'Deploys rotating radar telemetry revealing Fog of War for 14s and marking foes (+20% damage taken).'
        },
        {
          id: 'drop_pods',
          key: 'F2',
          name: 'Armored Drop-Pod',
          cost: 60,
          cooldown: 32,
          radius: 4.5,
          targetGround: true,
          desc: 'Slams a steel orbital drop-pod onto visible ground, kicking up shock-dust, stunning foes, and deploying 2 Exo-Troopers.'
        },
        {
          id: 'hammer_beam',
          key: 'F3',
          name: 'Hammer Thermal Strike',
          cost: 85,
          cooldown: 45,
          radius: 6.2,
          targetGround: true,
          desc: '2.2s telegraphed orbital kinetic-thermal strike dealing 260 heavy AoE damage.'
        }
      ]
    },

    hellborn: {
      id: 'hellborn',
      name: 'Hellborn Swarm',
      subtitle: 'Biological Horror & Adaptive Mutation',
      motto: 'Where the viscous creep spreads, all flesh is consumed.',
      // Art Bible Palette: Deep Obsidian Purple, Dried-Blood Crimson, Charred Bone + Acidic Neon Green / Toxic Orange / Magenta
      color: '#84cc16',                  // Acidic Neon Green UI/Bioluminescent highlight
      colorHex: [0.46, 0.96, 0.16],      // Glowing Acidic Neon Green bioluminescence
      accentHex: [1.0, 0.45, 0.08],      // Toxic Orange
      magentaHex: [0.92, 0.18, 0.72],    // Pulsing Magenta bioluminescence
      metalHex: [0.20, 0.11, 0.25],      // Deep Obsidian Purple chitin
      crimsonHex: [0.50, 0.10, 0.14],    // Dried-Blood Crimson sinew
      boneHex: [0.64, 0.58, 0.48],       // Protruding Charred Bone spikes
      uiBg: 'rgba(28, 12, 32, 0.93)',
      buildStyle: 'creep',
      energyName: 'Bio-Essence',
      energyColor: '#84cc16',
      mechanicSummary: 'Viscous living Creep (+28% smooth glide speed & rapid regen), bubbling Morph Cocoons, Acid/Bio-Spine mutations, and Slime-secreting Specialists.',
      topBar: [
        {
          id: 'cinder_eruption',
          key: 'F1',
          name: 'Creep Cyst Eruption',
          cost: 30,
          cooldown: 16,
          radius: 10,
          targetGround: true,
          desc: 'Ruptures visible terrain with a pulsing Creep Spine-Pod that secretes viscous Creep and hurls bio-spines for 35s.'
        },
        {
          id: 'frenzy_roar',
          key: 'F2',
          name: 'Adrenal Mutation Surge',
          cost: 55,
          cooldown: 28,
          radius: 9,
          targetGround: true,
          desc: 'Swells bioluminescent glands in target zone: +35% attack rate and +30% skitter speed for 11s.'
        },
        {
          id: 'hellfire_meteor',
          key: 'F3',
          name: 'Acid-Spore Cataclysm',
          cost: 85,
          cooldown: 44,
          radius: 6.8,
          targetGround: true,
          desc: '2.4s telegraphed orbital bio-meteor bursting for 280 AoE damage and leaving bubbling corrosive ichor.'
        }
      ]
    },

    aetherian: {
      id: 'aetherian',
      name: 'Aetherian Synod',
      subtitle: 'Ascended Nobility & Radiant Gravity-Tech',
      motto: 'Frictionless grace. Unbroken celestial light.',
      // Art Bible Palette: Pearl White, Brushed Celestial Gold, Sleek Silver + Twilight Indigo + Radiant Cerulean & Shimmering Violet
      color: '#38bdf8',                  // Radiant Cerulean Blue highlight
      colorHex: [0.14, 0.74, 1.0],       // Radiant Cerulean Blue hard-light
      accentHex: [0.90, 0.74, 0.32],     // Brushed Celestial Gold trim
      violetHex: [0.68, 0.36, 0.98],     // Shimmering Violet prismatic energy
      metalHex: [0.91, 0.93, 0.97],      // Iridescent Pearl White alloy
      silverHex: [0.74, 0.79, 0.86],     // Sleek Silver segments
      indigoHex: [0.14, 0.12, 0.28],     // Deep Obsidian / Twilight Indigo undersuit
      uiBg: 'rgba(14, 22, 44, 0.93)',
      buildStyle: 'warp',
      energyName: 'Astral Resonance',
      energyColor: '#38bdf8',
      mechanicSummary: 'Frictionless hovering elevation, gyroscopic orbiting weapons, Hexagonal Plasma Shields, autonomous Pylon Warp-Ins, and Chrono Surge.',
      topBar: [
        {
          id: 'chrono_surge',
          key: 'F1',
          name: 'Chrono Resonance',
          cost: 30,
          cooldown: 16,
          radius: 5,
          targetGround: true,
          desc: 'Envelops Synod structures in golden concentric time-rings (+100% production & research speed for 16s).'
        },
        {
          id: 'aegis_dome',
          key: 'F2',
          name: 'Hex-Aegis Sanctuary',
          cost: 55,
          cooldown: 30,
          radius: 8.5,
          targetGround: true,
          desc: 'Projects hexagonal forcefields restoring 90 Shields/HP and granting +3 armor to allies for 10s.'
        },
        {
          id: 'solar_lance',
          key: 'F3',
          name: 'Prismatic Purifier',
          cost: 85,
          cooldown: 44,
          radius: 6.0,
          targetGround: true,
          desc: '2.1s telegraphed celestial light pillar dealing 270 AoE damage and shattering enemy energy/shields.'
        }
      ]
    }
  };

  // Modular Defense Modes depending on garrisoned unit role
  const GARRISON_MODES = {
    empty: {
      label: 'Automated Sentry Module',
      damage: 9,
      cooldown: 0.95,
      range: 8.5,
      splash: 0,
      effect: null,
      projColor: [0.85, 0.85, 0.88],
      desc: 'Light sentry fire. Garrison Infantry, Raiders, Specialists, or Harvesters to mutate/retool weapon!'
    },
    infantry: {
      label: 'Rotary Ballistic / Spine Gatling',
      damage: 18,
      cooldown: 0.42,
      range: 10.0,
      splash: 0,
      antiAirBonus: 6,
      effect: 'rapid',
      projColor: [1.0, 0.72, 0.22],
      desc: 'High-DPS anti-ground & anti-air barrage powered by garrisoned Light Infantry.'
    },
    raider: {
      label: 'Concussive Missile / Cryo-Web Pod',
      damage: 26,
      cooldown: 0.88,
      range: 11.5,
      splash: 2.4,
      effect: 'slow',
      projColor: [0.98, 0.48, 0.14],
      desc: 'Long-range splash ordnance that slows enemy movement by 44%.'
    },
    caster: {
      label: 'Resonance / Bio-Spore Emitter',
      damage: 24,
      cooldown: 0.78,
      range: 10.5,
      splash: 2.8,
      effect: 'aura_heal',
      projColor: [0.35, 0.88, 1.0],
      desc: 'Fires arcing energy/spores AND radiates an 8 HP/s repair/shield-restoring aura to nearby allies!'
    },
    worker: {
      label: 'Hydraulic Fortify & Auto-Weld',
      damage: 13,
      cooldown: 0.75,
      range: 9.0,
      splash: 0,
      effect: 'self_repair',
      projColor: [0.98, 0.80, 0.15],
      desc: 'Grants +4 Bastion armor and rapidly self-repairs 14 HP/s via welding beams.'
    }
  };

  // ==========================================================================
  // BUILDINGS (7 per Faction)
  // ==========================================================================
  const BUILDINGS = {
    // --- TERRAN VANGUARD (Blocky Steel, Olive Plates, Hazard Stripes, Radar Dishes) ---
    vg_hq: {
      id: 'vg_hq', faction: 'vanguard', role: 'hq', name: 'Command Bastion',
      hp: 1500, armor: 3, radius: 2.8, sight: 14, costAlloy: 380, costFlux: 0, buildTime: 36,
      supplyProvided: 12, canSalvage: false,
      trains: ['vg_worker'],
      desc: 'Armored gunmetal Command Bastion with rotating radar array & hydraulic drop-bays. Trains Exo-Rigs.'
    },
    vg_supply: {
      id: 'vg_supply', faction: 'vanguard', role: 'supply', name: 'Munitions Depot',
      hp: 420, armor: 1, radius: 1.45, sight: 9, costAlloy: 90, costFlux: 0, buildTime: 14,
      supplyProvided: 10, canSalvage: true,
      desc: 'Blocky industrial depot with caution-yellow blast doors (+10 Supply). Salvageable.'
    },
    vg_refinery: {
      id: 'vg_refinery', faction: 'vanguard', role: 'refinery', name: 'Thermal Flux Rig',
      hp: 520, armor: 1, radius: 1.7, sight: 9, costAlloy: 75, costFlux: 0, buildTime: 15,
      onFluxVent: true, canSalvage: true,
      desc: 'Heavy pumping derrick with diesel/steam exhaust stacks built atop Flux Vents.'
    },
    vg_barracks: {
      id: 'vg_barracks', faction: 'vanguard', role: 'tier1', name: 'Exo-Infantry Barracks',
      hp: 780, armor: 2, radius: 2.1, sight: 10, costAlloy: 140, costFlux: 0, buildTime: 19,
      canSalvage: true,
      trains: ['vg_trooper', 'vg_raider'],
      upgrades: ['upg_vg_raider'],
      desc: 'Deploys Carbon-Exo Troopers (with recon drones) and Outrider Assault Rovers.'
    },
    vg_bastion: {
      id: 'vg_bastion', faction: 'vanguard', role: 'bastion', name: 'Modular Bunker',
      hp: 620, armor: 3, radius: 1.75, sight: 11.5, costAlloy: 115, costFlux: 0, buildTime: 16,
      isModularDefense: true, garrisonCap: 2, canSalvage: true,
      desc: 'Sloped gunmetal bunker with servo-snap turret that retools based on garrisoned squad!'
    },
    vg_factory: {
      id: 'vg_factory', faction: 'vanguard', role: 'branchA', name: 'Heavy Armor Foundry',
      hp: 950, armor: 3, radius: 2.35, sight: 10, costAlloy: 180, costFlux: 90, buildTime: 24,
      requires: 'vg_barracks', canSalvage: true,
      trains: ['vg_mech'],
      upgrades: ['upg_vg_mech', 'upg_vg_raider'],
      desc: 'Tech Branch A: Assembles dual-barrel Titan Siege Walkers with steam-venting heat-sinks.'
    },
    vg_starport: {
      id: 'vg_starport', faction: 'vanguard', role: 'branchB', name: 'VTOL Airfield & Lab',
      hp: 900, armor: 2, radius: 2.35, sight: 11, costAlloy: 165, costFlux: 110, buildTime: 24,
      requires: 'vg_barracks', canSalvage: true,
      trains: ['vg_air', 'vg_caster'],
      upgrades: ['upg_vg_air_caster'],
      desc: 'Tech Branch B: Launches tilt-rotor Valkyrie VTOL Gunships and Field-Engineer Specialists.'
    },

    // --- HELLBORN SWARM (Obsidian Chitin, Bone Spikes, Pulsing Acid Sacs, Bubbling Cocoons) ---
    hb_hq: {
      id: 'hb_hq', faction: 'hellborn', role: 'hq', name: 'Overmind Hive-Maw',
      hp: 1550, armor: 2, radius: 2.9, sight: 14, costAlloy: 360, costFlux: 0, buildTime: 35,
      supplyProvided: 12, creepRadius: 14, ignoresCreepReq: true, canSalvage: false,
      trains: ['hb_worker'],
      desc: 'Sprawling obsidian-chitin hive with pulsing neon-green sacs & bone ribs. Secretes living Creep.'
    },
    hb_supply: {
      id: 'hb_supply', faction: 'hellborn', role: 'supply', name: 'Biomass Cyst-Spire',
      hp: 440, armor: 1, radius: 1.45, sight: 10.5, costAlloy: 85, costFlux: 0, buildTime: 13,
      supplyProvided: 10, creepRadius: 11.5, ignoresCreepReq: true, canSalvage: true,
      desc: 'Swollen bioluminescent gland-spire (+10 Supply) that pumps viscous Creep across the ground.'
    },
    hb_refinery: {
      id: 'hb_refinery', faction: 'hellborn', role: 'refinery', name: 'Siphon Gullet',
      hp: 520, armor: 1, radius: 1.7, sight: 9, costAlloy: 70, costFlux: 0, buildTime: 14,
      onFluxVent: true, ignoresCreepReq: true, canSalvage: true,
      desc: 'Writhing organic maw digesting geothermal Flux vents.'
    },
    hb_barracks: {
      id: 'hb_barracks', faction: 'hellborn', role: 'tier1', name: 'Spawning Brood-Pit',
      hp: 800, armor: 2, radius: 2.1, sight: 10, costAlloy: 135, costFlux: 0, buildTime: 18,
      canSalvage: true,
      trains: ['hb_trooper', 'hb_raider'],
      upgrades: ['upg_hb_raider'],
      desc: 'Morphs Spine-Fiends and multi-limbed Razorback Skitterers from bubbling Creep.'
    },
    hb_bastion: {
      id: 'hb_bastion', faction: 'hellborn', role: 'bastion', name: 'Symbiotic Spine-Pod',
      hp: 640, armor: 2, radius: 1.75, sight: 11.5, costAlloy: 110, costFlux: 0, buildTime: 15,
      isModularDefense: true, garrisonCap: 2, creepRadius: 7.5, canSalvage: true,
      desc: 'Living Modular Defense! Swells in a morph cocoon to mutate its bio-weapon when a Swarm unit enters.'
    },
    hb_factory: {
      id: 'hb_factory', faction: 'hellborn', role: 'branchA', name: 'Mutation Cavern',
      hp: 980, armor: 3, radius: 2.35, sight: 10, costAlloy: 175, costFlux: 90, buildTime: 23,
      requires: 'hb_barracks', canSalvage: true,
      trains: ['hb_mech'],
      upgrades: ['upg_hb_mech', 'upg_hb_raider'],
      desc: 'Tech Branch A: Mutates hulking asymmetrical Acid-Ram Behemoths and Rending Claws.'
    },
    hb_starport: {
      id: 'hb_starport', faction: 'hellborn', role: 'branchB', name: 'Venom Spire-Roost',
      hp: 880, armor: 2, radius: 2.35, sight: 11, costAlloy: 160, costFlux: 110, buildTime: 23,
      requires: 'hb_barracks', canSalvage: true,
      trains: ['hb_air', 'hb_caster'],
      upgrades: ['upg_hb_air_caster'],
      desc: 'Tech Branch B: Breeds undulating Venom Bio-Mantas and creep-secreting Blight Weavers.'
    },

    // --- AETHERIAN SYNOD (Pearl White, Celestial Gold, Floating Diamonds, Concentric Rings) ---
    ae_hq: {
      id: 'ae_hq', faction: 'aetherian', role: 'hq', name: 'Celestial Nexus',
      hp: 1150, maxShield: 450, armor: 2, radius: 2.85, sight: 14, costAlloy: 390, costFlux: 0, buildTime: 35,
      supplyProvided: 12, pylonRadius: 11, ignoresPylonReq: true, canSalvage: false,
      trains: ['ae_worker'],
      desc: 'Regal pearl-and-gold monolith crowned with levitating diamond conduits and Hex-Shields.'
    },
    ae_supply: {
      id: 'ae_supply', faction: 'aetherian', role: 'supply', name: 'Resonance Pylon',
      hp: 300, maxShield: 180, armor: 1, radius: 1.35, sight: 10.5, costAlloy: 90, costFlux: 0, buildTime: 12,
      supplyProvided: 10, pylonRadius: 10.5, ignoresPylonReq: true, canSalvage: true,
      desc: 'Floating diamond prism (+10 Supply) projecting a radiant cerulean-gold Warp Matrix!'
    },
    ae_refinery: {
      id: 'ae_refinery', faction: 'aetherian', role: 'refinery', name: 'Harmonic Conduit',
      hp: 380, maxShield: 180, armor: 1, radius: 1.7, sight: 9, costAlloy: 75, costFlux: 0, buildTime: 14,
      onFluxVent: true, ignoresPylonReq: true, canSalvage: true,
      desc: 'Gravity-defying siphon rings drawing pure Flux without touching the vent.'
    },
    ae_barracks: {
      id: 'ae_barracks', faction: 'aetherian', role: 'tier1', name: 'Warp Gateway',
      hp: 560, maxShield: 280, armor: 2, radius: 2.1, sight: 10, costAlloy: 145, costFlux: 0, buildTime: 18,
      canSalvage: true,
      trains: ['ae_trooper', 'ae_raider'],
      upgrades: ['upg_ae_raider'],
      desc: 'Opens geometric warp-portals for Ascended Vanguards and Blink Phase-Gliders.'
    },
    ae_bastion: {
      id: 'ae_bastion', faction: 'aetherian', role: 'bastion', name: 'Prism Citadel',
      hp: 440, maxShield: 260, armor: 2, radius: 1.75, sight: 11.5, costAlloy: 120, costFlux: 0, buildTime: 15,
      isModularDefense: true, garrisonCap: 2, canSalvage: true,
      desc: 'Hovering Modular Citadel whose gyroscopic crystal rings retune to any garrisoned Synod warrior.'
    },
    ae_factory: {
      id: 'ae_factory', faction: 'aetherian', role: 'branchA', name: 'WardenSanctum',
      hp: 680, maxShield: 320, armor: 3, radius: 2.35, sight: 10, costAlloy: 185, costFlux: 95, buildTime: 24,
      requires: 'ae_barracks', canSalvage: true,
      trains: ['ae_mech'],
      upgrades: ['upg_ae_mech', 'upg_ae_raider'],
      desc: 'Tech Branch A: Manifests monolithic Solaris Wardens with layered rotating energy rings.'
    },
    ae_starport: {
      id: 'ae_starport', faction: 'aetherian', role: 'branchB', name: 'Astral Fleet Spire',
      hp: 640, maxShield: 300, armor: 2, radius: 2.35, sight: 11, costAlloy: 170, costFlux: 115, buildTime: 24,
      requires: 'ae_barracks', canSalvage: true,
      trains: ['ae_air', 'ae_caster'],
      upgrades: ['upg_ae_air_caster'],
      desc: 'Tech Branch B: Calls Crescent Warp-Craft and crystal-haloed High Conduits.'
    }
  };

  // Fix display spacing on Warden Sanctum
  BUILDINGS.ae_factory.name = 'Warden Sanctum';

  // ==========================================================================
  // UNITS (6 Distinct Roles per Faction — Built to exact Art Bible Archetypes!)
  // ==========================================================================
  const UNITS = {
    // --- 1. TERRAN VANGUARD ---
    vg_worker: {
      id: 'vg_worker', faction: 'vanguard', role: 'worker', name: 'SCV Exo-Rig',
      hp: 65, armor: 1, speed: 4.3, accel: 13.0, radius: 0.62, sight: 9,
      damage: 6, attackCooldown: 1.0, range: 1.8, weaponStyle: 'weld',
      costAlloy: 50, costFlux: 0, supply: 1, buildTime: 9,
      projColor: [1.0, 0.72, 0.18],
      ability: {
        id: 'overdrive_rig', name: 'Hydraulic Overdrive', key: 'Q', cooldown: 22, duration: 10,
        desc: 'Vents thermal pistons for +65% harvest & weld speed and +30% drive speed for 10s.'
      },
      desc: 'Boxy gunmetal utility exo-suit with caution-yellow clamps, welding arm & amber repair beam.'
    },
    vg_trooper: {
      id: 'vg_trooper', faction: 'vanguard', role: 'infantry', name: 'Exo-Suit Trooper',
      hp: 105, armor: 1, speed: 4.4, accel: 14.0, radius: 0.66, sight: 10,
      damage: 12, attackCooldown: 0.68, range: 6.8, canHitAir: true, weaponStyle: 'ballistic',
      hasReconDrone: true,
      costAlloy: 65, costFlux: 0, supply: 1, buildTime: 11,
      projColor: [1.0, 0.76, 0.25],
      ability: {
        id: 'stim_surge', name: 'Servo Overclock', key: 'Q', cooldown: 16, duration: 8, hpCost: 12,
        desc: 'Pushes exo-servos (-12 HP) for +40% ballistic fire rate and +30% stride speed for 8s.'
      },
      desc: 'Soldier in modular carbon-olive exo-armor with underslung rifle & bobbing rotor recon-drone.'
    },
    vg_raider: {
      id: 'vg_raider', faction: 'vanguard', role: 'raider', name: 'Outrider Strike Rover',
      hp: 135, armor: 1, speed: 7.4, accel: 15.5, radius: 0.78, sight: 12,
      damage: 15, bonusVsLight: 7, attackCooldown: 0.78, range: 6.2, canHitAir: false, weaponStyle: 'missile',
      costAlloy: 90, costFlux: 25, supply: 2, buildTime: 13,
      projColor: [0.98, 0.52, 0.14],
      upgradeRef: 'upg_vg_raider',
      ability: {
        id: 'emp_canister', name: 'EMP Shrapnel Mine', key: 'Q', cooldown: 14, requiresUpgrade: 'upg_vg_raider',
        desc: 'Fires an EMP canister stripping 70 shields/energy & slowing enemy servos by 45% for 5s!'
      },
      desc: 'Grounded heavy-treaded scout rover kicking up dust & sparks on sharp turns; upgrades with EMP Mines.'
    },
    vg_mech: {
      id: 'vg_mech', faction: 'vanguard', role: 'mech', name: 'Titan Siege Walker',
      hp: 340, armor: 4, speed: 3.3, accel: 8.5, radius: 1.15, sight: 11,
      damage: 42, bonusVsArmored: 16, splash: 2.3, attackCooldown: 1.55, range: 9.8, canHitAir: false,
      weaponStyle: 'cannon', ventsSteamOnFire: true,
      costAlloy: 175, costFlux: 95, supply: 3, buildTime: 20,
      projColor: [1.0, 0.68, 0.18], telegraphedShot: true,
      upgradeRef: 'upg_vg_mech',
      ability: {
        id: 'siege_barrage', name: 'HE Mortar Salvo', key: 'Q', cooldown: 18,
        desc: 'Fires a telegraphed dual-barrel artillery barrage dealing 98 splash damage.'
      },
      desc: 'Multi-legged sloped-steel walker with servo-snap dual cannons & steam-venting rear heat-sinks.'
    },
    vg_air: {
      id: 'vg_air', faction: 'vanguard', role: 'air', name: 'Valkyrie VTOL Gunship',
      hp: 220, armor: 2, speed: 6.1, accel: 12.0, radius: 0.95, sight: 12, isFlying: true, flyHeight: 3.3,
      damage: 24, attackCooldown: 0.88, range: 7.8, canHitAir: true, weaponStyle: 'missile',
      banksOnTurn: true, shuddersOnRecoil: true,
      costAlloy: 150, costFlux: 100, supply: 3, buildTime: 18,
      projColor: [1.0, 0.62, 0.16],
      upgradeRef: 'upg_vg_air_caster',
      ability: {
        id: 'afterburner', name: 'Turbine Afterburn', key: 'Q', cooldown: 18, duration: 6,
        desc: 'Tilts twin VTOL rotors forward for +55% airspeed for 6s, trailing thermal exhaust.'
      },
      desc: 'Heavy twin-tilt-rotor VTOL craft that banks hard in turns and shudders with ballistic recoil.'
    },
    vg_caster: {
      id: 'vg_caster', faction: 'vanguard', role: 'caster', name: 'Field-Engineer Rover',
      hp: 115, maxEnergy: 120, energy: 75, armor: 1, speed: 4.5, accel: 13.0, radius: 0.68, sight: 11,
      damage: 10, attackCooldown: 0.95, range: 8.8, canHitAir: true, isCaster: true, weaponStyle: 'ballistic',
      costAlloy: 85, costFlux: 115, supply: 2, buildTime: 17,
      projColor: [1.0, 0.72, 0.18],
      upgradeRef: 'upg_vg_air_caster',
      ability: {
        id: 'nano_field', name: 'Amber Repair Rig', key: 'Q', energyCost: 35, cooldown: 9,
        desc: 'Projects glowing amber repair beams & ammo crates healing allies for 95 HP over 6s.'
      },
      secondaryAbility: {
        id: 'lockdown_pulse', name: 'Arc Shrapnel Charge', key: 'W', energyCost: 45, cooldown: 12,
        desc: 'Lobs a 3.6-radius concussion charge dealing 75 damage and stunning foes for 2.5s.'
      },
      desc: 'Specialist exo-engineer with deployable radar dish, ammo crates, amber repair beams & Keep Distance AI.'
    },

    // --- 2. HELLBORN SWARM ---
    hb_worker: {
      id: 'hb_worker', faction: 'hellborn', role: 'worker', name: 'Chitin Thrall',
      hp: 65, armor: 0, speed: 4.5, radius: 0.6, sight: 9, regen: 0.6,
      damage: 7, attackCooldown: 0.95, range: 1.8, weaponStyle: 'claw',
      costAlloy: 50, costFlux: 0, supply: 1, buildTime: 8.5,
      projColor: [0.46, 0.98, 0.18],
      ability: {
        id: 'blood_surge', name: 'Metabolic Spasm', key: 'Q', cooldown: 20, duration: 10,
        desc: 'Swells bioluminescent glands for +65% harvest rate and +35% skitter speed for 10s.'
      },
      desc: 'Low-slung insectoid harvester with pulsing neon-green fluid sac and twitching mandibles.'
    },
    hb_trooper: {
      id: 'hb_trooper', faction: 'hellborn', role: 'infantry', name: 'Spine-Swarmer',
      hp: 125, armor: 1, speed: 5.0, radius: 0.65, sight: 10, regen: 0.8,
      damage: 14, attackCooldown: 0.65, range: 5.8, canHitAir: true, weaponStyle: 'biospine',
      packFlow: true,
      costAlloy: 65, costFlux: 0, supply: 1, buildTime: 10,
      projColor: [0.55, 0.98, 0.18],
      ability: {
        id: 'cinder_leap', name: 'Acidic Barb Frenzy', key: 'Q', cooldown: 14, duration: 7,
        desc: 'Pressurizes venom glands for +35% bio-spine damage and +25% pack speed for 7s.'
      },
      desc: 'Hunched obsidian-chitin beast firing barbed bio-spines; flows in tight overlapping packs on Creep.'
    },
    hb_raider: {
      id: 'hb_raider', faction: 'hellborn', role: 'raider', name: 'Razorback Skitterer',
      hp: 145, armor: 1, speed: 7.8, radius: 0.74, sight: 12, regen: 1.0,
      damage: 16, bonusVsLight: 6, attackCooldown: 0.72, range: 2.6, canHitAir: false, weaponStyle: 'claw',
      packFlow: true,
      costAlloy: 85, costFlux: 25, supply: 2, buildTime: 12,
      projColor: [0.48, 0.98, 0.2],
      upgradeRef: 'upg_hb_raider',
      ability: {
        id: 'rending_pounce', name: 'Rending Claw Lunge', key: 'Q', cooldown: 12, requiresUpgrade: 'upg_hb_raider',
        desc: 'Skitter-leaps onto prey, dealing 45 burst damage and shredding -3 Armor with corrosive ichor!'
      },
      desc: 'Multi-limbed low-profile hunter leaving slime trails; Rending Claws melt late-game heavy armor.'
    },
    hb_mech: {
      id: 'hb_mech', faction: 'hellborn', role: 'mech', name: 'Acid-Ram Behemoth',
      hp: 380, armor: 4, speed: 3.4, radius: 1.2, sight: 11, regen: 1.2,
      damage: 44, bonusVsArmored: 15, splash: 2.5, attackCooldown: 1.6, range: 9.2, canHitAir: false,
      weaponStyle: 'acid_glob',
      costAlloy: 175, costFlux: 90, supply: 3, buildTime: 19,
      projColor: [0.52, 0.98, 0.16], telegraphedShot: true,
      upgradeRef: 'upg_hb_mech',
      ability: {
        id: 'lava_belch', name: 'Volatile Sac Rupture', key: 'Q', cooldown: 17,
        desc: 'Lobs a pressurized neon-green acid sac that ruptures for 100 telegraphed AoE damage.'
      },
      desc: 'Hulking asymmetrical monstrosity with a massive bone-plated battering ram & bulbous dorsal acid sacs.'
    },
    hb_air: {
      id: 'hb_air', faction: 'hellborn', role: 'air', name: 'Venom Bio-Manta',
      hp: 230, armor: 2, speed: 6.3, radius: 0.98, sight: 12, isFlying: true, flyHeight: 3.4, regen: 1.0,
      damage: 25, attackCooldown: 0.86, range: 7.5, canHitAir: true, weaponStyle: 'acid_glob',
      undulatesInAir: true,
      costAlloy: 145, costFlux: 100, supply: 3, buildTime: 17,
      projColor: [0.88, 0.24, 0.72],
      upgradeRef: 'upg_hb_air_caster',
      ability: {
        id: 'wing_gust', name: 'Bladder Surge', key: 'Q', cooldown: 16, duration: 6,
        desc: 'Expels levitation gas for +55% undulating flight speed and +20% venom spit rate for 6s.'
      },
      desc: 'Manta-like bio-flyer with translucent veined wings & gas bladders, undulating through air trailing venom mist.'
    },
    hb_caster: {
      id: 'hb_caster', faction: 'hellborn', role: 'caster', name: 'Blight Creep-Weaver',
      hp: 125, maxEnergy: 120, energy: 75, armor: 0, speed: 4.4, radius: 0.72, sight: 11, regen: 1.0,
      damage: 11, attackCooldown: 0.92, range: 8.8, canHitAir: true, isCaster: true, weaponStyle: 'acid_glob',
      secretesCreep: true,
      costAlloy: 80, costFlux: 115, supply: 2, buildTime: 16,
      projColor: [0.46, 0.98, 0.22],
      upgradeRef: 'upg_hb_air_caster',
      ability: {
        id: 'acid_plague', name: 'Corrosive Spore Cloud', key: 'Q', energyCost: 40, cooldown: 10,
        desc: 'Launches bursting bio-spores dealing 115 AoE acid damage over 5s and -3 Armor.'
      },
      secondaryAbility: {
        id: 'blood_mend', name: 'Regenerative Spores', key: 'W', energyCost: 35, cooldown: 9,
        desc: 'Blankets friendly Swarm units in healing bio-spores (+90 HP & +20% attack speed).'
      },
      desc: 'Bloated organism dragging a pulsing abdomen that actively secretes liquid Creep; launches healing/acid spores.'
    },

    // --- 3. AETHERIAN SYNOD ---
    ae_worker: {
      id: 'ae_worker', faction: 'aetherian', role: 'worker', name: 'Acolyte Conduit',
      hp: 45, maxShield: 30, armor: 0, speed: 4.6, hoverHeight: 0.42, radius: 0.6, sight: 9,
      damage: 6, attackCooldown: 0.95, range: 2.0, isBeamWeapon: true, weaponStyle: 'beam',
      costAlloy: 50, costFlux: 0, supply: 1, buildTime: 9,
      projColor: [0.18, 0.78, 1.0],
      ability: {
        id: 'harmonic_siphon', name: 'Harmonic Siphon', key: 'Q', cooldown: 20, duration: 10,
        desc: 'Aligns orbiting crystals for +65% harvest yield rate, +35% glide speed & instant shield restore.'
      },
      desc: 'Frictionless pearl-gold diamond conduit pulsing cerulean ground ripples; opens autonomous Warp-Ins.'
    },
    ae_trooper: {
      id: 'ae_trooper', faction: 'aetherian', role: 'infantry', name: 'Ascended Vanguard',
      hp: 80, maxShield: 50, armor: 1, speed: 4.5, hoverHeight: 0.38, radius: 0.68, sight: 10,
      damage: 14, attackCooldown: 0.72, range: 6.6, canHitAir: true, isBeamWeapon: true, weaponStyle: 'beam',
      costAlloy: 70, costFlux: 0, supply: 1, buildTime: 11,
      projColor: [0.16, 0.76, 1.0],
      ability: {
        id: 'prism_overcharge', name: 'Hard-Light Surge', key: 'Q', cooldown: 15, duration: 7,
        desc: 'Restores 35 Hex-Shields and aligns orbiting prism-blasters for +30% fire rate for 7s.'
      },
      desc: 'Tall slender noble in floating pearl-gold segmented armor with hard-light blades & orbiting prism-blasters.'
    },
    ae_raider: {
      id: 'ae_raider', faction: 'aetherian', role: 'raider', name: 'Phase-Light Skimmer',
      hp: 95, maxShield: 60, armor: 1, speed: 7.6, hoverHeight: 0.48, radius: 0.78, sight: 12,
      damage: 17, bonusVsLight: 6, attackCooldown: 0.78, range: 6.5, canHitAir: false, weaponStyle: 'orb',
      costAlloy: 95, costFlux: 30, supply: 2, buildTime: 13,
      projColor: [0.68, 0.40, 1.0],
      upgradeRef: 'upg_ae_raider',
      ability: {
        id: 'phase_blink', name: 'Spatial Warp-Blink', key: 'Q', cooldown: 10, requiresUpgrade: 'upg_ae_raider',
        desc: 'Steps through a geometric light portal, restoring 30 shields & disabling nearby enemy Bastions for 4.5s!'
      },
      desc: 'Graceful crescent hover-glider firing violet energy orbs; dissolves into streaks of light when Blinking.'
    },
    ae_mech: {
      id: 'ae_mech', faction: 'aetherian', role: 'mech', name: 'Solaris Warden',
      hp: 250, maxShield: 140, armor: 3, speed: 3.5, hoverHeight: 0.45, radius: 1.18, sight: 11.5,
      damage: 44, bonusVsArmored: 14, splash: 2.4, attackCooldown: 1.5, range: 10.0, canHitAir: false,
      projColor: [0.18, 0.80, 1.0], isBeamWeapon: true, telegraphedShot: true, weaponStyle: 'beam',
      projectsHexAura: true,
      costAlloy: 185, costFlux: 100, supply: 3, buildTime: 20,
      upgradeRef: 'upg_ae_mech',
      ability: {
        id: 'prism_nova', name: 'Prismatic Convergence', key: 'Q', cooldown: 17,
        desc: 'Locks all rotating energy rings forward to blast a 100-damage telegraphed prismatic rift.'
      },
      desc: 'Towering monolithic construct encircled by counter-rotating golden rings & a massive hexagonal aura-shield.'
    },
    ae_air: {
      id: 'ae_air', faction: 'aetherian', role: 'air', name: 'Crescent Warp-Craft',
      hp: 155, maxShield: 90, armor: 2, speed: 6.5, radius: 0.95, sight: 12, isFlying: true, flyHeight: 3.5,
      damage: 25, attackCooldown: 0.84, range: 8.0, canHitAir: true, isBeamWeapon: true, weaponStyle: 'beam',
      zeroBankTurn: true, leavesAuroraWake: true,
      costAlloy: 155, costFlux: 105, supply: 3, buildTime: 18,
      projColor: [0.24, 0.82, 1.0],
      upgradeRef: 'upg_ae_air_caster',
      ability: {
        id: 'phase_glide', name: 'Aurora Slipstream', key: 'Q', cooldown: 16, duration: 6,
        desc: '+55% thrusterless glide velocity and rapid shield regeneration for 6s.'
      },
      desc: 'Thrusterless pearl-gold crescent vessel that turns on a dime without banking, trailing aurora light ribbons.'
    },
    ae_caster: {
      id: 'ae_caster', faction: 'aetherian', role: 'caster', name: 'High Astral Conduit',
      hp: 80, maxShield: 65, maxEnergy: 125, energy: 80, armor: 0, speed: 4.5, hoverHeight: 0.52, radius: 0.68, sight: 11,
      damage: 11, attackCooldown: 0.92, range: 9.0, canHitAir: true, isCaster: true, weaponStyle: 'orb',
      costAlloy: 85, costFlux: 120, supply: 2, buildTime: 17,
      projColor: [0.68, 0.42, 1.0],
      upgradeRef: 'upg_ae_air_caster',
      ability: {
        id: 'psionic_storm', name: 'Geometric Warp-Storm', key: 'Q', energyCost: 45, cooldown: 11,
        desc: 'Opens a 3.9-radius prismatic warp-rift dealing 125 AoE energy damage over 3.5s!'
      },
      secondaryAbility: {
        id: 'harmonic_ward', name: 'Luminous Shield-Tether', key: 'W', energyCost: 35, cooldown: 9,
        desc: 'Channels golden-cerulean light tethers restoring 85 Shields/HP to nearby allies.'
      },
      desc: 'Serene hovering noble framed by a crystal halo; tethers allies with light & maintains Keep Distance.'
    }
  };

  // ==========================================================================
  // UPGRADES
  // ==========================================================================
  const UPGRADES = {
    // Vanguard
    upg_vg_raider: {
      id: 'upg_vg_raider', faction: 'vanguard', name: 'EMP Mag-Mines & High-Torque Treads',
      costAlloy: 100, costFlux: 75, researchTime: 18,
      desc: 'Outrider Rovers gain +1.1 speed, +4 damage, caution-yellow mine racks, and unlock EMP Shrapnel Mine!'
    },
    upg_vg_mech: {
      id: 'upg_vg_mech', faction: 'vanguard', name: 'Depleted-Uranium Shells & Sloped Plating',
      costAlloy: 130, costFlux: 100, researchTime: 22,
      desc: 'Titan Walkers & Exo-Troopers gain +20% ballistic damage and +2 Walker Armor.'
    },
    upg_vg_air_caster: {
      id: 'upg_vg_air_caster', faction: 'vanguard', name: 'VTOL Tilt-Turbines & Servo Rigs',
      costAlloy: 120, costFlux: 110, researchTime: 22,
      desc: 'Valkyrie Gunships gain +22% DPS & +40 HP; Field-Engineer Rovers gain +40 max energy & faster regen.'
    },

    // Hellborn
    upg_hb_raider: {
      id: 'upg_hb_raider', faction: 'hellborn', name: 'Rending Claws & Acid Glands',
      costAlloy: 95, costFlux: 75, researchTime: 17,
      desc: 'Razorback Skitterers swell through a morph-surge: +1.1 speed, +4 damage & Rending Claw Lunge (-3 Armor)!'
    },
    upg_hb_mech: {
      id: 'upg_hb_mech', faction: 'hellborn', name: 'Calcified Bone-Ram & Pressurized Sacs',
      costAlloy: 130, costFlux: 95, researchTime: 21,
      desc: 'Acid-Ram Behemoths & Spine-Swarmers gain +20% bio-damage and +60 Behemoth HP.'
    },
    upg_hb_air_caster: {
      id: 'upg_hb_air_caster', faction: 'hellborn', name: 'Venom Bladders & Spore Virulence',
      costAlloy: 120, costFlux: 110, researchTime: 21,
      desc: 'Venom Bio-Mantas gain +22% DPS & +40 HP; Blight Weavers gain +40 max energy & wider Creep secretion.'
    },

    // Aetherian
    upg_ae_raider: {
      id: 'upg_ae_raider', faction: 'aetherian', name: 'Spatial Blink & Null-Harmonics',
      costAlloy: 100, costFlux: 80, researchTime: 18,
      desc: 'Phase-Light Skimmers gain +1.1 speed, +4 damage & Spatial Warp-Blink (portal teleport + disable Bastions)!'
    },
    upg_ae_mech: {
      id: 'upg_ae_mech', faction: 'aetherian', name: 'Prismatic Halo & Hex-Barrier',
      costAlloy: 135, costFlux: 105, researchTime: 22,
      desc: 'Solaris Wardens & Ascended Vanguards gain +20% beam damage and +50 Warden Hex-Shields.'
    },
    upg_ae_air_caster: {
      id: 'upg_ae_air_caster', faction: 'aetherian', name: 'Celestial Khaydarin Resonance',
      costAlloy: 125, costFlux: 115, researchTime: 22,
      desc: 'Crescent Warp-Craft gain +22% DPS & +40 shields; High Conduits gain +45 max energy.'
    }
  };

  function getFactionBuildings(factionId) {
    const prefix = factionId === 'vanguard' ? 'vg' : (factionId === 'hellborn' ? 'hb' : 'ae');
    return {
      hq: `${prefix}_hq`,
      supply: `${prefix}_supply`,
      refinery: `${prefix}_refinery`,
      tier1: `${prefix}_barracks`,
      bastion: `${prefix}_bastion`,
      branchA: `${prefix}_factory`,
      branchB: `${prefix}_starport`
    };
  }

  function getFactionUnits(factionId) {
    const prefix = factionId === 'vanguard' ? 'vg' : (factionId === 'hellborn' ? 'hb' : 'ae');
    return {
      worker: `${prefix}_worker`,
      infantry: `${prefix}_trooper`,
      raider: `${prefix}_raider`,
      mech: `${prefix}_mech`,
      air: `${prefix}_air`,
      caster: `${prefix}_caster`
    };
  }

  return {
    GRID_KEYS,
    FACTIONS,
    GARRISON_MODES,
    BUILDINGS,
    UNITS,
    UPGRADES,
    getFactionBuildings,
    getFactionUnits
  };
})();
