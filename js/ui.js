// ============================================================================
// IRON ECLIPSE — UI Controller, 3x4 Grid Hotkeys, Global Macro Tabs & Campaign Hub
// ============================================================================

window.RTS_UI = (() => {
  const CFG = window.RTS_CONFIG;
  const M = window.RTS_MATH;
  const CAMP = window.RTS_CAMPAIGNS;
  const AUDIO = window.RTS_AUDIO;

  class UIController {
    constructor(game, renderer) {
      this.game = game;
      this.renderer = renderer;

      this.selectedMissionId = 1;
      this.selectedDifficulty = 'veteran';
      this.finaleFactionChoice = 'vanguard';

      // Active Macro Tab: 'selection' | 'build' | 'train' | 'tech'
      this.macroTab = 'selection';

      // Input & Cursor Targeting State
      this.uiState = {
        hoverWorld: { x: 56, y: 0, z: 56 },
        placingBuildingId: null,
        pendingOrder: null, // 'attack_move' | 'ability_primary' | 'ability_secondary' | 'topbar:<id>' | 'rally' | 'garrison'
        targetingRadius: 0,
        dragBox: null
      };

      this.keysDown = {};
      this.mouseX = 0;
      this.mouseY = 0;
      this.isMiddleDragging = false;
      this.isRotatingDrag = false;
      this.lastDragX = 0;
      this.lastDragY = 0;
      this.edgeScrollEnabled = false; // Off by default for windowed comfort; toggleable in top bar!

      this.currentGridActions = new Array(12).fill(null);
      this.lastGroupTap = { group: -1, time: 0 };

      this.minimapCanvas = document.getElementById('minimap-canvas');
      this.minimapCtx = this.minimapCanvas.getContext('2d');
      this.isMinimapDragging = false;

      this.bindCallbacks();
      this.bindDOMEvents();
      this.renderCampaignScreen();
    }

    bindCallbacks() {
      this.game.onDialogue = (dlg) => {
        const box = document.getElementById('dialogue-banner');
        if (!dlg) {
          box.classList.add('hidden');
          return;
        }
        document.getElementById('dialogue-speaker').textContent = dlg.speaker;
        document.getElementById('dialogue-text').textContent = dlg.text;
        box.classList.remove('hidden');
      };

      this.game.onAlert = (msg, x, z) => {
        const toast = document.getElementById('alert-toast');
        toast.textContent = `⚠ ${msg} (Click to view)`;
        toast.onclick = () => {
          this.renderer.cam.targetX = x;
          this.renderer.cam.targetZ = z;
        };
        toast.classList.remove('hidden');
        clearTimeout(this._alertTimer);
        this._alertTimer = setTimeout(() => toast.classList.add('hidden'), 6500);
      };

      this.game.onMissionEnd = (victory) => {
        this.showEndModal(victory);
      };
    }

    // ========================================================================
    // CAMPAIGN HUB (10 BUILT-IN MISSIONS) & SKIRMISH MODAL
    // ========================================================================
    getSavedProgress() {
      try {
        const raw = localStorage.getItem('iron_eclipse_progress_v1');
        return raw ? JSON.parse(raw) : { completed: {} };
      } catch (e) {
        return { completed: {} };
      }
    }

    renderCampaignScreen() {
      const listEl = document.getElementById('mission-list');
      listEl.innerHTML = '';
      const progress = this.getSavedProgress();

      let completedCount = 0;
      for (const m of CAMP.MISSIONS) {
        const done = progress.completed && progress.completed[m.id];
        if (done) completedCount++;

        const card = document.createElement('button');
        card.className = `mission-item faction-border-${m.playerFaction} ${m.id === this.selectedMissionId ? 'active' : ''}`;
        const fInfo = CFG.FACTIONS[m.playerFaction];
        const stars = done ? ('★'.repeat(done.stars) + '☆'.repeat(3 - done.stars)) : '☆☆☆';

        card.innerHTML = `
          <div class="mission-item-top">
            <span class="mission-code">${m.code}</span>
            <span class="mission-faction-pill" style="color:${fInfo.color}">${m.allowFactionChoice ? 'ANY FACTION' : fInfo.name}</span>
            <span class="mission-stars ${done ? 'earned' : ''}">${stars}</span>
          </div>
          <div class="mission-title">${m.title}</div>
          <div class="mission-act">${m.act}</div>
        `;
        card.onclick = () => {
          AUDIO.play('click');
          this.selectedMissionId = m.id;
          this.renderCampaignScreen();
        };
        listEl.appendChild(card);
      }

      document.getElementById('campaign-progress-summary').textContent =
        `${completedCount} / ${CAMP.MISSIONS.length} Campaigns Completed`;

      this.renderMissionBriefing();
    }

    renderMissionBriefing() {
      const m = CAMP.MISSIONS.find(x => x.id === this.selectedMissionId) || CAMP.MISSIONS[0];
      const activeFactionId = m.allowFactionChoice ? this.finaleFactionChoice : m.playerFaction;
      const f = CFG.FACTIONS[activeFactionId];

      document.getElementById('brief-act').textContent = m.act;
      document.getElementById('brief-title').textContent = `${m.code}: ${m.title}`;
      document.getElementById('brief-commander').textContent = `Commander: ${m.commander} • Playable Race: ${f.name}`;
      document.getElementById('brief-commander').style.color = f.color;
      document.getElementById('brief-text').textContent = m.briefing;
      document.getElementById('brief-faction-trait').textContent = `${f.name} Asymmetric Trait: ${f.mechanicSummary}`;

      // Featured mechanics list
      const mechEl = document.getElementById('brief-mechanics');
      mechEl.innerHTML = (m.featuredMechanics || []).map(item => `<li>${item}</li>`).join('');

      // Objectives preview
      const objEl = document.getElementById('brief-objectives');
      objEl.innerHTML = (m.objectives || []).map(o =>
        `<li class="${o.bonus ? 'bonus' : 'primary'}">${o.bonus ? '[Bonus] ' : '[Primary] '}${o.text}</li>`
      ).join('');

      // Mission 10 Finale Faction Choice Selector
      const choiceWrap = document.getElementById('finale-faction-picker');
      if (m.allowFactionChoice) {
        choiceWrap.classList.remove('hidden');
        choiceWrap.querySelectorAll('button[data-faction]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.faction === this.finaleFactionChoice);
        });
      } else {
        choiceWrap.classList.add('hidden');
      }
    }

    launchSelectedCampaign() {
      AUDIO.init();
      AUDIO.play('complete');
      const m = CAMP.MISSIONS.find(x => x.id === this.selectedMissionId) || CAMP.MISSIONS[0];
      document.getElementById('campaign-overlay').classList.add('hidden');
      document.getElementById('skirmish-modal').classList.add('hidden');
      document.getElementById('end-modal').classList.add('hidden');
      document.getElementById('hud-root').classList.remove('hidden');

      this.resetInputModes();
      this.macroTab = 'selection';
      this.game.startMission(m, m.allowFactionChoice ? this.finaleFactionChoice : null, this.selectedDifficulty);
      this.refreshAllHUD();
    }

    launchCustomSkirmish() {
      AUDIO.init();
      AUDIO.play('complete');
      const pf = document.getElementById('sk-player-faction').value;
      const ef = document.getElementById('sk-enemy-faction').value;
      const ec = Number(document.getElementById('sk-enemy-count').value) || 1;
      const biome = document.getElementById('sk-biome').value;
      const diff = document.getElementById('sk-difficulty').value;
      const highRes = document.getElementById('sk-high-res').checked;

      const skMission = CAMP.createSkirmishConfig({
        playerFaction: pf,
        enemyFaction: ef,
        enemyCount: ec,
        biome,
        difficulty: diff,
        highResources: highRes
      });

      document.getElementById('campaign-overlay').classList.add('hidden');
      document.getElementById('skirmish-modal').classList.add('hidden');
      document.getElementById('end-modal').classList.add('hidden');
      document.getElementById('hud-root').classList.remove('hidden');

      this.resetInputModes();
      this.macroTab = 'selection';
      this.game.startMission(skMission, null, diff);
      this.refreshAllHUD();
    }

    returnToCampaignMenu() {
      this.game.running = false;
      document.getElementById('hud-root').classList.add('hidden');
      document.getElementById('end-modal').classList.add('hidden');
      document.getElementById('campaign-overlay').classList.remove('hidden');
      this.renderCampaignScreen();
    }

    showEndModal(victory) {
      const modal = document.getElementById('end-modal');
      modal.classList.remove('hidden');
      const title = document.getElementById('end-title');
      const sub = document.getElementById('end-subtitle');
      const nextBtn = document.getElementById('btn-next-mission');

      if (victory) {
        title.textContent = 'VICTORY ACHIEVED';
        title.className = 'end-title victory';
        const mins = Math.floor(this.game.time / 60);
        const secs = String(Math.floor(this.game.time % 60)).padStart(2, '0');
        sub.textContent = `${this.game.mission.title} cleared in ${mins}:${secs}!`;

        if (this.game.mission.id > 0 && this.game.mission.id < CAMP.MISSIONS.length) {
          nextBtn.classList.remove('hidden');
          nextBtn.onclick = () => {
            this.selectedMissionId = this.game.mission.id + 1;
            this.launchSelectedCampaign();
          };
        } else {
          nextBtn.classList.add('hidden');
        }
      } else {
        title.textContent = 'COMMAND LOST';
        title.className = 'end-title defeat';
        sub.textContent = 'All friendly command structures have fallen. Regroup and strike again.';
        nextBtn.classList.add('hidden');
      }
    }

    // ========================================================================
    // DOM & MOUSE / KEYBOARD EVENT BINDINGS
    // ========================================================================
    bindDOMEvents() {
      window.addEventListener('resize', () => this.renderer.resize());

      // Campaign Screen Controls
      document.getElementById('btn-launch-campaign').onclick = () => this.launchSelectedCampaign();
      document.getElementById('btn-open-skirmish').onclick = () => {
        AUDIO.play('click');
        document.getElementById('skirmish-modal').classList.remove('hidden');
      };
      document.getElementById('btn-close-skirmish').onclick = () => {
        document.getElementById('skirmish-modal').classList.add('hidden');
      };
      document.getElementById('btn-start-skirmish').onclick = () => this.launchCustomSkirmish();

      document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.selectedDifficulty = btn.dataset.diff;
        };
      });

      document.querySelectorAll('#finale-faction-picker button[data-faction]').forEach(btn => {
        btn.onclick = () => {
          this.finaleFactionChoice = btn.dataset.faction;
          this.renderMissionBriefing();
        };
      });

      // Top-Right System Buttons
      document.getElementById('btn-cam-left').onclick = () => { this.renderer.cam.targetYaw -= 0.45; };
      document.getElementById('btn-cam-right').onclick = () => { this.renderer.cam.targetYaw += 0.45; };
      document.getElementById('btn-cam-reset').onclick = () => {
        this.renderer.snapCameraBack();
        AUDIO.play('click');
      };
      document.getElementById('btn-idle-worker').onclick = () => this.selectIdleWorker();
      document.getElementById('btn-all-army').onclick = () => this.selectAllCombatArmy();
      document.getElementById('btn-toggle-edge').onclick = (e) => {
        this.edgeScrollEnabled = !this.edgeScrollEnabled;
        e.currentTarget.classList.toggle('active', this.edgeScrollEnabled);
      };
      document.getElementById('btn-toggle-mute').onclick = (e) => {
        AUDIO.setMuted(!AUDIO.isMuted());
        e.currentTarget.textContent = AUDIO.isMuted() ? '🔇 Muted' : '🔊 SFX';
      };
      document.getElementById('btn-pause-game').onclick = (e) => {
        this.game.paused = !this.game.paused;
        e.currentTarget.textContent = this.game.paused ? '▶ Resume' : '⏸ Pause';
      };
      document.getElementById('btn-help-keys').onclick = () => {
        document.getElementById('controls-popover').classList.toggle('hidden');
      };
      document.getElementById('btn-menu-return').onclick = () => this.returnToCampaignMenu();

      // End Modal Buttons
      document.getElementById('btn-retry-mission').onclick = () => {
        if (this.game.mission.id === 0) this.launchCustomSkirmish();
        else this.launchSelectedCampaign();
      };
      document.getElementById('btn-end-campaigns').onclick = () => this.returnToCampaignMenu();

      // Global Macro Tabs above 3x4 Command Card
      document.querySelectorAll('.macro-tab-btn').forEach(btn => {
        btn.onclick = () => {
          AUDIO.play('click');
          this.macroTab = btn.dataset.tab;
          this.resetInputModes();
          this.refreshCommandCard();
        };
      });

      // Canvas Mouse Interaction
      const hudCanvas = this.renderer.hudCanvas;
      hudCanvas.addEventListener('contextmenu', e => e.preventDefault());

      hudCanvas.addEventListener('mousedown', e => this.onCanvasMouseDown(e));
      window.addEventListener('mousemove', e => this.onWindowMouseMove(e));
      window.addEventListener('mouseup', e => this.onWindowMouseUp(e));
      hudCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        this.renderer.cam.targetDistance = M.clamp(
          this.renderer.cam.targetDistance + (e.deltaY > 0 ? 4.2 : -4.2),
          this.renderer.cam.minDist,
          this.renderer.cam.maxDist
        );
      }, { passive: false });

      // Minimap Mouse Interaction
      this.minimapCanvas.addEventListener('contextmenu', e => e.preventDefault());
      this.minimapCanvas.addEventListener('mousedown', e => {
        if (e.button === 0) {
          this.isMinimapDragging = true;
          this.moveCameraToMinimapEvent(e);
        } else if (e.button === 2) {
          const wp = this.minimapEventToWorld(e);
          this.issueRightClickAtWorld(wp.x, wp.z, null);
        }
      });
      this.minimapCanvas.addEventListener('mousemove', e => {
        if (this.isMinimapDragging) this.moveCameraToMinimapEvent(e);
      });

      // Keyboard Hotkeys (Grid QWER/ASDF/ZXCV + Camera + Control Groups + Top-Bar F1-F3)
      window.addEventListener('keydown', e => this.onKeyDown(e));
      window.addEventListener('keyup', e => { this.keysDown[e.code] = false; });
    }

    onCanvasMouseDown(e) {
      if (!this.game.running || this.game.gameOver) return;
      AUDIO.init();

      // Middle Mouse or Space+Left = Camera Pan; Alt+Left or Alt+Right = Smooth 3D Camera Orbit Rotation!
      if (e.button === 1 || (e.button === 0 && this.keysDown['Space'])) {
        this.isMiddleDragging = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        return;
      }
      if (e.altKey) {
        this.isRotatingDrag = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        return;
      }

      const worldPt = this.screenToWorld(e.clientX, e.clientY);

      if (e.button === 0) {
        // 1. Building Placement Mode
        if (this.uiState.placingBuildingId) {
          const bId = this.uiState.placingBuildingId;
          const selWorkers = this.game.selectedUnits.filter(u => u.team === 0 && u.role === 'worker');
          if (this.game.placeBuildingOrder(bId, worldPt.x, worldPt.z, 0, selWorkers)) {
            if (!e.shiftKey) this.resetInputModes();
          } else {
            this.game.spawnFloatingText(worldPt.x, worldPt.y + 1.8, worldPt.z, 'INVALID PLACEMENT OR INSUFFICIENT RESOURCES', '#f43f5e');
          }
          return;
        }

        // 2. Pending Ground/Target Order (Attack-Move, Top-Bar Calldown, Unit Spell, Rally, Garrison)
        if (this.uiState.pendingOrder) {
          this.executePendingOrder(worldPt.x, worldPt.z, e.clientX, e.clientY, e.shiftKey);
          return;
        }

        // 3. Start Drag Marquee Selection
        this.uiState.dragBox = {
          x1: e.clientX, y1: e.clientY,
          x2: e.clientX, y2: e.clientY
        };
      } else if (e.button === 2) {
        // Right-Click cancels placement/targeting first, otherwise issues Smart Contextual RTS Order!
        if (this.uiState.placingBuildingId || this.uiState.pendingOrder) {
          this.resetInputModes();
          return;
        }
        const picked = this.pickEntityAtScreen(e.clientX, e.clientY);
        this.issueRightClickAtWorld(worldPt.x, worldPt.z, picked);
      }
    }

    onWindowMouseMove(e) {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      if (!this.game.running || !this.game.map) return;

      if (this.isRotatingDrag) {
        const dx = e.clientX - this.lastDragX;
        this.lastDragX = e.clientX;
        this.renderer.cam.targetYaw -= dx * 0.0075;
        return;
      }

      if (this.isMiddleDragging) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.panCameraRelative(-dx * 0.085, -dy * 0.085);
        return;
      }

      if (this.uiState.dragBox) {
        this.uiState.dragBox.x2 = e.clientX;
        this.uiState.dragBox.y2 = e.clientY;
      }

      this.uiState.hoverWorld = this.screenToWorld(e.clientX, e.clientY);
    }

    onWindowMouseUp(e) {
      this.isMiddleDragging = false;
      this.isRotatingDrag = false;
      this.isMinimapDragging = false;

      if (e.button === 0 && this.uiState.dragBox) {
        const box = this.uiState.dragBox;
        this.uiState.dragBox = null;
        const dist = Math.hypot(box.x2 - box.x1, box.y2 - box.y1);
        if (dist < 6) {
          this.handleSingleClickSelect(e.clientX, e.clientY, e.shiftKey, e.detail >= 2);
        } else {
          this.handleBoxSelect(box, e.shiftKey);
        }
      }
    }

    onKeyDown(e) {
      if (!this.game.running) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      this.keysDown[e.code] = true;

      const key = e.key.toUpperCase();

      // Escape cancels placement/targeting or closes help popover
      if (e.code === 'Escape') {
        if (this.uiState.placingBuildingId || this.uiState.pendingOrder) {
          this.resetInputModes();
        } else if (this.macroTab !== 'selection') {
          this.macroTab = 'selection';
          this.refreshCommandCard();
        }
        document.getElementById('controls-popover').classList.add('hidden');
        return;
      }

      // Instant Camera Snap-Back (Backspace or Home!)
      if (e.code === 'Backspace' || e.code === 'Home') {
        e.preventDefault();
        this.renderer.snapCameraBack();
        AUDIO.play('click');
        return;
      }

      // Smooth Camera Rotation Keys ([ and ] or , and .)
      if (e.code === 'BracketLeft' || e.code === 'Comma') {
        this.renderer.cam.targetYaw -= 0.35;
        return;
      }
      if (e.code === 'BracketRight' || e.code === 'Period') {
        this.renderer.cam.targetYaw += 0.35;
        return;
      }

      // Zoom Keys (- and =)
      if (e.code === 'Minus') {
        this.renderer.cam.targetDistance = Math.min(this.renderer.cam.maxDist, this.renderer.cam.targetDistance + 5);
        return;
      }
      if (e.code === 'Equal') {
        this.renderer.cam.targetDistance = Math.max(this.renderer.cam.minDist, this.renderer.cam.targetDistance - 5);
        return;
      }

      // Top-Bar Commander Calldowns (F1, F2, F3)
      if (e.code === 'F1' || e.code === 'F2' || e.code === 'F3') {
        e.preventDefault();
        const idx = e.code === 'F1' ? 0 : (e.code === 'F2' ? 1 : 2);
        this.activateTopBarSlot(idx);
        return;
      }

      // Global Macro Tab Switching (Tab cycles, F5-F8 jump directly)
      if (e.code === 'Tab') {
        e.preventDefault();
        const order = ['selection', 'build', 'train', 'tech'];
        const next = order[(order.indexOf(this.macroTab) + 1) % order.length];
        this.macroTab = next;
        this.resetInputModes();
        this.refreshCommandCard();
        return;
      }
      if (e.code === 'F5') { e.preventDefault(); this.macroTab = 'selection'; this.refreshCommandCard(); return; }
      if (e.code === 'F6') { e.preventDefault(); this.macroTab = 'build'; this.refreshCommandCard(); return; }
      if (e.code === 'F7') { e.preventDefault(); this.macroTab = 'train'; this.refreshCommandCard(); return; }
      if (e.code === 'F8') { e.preventDefault(); this.macroTab = 'tech'; this.refreshCommandCard(); return; }

      // Select All Combat Units (F4) / Idle Worker (Backquote `)
      if (e.code === 'F4') {
        e.preventDefault();
        this.selectAllCombatArmy();
        return;
      }
      if (e.code === 'Backquote') {
        e.preventDefault();
        this.selectIdleWorker();
        return;
      }

      // Control Groups (1..9, Ctrl+1..9 to bind, double-tap to center camera!)
      if (e.code.startsWith('Digit') && e.code !== 'Digit0') {
        const grp = Number(e.code.replace('Digit', ''));
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const combined = [...this.game.selectedUnits, ...this.game.selectedBuildings];
          if (combined.length > 0) {
            this.controlGroups[grp] = combined;
            AUDIO.play('click');
          }
        } else {
          const list = (this.controlGroups[grp] || []).filter(ent => !ent.dead && !ent.garrisonedIn);
          if (list.length > 0) {
            this.clearSelection();
            for (const ent of list) ent.selected = true;
            this.game.syncSelectionLists();
            this.macroTab = 'selection';
            this.refreshCommandCard();

            const now = performance.now();
            if (this.lastGroupTap.group === grp && now - this.lastGroupTap.time < 340) {
              this.renderer.cam.targetX = list[0].x;
              this.renderer.cam.targetZ = list[0].z;
            }
            this.lastGroupTap = { group: grp, time: now };
          }
        }
        return;
      }

      // 3x4 POSITIONAL GRID HOTKEYS (Q W E R / A S D F / Z X C V)
      const gridIdx = CFG.GRID_KEYS.indexOf(key);
      if (gridIdx !== -1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const act = this.currentGridActions[gridIdx];
        if (act && !act.disabled && act.run) {
          e.preventDefault();
          act.run();
        }
      }
    }

    // ========================================================================
    // SELECTION, ORDERS & PICKING
    // ========================================================================
    screenToWorld(sx, sy) {
      return M.raycastTerrain(
        this.renderer.invViewProjMat,
        sx, sy,
        this.renderer.width, this.renderer.height,
        this.game.map.getHeight,
        this.game.map.size
      );
    }

    pickEntityAtScreen(sx, sy) {
      let best = null, bestD = 32;
      for (const u of this.game.units) {
        if (u.dead || u.garrisonedIn) continue;
        if (u.team !== 0 && !this.game.isVisible(u.x, u.z)) continue;
        if (u.screenX == null) continue;
        const d = Math.hypot(u.screenX - sx, u.screenY - sy);
        if (d < bestD) { bestD = d; best = u; }
      }
      if (best) return best;

      bestD = 42;
      for (const b of this.game.buildings) {
        if (b.dead) continue;
        if (b.team !== 0 && !this.game.isExplored(b.x, b.z)) continue;
        if (b.screenX == null) continue;
        const d = Math.hypot(b.screenX - sx, b.screenY - sy);
        if (d < bestD) { bestD = d; best = b; }
      }
      if (best) return best;

      // Check Resource Nodes
      const wp = this.screenToWorld(sx, sy);
      for (const r of this.game.resources) {
        if (r.amount <= 0) continue;
        if (Math.hypot(r.x - wp.x, r.z - wp.z) < 2.2) return { isResource: true, node: r };
      }
      return null;
    }

    clearSelection() {
      for (const u of this.game.units) u.selected = false;
      for (const b of this.game.buildings) b.selected = false;
      this.game.syncSelectionLists();
    }

    handleSingleClickSelect(sx, sy, shiftKey, doubleClick) {
      const picked = this.pickEntityAtScreen(sx, sy);
      if (!shiftKey) this.clearSelection();

      if (picked && !picked.isResource) {
        if (doubleClick && !picked.isBuilding && picked.team === 0) {
          // Double-click selects all visible player units of the same type on screen!
          for (const u of this.game.units) {
            if (!u.dead && !u.garrisonedIn && u.team === 0 && u.defId === picked.defId &&
                u.screenX >= 0 && u.screenX <= this.renderer.width &&
                u.screenY >= 0 && u.screenY <= this.renderer.height) {
              u.selected = true;
            }
          }
        } else {
          picked.selected = !picked.selected || !shiftKey;
        }
      }
      this.game.syncSelectionLists();
      this.macroTab = 'selection';
      this.refreshCommandCard();
    }

    handleBoxSelect(box, shiftKey) {
      const xMin = Math.min(box.x1, box.x2), xMax = Math.max(box.x1, box.x2);
      const yMin = Math.min(box.y1, box.y2), yMax = Math.max(box.y1, box.y2);

      const matchedUnits = this.game.units.filter(
        u => !u.dead && !u.garrisonedIn && u.team === 0 &&
             u.screenX >= xMin && u.screenX <= xMax &&
             u.screenY >= yMin && u.screenY <= yMax
      );

      if (!shiftKey) this.clearSelection();

      if (matchedUnits.length > 0) {
        // Prefer combat units over workers if both are inside box (classic Blizzard QoL!), unless ONLY workers inside!
        const combatOnly = matchedUnits.filter(u => u.role !== 'worker');
        const finalGroup = combatOnly.length > 0 ? combatOnly : matchedUnits;
        for (const u of finalGroup) u.selected = true;
      } else {
        // Select player buildings inside marquee if no units matched
        for (const b of this.game.buildings) {
          if (!b.dead && b.team === 0 && b.screenX >= xMin && b.screenX <= xMax && b.screenY >= yMin && b.screenY <= yMax) {
            b.selected = true;
          }
        }
      }

      this.game.syncSelectionLists();
      this.macroTab = 'selection';
      this.refreshCommandCard();
    }

    selectIdleWorker() {
      const idle = this.game.units.filter(u => !u.dead && !u.garrisonedIn && u.team === 0 && u.role === 'worker' && u.state === 'idle');
      const pool = idle.length > 0
        ? idle
        : this.game.units.filter(u => !u.dead && !u.garrisonedIn && u.team === 0 && u.role === 'worker');
      if (pool.length === 0) return;
      const w = pool[0];
      this.clearSelection();
      w.selected = true;
      this.game.syncSelectionLists();
      this.renderer.cam.targetX = w.x;
      this.renderer.cam.targetZ = w.z;
      this.macroTab = 'selection';
      this.refreshCommandCard();
      AUDIO.play('click');
    }

    selectAllCombatArmy() {
      const combat = this.game.units.filter(u => !u.dead && !u.garrisonedIn && u.team === 0 && u.role !== 'worker');
      if (combat.length === 0) return;
      this.clearSelection();
      for (const u of combat) u.selected = true;
      this.game.syncSelectionLists();
      this.macroTab = 'selection';
      this.refreshCommandCard();
      AUDIO.play('click');
    }

    issueRightClickAtWorld(wx, wz, picked) {
      const selUnits = this.game.selectedUnits.filter(u => u.team === 0);
      const selBlds = this.game.selectedBuildings.filter(b => b.team === 0);

      // Set Rally Point on selected player buildings if no units selected
      if (selUnits.length === 0 && selBlds.length > 0) {
        for (const b of selBlds) {
          b.rallyX = wx;
          b.rallyZ = wz;
        }
        AUDIO.play('click');
        return;
      }

      if (selUnits.length === 0) return;
      AUDIO.play('order', this.game.playerFaction);

      // 1. Right-click on Resource Node (or friendly Refinery) with Workers -> Harvest!
      if (picked && picked.isResource) {
        for (const u of selUnits) {
          if (u.role === 'worker') {
            u.harvestNode = picked.node;
            u.carryingType = picked.node.type;
            u.state = 'harvest';
          } else {
            u.targetX = wx; u.targetZ = wz; u.state = 'move';
          }
        }
        return;
      }
      if (picked && picked.isBuilding && picked.team === 0 && picked.role === 'refinery' && picked.ventNode) {
        for (const u of selUnits) {
          if (u.role === 'worker') {
            u.harvestNode = picked.ventNode;
            u.carryingType = 'flux';
            u.state = 'harvest';
          }
        }
        return;
      }

      // 2. Right-click on Friendly Modular Bastion -> Garrison inside!
      if (picked && picked.isBuilding && picked.team === 0 && picked.isModularDefense && !picked.isConstructing) {
        for (const u of selUnits) {
          if (!u.isFlying && u.role !== 'mech') {
            u.targetEntity = picked;
            u.state = 'garrison_move';
          }
        }
        return;
      }

      // 3. Right-click on Friendly Under-Construction Building -> Assist Build!
      if (picked && picked.isBuilding && picked.team === 0 && picked.isConstructing) {
        for (const u of selUnits) {
          if (u.role === 'worker') {
            u.buildTarget = picked;
            u.state = 'build';
          }
        }
        return;
      }

      // 4. Right-click on Enemy Unit or Building -> Focus Attack!
      if (picked && !picked.isResource && picked.team !== 0) {
        for (const u of selUnits) {
          u.targetEntity = picked;
          u.state = 'attack_target';
        }
        return;
      }

      // 5. Right-click on Ground -> Formation Move!
      this.issueFormationMove(selUnits, wx, wz, 'move');
    }

    issueFormationMove(units, wx, wz, orderType = 'move') {
      const cols = Math.max(1, Math.ceil(Math.sqrt(units.length)));
      const spacing = 1.65;
      units.forEach((u, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const ox = (col - (cols - 1) * 0.5) * spacing;
        const oz = (row - Math.floor(units.length / cols) * 0.5) * spacing;
        u.targetX = M.clamp(wx + ox, 3, this.game.map.size - 3);
        u.targetZ = M.clamp(wz + oz, 3, this.game.map.size - 3);
        u.targetEntity = null;
        u.waypoints.length = 0;
        u.state = orderType;
      });
      this.game.spawnExplosion(wx, this.game.map.getHeight(wx, wz) + 0.25, wz, orderType === 'attack_move' ? [1.0, 0.35, 0.25] : [0.25, 0.92, 0.6], 4);
    }

    executePendingOrder(wx, wz, sx, sy, shiftKey) {
      const ord = this.uiState.pendingOrder;
      const selUnits = this.game.selectedUnits.filter(u => u.team === 0);

      if (ord === 'attack_move') {
        const picked = this.pickEntityAtScreen(sx, sy);
        if (picked && !picked.isResource && picked.team !== 0) {
          for (const u of selUnits) { u.targetEntity = picked; u.state = 'attack_target'; }
        } else {
          this.issueFormationMove(selUnits, wx, wz, 'attack_move');
        }
        AUDIO.play('order', this.game.playerFaction);
      } else if (ord === 'ability_primary' || ord === 'ability_secondary') {
        const slot = ord === 'ability_secondary' ? 'secondary' : 'primary';
        for (const u of selUnits) {
          this.game.castUnitAbility(u, slot, wx, wz);
        }
      } else if (ord === 'garrison') {
        const picked = this.pickEntityAtScreen(sx, sy);
        if (picked && picked.isBuilding && picked.team === 0 && picked.isModularDefense) {
          for (const u of selUnits) {
            if (!u.isFlying && u.role !== 'mech') { u.targetEntity = picked; u.state = 'garrison_move'; }
          }
        }
      } else if (ord === 'rally') {
        for (const b of this.game.selectedBuildings) {
          if (b.team === 0) { b.rallyX = wx; b.rallyZ = wz; }
        }
      } else if (ord && ord.startsWith('topbar:')) {
        const abId = ord.split(':')[1];
        this.game.castTopBarAbility(abId, wx, wz, 0);
      }

      if (!shiftKey) this.resetInputModes();
    }

    resetInputModes() {
      this.uiState.placingBuildingId = null;
      this.uiState.pendingOrder = null;
      this.uiState.targetingRadius = 0;
    }

    // ========================================================================
    // 3x4 GRID COMMAND CARD + GLOBAL PRODUCTION TABS
    // ========================================================================
    refreshCommandCard() {
      document.querySelectorAll('.macro-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === this.macroTab);
      });

      this.currentGridActions.fill(null);
      const pFaction = this.game.playerFaction;
      const bIds = CFG.getFactionBuildings(pFaction);
      const uIds = CFG.getFactionUnits(pFaction);

      if (this.macroTab === 'build') {
        this.populateQuickBuildGrid(bIds);
      } else if (this.macroTab === 'train') {
        this.populateGlobalTrainGrid(uIds);
      } else if (this.macroTab === 'tech') {
        this.populateGlobalTechGrid();
      } else {
        this.populateSelectionGrid(bIds);
      }

      this.renderGridDOM();
      this.renderSelectionInspector();
    }

    populateQuickBuildGrid(bIds) {
      const buildList = [bIds.supply, bIds.refinery, bIds.tier1, bIds.bastion, bIds.branchA, bIds.branchB, bIds.hq];
      buildList.forEach((id, idx) => {
        const def = CFG.BUILDINGS[id];
        const reqMet = !def.requires || this.game.buildings.some(b => !b.dead && !b.isConstructing && b.team === 0 && b.defId === def.requires);
        this.currentGridActions[idx] = {
          title: def.name,
          cost: `${def.costAlloy}A${def.costFlux ? ` ${def.costFlux}F` : ''}`,
          disabled: !reqMet,
          desc: `${def.desc}${!reqMet ? ` (Requires ${CFG.BUILDINGS[def.requires].name})` : ''}`,
          run: () => {
            this.resetInputModes();
            this.uiState.placingBuildingId = id;
            AUDIO.play('click');
          }
        };
      });
      this.currentGridActions[11] = {
        title: 'Back to Selection',
        cost: 'ESC',
        desc: 'Return to unit/building selection commands.',
        run: () => { this.macroTab = 'selection'; this.resetInputModes(); this.refreshCommandCard(); }
      };
    }

    populateGlobalTrainGrid(uIds) {
      const order = [uIds.worker, uIds.infantry, uIds.raider, uIds.mech, uIds.air, uIds.caster];
      order.forEach((uId, idx) => {
        const uDef = CFG.UNITS[uId];
        const producers = this.game.buildings.filter(
          b => !b.dead && !b.isConstructing && b.team === 0 && b.def.trains && b.def.trains.includes(uId)
        );
        this.currentGridActions[idx] = {
          title: `Train ${uDef.name}`,
          cost: `${uDef.costAlloy}A${uDef.costFlux ? ` ${uDef.costFlux}F` : ''}`,
          badge: producers.length > 0 ? `x${producers.length}` : 'LOCKED',
          disabled: producers.length === 0,
          desc: `${uDef.desc} (Queues at least-busy facility without deselecting your army!)`,
          run: () => {
            producers.sort((a, b) => a.queue.length - b.queue.length);
            if (producers[0]) this.game.queueUnit(producers[0], uId);
            this.refreshCommandCard();
          }
        };
      });
    }

    populateGlobalTechGrid() {
      const prefix = this.game.playerFaction === 'vanguard' ? 'vg' : (this.game.playerFaction === 'hellborn' ? 'hb' : 'ae');
      const upgs = [`upg_${prefix}_raider`, `upg_${prefix}_mech`, `upg_${prefix}_air_caster`];
      upgs.forEach((upgId, idx) => {
        const upg = CFG.UPGRADES[upgId];
        const done = this.game.hasUpgrade(0, upgId);
        const queued = this.game.isUpgradeQueued(0, upgId);
        const labs = this.game.buildings.filter(
          b => !b.dead && !b.isConstructing && b.team === 0 && b.def.upgrades && b.def.upgrades.includes(upgId)
        );
        this.currentGridActions[idx] = {
          title: upg.name,
          cost: done ? 'RESEARCHED' : (queued ? 'IN PROGRESS' : `${upg.costAlloy}A ${upg.costFlux}F`),
          disabled: done || queued || labs.length === 0,
          highlight: done,
          desc: upg.desc,
          run: () => {
            if (labs[0]) this.game.queueUpgrade(labs[0], upgId);
            this.refreshCommandCard();
          }
        };
      });
    }

    populateSelectionGrid(bIds) {
      const selUnits = this.game.selectedUnits.filter(u => u.team === 0);
      const selBlds = this.game.selectedBuildings.filter(b => b.team === 0);

      if (selUnits.length > 0) {
        // Choose primary representative unit (prioritize Casters > Raiders/Mechs > Infantry > Workers)
        const sorted = selUnits.slice().sort((a, b) => {
          const score = u => u.isCaster ? 4 : (u.role === 'raider' || u.role === 'mech' ? 3 : (u.role === 'worker' ? 0 : 2));
          return score(b) - score(a);
        });
        const lead = sorted[0];

        // Q (Slot 0): Primary Active Micro Ability!
        if (lead.def.ability) {
          const ab = lead.def.ability;
          const lockedUpg = ab.requiresUpgrade && !this.game.hasUpgrade(0, ab.requiresUpgrade);
          const cd = Math.ceil(lead.abilityCooldown);
          const targeted = ['emp_canister', 'rending_pounce', 'phase_blink', 'siege_barrage', 'lava_belch', 'prism_nova', 'nano_field', 'acid_plague', 'psionic_storm'].includes(ab.id);
          this.currentGridActions[0] = {
            title: ab.name,
            cost: lockedUpg ? 'NEEDS UPGRADE' : (cd > 0 ? `${cd}s` : (ab.energyCost ? `${ab.energyCost} EN` : 'READY')),
            disabled: lockedUpg || cd > 0,
            highlight: !lockedUpg && cd <= 0,
            desc: ab.desc,
            run: () => {
              if (targeted) {
                this.uiState.pendingOrder = 'ability_primary';
                this.uiState.targetingRadius = 3.8;
              } else {
                for (const u of selUnits) {
                  if (u.defId === lead.defId) this.game.castUnitAbility(u, 'primary');
                }
              }
            }
          };
        }

        // W (Slot 1): Secondary Caster Ability OR Worker Quick-Build Menu!
        if (lead.def.secondaryAbility) {
          const ab2 = lead.def.secondaryAbility;
          const cd2 = Math.ceil(lead.secondaryCooldown);
          this.currentGridActions[1] = {
            title: ab2.name,
            cost: cd2 > 0 ? `${cd2}s` : `${ab2.energyCost} EN`,
            disabled: cd2 > 0,
            highlight: cd2 <= 0,
            desc: ab2.desc,
            run: () => {
              this.uiState.pendingOrder = 'ability_secondary';
              this.uiState.targetingRadius = 3.8;
            }
          };
        } else if (lead.role === 'worker') {
          this.currentGridActions[1] = {
            title: 'Build Structures',
            cost: 'MENU',
            highlight: true,
            desc: 'Open Asymmetric Base Construction Grid (Supply, Refinery, Barracks, Modular Defense, Tier-2 Tech).',
            run: () => { this.macroTab = 'build'; this.refreshCommandCard(); }
          };
        }

        // A (Slot 4): Attack-Move!
        this.currentGridActions[4] = {
          title: 'Attack-Move',
          cost: 'TARGET',
          desc: 'Move toward target location and engage any hostile forces along the route.',
          run: () => {
            this.uiState.pendingOrder = 'attack_move';
            this.uiState.targetingRadius = 1.6;
          }
        };

        // S (Slot 5): Stop!
        this.currentGridActions[5] = {
          title: 'Stop',
          cost: 'INSTANT',
          desc: 'Halt current movement and acquire nearby targets automatically.',
          run: () => {
            for (const u of selUnits) { u.state = 'idle'; u.waypoints.length = 0; u.targetEntity = null; }
          }
        };

        // D (Slot 6): SMART CASTER "KEEP DISTANCE" TOGGLE (or Hold Position on non-casters)!
        const casters = selUnits.filter(u => u.isCaster);
        if (casters.length > 0) {
          const isOn = casters[0].keepDistance;
          this.currentGridActions[6] = {
            title: `Keep Distance: ${isOn ? 'ON' : 'OFF'}`,
            cost: 'SMART AI',
            highlight: isOn,
            desc: 'Smart Caster Toggle! When ON, fragile spellcasters automatically kite away from closing threats to stay at safe max range during chaotic fights.',
            run: () => {
              const nextVal = !isOn;
              for (const c of casters) c.keepDistance = nextVal;
              AUDIO.play('click');
              this.refreshCommandCard();
            }
          };
        } else {
          this.currentGridActions[6] = {
            title: 'Hold Position',
            cost: 'STANCE',
            desc: 'Stand ground and fire only at enemies entering weapon range.',
            run: () => {
              for (const u of selUnits) { u.state = 'hold'; u.waypoints.length = 0; }
            }
          };
        }

        // F (Slot 7): Garrison into Modular Bastion!
        if (!lead.isFlying && lead.role !== 'mech') {
          this.currentGridActions[7] = {
            title: 'Garrison Bastion',
            cost: 'MODULAR',
            desc: 'Enter a friendly Modular Bastion to transform its weapon system (Infantry=Gatling, Raider=Slow Flak, Caster=Heal Aura + Arc, Worker=Fortify Repair)!',
            run: () => {
              // Auto-find nearest friendly Bastion with space, or let player click one!
              const nearBastion = this.game.buildings.find(
                b => !b.dead && !b.isConstructing && b.team === 0 && b.isModularDefense &&
                     b.garrison.length < b.garrisonCap && Math.hypot(b.x - lead.x, b.z - lead.z) < 15
              );
              if (nearBastion) {
                for (const u of selUnits) {
                  if (!u.isFlying && u.role !== 'mech') { u.targetEntity = nearBastion; u.state = 'garrison_move'; }
                }
                AUDIO.play('order', this.game.playerFaction);
              } else {
                this.uiState.pendingOrder = 'garrison';
                this.uiState.targetingRadius = 2.0;
              }
            }
          };
        }

        // Worker direct build shortcuts on Z X C V!
        if (lead.role === 'worker') {
          const quickFour = [bIds.supply, bIds.refinery, bIds.tier1, bIds.bastion];
          quickFour.forEach((id, i) => {
            const def = CFG.BUILDINGS[id];
            this.currentGridActions[8 + i] = {
              title: def.name,
              cost: `${def.costAlloy}A`,
              desc: def.desc,
              run: () => { this.uiState.placingBuildingId = id; }
            };
          });
        }
      } else if (selBlds.length > 0) {
        const b = selBlds[0];

        // Q W E R: Trainable Units!
        if (b.def.trains && !b.isConstructing) {
          b.def.trains.forEach((uId, idx) => {
            const uDef = CFG.UNITS[uId];
            this.currentGridActions[idx] = {
              title: uDef.name,
              cost: `${uDef.costAlloy}A${uDef.costFlux ? ` ${uDef.costFlux}F` : ''}`,
              desc: uDef.desc,
              run: () => {
                for (const sb of selBlds) {
                  if (sb.defId === b.defId) {
                    if (this.game.queueUnit(sb, uId)) break;
                  }
                }
                this.refreshCommandCard();
              }
            };
          });
        }

        // D (Slot 6): Ungarrison Modular Bastion!
        if (b.isModularDefense) {
          const modeInfo = CFG.GARRISON_MODES[b.getGarrisonMode()];
          this.currentGridActions[6] = {
            title: `Ungarrison (${b.garrison.length}/${b.garrisonCap})`,
            cost: b.getGarrisonMode().toUpperCase(),
            disabled: b.garrison.length === 0,
            highlight: b.garrison.length > 0,
            desc: `Current Mode: ${modeInfo.label} — ${modeInfo.desc}`,
            run: () => {
              b.ungarrisonAll(this.game);
              this.refreshCommandCard();
            }
          };
        }

        // F (Slot 7): Set Rally Point
        if (b.def.trains) {
          this.currentGridActions[7] = {
            title: 'Set Rally Point',
            cost: 'R-CLICK',
            desc: 'Set where newly trained units march upon completion.',
            run: () => { this.uiState.pendingOrder = 'rally'; this.uiState.targetingRadius = 1.4; }
          };
        }

        // Z / X (Slots 8, 9): Facility Upgrades!
        if (b.def.upgrades && !b.isConstructing) {
          b.def.upgrades.forEach((upgId, i) => {
            const upg = CFG.UPGRADES[upgId];
            const done = this.game.hasUpgrade(0, upgId);
            const queued = this.game.isUpgradeQueued(0, upgId);
            this.currentGridActions[8 + i] = {
              title: upg.name,
              cost: done ? 'DONE' : `${upg.costAlloy}A ${upg.costFlux}F`,
              disabled: done || queued,
              highlight: !done && !queued,
              desc: upg.desc,
              run: () => {
                this.game.queueUpgrade(b, upgId);
                this.refreshCommandCard();
              }
            };
          });
        }

        // C (Slot 10): Cancel Last Queue Item
        if (b.queue.length > 0) {
          this.currentGridActions[10] = {
            title: 'Cancel Queue',
            cost: '100% REFUND',
            desc: 'Cancel the latest unit or research item in this structure\'s queue.',
            run: () => {
              b.cancelQueueIndex(b.queue.length - 1, this.game);
              this.refreshCommandCard();
            }
          };
        }

        // V (Slot 11): SALVAGE STRUCTURE (75% Refund for Tech Pivots!)
        if (b.def.canSalvage && !b.isSalvaging) {
          this.currentGridActions[11] = {
            title: 'Salvage Structure',
            cost: '+75% REFUND',
            desc: 'Deconstruct this structure over 3s to recover 75% of its Alloy & Flux cost for rapid mid-game tech transitions!',
            run: () => {
              b.startSalvage(this.game);
              this.refreshCommandCard();
            }
          };
        }
      }
    }

    renderGridDOM() {
      const container = document.getElementById('command-grid');
      container.innerHTML = '';
      const tipBox = document.getElementById('command-tooltip');

      for (let i = 0; i < 12; i++) {
        const keyLabel = CFG.GRID_KEYS[i];
        const act = this.currentGridActions[i];
        const btn = document.createElement('button');
        btn.className = 'grid-slot';

        if (!act) {
          btn.classList.add('empty');
          btn.innerHTML = `<span class="grid-key">${keyLabel}</span>`;
        } else {
          if (act.disabled) btn.classList.add('disabled');
          if (act.highlight) btn.classList.add('highlight');
          btn.innerHTML = `
            <span class="grid-key">${keyLabel}</span>
            ${act.badge ? `<span class="grid-badge">${act.badge}</span>` : ''}
            <span class="grid-title">${act.title}</span>
            <span class="grid-cost">${act.cost || ''}</span>
          `;
          btn.onclick = () => {
            if (!act.disabled && act.run) act.run();
          };
          btn.onmouseenter = () => {
            tipBox.innerHTML = `<strong>[${keyLabel}] ${act.title}</strong> <span>${act.cost || ''}</span><p>${act.desc || ''}</p>`;
            tipBox.classList.remove('hidden');
          };
          btn.onmouseleave = () => {
            tipBox.classList.add('hidden');
          };
        }
        container.appendChild(btn);
      }
    }

    renderSelectionInspector() {
      const el = document.getElementById('selection-panel');
      const selU = this.game.selectedUnits;
      const selB = this.game.selectedBuildings;

      if (selU.length === 0 && selB.length === 0) {
        el.innerHTML = `
          <div class="sel-empty">
            <div class="sel-title">No Unit Selected</div>
            <div class="sel-sub">Left-drag to box-select • Right-click to command • Use [F6/F7/F8] Global Tabs anytime!</div>
          </div>
        `;
        return;
      }

      if (selU.length === 1 && selB.length === 0) {
        const u = selU[0];
        const shTxt = u.maxShield > 0 ? ` • Shields: ${Math.round(u.shield)}/${u.maxShield}` : '';
        const enTxt = u.maxEnergy > 0 ? ` • Energy: ${Math.round(u.energy)}/${u.maxEnergy}` : '';
        const kdTxt = u.isCaster ? `<span class="caster-pill">Keep Distance: ${u.keepDistance ? 'ON' : 'OFF'}</span>` : '';
        el.innerHTML = `
          <div class="sel-single">
            <div class="sel-header">
              <span class="sel-title">${u.name}</span>
              ${kdTxt}
            </div>
            <div class="sel-stats">HP: ${Math.round(u.hp)}/${u.maxHp}${shTxt}${enTxt} • DMG: ${u.getEffectiveDamage(this.game, null)} • Armor: ${u.armor} • Spd: ${u.getEffectiveSpeed(this.game).toFixed(1)}</div>
            <div class="sel-desc">${u.def.desc}</div>
          </div>
        `;
      } else if (selU.length > 1) {
        // Group summary pills
        const counts = {};
        for (const u of selU) counts[u.name] = (counts[u.name] || 0) + 1;
        const pills = Object.entries(counts).map(([name, cnt]) => `<span class="unit-count-pill">${cnt}× ${name}</span>`).join('');
        el.innerHTML = `
          <div class="sel-group">
            <div class="sel-title">Selected Strike Force (${selU.length} Units)</div>
            <div class="sel-pills">${pills}</div>
          </div>
        `;
      } else {
        const b = selB[0];
        const shTxt = b.maxShield > 0 ? ` • Shields: ${Math.round(b.shield)}/${b.maxShield}` : '';
        let extra = '';
        if (b.isModularDefense) {
          const m = CFG.GARRISON_MODES[b.getGarrisonMode()];
          extra = `<div class="bastion-mode-banner">⚙ Active Module: <strong>${m.label}</strong> (${b.garrison.length}/${b.garrisonCap} Garrisoned)</div>`;
        } else if (b.queue.length > 0) {
          const qPills = b.queue.map((q, idx) => {
            const nm = q.kind === 'unit' ? CFG.UNITS[q.id].name : CFG.UPGRADES[q.id].name;
            const pct = idx === 0 ? ` (${Math.round((q.progress / q.totalTime) * 100)}%)` : '';
            return `<span class="queue-pill">${nm}${pct}</span>`;
          }).join('');
          extra = `<div class="sel-pills">Queue: ${qPills}</div>`;
        }
        el.innerHTML = `
          <div class="sel-single">
            <div class="sel-title">${b.name} ${b.isConstructing ? `(${Math.round(b.buildProgress * 100)}%)` : ''}</div>
            <div class="sel-stats">HP: ${Math.round(b.hp)}/${b.maxHp}${shTxt} • Armor: ${b.armor}</div>
            ${extra || `<div class="sel-desc">${b.def.desc}</div>`}
          </div>
        `;
      }
    }

    // ========================================================================
    // TOP-BAR COMMANDER CALLDOWNS, RESOURCE STRIP, OBJECTIVES & MINIMAP
    // ========================================================================
    activateTopBarSlot(idx) {
      const f = CFG.FACTIONS[this.game.playerFaction];
      const ab = f.topBar[idx];
      if (!ab) return;
      const t = this.game.teams[0];
      if ((t.topCooldowns[ab.id] || 0) > 0 || t.energy < ab.cost) {
        AUDIO.play('alert');
        return;
      }
      this.resetInputModes();
      this.uiState.pendingOrder = `topbar:${ab.id}`;
      this.uiState.targetingRadius = ab.radius;
      AUDIO.play('click');
    }

    refreshAllHUD() {
      const f = CFG.FACTIONS[this.game.playerFaction];
      document.getElementById('hud-faction-name').textContent = f.name;
      document.getElementById('hud-faction-name').style.color = f.color;

      // Render Top-Bar Calldown Buttons
      const topBarEl = document.getElementById('commander-topbar');
      topBarEl.innerHTML = '';
      f.topBar.forEach((ab, idx) => {
        const btn = document.createElement('button');
        btn.className = 'topbar-btn';
        btn.id = `topbar-slot-${idx}`;
        btn.innerHTML = `
          <span class="tb-key">${ab.key}</span>
          <span class="tb-name">${ab.name}</span>
          <span class="tb-cost" id="tb-status-${idx}">${ab.cost} EN</span>
        `;
        btn.title = ab.desc;
        btn.onclick = () => this.activateTopBarSlot(idx);
        topBarEl.appendChild(btn);
      });

      this.refreshCommandCard();
    }

    updateFrame(dt) {
      if (!this.game.running) return;

      // Smooth Keyboard Arrow Camera Panning + Optional Edge Panning
      let panX = 0, panZ = 0;
      const panSpeed = 28 * dt;
      if (this.keysDown['ArrowLeft']) panX -= panSpeed;
      if (this.keysDown['ArrowRight']) panX += panSpeed;
      if (this.keysDown['ArrowUp']) panZ -= panSpeed;
      if (this.keysDown['ArrowDown']) panZ += panSpeed;

      if (this.edgeScrollEnabled) {
        const margin = 16;
        if (this.mouseX < margin) panX -= panSpeed;
        if (this.mouseX > this.renderer.width - margin) panX += panSpeed;
        if (this.mouseY < margin) panZ -= panSpeed;
        if (this.mouseY > this.renderer.height - margin) panZ += panSpeed;
      }

      if (panX !== 0 || panZ !== 0) {
        this.panCameraRelative(panX, panZ);
      }

      // Live Top Resource & Supply Counters
      const t0 = this.game.teams[0];
      if (t0) {
        document.getElementById('res-alloy').textContent = Math.floor(t0.alloy);
        document.getElementById('res-flux').textContent = Math.floor(t0.flux);
        const supUsed = this.game.getTeamSupplyUsed(0);
        const supMax = this.game.getTeamSupplyMax(0);
        const supEl = document.getElementById('res-supply');
        supEl.textContent = `${supUsed} / ${supMax}`;
        supEl.style.color = supUsed >= supMax ? '#f43f5e' : '#f8fafc';

        document.getElementById('res-energy').textContent = `${Math.floor(t0.energy)} / ${t0.maxEnergy}`;
        const mins = String(Math.floor(this.game.time / 60)).padStart(2, '0');
        const secs = String(Math.floor(this.game.time % 60)).padStart(2, '0');
        document.getElementById('hud-timer').textContent = `${mins}:${secs}`;

        // Update Top-Bar Calldown button availability
        const f = CFG.FACTIONS[this.game.playerFaction];
        f.topBar.forEach((ab, idx) => {
          const btn = document.getElementById(`topbar-slot-${idx}`);
          const st = document.getElementById(`tb-status-${idx}`);
          if (!btn || !st) return;
          const cd = t0.topCooldowns[ab.id] || 0;
          if (cd > 0) {
            st.textContent = `${Math.ceil(cd)}s`;
            btn.classList.add('disabled');
          } else {
            st.textContent = `${ab.cost} EN`;
            btn.classList.toggle('disabled', t0.energy < ab.cost);
          }
          btn.classList.toggle('targeting', this.uiState.pendingOrder === `topbar:${ab.id}`);
        });
      }

      // Idle Worker badge count
      const idleCnt = this.game.units.filter(u => !u.dead && !u.garrisonedIn && u.team === 0 && u.role === 'worker' && u.state === 'idle').length;
      document.getElementById('btn-idle-worker').textContent = `👷 Idle (${idleCnt})`;

      // Update Objectives Tracker
      const objBox = document.getElementById('hud-objectives-list');
      if (this.game.mission && this.game.mission.objectives) {
        objBox.innerHTML = this.game.mission.objectives.map(o => {
          const done = !!this.game.objectiveStates[o.id];
          return `<div class="hud-obj ${done ? 'done' : ''} ${o.bonus ? 'bonus' : ''}">${done ? '✔' : '○'} ${o.text}</div>`;
        }).join('');
      }

      // Refresh selection/command card periodically so cooldowns & HP stay crisp
      this._uiTick = (this._uiTick || 0) + dt;
      if (this._uiTick > 0.25) {
        this._uiTick = 0;
        if (this.macroTab === 'selection') this.populateSelectionGrid(CFG.getFactionBuildings(this.game.playerFaction));
        this.renderGridDOM();
        this.renderSelectionInspector();
        this.renderMinimap();
      }
    }

    panCameraRelative(rightDelta, forwardDelta) {
      const yaw = this.renderer.cam.yaw;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      this.renderer.cam.targetX = M.clamp(
        this.renderer.cam.targetX + rightDelta * cos + forwardDelta * sin,
        6, this.game.map.size - 6
      );
      this.renderer.cam.targetZ = M.clamp(
        this.renderer.cam.targetZ - rightDelta * sin + forwardDelta * cos,
        6, this.game.map.size - 6
      );
    }

    minimapEventToWorld(e) {
      const rect = this.minimapCanvas.getBoundingClientRect();
      const nx = M.clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const nz = M.clamp((e.clientY - rect.top) / rect.height, 0, 1);
      return { x: nx * this.game.map.size, z: nz * this.game.map.size };
    }

    moveCameraToMinimapEvent(e) {
      const wp = this.minimapEventToWorld(e);
      this.renderer.cam.targetX = wp.x;
      this.renderer.cam.targetZ = wp.z;
    }

    renderMinimap() {
      const ctx = this.minimapCtx;
      const W = this.minimapCanvas.width;
      const H = this.minimapCanvas.height;
      const S = this.game.gridS;
      const mapSize = this.game.map.size;

      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, W, H);

      const cw = W / S, ch = H / S;
      for (let gz = 0; gz < S; gz++) {
        for (let gx = 0; gx < S; gx++) {
          const fog = this.game.fogGrid[gz * S + gx];
          if (fog === 0) continue;
          const tt = this.game.map.getTileType(gx, gz);
          const hasCreep = this.game.creepGrid[gz * S + gx];
          if (tt === 3) ctx.fillStyle = fog === 2 ? '#b45309' : '#451a03';
          else if (tt === 2) ctx.fillStyle = '#1e293b';
          else if (hasCreep) ctx.fillStyle = fog === 2 ? '#3f6212' : '#2e1065';
          else ctx.fillStyle = fog === 2 ? '#334155' : '#1e2636';
          ctx.fillRect(gx * cw, gz * ch, cw + 0.6, ch + 0.6);
        }
      }

      const pCol = CFG.FACTIONS[this.game.playerFaction].color;

      // Resources
      for (const r of this.game.resources) {
        if (r.amount <= 0 || !this.game.isExplored(r.x, r.z)) continue;
        ctx.fillStyle = r.type === 'flux' ? '#34d399' : '#60a5fa';
        ctx.fillRect((r.x / mapSize) * W - 1.5, (r.z / mapSize) * H - 1.5, 3, 3);
      }

      // Relays
      for (const rel of this.game.relays) {
        ctx.fillStyle = rel.owner === 0 ? pCol : (rel.owner > 0 ? '#ef4444' : '#f8fafc');
        ctx.beginPath();
        ctx.arc((rel.x / mapSize) * W, (rel.z / mapSize) * H, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Buildings
      for (const b of this.game.buildings) {
        if (b.dead) continue;
        if (b.team !== 0 && !this.game.isExplored(b.x, b.z)) continue;
        ctx.fillStyle = b.team === 0 ? pCol : (b.team === 2 ? '#c084fc' : '#ef4444');
        ctx.fillRect((b.x / mapSize) * W - 3, (b.z / mapSize) * H - 3, 6, 6);
      }

      // Units
      for (const u of this.game.units) {
        if (u.dead || u.garrisonedIn) continue;
        if (u.team !== 0 && !this.game.isVisible(u.x, u.z)) continue;
        ctx.fillStyle = u.team === 0 ? pCol : (u.team === 3 ? '#fbbf24' : (u.team === 2 ? '#d8b4fe' : '#f87171'));
        ctx.fillRect((u.x / mapSize) * W - 1.5, (u.z / mapSize) * H - 1.5, 3, 3);
      }

      // Rotated 3D Camera Frustum Indicator!
      const cx = (this.renderer.cam.targetX / mapSize) * W;
      const cz = (this.renderer.cam.targetZ / mapSize) * H;
      const span = (this.renderer.cam.distance / mapSize) * W * 0.55;
      ctx.save();
      ctx.translate(cx, cz);
      ctx.rotate(-this.renderer.cam.yaw);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-span, -span * 0.68, span * 2, span * 1.36);
      ctx.restore();
    }
  }

  return { UIController };
})();
