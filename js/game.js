// ============================================================================
// IRON ECLIPSE — Core RTS Simulation, Pathfinding, Abilities & Campaign Engine
// ============================================================================

window.RTS_GAME = (() => {
  const CFG = window.RTS_CONFIG;
  const M = window.RTS_MATH;
  const ENT = window.RTS_ENTITIES;
  const AI_MOD = window.RTS_AI;
  const CAMP = window.RTS_CAMPAIGNS;
  const AUDIO = window.RTS_AUDIO;

  class RTSGame {
    constructor(renderer) {
      this.renderer = renderer;
      this.running = false;
      this.paused = false;
      this.gameOver = false;
      this.victory = false;
      this.time = 0;
      this.gameSpeed = 1.0;

      this.mission = null;
      this.difficulty = 'veteran';
      this.playerFaction = 'vanguard';
      this.map = null;

      this.units = [];
      this.buildings = [];
      this.resources = [];
      this.relays = [];
      this.creepCamps = [];
      this.crates = [];
      this.projectiles = [];
      this.telegraphs = [];
      this.particles = [];
      this.groundDecals = [];
      this.dynamicCreepPatches = [];
      this.floatingTexts = [];
      this.tempZones = []; // Temporary scanner sweeps, creep cysts, storms, nano-fields

      this.teams = {}; // teamId -> { faction, alloy, flux, energy, maxEnergy, upgrades: Set, topCooldowns: {} }
      this.aiPlayers = [];

      this.selectedUnits = [];
      this.selectedBuildings = [];
      this.controlGroups = {}; // 1..9 -> array of entity refs

      this.gridS = 64;
      this.fogGrid = new Uint8Array(64 * 64);   // 0=unexplored, 1=explored, 2=visible
      this.creepGrid = new Uint8Array(64 * 64); // 1=has Hellborn creep
      this.pylonGrid = new Uint8Array(64 * 64); // 1=inside Player Aetherian pylon matrix
      this.navBlocked = new Uint8Array(64 * 64);

      this.fogTimer = 0;
      this.specialEventTimer = 42;
      this.dialogueQueue = [];
      this.activeDialogue = null;
      this.dialogueTimer = 0;
      this.objectiveStates = {};
      this.campsCleared = 0;
      this.lastAlertPos = null;

      //Callbacks for UI
      this.onDialogue = null;
      this.onMissionEnd = null;
      this.onAlert = null;
    }

    // ========================================================================
    // INITIALIZE CAMPAIGN MISSION OR CUSTOM SKIRMISH
    // ========================================================================
    startMission(missionTemplate, overrideFaction = null, difficulty = 'veteran') {
      const mission = JSON.parse(JSON.stringify(missionTemplate));
      if (overrideFaction && mission.allowFactionChoice) {
        mission.playerFaction = overrideFaction;
        const allF = ['vanguard', 'hellborn', 'aetherian'];
        mission.enemyFactions = allF.filter(f => f !== overrideFaction);
      }

      this.mission = mission;
      this.difficulty = difficulty;
      this.playerFaction = mission.playerFaction;
      this.time = 0;
      this.paused = false;
      this.gameOver = false;
      this.victory = false;
      this.running = true;

      this.units = [];
      this.buildings = [];
      this.resources = [];
      this.relays = [];
      this.creepCamps = [];
      this.crates = [];
      this.projectiles = [];
      this.telegraphs = [];
      this.particles = [];
      this.groundDecals = [];
      this.dynamicCreepPatches = [];
      this.floatingTexts = [];
      this.tempZones = [];
      this.selectedUnits = [];
      this.selectedBuildings = [];
      this.controlGroups = {};
      this.aiPlayers = [];
      this.campsCleared = 0;
      this.specialEventTimer = 45;

      this.fogGrid.fill(0);
      this.creepGrid.fill(0);
      this.pylonGrid.fill(0);

      // Build 3D Map & Terrain Mesh
      this.map = CAMP.buildMapData(mission);
      this.renderer.buildTerrainMesh(this.map);

      // Difficulty scaling
      const diffMult = difficulty === 'recruit' ? 0.76 : (difficulty === 'commander' ? 1.28 : 1.0);

      // Setup Team 0 (Player)
      this.teams = {};
      this.teams[0] = {
        faction: this.playerFaction,
        alloy: mission.startResources ? mission.startResources.alloy : 440,
        flux: mission.startResources ? mission.startResources.flux : 150,
        energy: mission.startResources ? mission.startResources.energy : 45,
        maxEnergy: 150,
        upgrades: new Set(),
        topCooldowns: {}
      };

      // Spawn Player Base & Resource Cluster
      this.spawnBaseCluster(this.map.playerStart.x, this.map.playerStart.z);
      this.spawnStartingBase(0, this.playerFaction, this.map.playerStart.x, this.map.playerStart.z, true);

      // Mission 01 Special: Pre-place a Modular Bunker at the forward canyon entrance!
      if (mission.id === 1) {
        const bx = this.map.playerStart.x + 11, bz = this.map.playerStart.z - 11;
        this.spawnBuilding('vg_bastion', 0, bx, bz, true);
      }

      // Setup AI Enemy Teams
      const starts = this.map.enemyStarts;
      for (let i = 0; i < starts.length; i++) {
        const teamId = mission.enemyTwinBases ? 1 : (i + 1);
        const eFaction = mission.enemyFactions[Math.min(i, mission.enemyFactions.length - 1)];
        if (!this.teams[teamId]) {
          this.teams[teamId] = {
            faction: eFaction,
            alloy: Math.round(450 * diffMult),
            flux: Math.round(160 * diffMult),
            energy: 50,
            maxEnergy: 150,
            upgrades: new Set(),
            topCooldowns: {}
          };
          const prof = Object.assign({}, mission.aiProfile || {});
          prof.aggression = (prof.aggression || 0.9) * diffMult;
          this.aiPlayers.push(new AI_MOD.AIPlayer(teamId, eFaction, prof));
        }

        this.spawnBaseCluster(starts[i].x, starts[i].z);
        this.spawnStartingBase(teamId, eFaction, starts[i].x, starts[i].z, false);

        if (mission.enemyFortified) {
          const bIds = CFG.getFactionBuildings(eFaction);
          const uIds = CFG.getFactionUnits(eFaction);
          const fx = starts[i].x - 13, fz = starts[i].z + 13;
          const bas = this.spawnBuilding(bIds.bastion, teamId, fx, fz, true);
          const gUnit = this.spawnUnit(uIds.raider, teamId, fx + 1, fz + 1);
          bas.garrisonUnit(gUnit, this);
        }
      }

      // Contested Expansion Resource Clusters
      for (const exp of this.map.expansions) {
        this.spawnBaseCluster(exp.x, exp.z, 0.85);
      }

      // Capturable Map Control Relays
      for (const r of this.map.relays) {
        this.relays.push({
          x: r.x,
          z: r.z,
          y: this.map.getHeight(r.x, r.z),
          captureRadius: 5.5,
          owner: -1, // -1 neutral, 0 player, 1..2 AI
          progress: 0,
          capturingTeam: -1
        });
      }

      // Neutral Creep Camps (Active Play Over Turtling!)
      for (const c of this.map.camps) {
        const camp = {
          x: c.x,
          z: c.z,
          y: this.map.getHeight(c.x, c.z),
          tier: c.tier || 1,
          cleared: false,
          guards: []
        };
        const count = c.tier === 2 ? 4 : 3;
        for (let g = 0; g < count; g++) {
          const ang = (g / count) * Math.PI * 2;
          const gx = c.x + Math.cos(ang) * 2.4;
          const gz = c.z + Math.sin(ang) * 2.4;
          const defId = (g === 0 && c.tier === 2) ? 'vg_mech' : 'hb_trooper';
          const guard = this.spawnUnit(defId, 3, gx, gz);
          guard.name = c.tier === 2 ? 'Rogue Automaton Warden' : 'Scrap-Stalker';
          guard.maxHp = Math.round(guard.maxHp * 0.78);
          guard.hp = guard.maxHp;
          camp.guards.push(guard);
        }
        this.creepCamps.push(camp);
      }

      // Objectives & Dialogues
      this.objectiveStates = {};
      for (const obj of (mission.objectives || [])) {
        this.objectiveStates[obj.id] = false;
      }
      this.dialogueQueue = (mission.dialogues || []).slice().sort((a, b) => a.time - b.time);

      // Recompute grids & focus camera on Player HQ
      this.recomputeInfluenceGrids();
      this.updateFogOfWar();
      this.renderer.updateOverlayTexture(this);

      this.renderer.cam.targetX = this.map.playerStart.x + 3;
      this.renderer.cam.targetZ = this.map.playerStart.z - 4;
      this.renderer.snapCameraBack();
    }

    spawnBaseCluster(cx, cz, yieldScale = 1.0) {
      // Place 6 Alloy nodes + 1 Flux Vent in a crisp mineral arc behind the base
      const awayX = cx < 56 ? -1 : 1;
      const awayZ = cz < 56 ? -1 : 1;
      const baseAngle = Math.atan2(awayZ, awayX);

      for (let i = 0; i < 6; i++) {
        const a = baseAngle + (i - 2.5) * 0.28;
        const rx = M.clamp(cx + Math.cos(a) * 7.6, 5, this.map.size - 5);
        const rz = M.clamp(cz + Math.sin(a) * 7.6, 5, this.map.size - 5);
        const amt = Math.round(1100 * yieldScale);
        this.resources.push({
          type: 'alloy',
          x: rx,
          z: rz,
          y: this.map.getHeight(rx, rz),
          amount: amt,
          maxAmount: amt
        });
      }

      // Geothermal Flux Vent
      const va = baseAngle + 1.15;
      const vx = M.clamp(cx + Math.cos(va) * 8.2, 6, this.map.size - 6);
      const vz = M.clamp(cz + Math.sin(va) * 8.2, 6, this.map.size - 6);
      const famt = Math.round(1400 * yieldScale);
      this.resources.push({
        type: 'flux',
        x: vx,
        z: vz,
        y: this.map.getHeight(vx, vz),
        amount: famt,
        maxAmount: famt
      });
    }

    spawnStartingBase(team, faction, x, z, isPlayer) {
      const bIds = CFG.getFactionBuildings(faction);
      const uIds = CFG.getFactionUnits(faction);

      const hq = this.spawnBuilding(bIds.hq, team, x, z, true);
      // Pre-place 1 Supply/Spire/Pylon so player sees faction mechanic immediately!
      const sx = M.clamp(x + (x < 56 ? 6.5 : -6.5), 6, this.map.size - 6);
      const sz = M.clamp(z + (z < 56 ? 2.5 : -2.5), 6, this.map.size - 6);
      this.spawnBuilding(bIds.supply, team, sx, sz, true);

      if (!isPlayer) {
        const tx = M.clamp(x + (x < 56 ? 3.0 : -3.0), 6, this.map.size - 6);
        const tz = M.clamp(z + (z < 56 ? 7.5 : -7.5), 6, this.map.size - 6);
        this.spawnBuilding(bIds.tier1, team, tx, tz, true);
      }

      // 5 Workers auto-assigned to Alloy crystals
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const wx = x + Math.cos(ang) * 3.8;
        const wz = z + Math.sin(ang) * 3.8;
        const w = this.spawnUnit(uIds.worker, team, wx, wz);
        const ore = this.findNearestResource(wx, wz, 'alloy', team);
        if (ore) {
          w.harvestNode = ore;
          w.carryingType = 'alloy';
          w.state = 'harvest';
        }
      }

      // 2 Starting Infantry + 1 Fast Raider scout!
      const dirX = x < 56 ? 5.5 : -5.5;
      const dirZ = z < 56 ? 5.5 : -5.5;
      this.spawnUnit(uIds.infantry, team, x + dirX, z + dirZ - 1.2);
      this.spawnUnit(uIds.infantry, team, x + dirX + 1.2, z + dirZ);
      this.spawnUnit(uIds.raider, team, x + dirX - 1.2, z + dirZ + 1.2);

      return hq;
    }

    spawnUnit(defId, team, x, z) {
      const cx = M.clamp(x, 3, this.map.size - 3);
      const cz = M.clamp(z, 3, this.map.size - 3);
      const u = new ENT.Unit(defId, team, cx, cz, this.map.getHeight(cx, cz));
      if (this.hasUpgrade(team, 'upg_hb_mech') && defId === 'hb_mech') {
        u.maxHp += 60; u.hp += 60;
      }
      if (this.hasUpgrade(team, 'upg_ae_mech') && defId === 'ae_mech') {
        u.maxShield += 50; u.shield += 50;
      }
      if (this.hasUpgrade(team, u.upgradeRef)) {
        if (u.role === 'caster') { u.maxEnergy += 40; u.energy += 25; }
        if (u.role === 'air') { u.maxHp += 40; u.hp += 40; }
      }
      this.units.push(u);
      return u;
    }

    spawnBuilding(defId, team, x, z, instant = false) {
      const b = new ENT.Building(defId, team, x, z, this.map.getHeight(x, z), instant);
      if (b.def.onFluxVent) {
        b.ventNode = this.resources.find(r => r.type === 'flux' && Math.hypot(r.x - x, r.z - z) < 3.2) || null;
      }
      this.buildings.push(b);
      this.recomputeInfluenceGrids();
      return b;
    }

    // ========================================================================
    // MAIN SIMULATION UPDATE
    // ========================================================================
    update(rawDt) {
      if (!this.running || this.paused || this.gameOver) return;
      const dt = Math.min(0.05, rawDt) * this.gameSpeed;
      this.time += dt;

      // Commander Energy Passive + Relay Regeneration!
      for (const teamKey of Object.keys(this.teams)) {
        const tId = Number(teamKey);
        const t = this.teams[tId];
        const ownedRelays = this.relays.filter(r => r.owner === tId).length;
        const relayEnergyMult = (this.mission.id === 10) ? 1.4 : 0.75;
        t.energy = Math.min(t.maxEnergy, t.energy + (1.1 + ownedRelays * relayEnergyMult) * dt);

        // Passive trickle income from Capturable Control Relays (Active Play Over Turtling!)
        if (ownedRelays > 0) {
          t.alloy += ownedRelays * 2.8 * dt;
          t.flux += ownedRelays * 1.3 * dt;
        }

        // Top-bar cooldowns
        for (const k of Object.keys(t.topCooldowns)) {
          if (t.topCooldowns[k] > 0) t.topCooldowns[k] = Math.max(0, t.topCooldowns[k] - dt);
        }
      }

      // Dialogues
      if (this.dialogueQueue.length > 0 && this.time >= this.dialogueQueue[0].time) {
        const dlg = this.dialogueQueue.shift();
        this.activeDialogue = dlg;
        this.dialogueTimer = 8.5;
        if (this.onDialogue) this.onDialogue(dlg);
      }
      if (this.dialogueTimer > 0) {
        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0 && this.onDialogue) {
          this.activeDialogue = null;
          this.onDialogue(null);
        }
      }

      // Update AI Players
      for (const ai of this.aiPlayers) {
        ai.update(dt, this);
      }

      // Update Buildings & Units
      for (const b of this.buildings) b.update(dt, this);
      for (const u of this.units) u.update(dt, this);

      // Update Control Relays Capture Progress
      this.updateRelays(dt);

      // Update Neutral Creep Camps
      this.updateCreepCamps();

      // Update Campaign Scripted Events
      this.updateSpecialEvents(dt);

      // Update Temporary Zones (Storms, Nano-Fields, Plagues, Scanner Sweeps)
      this.updateTempZones(dt);

      // Update AoE Telegraphs
      for (let i = this.telegraphs.length - 1; i >= 0; i--) {
        const tz = this.telegraphs[i];
        tz.elapsed += dt;
        if (tz.onTick) tz.onTick(dt);
        if (tz.elapsed >= tz.duration) {
          if (tz.onImpact) tz.onImpact();
          this.telegraphs.splice(i, 1);
        }
      }

      // Update Projectiles & Beams
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.isBeam) {
          p.life -= dt;
          p.alpha = Math.max(0, (p.life / p.maxLife) * 0.9);
          if (p.life <= 0) this.projectiles.splice(i, 1);
          continue;
        }
        if (p.target && !p.target.dead) {
          p.tx = p.target.x;
          p.tz = p.target.z;
          p.ty = p.target.y + (p.target.isFlying ? p.target.flyHeight : 0.85);
        }
        const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z;
        const dist = Math.hypot(dx, dy, dz);
        const step = p.speed * dt;
        if (dist <= step + 0.35) {
          if (p.onHit) {
            p.onHit();
          } else if (p.target && !p.target.dead && p.damage > 0) {
            p.target.takeDamage(p.damage, this, p.attacker);
          }
          this.spawnExplosion(p.tx, p.ty, p.tz, p.color, 4);
          this.projectiles.splice(i, 1);
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
          p.z += (dz / dist) * step;
          p.yaw = Math.atan2(dx, dz);
        }
      }

      // Update 3D Particles, Ground Decals, Dynamic Creep & Floating Texts
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.age += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        pt.vy += (pt.gravity != null ? pt.gravity : -9.5) * dt;
        if (pt.age >= pt.life) this.particles.splice(i, 1);
      }

      for (let i = this.groundDecals.length - 1; i >= 0; i--) {
        const gd = this.groundDecals[i];
        gd.age += dt;
        if (gd.age >= gd.life) this.groundDecals.splice(i, 1);
      }

      let creepExpired = false;
      for (let i = this.dynamicCreepPatches.length - 1; i >= 0; i--) {
        const cp = this.dynamicCreepPatches[i];
        cp.life -= dt;
        if (cp.life <= 0) {
          this.dynamicCreepPatches.splice(i, 1);
          creepExpired = true;
        }
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.age += dt;
        if (ft.age >= ft.life) this.floatingTexts.splice(i, 1);
      }

      // Clean dead entities periodically & update Fog of War
      this.fogTimer -= dt;
      if (this.fogTimer <= 0) {
        this.fogTimer = 0.14;
        this.units = this.units.filter(u => !u.dead);
        this.buildings = this.buildings.filter(b => !b.dead);
        if (creepExpired || this.dynamicCreepPatches.length > 0) {
          this.recomputeInfluenceGrids();
        }
        this.updateFogOfWar();
        this.renderer.updateOverlayTexture(this);
        this.checkObjectivesAndEndConditions();
      }
    }

    // ========================================================================
    // RELAYS, CREEP CAMPS & SCRIPTED CAMPAIGN EVENTS
    // ========================================================================
    updateRelays(dt) {
      for (const rel of this.relays) {
        const counts = {};
        for (const u of this.units) {
          if (u.dead || u.garrisonedIn || u.team === 3) continue;
          if (Math.hypot(u.x - rel.x, u.z - rel.z) <= rel.captureRadius) {
            counts[u.team] = (counts[u.team] || 0) + 1;
          }
        }
        const activeTeams = Object.keys(counts).map(Number);
        if (activeTeams.length === 1) {
          const t = activeTeams[0];
          if (rel.owner !== t) {
            rel.progress += dt * 0.22 * Math.min(3, counts[t]);
            if (rel.progress >= 1.0) {
              rel.owner = t;
              rel.progress = 1.0;
              if (t === 0) {
                this.spawnFloatingText(rel.x, rel.y + 3, rel.z, 'RELAY CAPTURED (+Income & Vision)', '#38bdf8');
                AUDIO.play('complete', this.playerFaction);
              }
            }
          }
        } else if (activeTeams.length === 0 && rel.owner === -1 && rel.progress > 0) {
          rel.progress = Math.max(0, rel.progress - dt * 0.08);
        }
      }

      if (this.relays.filter(r => r.owner === 0).length >= 2) {
        this.markObjective('capture_relays');
      }
    }

    updateCreepCamps() {
      for (const camp of this.creepCamps) {
        if (camp.cleared) continue;
        const alive = camp.guards.some(g => !g.dead);
        if (!alive) {
          camp.cleared = true;
          this.campsCleared++;
          if (this.campsCleared >= 2) this.markObjective('clear_camps');
          // Drop rich Resource Crate!
          this.crates.push({
            x: camp.x,
            z: camp.z,
            y: camp.y,
            alloy: camp.tier === 2 ? 175 : 115,
            flux: camp.tier === 2 ? 95 : 55,
            energy: 25
          });
          this.spawnFloatingText(camp.x, camp.y + 2.2, camp.z, 'CAMP CLEARED! COLLECT CRATE!', '#fbbf24');
        }
      }
    }

    collectCrate(crate, team) {
      this.addTeamResource(team, 'alloy', crate.alloy);
      this.addTeamResource(team, 'flux', crate.flux);
      if (this.teams[team]) {
        this.teams[team].energy = Math.min(this.teams[team].maxEnergy, this.teams[team].energy + crate.energy);
      }
      if (team === 0) {
        this.spawnFloatingText(crate.x, crate.y + 1.8, crate.z, `+${crate.alloy} Alloy +${crate.flux} Flux +${crate.energy} Energy!`, '#fde047');
        AUDIO.play('complete', this.playerFaction);
      }
    }

    updateSpecialEvents(dt) {
      const ev = this.mission && this.mission.specialEvent;
      if (!ev) return;
      this.specialEventTimer -= dt;
      if (this.specialEventTimer > 0) return;

      if (ev === 'convoys') {
        // Mission 2: Spawn an enemy Harvest Convoy crossing Ash Highway!
        this.specialEventTimer = 68;
        const cUnit = this.spawnUnit('hb_mech', 1, 86, 84);
        cUnit.name = 'Hellborn Flux Convoy';
        cUnit.isConvoy = true;
        cUnit.targetX = 90;
        cUnit.targetZ = 22;
        cUnit.state = 'move';
        const escort = this.spawnUnit('hb_raider', 1, 84, 84);
        escort.targetX = 90; escort.targetZ = 22; escort.state = 'attack_move';
        this.notifyAlert('Enemy Flux Convoy crossing the southeast highway!', 86, 84);
      } else if (ev === 'meteor_tremors') {
        // Mission 3: Telegraphed Volcanic Meteors in central battlefield!
        this.specialEventTimer = 46;
        for (let i = 0; i < 3; i++) {
          const mx = 36 + Math.random() * 40;
          const mz = 36 + Math.random() * 40;
          this.spawnTelegraph({
            x: mx, z: mz, radius: 4.8, duration: 2.8, isWarning: true,
            color: [1.0, 0.35, 0.1],
            onImpact: () => {
              this.dealAreaDamage(mx, mz, 4.8, 120, -1, false, null);
              this.spawnExplosion(mx, this.map.getHeight(mx, mz) + 0.6, mz, [1.0, 0.4, 0.1], 18);
              AUDIO.play('explosion');
            }
          });
        }
        this.notifyAlert('Volcanic Meteor Shower incoming in mid-sector!', 56, 56);
      } else if (ev === 'rift_anomalies' || ev === 'starforge_pulses') {
        this.specialEventTimer = 50;
        for (let i = 0; i < 2; i++) {
          const rx = 38 + Math.random() * 36;
          const rz = 38 + Math.random() * 36;
          this.spawnTelegraph({
            x: rx, z: rz, radius: 5.2, duration: 2.6, isWarning: true,
            color: [0.3, 0.85, 1.0],
            onImpact: () => {
              this.dealAreaDamage(rx, rz, 5.2, 110, -1, true, null);
              this.spawnExplosion(rx, this.map.getHeight(rx, rz) + 0.8, rz, [0.3, 0.9, 1.0], 16);
              AUDIO.play('orbital');
            }
          });
        }
      }
    }

    // ========================================================================
    // TOP-BAR COMMANDER CALLDOWNS & UNIT MICRO ABILITIES
    // ========================================================================
    castTopBarAbility(abilityId, wx, wz, team = 0) {
      const f = CFG.FACTIONS[this.teams[team].faction];
      const ab = f.topBar.find(a => a.id === abilityId);
      if (!ab) return false;

      const t = this.teams[team];
      if ((t.topCooldowns[abilityId] || 0) > 0 || t.energy < ab.cost) return false;

      // Require active vision for Drop-Pods & Creep Cyst
      if ((abilityId === 'drop_pods' || abilityId === 'cinder_eruption') && team === 0 && !this.isVisible(wx, wz)) {
        this.spawnFloatingText(wx, this.map.getHeight(wx, wz) + 2, wz, 'REQUIRES ACTIVE VISION!', '#f43f5e');
        return false;
      }

      t.energy -= ab.cost;
      t.topCooldowns[abilityId] = ab.cooldown;

      const y = this.map.getHeight(wx, wz);

      if (abilityId === 'scanner_sweep') {
        AUDIO.play('spell', f.id);
        this.tempZones.push({ kind: 'scanner', team, x: wx, z: wz, radius: ab.radius, life: 14 });
        this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius, duration: 14, isWarning: false, color: [0.25, 0.85, 1.0] });
        this.spawnFloatingText(wx, y + 2.5, wz, 'SCANNER SWEEP ACTIVE', '#38bdf8');
      } else if (abilityId === 'drop_pods') {
        AUDIO.play('orbital', f.id);
        this.spawnTelegraph({
          x: wx, z: wz, radius: ab.radius, duration: 1.2, isWarning: true, skyBeam: true, skyBeamWidth: 0.8,
          color: [0.35, 0.85, 1.0],
          onImpact: () => {
            this.dealAreaDamage(wx, wz, ab.radius, 55, team, false, null);
            for (const u of this.units) {
              if (!u.dead && u.team !== team && Math.hypot(u.x - wx, u.z - wz) <= ab.radius) u.stunTimer = 2.0;
            }
            this.spawnUnit('vg_trooper', team, wx - 1.0, wz);
            this.spawnUnit('vg_trooper', team, wx + 1.0, wz);
            this.spawnExplosion(wx, y + 0.5, wz, [0.4, 0.85, 1.0], 16);
            AUDIO.play('explosion');
          }
        });
      } else if (abilityId === 'hammer_beam') {
        AUDIO.play('orbital', f.id);
        this.spawnTelegraph({
          x: wx, z: wz, radius: ab.radius, duration: 2.2, isWarning: true,
          color: [0.25, 0.82, 1.0],
          onImpact: () => {
            this.dealAreaDamage(wx, wz, ab.radius, 260, team, true, null);
            this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius * 0.65, duration: 0.9, isWarning: false, skyBeam: true, skyBeamWidth: 1.9, color: [0.4, 0.92, 1.0] });
            this.spawnExplosion(wx, y + 0.8, wz, [0.4, 0.9, 1.0], 26);
            AUDIO.play('explosion');
          }
        });
      } else if (abilityId === 'cinder_eruption') {
        AUDIO.play('build', f.id);
        const pod = this.spawnBuilding('hb_bastion', team, wx, wz, true);
        pod.name = 'Erupted Creep Spine';
        this.tempZones.push({ kind: 'temp_building', building: pod, life: 35 });
        this.spawnFloatingText(wx, y + 2.5, wz, 'CREEP CYST ERUPTED!', '#fb7185');
      } else if (abilityId === 'frenzy_roar') {
        AUDIO.play('spell', f.id);
        this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius, duration: 1.2, isWarning: false, color: [1.0, 0.35, 0.25] });
        for (const u of this.units) {
          if (!u.dead && u.team === team && Math.hypot(u.x - wx, u.z - wz) <= ab.radius) {
            u.buffTimer = 11;
            u.buffType = 'roar';
          }
        }
        this.spawnFloatingText(wx, y + 2.5, wz, 'BLOODLUST ROAR!', '#f43f5e');
      } else if (abilityId === 'hellfire_meteor') {
        AUDIO.play('orbital', f.id);
        this.spawnTelegraph({
          x: wx, z: wz, radius: ab.radius, duration: 2.4, isWarning: true,
          color: [1.0, 0.32, 0.12],
          onImpact: () => {
            this.dealAreaDamage(wx, wz, ab.radius, 280, team, true, null);
            this.tempZones.push({ kind: 'dot_enemy', team, x: wx, z: wz, radius: ab.radius * 0.85, dps: 18, life: 5.0 });
            this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius * 0.85, duration: 5.0, isWarning: false, color: [1.0, 0.38, 0.1] });
            this.spawnExplosion(wx, y + 0.8, wz, [1.0, 0.42, 0.12], 28);
            AUDIO.play('explosion');
          }
        });
      } else if (abilityId === 'chrono_surge') {
        AUDIO.play('spell', f.id);
        let boosted = 0;
        for (const b of this.buildings) {
          if (!b.dead && b.team === team && Math.hypot(b.x - wx, b.z - wz) <= ab.radius + b.radius) {
            b.chronoTimer = 16;
            boosted++;
          }
        }
        if (boosted > 0 && team === 0) this.markObjective('chrono_use');
        this.spawnFloatingText(wx, y + 2.6, wz, 'CHRONO SURGE (+100% SPEED)!', '#22d3ee');
      } else if (abilityId === 'aegis_dome') {
        AUDIO.play('spell', f.id);
        this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius, duration: 1.8, isWarning: false, color: [0.2, 0.95, 1.0] });
        for (const u of this.units) {
          if (!u.dead && u.team === team && Math.hypot(u.x - wx, u.z - wz) <= ab.radius) {
            u.heal(90);
            u.buffTimer = 10;
            u.buffType = 'aegis';
          }
        }
        this.spawnFloatingText(wx, y + 2.5, wz, 'AEGIS SANCTUARY!', '#facc15');
      } else if (abilityId === 'solar_lance') {
        AUDIO.play('orbital', f.id);
        this.spawnTelegraph({
          x: wx, z: wz, radius: ab.radius, duration: 2.1, isWarning: true,
          color: [0.98, 0.85, 0.2],
          onImpact: () => {
            this.dealAreaDamage(wx, wz, ab.radius, 270, team, true, null);
            for (const u of this.units) {
              if (!u.dead && u.team !== team && Math.hypot(u.x - wx, u.z - wz) <= ab.radius) {
                u.energy = 0;
                u.shield = Math.max(0, u.shield - 80);
              }
            }
            this.spawnTelegraph({ x: wx, z: wz, radius: ab.radius * 0.6, duration: 0.9, isWarning: false, skyBeam: true, skyBeamWidth: 1.8, color: [1.0, 0.9, 0.3] });
            this.spawnExplosion(wx, y + 0.8, wz, [1.0, 0.88, 0.25], 26);
            AUDIO.play('explosion');
          }
        });
      }
      return true;
    }

    castUnitAbility(unit, slot = 'primary', wx = null, wz = null) {
      if (!unit || unit.dead) return false;
      const ab = slot === 'secondary' ? unit.def.secondaryAbility : unit.def.ability;
      if (!ab) return false;

      if (ab.requiresUpgrade && !this.hasUpgrade(unit.team, ab.requiresUpgrade)) return false;
      const cdProp = slot === 'secondary' ? 'secondaryCooldown' : 'abilityCooldown';
      if (unit[cdProp] > 0) return false;
      if (ab.energyCost && unit.energy < ab.energyCost) return false;

      if (ab.energyCost) unit.energy -= ab.energyCost;
      if (ab.hpCost && unit.hp > ab.hpCost + 5) unit.hp -= ab.hpCost;
      unit[cdProp] = ab.cooldown;

      const tx = wx != null ? wx : unit.x;
      const tz = wz != null ? wz : unit.z;
      const ty = this.map.getHeight(tx, tz);

      switch (ab.id) {
        // Worker Active Macro Abilities!
        case 'overdrive_rig':
        case 'blood_surge':
        case 'harmonic_siphon':
          unit.buffTimer = ab.duration;
          unit.buffType = 'macro';
          if (ab.id === 'harmonic_siphon') unit.shield = unit.maxShield;
          if (unit.team === 0) {
            this.spawnFloatingText(unit.x, unit.y + 1.8, unit.z, `${ab.name}!`, '#38bdf8');
            AUDIO.play('spell', unit.faction);
          }
          break;

        // Infantry Micro Buffs
        case 'stim_surge':
          unit.buffTimer = ab.duration;
          unit.buffType = 'stim';
          AUDIO.play('click', unit.faction);
          break;
        case 'cinder_leap':
          unit.buffTimer = ab.duration;
          unit.buffType = 'damage';
          AUDIO.play('click', unit.faction);
          break;
        case 'prism_overcharge':
          unit.shield = Math.min(unit.maxShield, unit.shield + 35);
          unit.buffTimer = ab.duration;
          unit.buffType = 'stim';
          AUDIO.play('spell', unit.faction);
          break;

        // Fast Raider Mid/Late-Game Scaled Abilities!
        case 'emp_canister': {
          const foe = this.findClosestEnemy(tx, tz, 8.5, unit.team, false) || { x: tx, z: tz };
          this.spawnTelegraph({ x: foe.x, z: foe.z, radius: 3.8, duration: 0.7, isWarning: false, color: [0.2, 0.95, 1.0] });
          for (const u of this.units) {
            if (!u.dead && u.team !== unit.team && Math.hypot(u.x - foe.x, u.z - foe.z) <= 3.8) {
              u.shield = Math.max(0, u.shield - 70);
              u.energy = Math.max(0, u.energy - 50);
              u.slowTimer = 5.0;
              u.takeDamage(22, this, unit);
            }
          }
          this.spawnFloatingText(foe.x, ty + 1.8, foe.z, 'EMP MAG-BLAST!', '#22d3ee');
          AUDIO.play('spell', unit.faction);
          break;
        }
        case 'rending_pounce': {
          const foe = this.findClosestEnemy(tx, tz, 7.5, unit.team, false);
          const px = foe ? foe.x : tx, pz = foe ? foe.z : tz;
          if (this.map.isWalkableGround(px, pz)) {
            unit.x = px - 0.6; unit.z = pz - 0.6; unit.y = this.map.getHeight(unit.x, unit.z);
          }
          for (const u of this.units) {
            if (!u.dead && u.team !== unit.team && Math.hypot(u.x - px, u.z - pz) <= 3.2) {
              u.armorShredTimer = 7.0;
              u.takeDamage(45, this, unit);
            }
          }
          this.spawnFloatingText(px, ty + 1.8, pz, 'RENDING CLAWS (-3 ARMOR)!', '#fb7185');
          AUDIO.play('shoot_heavy', unit.faction);
          break;
        }
        case 'phase_blink': {
          const dx = tx - unit.x, dz = tz - unit.z;
          const d = Math.hypot(dx, dz) || 1;
          const step = Math.min(8.5, d);
          const bx = M.clamp(unit.x + (dx / d) * step, 3, this.map.size - 3);
          const bz = M.clamp(unit.z + (dz / d) * step, 3, this.map.size - 3);
          if (this.map.isWalkableGround(bx, bz)) {
            const ox = unit.x, oy = unit.y + 0.65, oz = unit.z;
            this.spawnGroundDecal('portal', ox, oz, 1.15, [0.18, 0.78, 1.0], 0.55);
            unit.x = bx; unit.z = bz; unit.y = this.map.getHeight(bx, bz);
            unit.shield = Math.min(unit.maxShield, unit.shield + 30);
            // Dissolve into streak of radiant light + geometric exit portal!
            this.spawnBeam(ox, oy, oz, bx, unit.y + 0.65, bz, [0.22, 0.82, 1.0], 0.28, 0.35);
            this.spawnGroundDecal('portal', bx, bz, 1.25, [0.90, 0.76, 0.32], 0.65);
            this.spawnExplosion(bx, unit.y + 0.65, bz, [0.68, 0.42, 1.0], 8);
            // Null-Disrupt nearby enemy Modular Bastions!
            for (const b of this.buildings) {
              if (!b.dead && b.team !== unit.team && b.isModularDefense && Math.hypot(b.x - bx, b.z - bz) <= 5.5) {
                b.disabledTimer = 4.5;
                this.spawnFloatingText(b.x, b.y + 2.6, b.z, 'BASTION DISRUPTED!', '#facc15');
              }
            }
            AUDIO.play('spell', unit.faction);
          }
          break;
        }

        // Heavy Mech Active Artillery
        case 'siege_barrage':
        case 'lava_belch':
        case 'prism_nova': {
          const foe = this.findClosestEnemy(tx, tz, 11.5, unit.team, false) || { x: tx, z: tz };
          this.spawnTelegraph({
            x: foe.x, z: foe.z, radius: 3.4, duration: 0.95, isWarning: true,
            color: unit.def.projColor || [1.0, 0.6, 0.2],
            onImpact: () => {
              this.dealAreaDamage(foe.x, foe.z, 3.4, 98, unit.team, false, unit);
              this.spawnExplosion(foe.x, this.map.getHeight(foe.x, foe.z) + 0.6, foe.z, unit.def.projColor, 14);
              AUDIO.play('explosion');
            }
          });
          break;
        }

        // Air Thruster / Dive
        case 'afterburner':
        case 'wing_gust':
        case 'phase_glide':
          unit.buffTimer = ab.duration;
          unit.buffType = 'afterburner';
          if (ab.id === 'phase_glide') unit.shield = unit.maxShield;
          AUDIO.play('spell', unit.faction);
          break;

        // Spellcaster High-Micro Spells!
        case 'nano_field':
          this.tempZones.push({ kind: 'heal_ally', team: unit.team, x: tx, z: tz, radius: 4.0, hps: 16, life: 6.0, amberBeamFrom: unit });
          this.spawnTelegraph({ x: tx, z: tz, radius: 4.0, duration: 6.0, isWarning: false, color: [1.0, 0.70, 0.14] });
          this.spawnBeam(unit.x, unit.y + 1.0, unit.z, tx, ty + 0.3, tz, [1.0, 0.68, 0.14], 0.14, 0.45);
          AUDIO.play('spell', unit.faction);
          break;
        case 'lockdown_pulse':
          this.spawnTelegraph({
            x: tx, z: tz, radius: 3.6, duration: 0.65, isWarning: true, color: [1.0, 0.55, 0.12],
            onImpact: () => {
              this.dealAreaDamage(tx, tz, 3.6, 75, unit.team, true, unit);
              for (const u of this.units) {
                if (!u.dead && u.team !== unit.team && Math.hypot(u.x - tx, u.z - tz) <= 3.6) u.stunTimer = 2.5;
              }
              this.spawnExplosion(tx, ty + 0.6, tz, [1.0, 0.72, 0.18], 12);
            }
          });
          AUDIO.play('spell', unit.faction);
          break;
        case 'acid_plague':
          this.tempZones.push({ kind: 'plague', team: unit.team, x: tx, z: tz, radius: 3.9, dps: 24, life: 5.0 });
          this.spawnTelegraph({ x: tx, z: tz, radius: 3.9, duration: 5.0, isWarning: false, color: [0.46, 0.98, 0.16] });
          AUDIO.play('spell', unit.faction);
          break;
        case 'blood_mend':
          this.spawnTelegraph({ x: tx, z: tz, radius: 4.2, duration: 1.2, isWarning: false, color: [0.92, 0.18, 0.72] });
          for (const u of this.units) {
            if (!u.dead && u.team === unit.team && Math.hypot(u.x - tx, u.z - tz) <= 4.2) {
              u.heal(90);
              u.buffTimer = 6.0;
              u.buffType = 'stim';
            }
          }
          AUDIO.play('spell', unit.faction);
          break;
        case 'psionic_storm':
          if (unit.team === 0) this.markObjective('storm_cast');
          this.tempZones.push({ kind: 'dot_enemy', team: unit.team, x: tx, z: tz, radius: 3.9, dps: 36, life: 3.5 });
          this.spawnTelegraph({ x: tx, z: tz, radius: 3.9, duration: 3.5, isWarning: false, color: [0.22, 0.80, 1.0] });
          this.spawnFloatingText(tx, ty + 2.2, tz, '⚡ GEOMETRIC WARP-STORM!', '#38bdf8');
          AUDIO.play('orbital', unit.faction);
          break;
        case 'harmonic_ward':
          this.spawnTelegraph({ x: tx, z: tz, radius: 4.5, duration: 1.4, isWarning: false, color: [0.90, 0.76, 0.32] });
          for (const u of this.units) {
            if (!u.dead && u.team === unit.team && Math.hypot(u.x - tx, u.z - tz) <= 4.5) {
              u.heal(85);
              // Visible golden-cerulean light tether!
              this.spawnBeam(unit.x, unit.y + 1.4, unit.z, u.x, u.y + 0.8, u.z, [0.18, 0.78, 1.0], 0.12, 0.45);
            }
          }
          AUDIO.play('spell', unit.faction);
          break;
        default:
          break;
      }
      return true;
    }

    updateTempZones(dt) {
      for (let i = this.tempZones.length - 1; i >= 0; i--) {
        const z = this.tempZones[i];
        z.life -= dt;
        if (z.kind === 'scanner') {
          for (const u of this.units) {
            if (!u.dead && u.team !== z.team && Math.hypot(u.x - z.x, u.z - z.z) <= z.radius) {
              u.markedTimer = 1.0;
            }
          }
        } else if (z.kind === 'heal_ally') {
          for (const u of this.units) {
            if (!u.dead && !u.garrisonedIn && u.team === z.team && Math.hypot(u.x - z.x, u.z - z.z) <= z.radius) {
              u.heal(z.hps * dt);
            }
          }
        } else if (z.kind === 'dot_enemy' || z.kind === 'plague') {
          for (const u of this.units) {
            if (!u.dead && !u.garrisonedIn && u.team !== z.team && Math.hypot(u.x - z.x, u.z - z.z) <= z.radius) {
              u.takeDamage(z.dps * dt, this, null);
              if (z.kind === 'plague') u.armorShredTimer = 2.0;
            }
          }
        } else if (z.kind === 'temp_building') {
          if (z.life <= 0 && z.building && !z.building.dead) {
            z.building.dead = true;
            this.recomputeInfluenceGrids();
          }
        }
        if (z.life <= 0) this.tempZones.splice(i, 1);
      }
    }

    // ========================================================================
    // CONSTRUCTION, PRODUCTION, UPGRADES & ASYMMETRIC PLACEMENT RULES
    // ========================================================================
    canPlaceBuilding(defId, wx, wz, team = 0) {
      const def = CFG.BUILDINGS[defId];
      if (!def) return false;
      if (wx < 4 || wz < 4 || wx > this.map.size - 4 || wz > this.map.size - 4) return false;

      // Tech requirement check
      if (def.requires) {
        const hasReq = this.buildings.some(b => !b.dead && !b.isConstructing && b.team === team && b.defId === def.requires);
        if (!hasReq) return false;
      }

      // Flux Refinery must sit directly on an unclaimed Flux Vent!
      if (def.onFluxVent) {
        const vent = this.resources.find(r => r.type === 'flux' && r.amount > 0 && Math.hypot(r.x - wx, r.z - wz) < 2.8);
        if (!vent) return false;
        const occupied = this.buildings.some(b => !b.dead && b.role === 'refinery' && Math.hypot(b.x - vent.x, b.z - vent.z) < 2.5);
        return !occupied;
      }

      if (!this.map.isWalkableGround(wx, wz)) return false;

      // Asymmetric Faction Placement Rules!
      if (def.faction === 'hellborn' && !def.ignoresCreepReq) {
        if (!this.isOnCreep(wx, wz)) return false;
      }
      if (def.faction === 'aetherian' && !def.ignoresPylonReq) {
        if (!this.isInsidePylonField(wx, wz, team)) return false;
      }

      // Collision vs other buildings & mineral nodes
      for (const b of this.buildings) {
        if (b.dead) continue;
        if (Math.hypot(b.x - wx, b.z - wz) < b.radius + def.radius + 0.8) return false;
      }
      for (const r of this.resources) {
        if (r.amount <= 0) continue;
        const minGap = def.role === 'hq' ? 5.2 : 2.3;
        if (Math.hypot(r.x - wx, r.z - wz) < minGap) return false;
      }
      return true;
    }

    placeBuildingOrder(defId, wx, wz, team = 0, candidateWorkers = null) {
      const def = CFG.BUILDINGS[defId];
      if (!def) return false;

      // Snap Refinery onto exact Flux Vent center
      let px = wx, pz = wz;
      if (def.onFluxVent) {
        const vent = this.resources.find(r => r.type === 'flux' && r.amount > 0 && Math.hypot(r.x - wx, r.z - wz) < 3.2);
        if (!vent) return false;
        px = vent.x; pz = vent.z;
      }

      if (!this.canPlaceBuilding(defId, px, pz, team)) return false;

      const res = this.teams[team];
      if (res.alloy < def.costAlloy || res.flux < (def.costFlux || 0)) return false;

      let builders = candidateWorkers;
      if (!builders || builders.length === 0) {
        builders = this.units.filter(u => !u.dead && !u.garrisonedIn && u.team === team && u.role === 'worker');
      }
      if (builders.length === 0) return false;

      res.alloy -= def.costAlloy;
      res.flux -= (def.costFlux || 0);

      const bld = this.spawnBuilding(defId, team, px, pz, false);

      // Assign closest worker (or selected workers for Vanguard multi-build!)
      builders.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
      const assigned = def.faction === 'vanguard' ? builders.slice(0, 2) : [builders[0]];
      for (const w of assigned) {
        w.buildTarget = bld;
        w.state = 'build';
      }

      if (team === 0) AUDIO.play('build', def.faction);
      return true;
    }

    queueUnit(building, unitDefId) {
      if (!building || building.dead || building.isConstructing || building.queue.length >= 5) return false;
      const uDef = CFG.UNITS[unitDefId];
      if (!uDef) return false;
      const res = this.teams[building.team];
      if (res.alloy < uDef.costAlloy || res.flux < (uDef.costFlux || 0)) return false;

      res.alloy -= uDef.costAlloy;
      res.flux -= (uDef.costFlux || 0);
      building.queue.push({
        kind: 'unit',
        id: unitDefId,
        progress: 0,
        totalTime: uDef.buildTime,
        costAlloy: uDef.costAlloy,
        costFlux: uDef.costFlux || 0
      });
      if (building.team === 0) AUDIO.play('click', building.faction);
      return true;
    }

    queueUpgrade(building, upgId) {
      if (!building || building.dead || building.isConstructing || building.queue.length >= 5) return false;
      if (this.hasUpgrade(building.team, upgId) || this.isUpgradeQueued(building.team, upgId)) return false;
      const upg = CFG.UPGRADES[upgId];
      if (!upg) return false;

      const res = this.teams[building.team];
      if (res.alloy < upg.costAlloy || res.flux < (upg.costFlux || 0)) return false;

      res.alloy -= upg.costAlloy;
      res.flux -= (upg.costFlux || 0);
      building.queue.push({
        kind: 'upgrade',
        id: upgId,
        progress: 0,
        totalTime: upg.researchTime,
        costAlloy: upg.costAlloy,
        costFlux: upg.costFlux || 0
      });
      if (building.team === 0) AUDIO.play('click', building.faction);
      return true;
    }

    spawnTrainedUnit(building, unitDefId) {
      const ang = Math.atan2(building.rallyZ - building.z, building.rallyX - building.x);
      const sx = building.x + Math.cos(ang) * (building.radius + 1.2);
      const sz = building.z + Math.sin(ang) * (building.radius + 1.2);
      const u = this.spawnUnit(unitDefId, building.team, sx, sz);

      if (u.role === 'worker') {
        const ore = this.findNearestResource(u.x, u.z, 'alloy', u.team);
        if (ore) {
          u.harvestNode = ore;
          u.carryingType = 'alloy';
          u.state = 'harvest';
        }
      } else {
        u.targetX = building.rallyX;
        u.targetZ = building.rallyZ;
        u.state = 'attack_move';
      }

      if (building.team === 0) {
        if (unitDefId === 'vg_mech' || unitDefId === 'vg_caster') this.markObjective('field_tier2');
        if (unitDefId === 'hb_air' || unitDefId === 'hb_caster') {
          const cnt = this.units.filter(x => !x.dead && x.team === 0 && (x.defId === 'hb_air' || x.defId === 'hb_caster')).length;
          if (cnt >= 3) this.markObjective('hatch_air');
        }
        AUDIO.play('complete', building.faction);
      }
    }

    completeUpgrade(team, upgId, building) {
      if (!this.teams[team]) return;
      this.teams[team].upgrades.add(upgId);
      // Retroactively apply stat increases + Hellborn Morphing Cocoon swelling!
      for (const u of this.units) {
        if (u.dead || u.team !== team) continue;
        if (upgId === 'upg_hb_mech' && u.defId === 'hb_mech') { u.maxHp += 60; u.hp += 60; u.morphCocoonTimer = 1.2; }
        if (upgId === 'upg_ae_mech' && u.defId === 'ae_mech') { u.maxShield += 50; u.shield += 50; }
        if (u.upgradeRef === upgId) {
          if (u.faction === 'hellborn') u.morphCocoonTimer = 1.15; // Visibly swells in bubbling creep cocoon!
          if (u.role === 'caster') { u.maxEnergy += 40; u.energy += 30; }
          if (u.role === 'air') { u.maxHp += 40; u.hp += 40; }
        }
      }
      if (team === 0) {
        if (upgId === 'upg_vg_raider') this.markObjective('raider_upg');
        if (upgId === 'upg_ae_raider') this.markObjective('blink_upg');
        const upg = CFG.UPGRADES[upgId];
        this.spawnFloatingText(building.x, building.y + 2.8, building.z, `★ ${upg.name} COMPLETE!`, '#facc15');
        AUDIO.play('complete', this.playerFaction);
      }
    }

    onBuildingCompleted(b) {
      this.recomputeInfluenceGrids();
      if (b.team === 0) {
        if (b.defId === 'hb_supply') {
          const cnt = this.buildings.filter(x => !x.dead && !x.isConstructing && x.team === 0 && x.defId === 'hb_supply').length;
          if (cnt >= 3) this.markObjective('spread_spires');
        }
        AUDIO.play('complete', b.faction);
      }
    }

    onUnitKilled(unit, killer) {
      const uy = unit.y + (unit.isFlying ? unit.flyHeight : 0.65);
      // Cross-Faction Readability Matrix Death Feedback!
      if (unit.faction === 'hellborn') {
        // Bursting neon-green acid sacs + crimson ichor + severed bone/chitin fragments!
        this.spawnExplosion(unit.x, uy, unit.z, [0.46, 0.98, 0.16], 6);
        this.spawnExplosion(unit.x, uy, unit.z, [0.60, 0.54, 0.44], 4);
        this.spawnGroundDecal('slime', unit.x, unit.z, unit.radius * 1.4, [0.40, 0.88, 0.16], 4.0);
      } else if (unit.faction === 'aetherian') {
        // Shattering prismatic cerulean/violet light shards & collapsing ring!
        this.spawnExplosion(unit.x, uy, unit.z, [0.18, 0.78, 1.0], 6);
        this.spawnExplosion(unit.x, uy, unit.z, [0.92, 0.94, 0.98], 5);
        this.spawnGroundDecal('portal', unit.x, unit.z, unit.radius * 1.3, [0.68, 0.38, 1.0], 0.75);
      } else {
        // Vanguard metallic shrapnel + orange sparks + dark smoke!
        this.spawnExplosion(unit.x, uy, unit.z, [1.0, 0.62, 0.14], 7);
        this.spawnRiseParticle(unit.x, uy, unit.z, [0.22, 0.23, 0.25], 0.35, 0.9);
      }

      if (unit.selected) {
        unit.selected = false;
        this.syncSelectionLists();
      }
      if (killer && killer.team != null && this.teams[killer.team]) {
        const kt = this.teams[killer.team];
        const gain = kt.faction === 'hellborn' ? 4.5 : 2.0;
        kt.energy = Math.min(kt.maxEnergy, kt.energy + gain);
      }
      if (unit.isConvoy && killer && killer.team === 0) {
        this.addTeamResource(0, 'alloy', 180);
        this.addTeamResource(0, 'flux', 90);
        this.spawnFloatingText(unit.x, unit.y + 2.5, unit.z, 'CONVOY DESTROYED! +180 Alloy +90 Flux!', '#fde047');
        AUDIO.play('complete', this.playerFaction);
      }
    }

    onBuildingDestroyed(building, killer) {
      if (building.faction === 'hellborn') {
        this.spawnExplosion(building.x, building.y + 1.2, building.z, [0.46, 0.98, 0.16], 16);
        this.spawnExplosion(building.x, building.y + 1.0, building.z, [0.55, 0.10, 0.16], 10);
      } else if (building.faction === 'aetherian') {
        this.spawnExplosion(building.x, building.y + 1.4, building.z, [0.18, 0.78, 1.0], 16);
        this.spawnExplosion(building.x, building.y + 1.4, building.z, [0.90, 0.76, 0.32], 10);
      } else {
        this.spawnExplosion(building.x, building.y + 1.2, building.z, [1.0, 0.52, 0.12], 20);
        this.spawnRiseParticle(building.x, building.y + 1.5, building.z, [0.18, 0.19, 0.22], 0.55, 1.3);
      }
      AUDIO.play('explosion', building.faction);
      if (building.selected) {
        building.selected = false;
        this.syncSelectionLists();
      }
      this.recomputeInfluenceGrids();
      this.checkObjectivesAndEndConditions();
    }

    // ========================================================================
    // FOG OF WAR, INFLUENCE GRIDS & FAST A* GROUND PATHFINDING
    // ========================================================================
    recomputeInfluenceGrids() {
      const S = this.gridS;
      const cell = this.map.size / S;
      this.creepGrid.fill(0);
      this.pylonGrid.fill(0);
      this.navBlocked.fill(0);

      for (let gz = 0; gz < S; gz++) {
        for (let gx = 0; gx < S; gx++) {
          const wx = (gx + 0.5) * cell;
          const wz = (gz + 0.5) * cell;
          if (!this.map.isWalkableGround(wx, wz)) {
            this.navBlocked[gz * S + gx] = 1;
          }
        }
      }

      for (const b of this.buildings) {
        if (b.dead) continue;
        // Mark nav obstacle
        const cgx = Math.floor(b.x / cell);
        const cgz = Math.floor(b.z / cell);
        const cr = Math.max(1, Math.round(b.radius / cell));
        for (let dz = -cr; dz <= cr; dz++) {
          for (let dx = -cr; dx <= cr; dx++) {
            const nx = cgx + dx, nz = cgz + dz;
            if (nx >= 0 && nx < S && nz >= 0 && nz < S) {
              this.navBlocked[nz * S + nx] = 1;
            }
          }
        }

        if (b.isConstructing) continue;

        // Hellborn Creep radius
        if (b.def.creepRadius) {
          const rCells = Math.ceil(b.def.creepRadius / cell);
          for (let dz = -rCells; dz <= rCells; dz++) {
            for (let dx = -rCells; dx <= rCells; dx++) {
              const nx = cgx + dx, nz = cgz + dz;
              if (nx >= 0 && nx < S && nz >= 0 && nz < S) {
                const wx = (nx + 0.5) * cell, wz = (nz + 0.5) * cell;
                if (Math.hypot(wx - b.x, wz - b.z) <= b.def.creepRadius) {
                  this.creepGrid[nz * S + nx] = 1;
                }
              }
            }
          }
        }

        // Aetherian Pylon Power Matrix (shown for player or checked per team)
        if (b.def.pylonRadius && b.team === 0) {
          const rCells = Math.ceil(b.def.pylonRadius / cell);
          for (let dz = -rCells; dz <= rCells; dz++) {
            for (let dx = -rCells; dx <= rCells; dx++) {
              const nx = cgx + dx, nz = cgz + dz;
              if (nx >= 0 && nx < S && nz >= 0 && nz < S) {
                const wx = (nx + 0.5) * cell, wz = (nz + 0.5) * cell;
                if (Math.hypot(wx - b.x, wz - b.z) <= b.def.pylonRadius) {
                  this.pylonGrid[nz * S + nx] = 1;
                }
              }
            }
          }
        }
      }

      // Blight Creep-Weaver Dynamic Secreted Creep Patches!
      for (const cp of this.dynamicCreepPatches) {
        const cgx = Math.floor(cp.x / cell);
        const cgz = Math.floor(cp.z / cell);
        const rCells = Math.ceil(cp.radius / cell);
        for (let dz = -rCells; dz <= rCells; dz++) {
          for (let dx = -rCells; dx <= rCells; dx++) {
            const nx = cgx + dx, nz = cgz + dz;
            if (nx >= 0 && nx < S && nz >= 0 && nz < S) {
              const wx = (nx + 0.5) * cell, wz = (nz + 0.5) * cell;
              if (Math.hypot(wx - cp.x, wz - cp.z) <= cp.radius) {
                this.creepGrid[nz * S + nx] = 1;
              }
            }
          }
        }
      }
    }

    updateFogOfWar() {
      const S = this.gridS;
      const cell = this.map.size / S;
      for (let i = 0; i < S * S; i++) {
        if (this.fogGrid[i] === 2) this.fogGrid[i] = 1;
      }

      const revealCircle = (wx, wz, radius) => {
        const cgx = Math.floor(wx / cell);
        const cgz = Math.floor(wz / cell);
        const rCells = Math.ceil(radius / cell);
        for (let dz = -rCells; dz <= rCells; dz++) {
          for (let dx = -rCells; dx <= rCells; dx++) {
            const nx = cgx + dx, nz = cgz + dz;
            if (nx >= 0 && nx < S && nz >= 0 && nz < S) {
              const px = (nx + 0.5) * cell, pz = (nz + 0.5) * cell;
              if ((px - wx) * (px - wx) + (pz - wz) * (pz - wz) <= radius * radius) {
                this.fogGrid[nz * S + nx] = 2;
              }
            }
          }
        }
      };

      for (const u of this.units) {
        if (!u.dead && !u.garrisonedIn && u.team === 0) revealCircle(u.x, u.z, u.sight);
      }
      for (const b of this.buildings) {
        if (!b.dead && b.team === 0) revealCircle(b.x, b.z, b.sight);
      }
      for (const rel of this.relays) {
        if (rel.owner === 0) revealCircle(rel.x, rel.z, 13.5);
      }
      for (const tz of this.tempZones) {
        if (tz.kind === 'scanner' && tz.team === 0) revealCircle(tz.x, tz.z, tz.radius);
      }
    }

    isVisible(wx, wz) {
      const gx = M.clamp(Math.floor((wx / this.map.size) * this.gridS), 0, this.gridS - 1);
      const gz = M.clamp(Math.floor((wz / this.map.size) * this.gridS), 0, this.gridS - 1);
      return this.fogGrid[gz * this.gridS + gx] === 2;
    }

    isExplored(wx, wz) {
      const gx = M.clamp(Math.floor((wx / this.map.size) * this.gridS), 0, this.gridS - 1);
      const gz = M.clamp(Math.floor((wz / this.map.size) * this.gridS), 0, this.gridS - 1);
      return this.fogGrid[gz * this.gridS + gx] >= 1;
    }

    isOnCreep(wx, wz) {
      const gx = M.clamp(Math.floor((wx / this.map.size) * this.gridS), 0, this.gridS - 1);
      const gz = M.clamp(Math.floor((wz / this.map.size) * this.gridS), 0, this.gridS - 1);
      return this.creepGrid[gz * this.gridS + gx] === 1;
    }

    isInsidePylonField(wx, wz, team) {
      for (const b of this.buildings) {
        if (b.dead || b.isConstructing || b.team !== team || !b.def.pylonRadius) continue;
        if (Math.hypot(b.x - wx, b.z - wz) <= b.def.pylonRadius) return true;
      }
      return false;
    }

    // Fast A* Pathfinding on 64x64 navigation grid
    findGroundPath(x1, z1, x2, z2) {
      const S = this.gridS;
      const cell = this.map.size / S;
      const sx = M.clamp(Math.floor(x1 / cell), 0, S - 1);
      const sz = M.clamp(Math.floor(z1 / cell), 0, S - 1);
      let gx = M.clamp(Math.floor(x2 / cell), 0, S - 1);
      let gz = M.clamp(Math.floor(z2 / cell), 0, S - 1);

      // If goal cell is blocked (e.g. clicking on a building/mineral), find nearest open neighbor
      if (this.navBlocked[gz * S + gx]) {
        let found = false;
        for (let r = 1; r <= 5 && !found; r++) {
          for (let dz = -r; dz <= r && !found; dz++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              const nx = gx + dx, nz = gz + dz;
              if (nx >= 0 && nx < S && nz >= 0 && nz < S && !this.navBlocked[nz * S + nx]) {
                gx = nx; gz = nz; found = true;
              }
            }
          }
        }
      }

      const startIdx = sz * S + sx;
      const goalIdx = gz * S + gx;
      if (startIdx === goalIdx) return [{ x: x2, z: z2 }];

      const gScore = new Float32Array(S * S).fill(1e9);
      const cameFrom = new Int32Array(S * S).fill(-1);
      const closed = new Uint8Array(S * S);
      const open = [startIdx];
      gScore[startIdx] = 0;

      const dirs = [
        [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
        [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]
      ];

      let steps = 0;
      let bestIdx = startIdx;
      let bestH = Math.hypot(gx - sx, gz - sz);

      while (open.length > 0 && steps++ < 550) {
        // Pick lowest f = g + h
        let minPos = 0;
        let minF = 1e9;
        for (let i = 0; i < open.length; i++) {
          const id = open[i];
          const ox = id % S, oz = (id / S) | 0;
          const f = gScore[id] + Math.hypot(gx - ox, gz - oz) * 1.15;
          if (f < minF) { minF = f; minPos = i; }
        }

        const cur = open[minPos];
        open[minPos] = open[open.length - 1];
        open.pop();

        if (cur === goalIdx) { bestIdx = cur; break; }
        if (closed[cur]) continue;
        closed[cur] = 1;

        const cx = cur % S, cz = (cur / S) | 0;
        const hDist = Math.hypot(gx - cx, gz - cz);
        if (hDist < bestH) { bestH = hDist; bestIdx = cur; }

        for (let d = 0; d < 8; d++) {
          const nx = cx + dirs[d][0], nz = cz + dirs[d][1];
          if (nx < 0 || nx >= S || nz < 0 || nz >= S) continue;
          const nIdx = nz * S + nx;
          if (closed[nIdx] || (this.navBlocked[nIdx] && nIdx !== startIdx && nIdx !== goalIdx)) continue;

          const tentativeG = gScore[cur] + dirs[d][2];
          if (tentativeG < gScore[nIdx]) {
            cameFrom[nIdx] = cur;
            gScore[nIdx] = tentativeG;
            open.push(nIdx);
          }
        }
      }

      // Reconstruct coarse path (every 2nd node for smooth steering)
      const raw = [];
      let cur = bestIdx;
      while (cur !== -1 && cur !== startIdx) {
        const px = ((cur % S) + 0.5) * cell;
        const pz = (((cur / S) | 0) + 0.5) * cell;
        raw.push({ x: px, z: pz });
        cur = cameFrom[cur];
      }
      raw.reverse();
      const thinned = [];
      for (let i = 1; i < raw.length; i += 2) thinned.push(raw[i]);
      thinned.push({ x: x2, z: z2 });
      return thinned;
    }

    // ========================================================================
    // QUERIES, HELPERS, FX & OBJECTIVE CHECKS
    // ========================================================================
    getTeamRes(team) { return this.teams[team] || { alloy: 0, flux: 0, energy: 0, maxEnergy: 150 }; }
    addTeamResource(team, type, amt) {
      if (!this.teams[team]) return;
      if (type === 'flux') this.teams[team].flux += amt;
      else this.teams[team].alloy += amt;
    }
    hasUpgrade(team, upgId) {
      return !!(upgId && this.teams[team] && this.teams[team].upgrades.has(upgId));
    }
    isUpgradeQueued(team, upgId) {
      return this.buildings.some(
        b => !b.dead && b.team === team && b.queue.some(q => q.kind === 'upgrade' && q.id === upgId)
      );
    }
    getTeamSupplyUsed(team) {
      let sum = 0;
      for (const u of this.units) {
        if (!u.dead && u.team === team) sum += (u.def.supply || 1);
      }
      return sum;
    }
    getTeamSupplyMax(team) {
      let cap = 0;
      for (const b of this.buildings) {
        if (!b.dead && !b.isConstructing && b.team === team && b.def.supplyProvided) {
          cap += b.def.supplyProvided;
        }
      }
      return Math.min(100, cap);
    }
    hasFreeSupply(team, needed = 1) {
      return this.getTeamSupplyUsed(team) + needed <= this.getTeamSupplyMax(team);
    }

    findNearestResource(x, z, type, team) {
      let best = null, bestD = 1e9;
      for (const r of this.resources) {
        if (r.amount <= 0 || r.type !== type) continue;
        if (type === 'flux') {
          const ref = this.getRefineryOnVent(r, team);
          if (!ref || ref.isConstructing) continue;
        }
        const d = Math.hypot(r.x - x, r.z - z);
        if (d < bestD) { bestD = d; best = r; }
      }
      return best;
    }

    findNearestUnclaimedVent(x, z) {
      let best = null, bestD = 1e9;
      for (const r of this.resources) {
        if (r.type !== 'flux' || r.amount <= 0) continue;
        const claimed = this.buildings.some(b => !b.dead && b.role === 'refinery' && Math.hypot(b.x - r.x, b.z - r.z) < 2.5);
        if (claimed) continue;
        const d = Math.hypot(r.x - x, r.z - z);
        if (d < bestD) { bestD = d; best = r; }
      }
      return best;
    }

    getRefineryOnVent(vent, team) {
      return this.buildings.find(
        b => !b.dead && b.team === team && b.role === 'refinery' && Math.hypot(b.x - vent.x, b.z - vent.z) < 2.8
      );
    }

    findNearestDropoff(x, z, team) {
      let best = null, bestD = 1e9;
      for (const b of this.buildings) {
        if (b.dead || b.isConstructing || b.team !== team || b.role !== 'hq') continue;
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < bestD) { bestD = d; best = b; }
      }
      return best;
    }

    findClosestEnemy(x, z, maxRange, myTeam, canHitAir = true) {
      let best = null, bestScore = 1e9;
      for (const u of this.units) {
        if (u.dead || u.garrisonedIn || u.team === myTeam) continue;
        if (!canHitAir && u.isFlying) continue;
        if (myTeam === 0 && !this.isVisible(u.x, u.z)) continue;
        // Neutral creeps don't aggro unprovoked at extreme distance unless close
        const d = Math.hypot(u.x - x, u.z - z);
        if (d <= maxRange) {
          // Slightly prioritize combat units over workers
          const prio = u.role === 'worker' ? d + 2.5 : d;
          if (prio < bestScore) { bestScore = prio; best = u; }
        }
      }
      if (best) return best;

      for (const b of this.buildings) {
        if (b.dead || b.team === myTeam) continue;
        if (myTeam === 0 && !this.isExplored(b.x, b.z)) continue;
        const d = Math.hypot(b.x - x, b.z - z) - b.radius;
        if (d <= maxRange && d < bestScore) { bestScore = d; best = b; }
      }
      return best;
    }

    findWoundedAlly(x, z, maxRange, myTeam) {
      for (const u of this.units) {
        if (u.dead || u.garrisonedIn || u.team !== myTeam) continue;
        if ((u.hp < u.maxHp * 0.8 || (u.maxShield > 0 && u.shield < u.maxShield * 0.6)) &&
            Math.hypot(u.x - x, u.z - z) <= maxRange) {
          return u;
        }
      }
      return null;
    }

    dealAreaDamage(cx, cz, radius, damage, sourceTeam, hitsAir = true, attacker = null, applySlow = false) {
      for (const u of this.units) {
        if (u.dead || u.garrisonedIn) continue;
        if (sourceTeam !== -1 && u.team === sourceTeam) continue;
        if (!hitsAir && u.isFlying) continue;
        const d = Math.hypot(u.x - cx, u.z - cz);
        if (d <= radius + u.radius) {
          const falloff = d < radius * 0.55 ? 1.0 : 0.68;
          u.takeDamage(damage * falloff, this, attacker);
          if (applySlow) u.slowTimer = 4.0;
        }
      }
      for (const b of this.buildings) {
        if (b.dead) continue;
        if (sourceTeam !== -1 && b.team === sourceTeam) continue;
        const d = Math.hypot(b.x - cx, b.z - cz);
        if (d <= radius + b.radius) {
          b.takeDamage(damage * 0.85, this, attacker);
        }
      }
    }

    spawnProjectile(sx, sy, sz, target, damage, speed, color, size, attacker, onHit = null, weaponStyle = 'ballistic') {
      const ty = target.y + (target.isFlying ? target.flyHeight : (target.hoverHeight ? target.hoverHeight + 0.65 : 0.85));
      this.projectiles.push({
        isBeam: false,
        x: sx, y: sy, z: sz,
        tx: target.x, ty, tz: target.z,
        target, damage, speed,
        color: color || [0.4, 0.85, 1.0],
        size: size || 0.16,
        yaw: Math.atan2(target.x - sx, target.z - sz),
        weaponStyle,
        attacker,
        onHit
      });
    }

    spawnGroundDecal(kind, x, z, radius, color, life = 1.5, yOffset = 0.06) {
      if (this.groundDecals.length > 180) this.groundDecals.shift();
      this.groundDecals.push({
        kind,
        x,
        z,
        y: this.map.getHeight(x, z) + yOffset,
        radius,
        color,
        age: 0,
        life
      });
    }

    spawnDynamicCreepPatch(x, z, radius = 3.5, life = 14.0) {
      // Merge with recent patch if very close to avoid spamming array
      const near = this.dynamicCreepPatches.find(p => Math.hypot(p.x - x, p.z - z) < 1.8);
      if (near) {
        near.life = Math.max(near.life, life);
        return;
      }
      if (this.dynamicCreepPatches.length > 48) this.dynamicCreepPatches.shift();
      this.dynamicCreepPatches.push({ x, z, radius, life });
    }

    spawnRiseParticle(x, y, z, color = [0.8, 0.85, 0.9], size = 0.22, life = 0.6) {
      if (this.particles.length > 350) return;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.3,
        y,
        z: z + (Math.random() - 0.5) * 0.3,
        vx: (Math.random() - 0.5) * 1.1,
        vy: 1.8 + Math.random() * 1.6,
        vz: (Math.random() - 0.5) * 1.1,
        gravity: 0.6, // Rises like steam/exhaust smoke!
        size,
        color,
        age: 0,
        life
      });
    }

    spawnDropParticle(x, y, z, color = [0.46, 0.98, 0.16], size = 0.14, life = 0.45) {
      if (this.particles.length > 350) return;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.4,
        y,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -0.5,
        vz: (Math.random() - 0.5) * 0.6,
        gravity: -8.0, // Drips viscous ichor/venom downward!
        size,
        color,
        age: 0,
        life
      });
    }

    spawnBeam(sx, sy, sz, tx, ty, tz, color, width = 0.18, life = 0.25) {
      this.projectiles.push({
        isBeam: true,
        x: sx, z: sz, sx, sy, sz, tx, ty, tz,
        color: color || [0.3, 0.9, 1.0],
        width,
        life,
        maxLife: life,
        alpha: 0.9
      });
    }

    spawnTelegraph(opts) {
      this.telegraphs.push({
        x: opts.x,
        z: opts.z,
        radius: opts.radius || 3.5,
        duration: opts.duration || 1.5,
        elapsed: 0,
        isWarning: opts.isWarning !== false,
        skyBeam: !!opts.skyBeam,
        skyBeamWidth: opts.skyBeamWidth || 1.4,
        color: opts.color || [1.0, 0.35, 0.2],
        onImpact: opts.onImpact || null,
        onTick: opts.onTick || null
      });
    }

    spawnExplosion(x, y, z, color = [1.0, 0.6, 0.2], count = 8) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x, y, z,
          vx: (Math.random() - 0.5) * 9,
          vy: 2.5 + Math.random() * 6.5,
          vz: (Math.random() - 0.5) * 9,
          size: 0.16 + Math.random() * 0.22,
          color,
          age: 0,
          life: 0.35 + Math.random() * 0.35
        });
      }
    }

    spawnFloatingText(x, y, z, text, color = '#ffffff') {
      this.floatingTexts.push({ x, y, z, text, color, age: 0, life: 2.2 });
    }

    notifyAlert(msg, x, z) {
      this.lastAlertPos = { x, z };
      AUDIO.play('alert');
      if (this.onAlert) this.onAlert(msg, x, z);
    }

    syncSelectionLists() {
      this.selectedUnits = this.units.filter(u => !u.dead && !u.garrisonedIn && u.selected);
      this.selectedBuildings = this.buildings.filter(b => !b.dead && b.selected);
    }

    markObjective(objId) {
      if (this.objectiveStates.hasOwnProperty(objId) && !this.objectiveStates[objId]) {
        this.objectiveStates[objId] = true;
      }
    }

    checkObjectivesAndEndConditions() {
      if (this.gameOver) return;

      // Enemy HQs destroyed check
      const enemyHqs = this.buildings.filter(b => !b.dead && b.team > 0 && b.team !== 3 && b.role === 'hq');
      const enemyAnyBld = this.buildings.filter(b => !b.dead && b.team > 0 && b.team !== 3);
      if (enemyHqs.length === 0 && enemyAnyBld.length <= 1) {
        this.markObjective('destroy_hq');
      }

      // Defeat check: Player lost all buildings and workers
      const playerBlds = this.buildings.filter(b => !b.dead && b.team === 0);
      if (playerBlds.length === 0) {
        this.gameOver = true;
        this.victory = false;
        if (this.onMissionEnd) this.onMissionEnd(false);
        return;
      }

      // Victory check: All primary objectives satisfied!
      const primaries = (this.mission.objectives || []).filter(o => o.primary);
      if (primaries.length > 0 && primaries.every(o => this.objectiveStates[o.id])) {
        this.gameOver = true;
        this.victory = true;
        this.saveCampaignVictory();
        AUDIO.play('victory', this.playerFaction);
        if (this.onMissionEnd) this.onMissionEnd(true);
      }
    }

    saveCampaignVictory() {
      if (!this.mission || !this.mission.id) return;
      try {
        const raw = localStorage.getItem('iron_eclipse_progress_v1');
        const data = raw ? JSON.parse(raw) : { completed: {} };
        const bonusDone = (this.mission.objectives || []).filter(o => o.bonus).every(o => this.objectiveStates[o.id]);
        data.completed[this.mission.id] = {
          stars: bonusDone ? 3 : 2,
          bestTime: Math.round(this.time),
          difficulty: this.difficulty
        };
        localStorage.setItem('iron_eclipse_progress_v1', JSON.stringify(data));
      } catch (e) {
        // Ignore storage restriction
      }
    }
  }

  return { RTSGame };
})();
