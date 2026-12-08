// ============================================================================
// IRON ECLIPSE — Units, Buildings, Faction Physics, Animations & Damage Feedback
// Aligned with DesignWishlist.md + Faction Art - Unit Design Pattern.md
// ============================================================================

window.RTS_ENTITIES = (() => {
  const CFG = window.RTS_CONFIG;
  const M = window.RTS_MATH;
  const AUDIO = window.RTS_AUDIO;

  let NEXT_ENTITY_ID = 1;

  class Unit {
    constructor(defId, team, x, z, y = 0) {
      const def = CFG.UNITS[defId];
      this.id = NEXT_ENTITY_ID++;
      this.defId = defId;
      this.def = def;
      this.faction = def.faction;
      this.role = def.role;
      this.name = def.name;
      this.team = team; // 0 = Player, 1..2 = AI Enemy, 3 = Neutral Creep Camp

      this.x = x;
      this.z = z;
      this.y = y;
      this.yaw = 0;

      // Faction Physics & Procedural Animation State (Art Bible!)
      this.velX = 0;
      this.velZ = 0;
      this.isMoving = false;
      this.animPhase = (this.id * 1.37) % (Math.PI * 2);
      this.turretYaw = 0;
      this.turretYawVel = 0;       // Vanguard servo spring-overshoot velocity
      this.rollAngle = 0;          // Vanguard VTOL turn banking (0 for Aetherian Warp-Craft!)
      this.recoilOffset = 0;       // Vanguard ballistic recoil shudder
      this.steamVentTimer = 0;     // Titan Walker post-fire rear heat-sink steam
      this.attackAlign = 0;        // Aetherian gyroscopic crystal orbital -> firing formation [0..1]
      this.shieldFlashTimer = 0;   // Aetherian flickering hexagonal shield hit flash
      this.morphCocoonTimer = (def.faction === 'hellborn') ? 0.9 : 0; // Hellborn bubbling emergence cocoon
      this.trailTimer = Math.random() * 0.3;
      this.damageFxTimer = Math.random() * 0.5;

      this.maxHp = def.hp;
      this.hp = def.hp;
      this.maxShield = def.maxShield || 0;
      this.shield = this.maxShield;
      this.maxEnergy = def.maxEnergy || 0;
      this.energy = def.energy || 0;

      this.armor = def.armor || 0;
      this.baseSpeed = def.speed;
      this.radius = def.radius;
      this.sight = def.sight;
      this.isFlying = !!def.isFlying;
      this.flyHeight = def.flyHeight || 0;
      this.hoverHeight = def.hoverHeight || 0;
      this.isCaster = !!def.isCaster;
      this.upgradeRef = def.upgradeRef || null;

      // Smart Caster Behavior ("Keep Distance" ON by default on fragile spellcasters!)
      this.keepDistance = this.isCaster ? true : false;
      this.autoCast = true;

      // State & Orders
      this.state = 'idle';
      this.targetX = x;
      this.targetZ = z;
      this.waypoints = [];
      this.repathTimer = 0;
      this.targetEntity = null;
      this.buildTarget = null;
      this.harvestNode = null;
      this.carryingType = null;
      this.carryingAmount = 0;
      this.harvestProgress = 0;
      this.garrisonedIn = null;

      // Combat & Status Timers
      this.attackTimer = 0;
      this.abilityCooldown = 0;
      this.secondaryCooldown = 0;
      this.buffTimer = 0;
      this.buffType = null;
      this.slowTimer = 0;
      this.stunTimer = 0;
      this.armorShredTimer = 0;
      this.markedTimer = 0;
      this.outOfCombatTimer = 5;

      this.selected = false;
      this.dead = false;
      this.campHomeX = x;
      this.campHomeZ = z;
    }

    getEffectiveSpeed(game) {
      if (this.stunTimer > 0) return 0;
      let spd = this.baseSpeed;
      if (this.upgradeRef && game.hasUpgrade(this.team, this.upgradeRef) && this.role === 'raider') {
        spd += 1.1;
      }
      // Hellborn Viscous Creep Glide (+28% speed & smooth swimming gait!)
      if (this.faction === 'hellborn' && !this.isFlying && game.isOnCreep(this.x, this.z)) {
        spd *= 1.28;
      }
      if (this.buffTimer > 0) {
        if (this.buffType === 'afterburner') spd *= 1.55;
        else spd *= 1.32;
      }
      if (this.slowTimer > 0) spd *= 0.56;
      return spd;
    }

    getEffectiveDamage(game, target) {
      let dmg = this.def.damage;
      if (this.upgradeRef && game.hasUpgrade(this.team, this.upgradeRef)) {
        if (this.role === 'raider') dmg += 4;
        else dmg = Math.round(dmg * 1.21);
      }
      if (this.defId === 'vg_trooper' && game.hasUpgrade(this.team, 'upg_vg_mech')) dmg += 3;
      if (this.defId === 'hb_trooper' && game.hasUpgrade(this.team, 'upg_hb_mech')) dmg += 3;
      if (this.defId === 'ae_trooper' && game.hasUpgrade(this.team, 'upg_ae_mech')) dmg += 3;

      if (target) {
        const isArmored = target.role === 'mech' || target.isBuilding;
        if (this.def.bonusVsArmored && isArmored) dmg += this.def.bonusVsArmored;
        if (this.def.bonusVsLight && !isArmored) dmg += this.def.bonusVsLight;
      }
      if (this.buffTimer > 0 && this.buffType === 'damage') {
        dmg = Math.round(dmg * 1.35);
      }
      return dmg;
    }

    takeDamage(rawAmount, game, attacker = null) {
      if (this.dead) return;
      this.outOfCombatTimer = 0;

      let mult = this.markedTimer > 0 ? 1.2 : 1.0;
      if (attacker && !attacker.isFlying && !attacker.isBuilding && (this.y - attacker.y) > 0.9 && this.markedTimer <= 0) {
        mult *= 0.82;
      }

      let effArmor = this.armor;
      if (this.role === 'mech' && this.faction === 'vanguard' && game.hasUpgrade(this.team, 'upg_vg_mech')) {
        effArmor += 2;
      }
      if (this.armorShredTimer > 0) effArmor -= 3;
      if (this.buffTimer > 0 && this.buffType === 'aegis') effArmor += 3;

      let dmg = Math.max(1.5, rawAmount * mult - effArmor);

      // Faction-Specific Damage Feedback (Art Bible Cross-Faction Readability Matrix!)
      const hitY = this.y + (this.isFlying ? this.flyHeight : (this.hoverHeight || 0.7));
      if (this.shield > 0) {
        const absorbed = Math.min(this.shield, dmg);
        this.shield -= absorbed;
        dmg -= absorbed;
        this.shieldFlashTimer = 0.28; // Flickering hexagonal forcefield flash!
        if (game.isVisible(this.x, this.z) && Math.random() < 0.45) {
          game.spawnExplosion(this.x, hitY, this.z, [0.22, 0.82, 1.0], 2);
        }
      }
      if (dmg > 0) {
        this.hp -= dmg;
        if (game.isVisible(this.x, this.z) && Math.random() < 0.5) {
          if (this.faction === 'hellborn') {
            // Splash green/crimson ichor!
            const ichor = Math.random() < 0.65 ? [0.46, 0.98, 0.16] : [0.68, 0.08, 0.14];
            game.spawnExplosion(this.x, hitY, this.z, ichor, 3);
          } else if (this.faction === 'vanguard') {
            // Metallic impact sparks!
            game.spawnExplosion(this.x, hitY, this.z, [1.0, 0.72, 0.18], 3);
          } else {
            // Shattering cerulean/gold light!
            game.spawnExplosion(this.x, hitY, this.z, [0.85, 0.92, 1.0], 3);
          }
        }
      }

      if (this.team === 3 && attacker && this.state === 'idle') {
        this.state = 'attack_move';
        this.targetX = attacker.x;
        this.targetZ = attacker.z;
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        game.onUnitKilled(this, attacker);
      }
    }

    heal(amount) {
      if (this.dead) return;
      const missingHp = this.maxHp - this.hp;
      if (missingHp > 0) {
        const h = Math.min(missingHp, amount);
        this.hp += h;
        amount -= h;
      }
      if (amount > 0 && this.maxShield > 0) {
        this.shield = Math.min(this.maxShield, this.shield + amount);
      }
    }

    // Vanguard Snappy Servo Turret Articulation with slight mechanical spring overshoot
    aimServoTurret(desiredYaw, dt) {
      if (this.faction === 'vanguard') {
        const err = M.angleDiff(this.turretYaw, desiredYaw);
        this.turretYawVel += err * 85 * dt;
        this.turretYawVel *= Math.max(0, 1 - 8.2 * dt); // Underdamped servo overshoot!
        this.turretYaw += this.turretYawVel * dt;
      } else {
        this.turretYaw = desiredYaw;
      }
    }

    update(dt, game) {
      if (this.dead || this.garrisonedIn) return;

      const prevX = this.x, prevZ = this.z;
      this.isMoving = false;

      // Cooldowns & Animation Timers
      if (this.attackTimer > 0) this.attackTimer -= dt;
      if (this.abilityCooldown > 0) this.abilityCooldown -= dt;
      if (this.secondaryCooldown > 0) this.secondaryCooldown -= dt;
      if (this.buffTimer > 0) this.buffTimer -= dt;
      if (this.slowTimer > 0) this.slowTimer -= dt;
      if (this.stunTimer > 0) this.stunTimer -= dt;
      if (this.armorShredTimer > 0) this.armorShredTimer -= dt;
      if (this.markedTimer > 0) this.markedTimer -= dt;
      if (this.repathTimer > 0) this.repathTimer -= dt;
      if (this.shieldFlashTimer > 0) this.shieldFlashTimer -= dt;
      if (this.morphCocoonTimer > 0) this.morphCocoonTimer -= dt;
      if (this.recoilOffset > 0) this.recoilOffset = Math.max(0, this.recoilOffset - dt * 2.2);
      this.outOfCombatTimer += dt;

      // Titan Walker Rear Steam Heat-Sink Venting after cannon fire!
      if (this.steamVentTimer > 0) {
        this.steamVentTimer -= dt;
        if (Math.random() < dt * 16 && game.isVisible(this.x, this.z)) {
          const bx = this.x - Math.sin(this.yaw) * 0.85;
          const bz = this.z - Math.cos(this.yaw) * 0.85;
          game.spawnRiseParticle(bx, this.y + 1.55, bz, [0.85, 0.90, 0.94], 0.24, 0.55);
        }
      }

      // Continuous Faction Idle / Active Animation Phase
      const onCreep = this.faction === 'hellborn' && game.isOnCreep(this.x, this.z);
      this.animPhase += dt * (onCreep ? 5.5 : 3.4);

      // Decay Aetherian orbital firing alignment smoothly back to serene gyroscopic orbit
      this.attackAlign = Math.max(0, this.attackAlign - dt * 1.8);

      // Decay VTOL roll banking toward level flight
      this.rollAngle *= Math.max(0, 1 - dt * 6.0);

      // Low-HP Ongoing Damage Feedback (Vanguard smoke/sparks; Hellborn dripping ichor!)
      this.damageFxTimer -= dt;
      if (this.damageFxTimer <= 0) {
        this.damageFxTimer = 0.38 + Math.random() * 0.25;
        if (game.isVisible(this.x, this.z)) {
          if (this.faction === 'vanguard' && this.hp < this.maxHp * 0.55) {
            const fy = this.y + (this.isFlying ? this.flyHeight : 1.0);
            game.spawnRiseParticle(this.x, fy, this.z, [0.22, 0.23, 0.25], 0.22, 0.65);
            if (Math.random() < 0.35) game.spawnExplosion(this.x, fy, this.z, [1.0, 0.72, 0.16], 1);
          } else if (this.faction === 'hellborn' && (this.hp < this.maxHp * 0.7 || this.def.undulatesInAir)) {
            const fy = this.y + (this.isFlying ? this.flyHeight - 0.3 : 0.45);
            game.spawnDropParticle(this.x, fy, this.z, [0.46, 0.98, 0.18], 0.13, 0.45);
          }
        }
      }

      // Energy regeneration (Casters)
      if (this.maxEnergy > 0) {
        const rate = (this.upgradeRef && game.hasUpgrade(this.team, this.upgradeRef)) ? 3.2 : 2.1;
        this.energy = Math.min(this.maxEnergy, this.energy + rate * dt);
      }

      // Aetherian Plasma Shield regeneration out of combat
      if (this.maxShield > 0 && this.outOfCombatTimer > 3.8 && this.shield < this.maxShield) {
        this.shield = Math.min(this.maxShield, this.shield + 8.5 * dt);
      }

      // Hellborn passive regeneration (accelerated on viscous Creep!)
      if (this.def.regen && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + this.def.regen * (onCreep ? 2.8 : 1.0) * dt);
      }

      if (this.stunTimer > 0) return;

      // Collect nearby Resource Crates
      if (this.team !== 3 && game.crates.length > 0) {
        for (let i = game.crates.length - 1; i >= 0; i--) {
          const c = game.crates[i];
          if (Math.hypot(this.x - c.x, this.z - c.z) <= this.radius + 1.4) {
            game.collectCrate(c, this.team);
            game.crates.splice(i, 1);
          }
        }
      }

      // ======================================================================
      // SMART CASTER BEHAVIOR ("Keep Distance" Auto-Kiting & Tactical Support!)
      // ======================================================================
      let kitedThisTick = false;
      if (this.isCaster && this.keepDistance && this.state !== 'move' && this.state !== 'garrison_move') {
        const threat = game.findClosestEnemy(this.x, this.z, 6.2, this.team, true);
        if (threat) {
          if (this.autoCast) {
            this.tryAutoCastSpells(game, threat);
          }
          const dx = this.x - threat.x;
          const dz = this.z - threat.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 5.8) {
            const baseAng = Math.atan2(dz, dx);
            const tryAngles = [0, 0.75, -0.75, 1.35, -1.35];
            for (const off of tryAngles) {
              const kx = M.clamp(this.x + Math.cos(baseAng + off) * 2.6, 4, game.map.size - 4);
              const kz = M.clamp(this.z + Math.sin(baseAng + off) * 2.6, 4, game.map.size - 4);
              if (this.isFlying || game.map.isWalkableGround(kx, kz)) {
                this.stepToward(kx, kz, dt, game);
                this.y = game.map.getHeight(this.x, this.z);
                if (this.attackTimer <= 0 && d <= this.def.range) {
                  this.performAttack(threat, game);
                }
                kitedThisTick = true;
                break;
              }
            }
          }
        } else if (this.autoCast) {
          this.tryAutoCastSpells(game, null);
        }
      }

      if (!kitedThisTick) {
        // Neutral Creep Camp leash behavior
        if (this.team === 3) {
          const distHome = Math.hypot(this.x - this.campHomeX, this.z - this.campHomeZ);
          if (distHome > 13.5) {
            this.state = 'move';
            this.targetX = this.campHomeX;
            this.targetZ = this.campHomeZ;
          }
        }

        // State Machine Execution
        if (this.state === 'harvest') {
          this.updateHarvest(dt, game);
        } else if (this.state === 'return_cargo') {
          this.updateReturnCargo(dt, game);
        } else if (this.state === 'build') {
          this.updateBuild(dt, game);
        } else if (this.state === 'garrison_move') {
          this.updateGarrisonMove(dt, game);
        } else if (this.state === 'move') {
          if (this.followPathOrMove(this.targetX, this.targetZ, dt, game, 0.7)) {
            this.state = 'idle';
          }
        } else if (this.state === 'attack_target') {
          if (!this.targetEntity || this.targetEntity.dead || this.targetEntity.garrisonedIn) {
            this.targetEntity = null;
            this.state = 'idle';
          } else {
            const tx = this.targetEntity.x, tz = this.targetEntity.z;
            const dist = Math.hypot(tx - this.x, tz - this.z) - (this.targetEntity.radius || 0.6);
            if (dist <= this.def.range) {
              this.facePoint(tx, tz, dt, game);
              if (this.attackTimer <= 0) {
                this.performAttack(this.targetEntity, game);
              }
            } else {
              this.followPathOrMove(tx, tz, dt, game, this.def.range * 0.85);
            }
          }
        } else if (this.state === 'attack_move') {
          const enemy = game.findClosestEnemy(this.x, this.z, this.sight, this.team, this.def.canHitAir !== false);
          if (enemy) {
            const dist = Math.hypot(enemy.x - this.x, enemy.z - this.z) - (enemy.radius || 0.6);
            const engageRange = (this.isCaster && this.keepDistance) ? this.def.range : this.def.range * 0.92;
            if (dist <= engageRange) {
              this.facePoint(enemy.x, enemy.z, dt, game);
              if (this.attackTimer <= 0) this.performAttack(enemy, game);
              if (this.isCaster && this.autoCast) this.tryAutoCastSpells(game, enemy);
            } else {
              this.followPathOrMove(enemy.x, enemy.z, dt, game, engageRange * 0.9);
            }
          } else {
            if (this.followPathOrMove(this.targetX, this.targetZ, dt, game, 1.2)) {
              this.state = 'idle';
            }
          }
        } else {
          // 'idle' or 'hold'
          if (this.role !== 'worker' || this.team === 3) {
            const scanR = this.state === 'hold' ? this.def.range + 1.0 : this.sight * 0.85;
            const enemy = game.findClosestEnemy(this.x, this.z, scanR, this.team, this.def.canHitAir !== false);
            if (enemy) {
              const dist = Math.hypot(enemy.x - this.x, enemy.z - this.z) - (enemy.radius || 0.6);
              if (dist <= this.def.range) {
                this.facePoint(enemy.x, enemy.z, dt, game);
                if (this.attackTimer <= 0) this.performAttack(enemy, game);
                if (this.isCaster && this.autoCast) this.tryAutoCastSpells(game, enemy);
              } else if (this.state !== 'hold') {
                this.stepToward(enemy.x, enemy.z, dt, game);
              }
            } else if (this.faction === 'vanguard') {
              // Vanguard Idle Servo / Radar Sweep!
              this.aimServoTurret(this.yaw + Math.sin(this.animPhase * 0.45) * 0.55, dt);
            }
          }
        }
      }

      // Vanguard braking inertia & halt dust kick-up!
      if (!this.isMoving && (this.velX * this.velX + this.velZ * this.velZ > 0.25)) {
        if (this.faction === 'vanguard' && !this.isFlying && Math.hypot(this.velX, this.velZ) > 2.6 && game.isVisible(this.x, this.z)) {
          game.spawnRiseParticle(this.x, this.y + 0.2, this.z, [0.55, 0.50, 0.42], 0.22, 0.45);
        }
        this.velX *= Math.max(0, 1 - dt * 11.0);
        this.velZ *= Math.max(0, 1 - dt * 11.0);
      }

      // Faction Ground / Air Interaction Decals & Trails!
      const movedDist = Math.hypot(this.x - prevX, this.z - prevZ);
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = 0.26;
        if (this.faction === 'vanguard' && movedDist > 0.02) {
          if (this.isFlying) {
            // VTOL thermal exhaust plume
            if (game.isVisible(this.x, this.z)) {
              game.spawnRiseParticle(this.x, this.y + this.flyHeight - 0.1, this.z, [0.45, 0.46, 0.50], 0.18, 0.4);
            }
          } else if (this.role === 'raider' || this.role === 'mech') {
            // Heavy tread / stomp tracks + kicked dust!
            game.spawnGroundDecal('tread', this.x, this.z, this.radius * 0.72, [0.12, 0.12, 0.13], 2.2);
          }
        } else if (this.faction === 'hellborn') {
          // Blight Creep-Weaver actively secretes viscous living Creep beneath its dragged abdomen!
          if (this.def.secretesCreep) {
            game.spawnDynamicCreepPatch(this.x, this.z, 3.6, 14.0);
          } else if (!this.isFlying && movedDist > 0.02 && !onCreep) {
            // Temporary glistening slime trail off-creep!
            game.spawnGroundDecal('slime', this.x, this.z, this.radius * 0.85, [0.35, 0.82, 0.16], 2.8);
          }
        } else if (this.faction === 'aetherian') {
          if (this.isFlying && movedDist > 0.02) {
            // Shimmering aurora light wake behind Crescent Warp-Craft!
            game.spawnGroundDecal('aurora', this.x, this.z, 0.62, [0.24, 0.82, 1.0], 1.3, this.flyHeight);
          } else if (!this.isFlying) {
            // Concentric hovering ground energy ripple (even when gently bobbing idle!)
            game.spawnGroundDecal('ripple', this.x, this.z, this.radius * 0.92, [0.18, 0.76, 1.0], 0.85);
          }
        }
      }

      this.y = game.map.getHeight(this.x, this.z);
    }

    tryAutoCastSpells(game, nearEnemy) {
      if (!this.isCaster) return;
      const woundedAlly = game.findWoundedAlly(this.x, this.z, 8.5, this.team);
      if (this.faction === 'vanguard') {
        if (woundedAlly && this.abilityCooldown <= 0 && this.energy >= 35) {
          game.castUnitAbility(this, 'primary', woundedAlly.x, woundedAlly.z);
          return;
        }
        if (nearEnemy && this.secondaryCooldown <= 0 && this.energy >= 50) {
          game.castUnitAbility(this, 'secondary', nearEnemy.x, nearEnemy.z);
        }
      } else if (this.faction === 'hellborn') {
        if (nearEnemy && this.abilityCooldown <= 0 && this.energy >= 45) {
          game.castUnitAbility(this, 'primary', nearEnemy.x, nearEnemy.z);
          return;
        }
        if (woundedAlly && this.secondaryCooldown <= 0 && this.energy >= 35) {
          game.castUnitAbility(this, 'secondary', woundedAlly.x, woundedAlly.z);
        }
      } else if (this.faction === 'aetherian') {
        if (nearEnemy && this.abilityCooldown <= 0 && this.energy >= 50) {
          game.castUnitAbility(this, 'primary', nearEnemy.x, nearEnemy.z);
          return;
        }
        if (woundedAlly && this.secondaryCooldown <= 0 && this.energy >= 35) {
          game.castUnitAbility(this, 'secondary', woundedAlly.x, woundedAlly.z);
        }
      }
    }

    updateHarvest(dt, game) {
      if (!this.harvestNode || this.harvestNode.amount <= 0) {
        this.harvestNode = game.findNearestResource(this.x, this.z, this.carryingType || 'alloy', this.team);
        if (!this.harvestNode) {
          this.state = 'idle';
          return;
        }
      }
      const node = this.harvestNode;
      if (node.type === 'flux') {
        const ref = game.getRefineryOnVent(node, this.team);
        if (!ref || ref.isConstructing) {
          this.harvestNode = game.findNearestResource(this.x, this.z, 'alloy', this.team);
          return;
        }
      }

      const dist = Math.hypot(node.x - this.x, node.z - this.z);
      if (dist > 2.35) {
        this.followPathOrMove(node.x, node.z, dt, game, 2.1);
      } else {
        this.facePoint(node.x, node.z, dt, game);
        this.attackAlign = 1.0;
        const boost = this.buffTimer > 0 ? 1.65 : 1.0;
        this.harvestProgress += dt * boost;
        // Vanguard welding sparks / Aetherian siphon beam while mining!
        if (Math.random() < dt * 4 && game.isVisible(this.x, this.z)) {
          if (this.faction === 'vanguard') {
            game.spawnExplosion(node.x, node.y + 0.6, node.z, [1.0, 0.72, 0.16], 1);
          } else if (this.faction === 'aetherian') {
            game.spawnBeam(this.x, this.y + 0.85, this.z, node.x, node.y + 0.7, node.z, [0.18, 0.78, 1.0], 0.10, 0.18);
          }
        }
        if (this.harvestProgress >= 1.65) {
          this.harvestProgress = 0;
          const yieldAmt = node.type === 'flux' ? 8 : 10;
          const taken = Math.min(node.amount, yieldAmt);
          node.amount -= taken;
          this.carryingType = node.type;
          this.carryingAmount = taken;
          this.state = 'return_cargo';
        }
      }
    }

    updateReturnCargo(dt, game) {
      const hq = game.findNearestDropoff(this.x, this.z, this.team);
      if (!hq) {
        this.state = 'idle';
        return;
      }
      const dist = Math.hypot(hq.x - this.x, hq.z - this.z) - hq.radius;
      if (dist > 1.7) {
        this.followPathOrMove(hq.x, hq.z, dt, game, hq.radius + 1.4);
      } else {
        game.addTeamResource(this.team, this.carryingType, this.carryingAmount);
        this.carryingAmount = 0;
        if (this.harvestNode && this.harvestNode.amount > 0) {
          this.state = 'harvest';
        } else {
          this.harvestNode = game.findNearestResource(this.x, this.z, this.carryingType || 'alloy', this.team);
          this.state = this.harvestNode ? 'harvest' : 'idle';
        }
      }
    }

    updateBuild(dt, game) {
      const b = this.buildTarget;
      if (!b || b.dead || !b.isConstructing) {
        this.buildTarget = null;
        const nearOre = game.findNearestResource(this.x, this.z, 'alloy', this.team);
        if (nearOre) {
          this.harvestNode = nearOre;
          this.state = 'harvest';
        } else {
          this.state = 'idle';
        }
        return;
      }

      const dist = Math.hypot(b.x - this.x, b.z - this.z) - b.radius;
      if (dist > 1.85) {
        this.followPathOrMove(b.x, b.z, dt, game, b.radius + 1.5);
      } else {
        if (this.faction === 'aetherian') {
          b.autonomousBuild = true;
          this.buildTarget = null;
          const nearOre = game.findNearestResource(this.x, this.z, 'alloy', this.team);
          if (nearOre) {
            this.harvestNode = nearOre;
            this.state = 'harvest';
          } else {
            this.state = 'idle';
          }
          return;
        }
        this.facePoint(b.x, b.z, dt, game);
        if (this.faction === 'vanguard' && Math.random() < dt * 7 && game.isVisible(this.x, this.z)) {
          // Glowing amber welding beam + sparks!
          game.spawnBeam(this.x, this.y + 0.75, this.z, b.x, b.y + 0.9, b.z, [1.0, 0.68, 0.14], 0.11, 0.14);
          game.spawnExplosion(b.x + (Math.random() - 0.5), b.y + 0.8, b.z + (Math.random() - 0.5), [1.0, 0.76, 0.2], 1);
        }
        const rateMult = this.buffTimer > 0 ? 1.7 : 1.0;
        b.advanceConstruction(dt * rateMult, game);
      }
    }

    updateGarrisonMove(dt, game) {
      const b = this.targetEntity;
      if (!b || b.dead || !b.isModularDefense || b.isConstructing || b.garrison.length >= b.garrisonCap) {
        this.targetEntity = null;
        this.state = 'idle';
        return;
      }
      const dist = Math.hypot(b.x - this.x, b.z - this.z) - b.radius;
      if (dist > 1.7) {
        this.followPathOrMove(b.x, b.z, dt, game, b.radius + 1.3);
      } else {
        b.garrisonUnit(this, game);
      }
    }

    followPathOrMove(tx, tz, dt, game, stopDist = 0.8) {
      const distGoal = Math.hypot(tx - this.x, tz - this.z);
      if (distGoal <= stopDist) {
        this.waypoints.length = 0;
        return true;
      }

      if (this.isFlying) {
        this.stepToward(tx, tz, dt, game);
        return false;
      }

      if (this.waypoints.length === 0 || this.repathTimer <= 0) {
        const lastWp = this.waypoints[this.waypoints.length - 1];
        if (!lastWp || Math.hypot(lastWp.x - tx, lastWp.z - tz) > 2.8 || this.repathTimer <= 0) {
          this.waypoints = game.findGroundPath(this.x, this.z, tx, tz);
          this.repathTimer = 1.1 + Math.random() * 0.4;
        }
      }

      if (this.waypoints.length > 0) {
        const wp = this.waypoints[0];
        if (Math.hypot(wp.x - this.x, wp.z - this.z) < 1.35 && this.waypoints.length > 1) {
          this.waypoints.shift();
        }
        const curWp = this.waypoints[0];
        this.stepToward(curWp.x, curWp.z, dt, game);
      } else {
        this.stepToward(tx, tz, dt, game);
      }
      return false;
    }

    stepToward(tx, tz, dt, game) {
      const dx = tx - this.x;
      const dz = tz - this.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) return;

      this.isMoving = true;
      const maxSpd = this.getEffectiveSpeed(game);
      let desVx = (dx / len) * maxSpd;
      let desVz = (dz / len) * maxSpd;

      // Hellborn Swarmers & Venom Mantas weave with a sinuous organic motion!
      if (this.faction === 'hellborn' && (this.def.packFlow || this.def.undulatesInAir)) {
        const weave = Math.sin(this.animPhase * 1.9) * (this.def.undulatesInAir ? 0.24 : 0.16) * maxSpd;
        desVx += (-dz / len) * weave;
        desVz += (dx / len) * weave;
      }

      // Separation steering (Hellborn Swarmers pack closer like flowing liquid!)
      const sepScale = this.def.packFlow ? 0.72 : 0.92;
      for (const other of game.units) {
        if (other === this || other.dead || other.garrisonedIn || other.isFlying !== this.isFlying) continue;
        const ox = this.x - other.x;
        const oz = this.z - other.z;
        const minSep = (this.radius + other.radius) * sepScale;
        const dSq = ox * ox + oz * oz;
        if (dSq > 0.0001 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) / minSep) * maxSpd * 0.85;
          desVx += (ox / d) * push;
          desVz += (oz / d) * push;
        }
      }

      // Vanguard Heavy Weight & Inertia vs Aetherian Instant Frictionless Glide!
      if (this.faction === 'vanguard') {
        const accel = this.def.accel || 13.0;
        const blend = Math.min(1, accel * dt);
        this.velX = this.velX + (desVx - this.velX) * blend;
        this.velZ = this.velZ + (desVz - this.velZ) * blend;
      } else {
        this.velX = desVx;
        this.velZ = desVz;
      }

      const nx = M.clamp(this.x + this.velX * dt, 2.5, game.map.size - 2.5);
      const nz = M.clamp(this.z + this.velZ * dt, 2.5, game.map.size - 2.5);

      if (this.isFlying || game.map.isWalkableGround(nx, nz)) {
        this.x = nx;
        this.z = nz;
      } else if (game.map.isWalkableGround(nx, this.z)) {
        this.x = nx;
      } else if (game.map.isWalkableGround(this.x, nz)) {
        this.z = nz;
      }

      this.facePoint(this.x + desVx, this.z + desVz, dt, game);
    }

    facePoint(tx, tz, dt = 0.016, game = null) {
      const dx = tx - this.x;
      const dz = tz - this.z;
      if (dx * dx + dz * dz <= 0.001) return;

      const desiredYaw = Math.atan2(dx, dz);
      const diff = M.angleDiff(this.yaw, desiredYaw);

      if (this.def.zeroBankTurn) {
        // Aetherian Crescent Warp-Craft turns on a dime with ZERO banking!
        this.yaw = desiredYaw;
        this.rollAngle = 0;
      } else if (this.faction === 'vanguard') {
        // Vanguard heavy turn rate + dust/sparks on sharp turns + VTOL roll-banking!
        if (!this.isFlying && Math.abs(diff) > 0.75 && this.isMoving && game && game.isVisible(this.x, this.z) && Math.random() < 0.28) {
          game.spawnExplosion(this.x, this.y + 0.15, this.z, [1.0, 0.72, 0.2], 1);
          game.spawnRiseParticle(this.x, this.y + 0.15, this.z, [0.52, 0.48, 0.40], 0.2, 0.35);
        }
        if (this.def.banksOnTurn) {
          this.rollAngle = M.clamp(-diff * 0.85, -0.52, 0.52);
        }
        this.yaw += diff * Math.min(1, dt * 11.5);
      } else {
        this.yaw += diff * Math.min(1, dt * 15.0);
      }

      this.aimServoTurret(desiredYaw, dt);
    }

    performAttack(target, game) {
      let cd = this.def.attackCooldown;
      if (this.buffTimer > 0 && (this.buffType === 'stim' || this.buffType === 'roar')) {
        cd *= 0.68;
      }
      if (this.upgradeRef && game.hasUpgrade(this.team, this.upgradeRef) && this.role === 'air') {
        cd *= 0.82;
      }
      this.attackTimer = cd;
      const dmg = this.getEffectiveDamage(game, target);
      const fy = this.isFlying ? this.flyHeight : (this.hoverHeight ? this.hoverHeight + 0.65 : 0.85);
      const tfy = target.isFlying ? target.flyHeight : (target.hoverHeight ? target.hoverHeight + 0.65 : 0.95);

      // Aetherian orbital crystals align sharply into firing formation!
      if (this.faction === 'aetherian') {
        this.attackAlign = 1.0;
      }

      // Vanguard Muzzle Flash, Ejected Shell Casings, Recoil Shudder & Titan Walker Steam Vent!
      if (this.faction === 'vanguard') {
        this.recoilOffset = this.def.shuddersOnRecoil ? 0.28 : 0.14;
        if (this.def.ventsSteamOnFire) {
          this.steamVentTimer = 0.65;
        }
        if (game.isVisible(this.x, this.z)) {
          const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
          // Bright hazard/amber muzzle flash
          game.spawnGroundDecal('muzzle', this.x + s * 0.7, this.z + c * 0.7, 0.32, [1.0, 0.78, 0.22], 0.09, fy);
          // Ejected spinning brass shell casing to the right!
          game.particles.push({
            x: this.x + c * 0.35, y: this.y + fy, z: this.z - s * 0.35,
            vx: c * (2.5 + Math.random() * 2), vy: 3.2 + Math.random() * 1.5, vz: -s * (2.5 + Math.random() * 2),
            size: 0.075, color: [0.95, 0.78, 0.24], age: 0, life: 0.38
          });
        }
      }

      if (this.team === 0 || game.isVisible(this.x, this.z)) {
        AUDIO.play(this.role === 'mech' ? 'shoot_heavy' : 'shoot_light', this.faction);
      }

      if (this.def.telegraphedShot && this.def.splash) {
        game.spawnTelegraph({
          x: target.x,
          z: target.z,
          radius: this.def.splash,
          duration: 0.62,
          isWarning: true,
          color: this.def.projColor || [1.0, 0.55, 0.2],
          onImpact: () => {
            game.dealAreaDamage(target.x, target.z, this.def.splash, dmg, this.team, false, this);
            game.spawnExplosion(target.x, game.map.getHeight(target.x, target.z) + 0.5, target.z, this.def.projColor, 10);
          }
        });
        if (this.def.isBeamWeapon) {
          game.spawnBeam(this.x, this.y + 2.3, this.z, target.x, target.y + 0.5, target.z, this.def.projColor, 0.24, 0.35);
        } else {
          game.spawnProjectile(this.x, this.y + fy, this.z, target, 0, 22, this.def.projColor, 0.22, this, null, this.def.weaponStyle);
        }
      } else if (this.def.isBeamWeapon) {
        game.spawnBeam(this.x, this.y + fy, this.z, target.x, target.y + tfy, target.z, this.def.projColor, 0.16, 0.22);
        target.takeDamage(dmg, game, this);
      } else {
        game.spawnProjectile(this.x, this.y + fy, this.z, target, dmg, 26, this.def.projColor, 0.16, this, null, this.def.weaponStyle);
      }
    }
  }

  // ==========================================================================
  // BUILDING CLASS (Modular Garrison, Servo Turrets, Morph Cocoons, Hex Shields)
  // ==========================================================================
  class Building {
    constructor(defId, team, x, z, y = 0, instant = false) {
      const def = CFG.BUILDINGS[defId];
      this.id = NEXT_ENTITY_ID++;
      this.defId = defId;
      this.def = def;
      this.isBuilding = true;
      this.faction = def.faction;
      this.role = def.role;
      this.name = def.name;
      this.team = team;

      this.x = x;
      this.z = z;
      this.y = y;
      this.radius = def.radius;
      this.sight = def.sight;

      this.maxHp = def.hp;
      this.hp = instant ? def.hp : Math.max(40, Math.round(def.hp * 0.18));
      this.maxShield = def.maxShield || 0;
      this.shield = instant ? this.maxShield : Math.round(this.maxShield * 0.2);
      this.armor = def.armor || 1;

      this.isConstructing = !instant;
      this.buildProgress = instant ? 1.0 : 0.05;
      this.autonomousBuild = (def.faction === 'hellborn');

      this.isModularDefense = !!def.isModularDefense;
      this.garrisonCap = def.garrisonCap || 0;
      this.garrison = [];
      this.turretYaw = 0;
      this.turretYawVel = 0;
      this.shieldFlashTimer = 0;
      this.morphCocoonTimer = 0;
      this.damageFxTimer = 0.4;
      this.attackTimer = 0;
      this.auraTimer = 0;
      this.disabledTimer = 0;

      this.queue = [];
      this.rallyX = x + (team === 0 ? 4.2 : -4.2);
      this.rallyZ = z + (team === 0 ? -4.2 : 4.2);

      this.chronoTimer = 0;
      this.isSalvaging = false;
      this.salvageProgress = 0;
      this.outOfCombatTimer = 5;
      this.ventNode = null;

      this.selected = false;
      this.dead = false;
    }

    getGarrisonMode() {
      if (!this.isModularDefense || this.garrison.length === 0) return 'empty';
      const primaryRole = this.garrison[0].role;
      if (CFG.GARRISON_MODES[primaryRole]) return primaryRole;
      return 'infantry';
    }

    garrisonUnit(unit, game) {
      if (!this.isModularDefense || this.garrison.length >= this.garrisonCap || unit.dead) return false;
      unit.garrisonedIn = this;
      unit.selected = false;
      unit.state = 'idle';
      this.garrison.push(unit);
      // Hellborn Symbiotic Spine-Pod swells inside a bubbling morph cocoon when mutating weapon!
      if (this.faction === 'hellborn') {
        this.morphCocoonTimer = 1.0;
      }
      game.syncSelectionLists();
      if (this.team === 0) {
        const modeInfo = CFG.GARRISON_MODES[this.getGarrisonMode()];
        game.spawnFloatingText(this.x, this.y + 2.6, this.z, `⚙ ${modeInfo.label}!`, '#fde047');
        game.markObjective('garrison_bunker');
        AUDIO.play('build', this.faction);
      }
      return true;
    }

    ungarrisonAll(game) {
      if (this.garrison.length === 0) return;
      let idx = 0;
      for (const u of this.garrison) {
        u.garrisonedIn = null;
        const ang = (idx / Math.max(1, this.garrison.length)) * Math.PI * 2 + 0.6;
        u.x = M.clamp(this.x + Math.cos(ang) * (this.radius + 1.3), 3, game.map.size - 3);
        u.z = M.clamp(this.z + Math.sin(ang) * (this.radius + 1.3), 3, game.map.size - 3);
        u.y = game.map.getHeight(u.x, u.z);
        u.state = 'idle';
        idx++;
      }
      this.garrison.length = 0;
      if (this.team === 0) AUDIO.play('click', this.faction);
    }

    advanceConstruction(dtAmount, game) {
      if (!this.isConstructing || this.dead) return;
      const chrono = this.chronoTimer > 0 ? 2.0 : 1.0;
      const step = (dtAmount * chrono) / this.def.buildTime;
      this.buildProgress = Math.min(1.0, this.buildProgress + step);
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.82 * step);
      if (this.maxShield > 0) {
        this.shield = Math.min(this.maxShield, this.shield + this.maxShield * 0.8 * step);
      }
      if (this.buildProgress >= 1.0) {
        this.isConstructing = false;
        this.hp = Math.min(this.maxHp, Math.max(this.hp, this.maxHp * 0.95));
        if (this.faction === 'hellborn') {
          // Shed chitin shards when emerging from morph cocoon!
          game.spawnExplosion(this.x, this.y + 1.2, this.z, [0.46, 0.98, 0.18], 10);
        }
        game.onBuildingCompleted(this);
      }
    }

    startSalvage(game) {
      if (!this.def.canSalvage || this.isSalvaging || this.dead) return;
      while (this.queue.length > 0) {
        this.cancelQueueIndex(this.queue.length - 1, game);
      }
      this.isSalvaging = true;
      this.salvageProgress = 0;
      if (this.team === 0) {
        game.spawnFloatingText(this.x, this.y + 2.5, this.z, 'SALVAGING (75%)...', '#f59e0b');
        AUDIO.play('salvage', this.faction);
      }
    }

    cancelQueueIndex(idx, game) {
      if (idx < 0 || idx >= this.queue.length) return;
      const item = this.queue.splice(idx, 1)[0];
      game.addTeamResource(this.team, 'alloy', item.costAlloy);
      game.addTeamResource(this.team, 'flux', item.costFlux);
    }

    takeDamage(rawAmount, game, attacker = null) {
      if (this.dead) return;
      this.outOfCombatTimer = 0;
      let bonusArmor = (this.isModularDefense && this.getGarrisonMode() === 'worker') ? 4 : 0;
      let dmg = Math.max(1.5, rawAmount - (this.armor + bonusArmor));

      if (this.shield > 0) {
        const abs = Math.min(this.shield, dmg);
        this.shield -= abs;
        dmg -= abs;
        this.shieldFlashTimer = 0.28;
      }
      if (dmg > 0) {
        this.hp -= dmg;
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        if (this.garrison.length > 0) {
          this.ungarrisonAll(game);
        }
        game.onBuildingDestroyed(this, attacker);
      }
    }

    update(dt, game) {
      if (this.dead) return;
      this.outOfCombatTimer += dt;
      if (this.chronoTimer > 0) this.chronoTimer -= dt;
      if (this.disabledTimer > 0) this.disabledTimer -= dt;
      if (this.attackTimer > 0) this.attackTimer -= dt;
      if (this.auraTimer > 0) this.auraTimer -= dt;
      if (this.shieldFlashTimer > 0) this.shieldFlashTimer -= dt;
      if (this.morphCocoonTimer > 0) this.morphCocoonTimer -= dt;

      // Low-HP Building Damage Feedback (Vanguard black smoke & sparks; Hellborn acid ooze!)
      this.damageFxTimer -= dt;
      if (this.damageFxTimer <= 0) {
        this.damageFxTimer = 0.42;
        if (!this.isConstructing && this.hp < this.maxHp * 0.6 && game.isVisible(this.x, this.z)) {
          if (this.faction === 'vanguard') {
            game.spawnRiseParticle(this.x + (Math.random() - 0.5), this.y + 1.5, this.z + (Math.random() - 0.5), [0.20, 0.21, 0.23], 0.32, 0.85);
            if (Math.random() < 0.4) game.spawnExplosion(this.x, this.y + 1.2, this.z, [1.0, 0.72, 0.16], 2);
          } else if (this.faction === 'hellborn') {
            game.spawnDropParticle(this.x + (Math.random() - 0.5), this.y + 1.2, this.z + (Math.random() - 0.5), [0.46, 0.98, 0.16], 0.18, 0.5);
          }
        }
      }

      if (this.maxShield > 0 && !this.isConstructing && this.outOfCombatTimer > 4.2 && this.shield < this.maxShield) {
        this.shield = Math.min(this.maxShield, this.shield + 10 * dt);
      }

      if (this.isSalvaging) {
        this.salvageProgress += dt / 3.0;
        if (this.salvageProgress >= 1.0) {
          const refAlloy = Math.round(this.def.costAlloy * 0.75);
          const refFlux = Math.round((this.def.costFlux || 0) * 0.75);
          game.addTeamResource(this.team, 'alloy', refAlloy);
          game.addTeamResource(this.team, 'flux', refFlux);
          if (this.garrison.length > 0) this.ungarrisonAll(game);
          this.dead = true;
          if (this.team === 0) {
            game.spawnFloatingText(this.x, this.y + 2.4, this.z, `+${refAlloy} Alloy${refFlux ? ` +${refFlux} Flux` : ''}`, '#fbbf24');
            AUDIO.play('complete', this.faction);
          }
          game.recomputeInfluenceGrids();
          game.syncSelectionLists();
        }
        return;
      }

      if (this.isConstructing) {
        if (this.autonomousBuild) {
          this.advanceConstruction(dt, game);
        }
        return;
      }

      if (this.queue.length > 0) {
        const cur = this.queue[0];
        const chronoMult = this.chronoTimer > 0 ? 2.0 : 1.0;
        if (cur.kind === 'unit') {
          const uDef = CFG.UNITS[cur.id];
          if (cur.progress + dt * chronoMult >= cur.totalTime && !game.hasFreeSupply(this.team, uDef.supply)) {
            cur.progress = cur.totalTime * 0.98;
          } else {
            cur.progress += dt * chronoMult;
            if (cur.progress >= cur.totalTime) {
              this.queue.shift();
              game.spawnTrainedUnit(this, cur.id);
            }
          }
        } else if (cur.kind === 'upgrade') {
          cur.progress += dt * chronoMult;
          if (cur.progress >= cur.totalTime) {
            this.queue.shift();
            game.completeUpgrade(this.team, cur.id, this);
          }
        }
      }

      // MODULAR DEFENSE BASTION COMBAT & SERVO ARTICULATION
      if (this.isModularDefense && this.disabledTimer <= 0) {
        const modeKey = this.getGarrisonMode();
        const mode = CFG.GARRISON_MODES[modeKey];
        const garrisonBonusMult = this.garrison.length >= 2 ? 1.35 : 1.0;

        if (mode.effect === 'self_repair' && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 14 * dt);
        }

        if (mode.effect === 'aura_heal' && this.auraTimer <= 0) {
          this.auraTimer = 1.0;
          for (const u of game.units) {
            if (u.dead || u.garrisonedIn || u.team !== this.team) continue;
            if (Math.hypot(u.x - this.x, u.z - this.z) <= 6.2) {
              u.heal(9 * garrisonBonusMult);
              // Aetherian / Vanguard visible support light-tether!
              if (game.isVisible(this.x, this.z)) {
                const tCol = this.faction === 'aetherian' ? [0.22, 0.80, 1.0] : (this.faction === 'hellborn' ? [0.46, 0.98, 0.18] : [1.0, 0.72, 0.16]);
                game.spawnBeam(this.x, this.y + 2.2, this.z, u.x, u.y + 0.8, u.z, tCol, 0.10, 0.24);
              }
            }
          }
        }

        const target = game.findClosestEnemy(this.x, this.z, mode.range, this.team, true);
        if (target) {
          const desYaw = Math.atan2(target.x - this.x, target.z - this.z);
          if (this.faction === 'vanguard') {
            const err = M.angleDiff(this.turretYaw, desYaw);
            this.turretYawVel += err * 90 * dt;
            this.turretYawVel *= Math.max(0, 1 - 8.0 * dt);
            this.turretYaw += this.turretYawVel * dt;
          } else {
            this.turretYaw = desYaw;
          }

          if (this.attackTimer <= 0) {
            this.attackTimer = mode.cooldown / garrisonBonusMult;
            let dmg = mode.damage;
            if (mode.antiAirBonus && target.isFlying) dmg += mode.antiAirBonus;

            if (this.team === 0 || game.isVisible(this.x, this.z)) {
              AUDIO.play(mode.splash ? 'shoot_heavy' : 'shoot_light', this.faction);
            }

            if (mode.splash > 0) {
              game.spawnProjectile(this.x, this.y + 1.9, this.z, target, 0, 24, mode.projColor, 0.2, this, () => {
                game.dealAreaDamage(target.x, target.z, mode.splash, dmg, this.team, true, this, mode.effect === 'slow');
              });
            } else if (this.faction === 'aetherian') {
              game.spawnBeam(this.x, this.y + 2.0, this.z, target.x, target.y + (target.isFlying ? target.flyHeight : 0.8), target.z, [0.18, 0.78, 1.0], 0.15, 0.2);
              target.takeDamage(dmg, game, this);
            } else {
              game.spawnProjectile(this.x, this.y + 1.9, this.z, target, dmg, 28, mode.projColor, 0.16, this);
            }
          }
        } else if (this.faction === 'vanguard') {
          // Idle mechanical radar/sentry sweep!
          const sweepYaw = Math.sin(game.time * 1.1 + this.id) * 0.9;
          const err = M.angleDiff(this.turretYaw, sweepYaw);
          this.turretYaw += err * dt * 2.5;
        }
      }
    }
  }

  return { Unit, Building };
})();
