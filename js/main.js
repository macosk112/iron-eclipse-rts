// ============================================================================
// IRON ECLIPSE: SHATTERED FRONT — Application Bootstrap & Main Frame Loop
// ============================================================================

window.addEventListener('DOMContentLoaded', () => {
  const glCanvas = document.getElementById('gl-canvas');
  const hudCanvas = document.getElementById('hud-canvas');

  const renderer = new window.RTS_RENDERER.Renderer3D(glCanvas, hudCanvas);
  const game = new window.RTS_GAME.RTSGame(renderer);
  const ui = new window.RTS_UI.UIController(game, renderer);

  // Initialize a background preview map behind the Campaign Hub
  const previewMap = window.RTS_CAMPAIGNS.buildMapData(window.RTS_CAMPAIGNS.MISSIONS[0]);
  game.map = previewMap;
  renderer.buildTerrainMesh(previewMap);
  game.fogGrid.fill(2);
  renderer.updateOverlayTexture(game);

  // Expose for debugging/inspection
  window.__IRON_ECLIPSE__ = { game, renderer, ui };

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (game.running) {
      game.update(dt);
      ui.updateFrame(dt);
      renderer.render(game, ui.uiState, dt);
    } else {
      // Gentle cinematic orbit behind the Campaign Hub
      renderer.cam.targetYaw += dt * 0.08;
      renderer.render(game, ui.uiState, dt);
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
});
