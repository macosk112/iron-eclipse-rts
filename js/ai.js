// ============================================================================
// IRON ECLIPSE — Asymmetric Single-Player RTS AI Controller
// ============================================================================

window.RTS_AI = (() => {
  const CFG = window.RTS_CONFIG;

  class AIPlayer {
    constructor(team, faction, profile = {}) {
      this.team = team;
      this.faction = faction;
      this.aggression = profile.aggression || 0.9;
      this.waveInterval = profile.waveInterval || 52;
      this.maxTier = profile.maxTier || 2;
      this.harass = profile.harass !== false;
      this.preferAir = !!profile.preferAir;

      this.thinkTimer = 2.0 + team * 0.7;
      this.waveTimer = this.waveInterval * 0.85;
      this.harassTimer = 34;
      this.waveCount = 0;
    }

    update(dt, game) {
      this.thinkTimer -= dt;
      this.waveTimer -= dt;
      this.harassTimer -= dt;

      if (this.thinkTimer <= 0) {
        this.thinkTimer = 2.4;
        this.manageEconomyAndBase(game);
        this.manageProductionAndUpgrades(game);
        this.manageGarrisons(game);
      }

      if (this.harass && this.harassTimer <= 0) {
        this.harassTimer = 38 / Math.max(0.65, this.aggression);
        this.launchRaiderHarass(game);
      }

      if (this.waveTimer <= 0) {
        this.waveTimer = this.waveInterval / Math.max(0.65, this.aggression);
        this.launchAttackWave(game);
      }
    }

    manageEconomyAndBase(game) {
      const myBuildings = game.buildings.filter(b => !b.dead && b.team === this.team);
      const hq = myBuildings.find(b => b.role === 'hq');
      if (!hq) return;

      const myUnits = game.units.filter(u => !u.dead && u.team === this.team && !u.garrisonedIn);
      const workers = myUnits.filter(u => u.role === 'worker');
      const bIds = CFG.getFactionBuildings(this.faction);
      const uIds = CFG.getFactionUnits(this.faction);

      // 1. Assign idle workers to Alloy or Flux
      const completedRefineries = myBuildings.filter(b => b.role === 'refinery' && !b.isConstructing);
      let fluxWorkers = workers.filter(w => w.state === 'harvest' && w.harvestNode && w.harvestNode.type === 'flux').length;

      for (const w of workers) {
        if (w.state === 'idle') {
          if (completedRefineries.length > 0 && fluxWorkers < completedRefineries.length * 2) {
            w.harvestNode = completedRefineries[0].ventNode;
            w.carryingType = 'flux';
            w.state = 'harvest';
            fluxWorkers++;
          } else {
            const ore = game.findNearestResource(hq.x, hq.z, 'alloy', this.team);
            if (ore) {
              w.harvestNode = ore;
              w.carryingType = 'alloy';
              w.state = 'harvest';
            }
          }
        }
      }

      // 2. Train up to 8-9 workers
      if (!hq.isConstructing && workers.length < 9 && hq.queue.length < 2) {
        game.queueUnit(hq, uIds.worker);
      }

      // 3. Build Supply / Pylon / Spire when close to cap
      const supUsed = game.getTeamSupplyUsed(this.team);
      const supMax = game.getTeamSupplyMax(this.team);
      const pendingSupply = myBuildings.some(b => b.role === 'supply' && b.isConstructing);
      if (supMax - supUsed <= 3 && supMax < 65 && !pendingSupply) {
        this.tryConstructNear(game, hq, bIds.supply, 7.5, 12.0);
      }

      // 4. Build Refinery on nearest Flux Vent
      if (myBuildings.filter(b => b.role === 'refinery').length === 0) {
        const vent = game.findNearestUnclaimedVent(hq.x, hq.z);
        if (vent && Math.hypot(vent.x - hq.x, vent.z - hq.z) < 22) {
          this.orderWorkerBuild(game, bIds.refinery, vent.x, vent.z);
        }
      }

      // 5. Build Tier-1 Barracks
      const t1Count = myBuildings.filter(b => b.role === 'tier1').length;
      if (t1Count === 0) {
        this.tryConstructNear(game, hq, bIds.tier1, 7.0, 11.5);
      } else if (t1Count < 2 && game.getTeamRes(this.team).alloy > 340) {
        this.tryConstructNear(game, hq, bIds.tier1, 8.0, 13.0);
      }

      // 6. Build Modular Bastion for base defense
      const bastions = myBuildings.filter(b => b.role === 'bastion');
      if (t1Count > 0 && bastions.length < 2 && game.getTeamRes(this.team).alloy > 200) {
        // Place slightly toward map center
        const dirX = (56 - hq.x), dirZ = (56 - hq.z);
        const dl = Math.hypot(dirX, dirZ) || 1;
        const bx = hq.x + (dirX / dl) * 10.5;
        const bz = hq.z + (dirZ / dl) * 10.5;
        this.tryConstructNear(game, { x: bx, z: bz }, bIds.bastion, 1.0, 5.5);
      }

      // 7. Tech Transitions (Branch A & Branch B) if maxTier >= 2
      if (this.maxTier >= 2 && myBuildings.some(b => b.role === 'tier1' && !b.isConstructing)) {
        const hasA = myBuildings.some(b => b.role === 'branchA');
        const hasB = myBuildings.some(b => b.role === 'branchB');
        if (this.preferAir) {
          if (!hasB) this.tryConstructNear(game, hq, bIds.branchB, 7.5, 12.5);
          else if (!hasA && game.time > 150) this.tryConstructNear(game, hq, bIds.branchA, 7.5, 12.5);
        } else {
          if (!hasA) this.tryConstructNear(game, hq, bIds.branchA, 7.5, 12.5);
          else if (!hasB && game.time > 140) this.tryConstructNear(game, hq, bIds.branchB, 7.5, 12.5);
        }
      }
    }

    tryConstructNear(game, anchor, bDefId, minR, maxR) {
      const def = CFG.BUILDINGS[bDefId];
      const res = game.getTeamRes(this.team);
      if (res.alloy < def.costAlloy || res.flux < (def.costFlux || 0)) return false;

      for (let attempt = 0; attempt < 14; attempt++) {
        const ang = Math.random() * Math.PI * 2;
        const r = minR + Math.random() * (maxR - minR);
        const px = anchor.x + Math.cos(ang) * r;
        const pz = anchor.z + Math.sin(ang) * r;
        if (game.canPlaceBuilding(bDefId, px, pz, this.team)) {
          return this.orderWorkerBuild(game, bDefId, px, pz);
        }
      }
      return false;
    }

    orderWorkerBuild(game, bDefId, x, z) {
      const workers = game.units.filter(u => !u.dead && u.team === this.team && u.role === 'worker' && u.state !== 'build');
      if (workers.length === 0) return false;
      workers.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      return game.placeBuildingOrder(bDefId, x, z, this.team, [workers[0]]);
    }

    manageProductionAndUpgrades(game) {
      const myBuildings = game.buildings.filter(b => !b.dead && !b.isConstructing && b.team === this.team);
      const uIds = CFG.getFactionUnits(this.faction);

      for (const b of myBuildings) {
        if (b.queue.length >= 2) continue;

        // Research available upgrades if resources are healthy
        if (b.def.upgrades && this.maxTier >= 2 && game.getTeamRes(this.team).flux >= 105) {
          for (const upgId of b.def.upgrades) {
            if (!game.hasUpgrade(this.team, upgId) && !game.isUpgradeQueued(this.team, upgId)) {
              if (game.queueUpgrade(b, upgId)) break;
            }
          }
        }

        if (b.role === 'tier1') {
          const pick = Math.random() < 0.42 ? uIds.raider : uIds.infantry;
          game.queueUnit(b, pick);
        } else if (b.role === 'branchA') {
          game.queueUnit(b, uIds.mech);
        } else if (b.role === 'branchB') {
          const casters = game.units.filter(u => !u.dead && u.team === this.team && u.role === 'caster').length;
          const pick = (casters < 2 && Math.random() < 0.4) ? uIds.caster : uIds.air;
          game.queueUnit(b, pick);
        }
      }
    }

    manageGarrisons(game) {
      const bastions = game.buildings.filter(
        b => !b.dead && !b.isConstructing && b.team === this.team && b.isModularDefense && b.garrison.length === 0
      );
      if (bastions.length === 0) return;

      for (const bas of bastions) {
        const nearInf = game.units.find(
          u => !u.dead && !u.garrisonedIn && u.team === this.team &&
               (u.role === 'infantry' || u.role === 'raider') &&
               u.state === 'idle' && Math.hypot(u.x - bas.x, u.z - bas.z) < 13
        );
        if (nearInf) {
          nearInf.targetEntity = bas;
          nearInf.state = 'garrison_move';
        }
      }
    }

    launchRaiderHarass(game) {
      const raiders = game.units.filter(
        u => !u.dead && !u.garrisonedIn && u.team === this.team && u.role === 'raider' && u.state === 'idle'
      );
      if (raiders.length < 2) return;

      // Contest an unowned Control Relay OR harass enemy expansion/base!
      const contestRelay = game.relays.find(r => r.owner !== this.team);
      let tx = 20, tz = 92;
      if (contestRelay && Math.random() < 0.6) {
        tx = contestRelay.x;
        tz = contestRelay.z;
      } else {
        const enemyTarget = this.pickEnemyTarget(game);
        if (!enemyTarget) return;
        tx = enemyTarget.x;
        tz = enemyTarget.z;
      }

      for (const r of raiders.slice(0, 4)) {
        r.targetX = tx;
        r.targetZ = tz;
        r.state = 'attack_move';
      }
    }

    launchAttackWave(game) {
      const combat = game.units.filter(
        u => !u.dead && !u.garrisonedIn && u.team === this.team && u.role !== 'worker'
      );
      const minWaveSize = Math.min(10, 4 + this.waveCount * 2);
      if (combat.length < minWaveSize) return;

      const target = this.pickEnemyTarget(game);
      if (!target) return;

      this.waveCount++;
      // Keep 1-2 units back as home guard, send the rest!
      const attackers = combat.slice(0, Math.max(3, combat.length - 1));
      for (const u of attackers) {
        u.targetX = target.x + (Math.random() - 0.5) * 4;
        u.targetZ = target.z + (Math.random() - 0.5) * 4;
        u.state = 'attack_move';
      }
    }

    pickEnemyTarget(game) {
      // In 3-faction battles, AI targets either the other AI or the Player!
      const enemyBlds = game.buildings.filter(b => !b.dead && b.team !== this.team && b.team !== 3);
      if (enemyBlds.length === 0) {
        const enemyUnit = game.units.find(u => !u.dead && u.team !== this.team && u.team !== 3);
        return enemyUnit || null;
      }
      // Slightly prefer nearest enemy structure or player expansion
      const myHq = game.buildings.find(b => !b.dead && b.team === this.team && b.role === 'hq');
      const ox = myHq ? myHq.x : 56;
      const oz = myHq ? myHq.z : 56;
      enemyBlds.sort((a, b) => Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b.x - ox, b.z - oz));
      return Math.random() < 0.7 ? enemyBlds[0] : enemyBlds[enemyBlds.length - 1];
    }
  }

  return { AIPlayer };
})();
