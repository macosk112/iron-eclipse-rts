// ============================================================================
// IRON ECLIPSE — Real-Time 3D WebGL Renderer + 2D Tactical HUD Overlay
// Full Implementation of "Faction Art - Unit Design Pattern.md"
// - Terran Vanguard: Blocky steel/olive, hazard orange/yellow, servo turrets,
//   recon drones, banking VTOL twin-rotors, recoil shudder, steam heat-sinks
// - Hellborn Swarm: Obsidian-purple/crimson chitin, charred bone spikes,
//   asymmetrical rams, pulsing translucent neon-green/magenta sacs, manta flyers,
//   dragged creep abdomens & bubbling morph cocoons
// - Aetherian Synod: Pearl-white/celestial-gold floating segments, diamonds,
//   crescents, gyroscopic orbiting rings, zero-bank warp-craft & hex shields
// ============================================================================

window.RTS_RENDERER = (() => {
  const M = window.RTS_MATH;
  const CFG = window.RTS_CONFIG;

  const MAX_OPAQUE_VERTS = 180000;
  const MAX_ALPHA_VERTS = 95000;
  const FLOATS_PER_VERT = 10; // x, y, z, nx, ny, nz, r, g, b, emissiveOrAlpha

  const BIOME_PALETTES = {
    ash_wastes: {
      low: [0.17, 0.19, 0.22],
      high: [0.27, 0.29, 0.33],
      cliff: [0.11, 0.12, 0.15],
      road: [0.23, 0.24, 0.27],
      hazard: [0.85, 0.28, 0.08],
      sky: [0.06, 0.08, 0.12]
    },
    volcanic_rift: {
      low: [0.18, 0.14, 0.15],
      high: [0.28, 0.21, 0.21],
      cliff: [0.11, 0.08, 0.09],
      road: [0.24, 0.19, 0.18],
      hazard: [0.96, 0.32, 0.06],
      sky: [0.09, 0.05, 0.06]
    },
    crystal_basin: {
      low: [0.15, 0.21, 0.25],
      high: [0.26, 0.32, 0.36],
      cliff: [0.10, 0.14, 0.18],
      road: [0.24, 0.28, 0.31],
      hazard: [0.10, 0.65, 0.85],
      sky: [0.05, 0.09, 0.14]
    },
    omega_starforge: {
      low: [0.15, 0.17, 0.22],
      high: [0.25, 0.28, 0.35],
      cliff: [0.09, 0.11, 0.16],
      road: [0.22, 0.26, 0.33],
      hazard: [0.35, 0.72, 0.98],
      sky: [0.04, 0.06, 0.11]
    }
  };

  class Renderer3D {
    constructor(glCanvas, hudCanvas) {
      this.glCanvas = glCanvas;
      this.hudCanvas = hudCanvas;
      this.ctx2d = hudCanvas.getContext('2d');
      this.gl = glCanvas.getContext('webgl2', { antialias: true, alpha: false }) ||
                glCanvas.getContext('webgl', { antialias: true, alpha: false });

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.cam = {
        targetX: 56,
        targetZ: 56,
        yaw: 0,
        targetYaw: 0,
        distance: 42,
        targetDistance: 42,
        minDist: 20,
        maxDist: 78,
        defaultYaw: 0,
        defaultDist: 42,
        eye: [56, 34, 86],
        fov: (42 * Math.PI) / 180
      };

      this.projMat = M.createMat4();
      this.viewMat = M.createMat4();
      this.viewProjMat = M.createMat4();
      this.invViewProjMat = M.createMat4();

      this.opaqueData = new Float32Array(MAX_OPAQUE_VERTS * FLOATS_PER_VERT);
      this.opaqueCount = 0;
      this.alphaData = new Float32Array(MAX_ALPHA_VERTS * FLOATS_PER_VERT);
      this.alphaCount = 0;

      this.terrainVertCount = 0;
      this.overlaySize = 64;
      this.overlayPixels = new Uint8Array(64 * 64 * 4);
      this.biome = 'ash_wastes';

      if (this.gl) {
        this.initGL();
      }
      this.resize();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.glCanvas.width = Math.floor(this.width * this.dpr);
      this.glCanvas.height = Math.floor(this.height * this.dpr);
      this.glCanvas.style.width = `${this.width}px`;
      this.glCanvas.style.height = `${this.height}px`;

      this.hudCanvas.width = Math.floor(this.width * this.dpr);
      this.hudCanvas.height = Math.floor(this.height * this.dpr);
      this.hudCanvas.style.width = `${this.width}px`;
      this.hudCanvas.style.height = `${this.height}px`;

      if (this.gl) {
        this.gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
      }
    }

    compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      }
      return sh;
    }

    createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const p = gl.createProgram();
      gl.attachShader(p, this.compileShader(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(p, this.compileShader(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(p));
      }
      return p;
    }

    initGL() {
      const gl = this.gl;

      // 1. TERRAIN SHADER (Art Bible Viscous Obsidian/Acid-Green Creep + Pearl-Gold/Cerulean Warp Matrix)
      const terrainVS = `
        attribute vec3 aPos;
        attribute vec3 aNormal;
        attribute vec3 aColor;
        attribute float aKind;
        uniform mat4 uViewProj;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vColor;
        varying float vKind;
        void main() {
          vWorldPos = aPos;
          vNormal = aNormal;
          vColor = aColor;
          vKind = aKind;
          gl_Position = uViewProj * vec4(aPos, 1.0);
        }
      `;

      const terrainFS = `
        precision mediump float;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vColor;
        varying float vKind;
        uniform sampler2D uOverlayTex;
        uniform float uMapSize;
        uniform float uTime;
        uniform float uShowPylonGrid;

        void main() {
          vec3 n = normalize(vNormal);
          vec3 lightDir = normalize(vec3(0.45, 0.82, 0.35));
          float diff = max(dot(n, lightDir), 0.0);
          float hemi = 0.5 + 0.5 * n.y;
          vec3 base = vColor * (0.42 + 0.58 * diff + 0.14 * hemi);

          vec2 gridUV = abs(fract(vWorldPos.xz * 0.5 - 0.5) - 0.5);
          float gridLine = 1.0 - smoothstep(0.0, 0.035, min(gridUV.x, gridUV.y));
          if (n.y > 0.85 && vKind < 1.5) {
            base += vec3(0.028, 0.035, 0.045) * gridLine;
          }

          if (n.y <= 0.82) {
            float strata = sin(vWorldPos.y * 9.0) * 0.035;
            base += vec3(strata);
          }

          if (vKind > 1.5) {
            float pulse = 0.78 + 0.22 * sin(uTime * 3.2 + vWorldPos.x * 0.7 + vWorldPos.z * 0.6);
            base = vColor * pulse * 1.25;
          }

          vec2 uv = clamp(vWorldPos.xz / uMapSize, 0.002, 0.998);
          vec4 ov = texture2D(uOverlayTex, uv);

          // Hellborn Viscous Biomass Creep: Obsidian-purple/dried-crimson mat + bubbling neon-green & magenta veins!
          if (ov.g > 0.08 && vKind < 1.5) {
            float bubble = sin(vWorldPos.x * 2.3 + uTime * 2.6) * cos(vWorldPos.z * 2.3 - uTime * 2.1);
            float magPulse = max(0.0, sin(vWorldPos.x * 1.1 - vWorldPos.z * 1.3 + uTime * 3.0));
            vec3 chitinMat = mix(vec3(0.18, 0.09, 0.23), vec3(0.36, 0.09, 0.14), magPulse * 0.6);
            vec3 bioGlow = mix(vec3(0.45, 0.96, 0.16), vec3(0.88, 0.18, 0.70), magPulse * 0.35);
            vec3 creepCol = mix(chitinMat, bioGlow, smoothstep(0.35, 0.95, bubble) * 0.65);
            base = mix(base, creepCol, smoothstep(0.08, 0.52, ov.g) * 0.86);
          }

          // Aetherian Synod Warp Matrix: Radiant Cerulean + Brushed Gold + Violet geometric lattice!
          if (ov.b > 0.08 && vKind < 1.5) {
            float pScale = mix(0.24, 0.78, uShowPylonGrid);
            vec2 hexUV = abs(fract(vWorldPos.xz * 0.65) - 0.5);
            float hexLine = 1.0 - smoothstep(0.0, 0.07, min(hexUV.x, hexUV.y));
            vec3 pylonCol = mix(vec3(0.14, 0.72, 1.0), vec3(0.92, 0.76, 0.34), hexLine * 0.65);
            base = mix(base, base + pylonCol * (0.26 + 0.48 * hexLine), smoothstep(0.08, 0.5, ov.b) * pScale);
          }

          if (ov.a > 0.1) {
            base += vec3(0.10, 0.22, 0.30) * ov.a;
          }

          float fog = ov.r;
          vec3 shroudCol = vec3(0.03, 0.04, 0.07);
          if (fog < 0.45) {
            float t = fog / 0.45;
            base = mix(shroudCol, base * 0.44, t);
          } else {
            float t = (fog - 0.45) / 0.55;
            base = mix(base * 0.44, base, t);
          }

          gl_FragColor = vec4(base, 1.0);
        }
      `;

      const meshVS = `
        attribute vec3 aPos;
        attribute vec3 aNormal;
        attribute vec3 aColor;
        attribute float aExtra;
        uniform mat4 uViewProj;
        varying vec3 vNormal;
        varying vec3 vColor;
        varying float vExtra;
        void main() {
          vNormal = aNormal;
          vColor = aColor;
          vExtra = aExtra;
          gl_Position = uViewProj * vec4(aPos, 1.0);
        }
      `;

      const meshFS = `
        precision mediump float;
        varying vec3 vNormal;
        varying vec3 vColor;
        varying float vExtra;
        uniform float uIsAlphaPass;

        void main() {
          if (uIsAlphaPass > 0.5) {
            gl_FragColor = vec4(vColor, clamp(vExtra, 0.0, 1.0));
          } else {
            vec3 n = normalize(vNormal);
            vec3 lightDir = normalize(vec3(0.42, 0.84, 0.38));
            vec3 rimDir = normalize(vec3(-0.5, 0.45, -0.65));
            float diff = max(dot(n, lightDir), 0.0);
            float rim = max(dot(n, rimDir), 0.0) * 0.25;
            float lit = mix(0.40 + 0.62 * diff + rim, 1.20, clamp(vExtra, 0.0, 1.0));
            gl_FragColor = vec4(vColor * lit, 1.0);
          }
        }
      `;

      this.terrainProg = this.createProgram(terrainVS, terrainFS);
      this.meshProg = this.createProgram(meshVS, meshFS);

      this.terrainBuffer = gl.createBuffer();
      this.opaqueBuffer = gl.createBuffer();
      this.alphaBuffer = gl.createBuffer();

      this.overlayTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA,
        this.overlaySize, this.overlaySize, 0,
        gl.RGBA, gl.UNSIGNED_BYTE, this.overlayPixels
      );
    }

    buildTerrainMesh(map) {
      const gl = this.gl;
      if (!gl) return;
      this.biome = map.biome || 'ash_wastes';
      const pal = BIOME_PALETTES[this.biome] || BIOME_PALETTES.ash_wastes;
      const N = map.gridN;
      const cellSize = map.size / N;

      const verts = new Float32Array(N * N * 6 * 10);
      let ptr = 0;

      const hAt = (gx, gz) => map.getGridHeight(gx, gz);
      const nAt = (gx, gz) => {
        const hl = hAt(gx - 1, gz);
        const hr = hAt(gx + 1, gz);
        const hd = hAt(gx, gz - 1);
        const hu = hAt(gx, gz + 1);
        const nx = (hl - hr);
        const ny = 2.0 * cellSize;
        const nz = (hd - hu);
        const l = Math.hypot(nx, ny, nz) || 1;
        return [nx / l, ny / l, nz / l];
      };

      const colAt = (gx, gz) => {
        const h = hAt(gx, gz);
        const tileType = map.getTileType(gx, gz);
        const n = ((Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453) % 1 + 1) % 1;
        const jitter = (n - 0.5) * 0.028;

        if (tileType === 3) return { c: pal.hazard, kind: 2.0 };
        if (tileType === 2) return { c: [pal.cliff[0] + jitter, pal.cliff[1] + jitter, pal.cliff[2] + jitter], kind: 1.0 };
        if (tileType === 4) return { c: [pal.road[0] + jitter, pal.road[1] + jitter, pal.road[2] + jitter], kind: 0.5 };
        const t = M.clamp(h / 2.6, 0, 1);
        return {
          c: [
            M.lerp(pal.low[0], pal.high[0], t) + jitter,
            M.lerp(pal.low[1], pal.high[1], t) + jitter,
            M.lerp(pal.low[2], pal.high[2], t) + jitter
          ],
          kind: 0.0
        };
      };

      const emit = (gx, gz, cInfo) => {
        const wx = gx * cellSize;
        const wz = gz * cellSize;
        const wy = hAt(gx, gz);
        const n = nAt(gx, gz);
        verts[ptr++] = wx; verts[ptr++] = wy; verts[ptr++] = wz;
        verts[ptr++] = n[0]; verts[ptr++] = n[1]; verts[ptr++] = n[2];
        verts[ptr++] = cInfo.c[0]; verts[ptr++] = cInfo.c[1]; verts[ptr++] = cInfo.c[2];
        verts[ptr++] = cInfo.kind;
      };

      for (let gz = 0; gz < N; gz++) {
        for (let gx = 0; gx < N; gx++) {
          const cInfo = colAt(gx, gz);
          emit(gx, gz, cInfo);
          emit(gx, gz + 1, cInfo);
          emit(gx + 1, gz + 1, cInfo);

          emit(gx, gz, cInfo);
          emit(gx + 1, gz + 1, cInfo);
          emit(gx + 1, gz, cInfo);
        }
      }

      this.terrainVertCount = ptr / 10;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.terrainBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    }

    updateOverlayTexture(game) {
      const gl = this.gl;
      if (!gl) return;
      const S = this.overlaySize;
      const px = this.overlayPixels;
      const fog = game.fogGrid;
      const creep = game.creepGrid;
      const pylon = game.pylonGrid;

      for (let z = 0; z < S; z++) {
        for (let x = 0; x < S; x++) {
          const idx = z * S + x;
          const p4 = idx * 4;
          const fState = fog[idx];
          const targetFog = fState === 2 ? 255 : (fState === 1 ? 115 : 0);
          px[p4] = Math.round(px[p4] * 0.65 + targetFog * 0.35);
          px[p4 + 1] = creep[idx] ? 235 : Math.max(0, px[p4 + 1] - 25);
          px[p4 + 2] = pylon[idx] ? 235 : Math.max(0, px[p4 + 2] - 35);
          px[p4 + 3] = 0;
        }
      }

      for (const r of game.relays) {
        const gx = Math.floor((r.x / game.map.size) * S);
        const gz = Math.floor((r.z / game.map.size) * S);
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = gx + dx, nz = gz + dz;
            if (nx >= 0 && nx < S && nz >= 0 && nz < S && dx * dx + dz * dz <= 5) {
              px[(nz * S + nx) * 4 + 3] = 160;
            }
          }
        }
      }

      gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }

    updateCamera(dt, mapSize) {
      const c = this.cam;
      const dYaw = M.angleDiff(c.yaw, c.targetYaw);
      c.yaw += dYaw * Math.min(1, dt * 10);
      c.distance += (c.targetDistance - c.distance) * Math.min(1, dt * 10);
      c.distance = M.clamp(c.distance, c.minDist, c.maxDist);

      c.targetX = M.clamp(c.targetX, 6, mapSize - 6);
      c.targetZ = M.clamp(c.targetZ, 6, mapSize - 6);

      const zoomT = (c.distance - c.minDist) / (c.maxDist - c.minDist);
      const pitch = M.lerp(0.76, 0.98, zoomT);
      const horiz = Math.cos(pitch) * c.distance;
      const vert = Math.sin(pitch) * c.distance;

      c.eye[0] = c.targetX + Math.sin(c.yaw) * horiz;
      c.eye[1] = vert;
      c.eye[2] = c.targetZ + Math.cos(c.yaw) * horiz;

      const aspect = Math.max(0.5, this.width / Math.max(1, this.height));
      M.perspective(this.projMat, c.fov, aspect, 1.5, 240.0);
      M.lookAt(this.viewMat, c.eye, [c.targetX, 0.6, c.targetZ], [0, 1, 0]);
      M.multiply(this.viewProjMat, this.projMat, this.viewMat);
      M.invert(this.invViewProjMat, this.viewProjMat);
    }

    snapCameraBack() {
      this.cam.targetYaw = this.cam.defaultYaw;
      this.cam.targetDistance = this.cam.defaultDist;
    }

    // ========================================================================
    // 3D SHAPE LANGUAGE PRIMITIVES (Squares/Cylinders, Spikes/Sacs, Diamonds/Crescents/Rings)
    // ========================================================================
    pushTri(buf, isAlpha, x1, y1, z1, x2, y2, z2, x3, y3, z3, r, g, b, extra) {
      const maxVerts = isAlpha ? MAX_ALPHA_VERTS : MAX_OPAQUE_VERTS;
      let count = isAlpha ? this.alphaCount : this.opaqueCount;
      if (count + 3 >= maxVerts) return;

      const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
      const vx = x3 - x1, vy = y3 - y1, vz = z3 - z1;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      let p = count * FLOATS_PER_VERT;
      buf[p++] = x1; buf[p++] = y1; buf[p++] = z1; buf[p++] = nx; buf[p++] = ny; buf[p++] = nz; buf[p++] = r; buf[p++] = g; buf[p++] = b; buf[p++] = extra;
      buf[p++] = x2; buf[p++] = y2; buf[p++] = z2; buf[p++] = nx; buf[p++] = ny; buf[p++] = nz; buf[p++] = r; buf[p++] = g; buf[p++] = b; buf[p++] = extra;
      buf[p++] = x3; buf[p++] = y3; buf[p++] = z3; buf[p++] = nx; buf[p++] = ny; buf[p++] = nz; buf[p++] = r; buf[p++] = g; buf[p++] = b; buf[p++] = extra;

      if (isAlpha) this.alphaCount += 3;
      else this.opaqueCount += 3;
    }

    // Oriented 3D Box supporting optional roll-bank angle (for VTOL Gunships & Sloped Armor!)
    addBox(cx, cy, cz, hx, hy, hz, yaw, col, emissive = 0, isAlpha = false, roll = 0) {
      const buf = isAlpha ? this.alphaData : this.opaqueData;
      const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
      const crol = Math.cos(roll), srol = Math.sin(roll);
      const r = col[0], g = col[1], b = col[2];

      const pt = (lx, ly, lz) => {
        const rx = lx * crol - ly * srol;
        const ry = lx * srol + ly * crol;
        return [
          cx + rx * cyaw + lz * syaw,
          cy + ry,
          cz - rx * syaw + lz * cyaw
        ];
      };

      const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz);
      const p101 = pt(hx, -hy, hz),   p001 = pt(-hx, -hy, hz);
      const p010 = pt(-hx, hy, -hz),  p110 = pt(hx, hy, -hz);
      const p111 = pt(hx, hy, hz),    p011 = pt(-hx, hy, hz);

      // Top
      this.pushTri(buf, isAlpha, ...p010, ...p011, ...p111, r, g, b, emissive);
      this.pushTri(buf, isAlpha, ...p010, ...p111, ...p110, r, g, b, emissive);
      // Front (+z)
      this.pushTri(buf, isAlpha, ...p001, ...p101, ...p111, r, g, b, emissive);
      this.pushTri(buf, isAlpha, ...p001, ...p111, ...p011, r, g, b, emissive);
      // Back (-z)
      this.pushTri(buf, isAlpha, ...p100, ...p000, ...p010, r, g, b, emissive);
      this.pushTri(buf, isAlpha, ...p100, ...p010, ...p110, r, g, b, emissive);
      // Right (+x)
      this.pushTri(buf, isAlpha, ...p101, ...p100, ...p110, r, g, b, emissive);
      this.pushTri(buf, isAlpha, ...p101, ...p110, ...p111, r, g, b, emissive);
      // Left (-x)
      this.pushTri(buf, isAlpha, ...p000, ...p001, ...p011, r, g, b, emissive);
      this.pushTri(buf, isAlpha, ...p000, ...p011, ...p010, r, g, b, emissive);
    }

    // Pyramid / Bone Spike (supports tilted apex offset ax, az for jagged asymmetrical Hellborn spikes!)
    addSpike(cx, y0, cz, rad, ax, y1, az, yaw, col, emissive = 0, sides = 4, isAlpha = false) {
      const buf = isAlpha ? this.alphaData : this.opaqueData;
      const r = col[0], g = col[1], b = col[2];
      for (let i = 0; i < sides; i++) {
        const a0 = yaw + (i / sides) * Math.PI * 2;
        const a1 = yaw + ((i + 1) / sides) * Math.PI * 2;
        const x0 = cx + Math.cos(a0) * rad, z0 = cz + Math.sin(a0) * rad;
        const x1 = cx + Math.cos(a1) * rad, z1 = cz + Math.sin(a1) * rad;
        this.pushTri(buf, isAlpha, x0, y0, z0, x1, y0, z1, ax, y1, az, r, g, b, emissive);
      }
    }

    addPyramid(cx, y0, cz, rad, y1, yaw, col, emissive = 0, sides = 4) {
      this.addSpike(cx, y0, cz, rad, cx, y1, cz, yaw, col, emissive, sides, false);
    }

    // Double-ended Octahedral Diamond / Pulsing Sac (Aetherian Crystals & Hellborn Bioluminescent Sacs!)
    addDiamond(cx, cy, cz, rad, halfH, yaw, col, extra = 0.85, sides = 4, isAlpha = false) {
      this.addSpike(cx, cy, cz, rad, cx, cy + halfH, cz, yaw, col, extra, sides, isAlpha);
      this.addSpike(cx, cy, cz, rad, cx, cy - halfH, cz, yaw + Math.PI / sides, col, extra, sides, isAlpha);
    }

    // Cylinder / Tapered Prism (Vanguard Drums/Heat-Sinks, Bunkers, Hexagonal Shield Shells)
    addPrism(cx, y0, cz, rBot, rTop, height, yaw, col, emissive = 0, sides = 6, isAlpha = false) {
      const buf = isAlpha ? this.alphaData : this.opaqueData;
      const r = col[0], g = col[1], b = col[2];
      const y1 = y0 + height;
      for (let i = 0; i < sides; i++) {
        const a0 = yaw + (i / sides) * Math.PI * 2;
        const a1 = yaw + ((i + 1) / sides) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const bx0 = cx + c0 * rBot, bz0 = cz + s0 * rBot;
        const bx1 = cx + c1 * rBot, bz1 = cz + s1 * rBot;
        const tx0 = cx + c0 * rTop, tz0 = cz + s0 * rTop;
        const tx1 = cx + c1 * rTop, tz1 = cz + s1 * rTop;

        this.pushTri(buf, isAlpha, bx0, y0, bz0, bx1, y0, bz1, tx1, y1, tz1, r, g, b, emissive);
        this.pushTri(buf, isAlpha, bx0, y0, bz0, tx1, y1, tz1, tx0, y1, tz0, r, g, b, emissive);
        if (rTop > 0.02 && !isAlpha) {
          this.pushTri(buf, isAlpha, cx, y1, cz, tx0, y1, tz0, tx1, y1, tz1, r, g, b, emissive);
        }
      }
    }

    // 3D Gyroscopic Tilted Floating Ring (Aetherian Solaris Wardens, Conduits & Warp-Portals!)
    addGyroRing(cx, cy, cz, innerR, outerR, spinYaw, tiltX, col, extra = 0.85, isAlpha = false, segments = 14) {
      const buf = isAlpha ? this.alphaData : this.opaqueData;
      const r = col[0], g = col[1], b = col[2];
      const ct = Math.cos(tiltX), st = Math.sin(tiltX);
      const cyaw = Math.cos(spinYaw), syaw = Math.sin(spinYaw);

      const xform = (lx, lz) => {
        const ty = -lz * st;
        const tz2 = lz * ct;
        return [
          cx + lx * cyaw + tz2 * syaw,
          cy + ty,
          cz - lx * syaw + tz2 * cyaw
        ];
      };

      for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const p0 = xform(c0 * innerR, s0 * innerR);
        const p1 = xform(c0 * outerR, s0 * outerR);
        const p2 = xform(c1 * outerR, s1 * outerR);
        const p3 = xform(c1 * innerR, s1 * innerR);

        this.pushTri(buf, isAlpha, ...p0, ...p1, ...p2, r, g, b, extra);
        this.pushTri(buf, isAlpha, ...p0, ...p2, ...p3, r, g, b, extra);
      }
    }

    // Sweeping Crescent Wing Arc (Aetherian Crescent Warp-Craft & Phase Skimmers!)
    addCrescent(cx, cy, cz, radius, thickness, yaw, col, emissive = 0.4, segments = 8) {
      const buf = this.opaqueData;
      const r = col[0], g = col[1], b = col[2];
      const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
      const tx = (lx, lz) => cx + lx * cyaw + lz * syaw;
      const tz = (lx, lz) => cz - lx * syaw + lz * cyaw;

      for (let i = 0; i < segments; i++) {
        const t0 = -0.78 + (i / segments) * 1.56;
        const t1 = -0.78 + ((i + 1) / segments) * 1.56;
        const w0 = thickness * (1.0 - Math.abs(t0) * 0.9);
        const w1 = thickness * (1.0 - Math.abs(t1) * 0.9);

        const lx0 = Math.sin(t0 * 1.6) * radius;
        const lz0 = Math.cos(t0 * 1.6) * radius * 0.55 - radius * 0.25;
        const lx1 = Math.sin(t1 * 1.6) * radius;
        const lz1 = Math.cos(t1 * 1.6) * radius * 0.55 - radius * 0.25;

        const ax0 = tx(lx0, lz0 + w0), az0 = tz(lx0, lz0 + w0);
        const bx0 = tx(lx0, lz0 - w0), bz0 = tz(lx0, lz0 - w0);
        const ax1 = tx(lx1, lz1 + w1), az1 = tz(lx1, lz1 + w1);
        const bx1 = tx(lx1, lz1 - w1), bz1 = tz(lx1, lz1 - w1);

        this.pushTri(buf, false, bx0, cy + 0.08, bz0, ax0, cy + 0.08, az0, ax1, cy + 0.08, az1, r, g, b, emissive);
        this.pushTri(buf, false, bx0, cy + 0.08, bz0, ax1, cy + 0.08, az1, bx1, cy + 0.08, bz1, r, g, b, emissive);
      }
    }

    addGroundRing(cx, y, cz, innerR, outerR, col, alpha, segments = 24) {
      const buf = this.alphaData;
      const r = col[0], g = col[1], b = col[2];
      for (let i = 0; i < segments; i++) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const ix0 = cx + c0 * innerR, iz0 = cz + s0 * innerR;
        const ix1 = cx + c1 * innerR, iz1 = cz + s1 * innerR;
        const ox0 = cx + c0 * outerR, oz0 = cz + s0 * outerR;
        const ox1 = cx + c1 * outerR, oz1 = cz + s1 * outerR;

        this.pushTri(buf, true, ix0, y, iz0, ox0, y, oz0, ox1, y, oz1, r, g, b, alpha);
        this.pushTri(buf, true, ix0, y, iz0, ox1, y, oz1, ix1, y, iz1, r, g, b, alpha);
      }
    }

    addBeam(x1, y1, z1, x2, y2, z2, width, col, alpha) {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      let px = 0, pz = width;
      if (len > 0.01) {
        px = (-dz / len) * width;
        pz = (dx / len) * width;
      } else {
        this.addPrism(x1, y1, z1, width, width * 0.7, y2 - y1, 0, col, alpha, 8, true);
        return;
      }
      const buf = this.alphaData;
      const r = col[0], g = col[1], b = col[2];
      this.pushTri(buf, true, x1 - px, y1, z1 - pz, x1 + px, y1, z1 + pz, x2 + px, y2, z2 + pz, r, g, b, alpha);
      this.pushTri(buf, true, x1 - px, y1, z1 - pz, x2 + px, y2, z2 + pz, x2 - px, y2, z2 - pz, r, g, b, alpha);
    }

    // ========================================================================
    // FACTION BUILDINGS — ART BIBLE SILHOUETTES & MATERIALS
    // ========================================================================
    drawBuilding3D(b, time) {
      const f = CFG.FACTIONS[b.faction] || CFG.FACTIONS.vanguard;
      const buildProg = b.isConstructing ? Math.max(0.18, b.buildProgress) : 1.0;
      const x = b.x, z = b.z, y = b.y;
      const hScale = buildProg;

      // Construction / Morphing / Warp-Rift FX!
      if (b.isConstructing || b.morphCocoonTimer > 0) {
        if (b.faction === 'aetherian') {
          // Geometric shimmering Warp-Rift Rings!
          this.addGyroRing(x, y + 1.2 * hScale, z, b.radius * 0.75, b.radius * 0.95, time * 3.0, 0.35, [0.16, 0.76, 1.0], 0.65, true, 16);
          this.addPrism(x, y, z, b.radius * 0.85, b.radius * 0.55, 2.5 * hScale, -time * 2.0, [0.90, 0.76, 0.34], 0.32, 6, true);
        } else if (b.faction === 'hellborn') {
          // Bubbling viscous Bioluminescent Creep Cocoon!
          const swell = 1.0 + 0.14 * Math.sin(time * 9.0 + b.id);
          this.addDiamond(x, y + 1.0 * hScale, z, b.radius * 0.92 * swell, 1.35 * hScale * swell, time * 1.4, [0.46, 0.98, 0.16], 0.44, 6, true);
        } else {
          // Vanguard carbon-steel framing & caution scaffolds
          this.addBox(x, y + 0.8 * hScale, z, b.radius * 0.85, 0.8 * hScale, b.radius * 0.85, 0, f.darkHex, 0);
        }
      }

      // Flickering Hexagonal Shield Shell when Aetherian structure takes fire!
      if (b.shieldFlashTimer > 0) {
        this.addPrism(x, y + 0.1, z, b.radius * 1.08, b.radius * 0.92, 2.4, 0, [0.18, 0.80, 1.0], 0.38, 6, true);
      }

      if (b.faction === 'vanguard') {
        const steel = f.metalHex, olive = f.oliveHex, hazard = f.colorHex, yellow = f.accentHex, led = f.ledHex;
        if (b.role === 'hq') {
          this.addBox(x, y + 0.75 * hScale, z, 2.35, 0.75 * hScale, 2.25, 0, steel, 0);
          this.addBox(x, y + 1.65 * hScale, z - 0.2, 1.55, 0.55 * hScale, 1.45, 0, olive, 0);
          this.addBox(x + 1.65, y + 0.9 * hScale, z + 0.6, 0.52, 0.35, 1.1, 0, hazard, 0.55);
          this.addBox(x - 1.65, y + 0.9 * hScale, z + 0.6, 0.52, 0.35, 1.1, 0, yellow, 0.55);
          // Rotating mechanical radar sweep dish + cyan LED array
          this.addBox(x - 0.5, y + 2.55 * hScale, z - 0.5, 0.65, 0.15, 0.18, time * 1.6, steel, 0.1);
          this.addBox(x + 0.6, y + 2.35 * hScale, z - 0.4, 0.25, 0.25, 0.25, 0, led, 0.95);
        } else if (b.role === 'supply') {
          this.addBox(x, y + 0.62 * hScale, z, 1.18, 0.62 * hScale, 1.08, 0, olive, 0);
          this.addBox(x, y + 1.28 * hScale, z, 0.95, 0.16 * hScale, 0.85, 0, yellow, 0.65);
          this.addPrism(x + 0.6, y + 0.1, z - 0.5, 0.32, 0.32, 1.2 * hScale, 0, steel, 0, 8);
        } else if (b.role === 'refinery') {
          this.addBox(x, y + 0.7 * hScale, z, 1.4, 0.7 * hScale, 1.3, 0, steel, 0);
          this.addPrism(x - 0.6, y + 1.2 * hScale, z - 0.4, 0.35, 0.3, 1.2 * hScale, 0, f.rustHex, 0, 8);
          this.addBox(x + 0.5, y + 1.45 * hScale, z + 0.3, 0.45, 0.35 * hScale, 0.45, 0, hazard, 0.75);
        } else if (b.role === 'tier1') {
          this.addBox(x, y + 0.85 * hScale, z, 1.8, 0.85 * hScale, 1.55, 0, olive, 0);
          this.addBox(x, y + 1.82 * hScale, z - 0.3, 1.25, 0.32 * hScale, 0.95, 0, steel, 0);
          this.addBox(x, y + 0.45 * hScale, z + 1.48, 0.85, 0.42 * hScale, 0.22, 0, yellow, 0.65);
          this.addBox(x + 0.9, y + 2.15 * hScale, z - 0.4, 0.4, 0.12, 0.14, time * 1.8, led, 0.9);
        } else if (b.role === 'branchA') {
          this.addBox(x, y + 0.95 * hScale, z, 2.05, 0.95 * hScale, 1.85, 0, steel, 0);
          this.addPrism(x - 0.95, y + 1.8 * hScale, z - 0.7, 0.42, 0.38, 1.15 * hScale, 0, f.darkHex, 0, 8);
          this.addPrism(x + 0.95, y + 1.8 * hScale, z - 0.7, 0.42, 0.38, 1.15 * hScale, 0, f.darkHex, 0, 8);
          this.addBox(x, y + 1.1 * hScale, z + 1.75, 1.2, 0.35, 0.22, 0, hazard, 0.75);
        } else if (b.role === 'branchB') {
          this.addBox(x, y + 0.65 * hScale, z, 2.1, 0.65 * hScale, 1.95, 0, steel, 0);
          this.addPrism(x - 0.5, y + 1.3 * hScale, z + 0.2, 1.15, 1.15, 0.14, 0, f.darkHex, 0.1, 8);
          this.addBox(x + 1.25, y + 1.65 * hScale, z - 1.0, 0.42, 0.75 * hScale, 0.42, 0, olive, 0);
          this.addBox(x + 1.25, y + 2.55 * hScale, z - 1.0, 0.58, 0.12, 0.14, time * 2.2, led, 0.95);
        } else if (b.role === 'bastion') {
          this.drawModularBastion3D(b, time, hScale, f);
        }
      } else if (b.faction === 'hellborn') {
        const chitin = f.metalHex, crimson = f.crimsonHex, bone = f.boneHex, acid = f.colorHex, mag = f.magentaHex;
        const pulse = 1.0 + 0.14 * Math.sin(time * 4.5 + b.id);
        if (b.role === 'hq') {
          this.addPrism(x, y, z, 2.8, 1.8, 1.5 * hScale, 0.3, chitin, 0, 7);
          this.addDiamond(x + 0.3, y + 2.0 * hScale, z - 0.2, 1.25 * pulse, 1.3 * hScale * pulse, time * 0.4, acid, 0.62, 6, true);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.2;
            const r = 2.15;
            this.addSpike(
              x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.48,
              x + Math.cos(a) * (r - 0.65), y + 2.8 * hScale, z + Math.sin(a) * (r - 0.65),
              a, bone, 0.15, 4
            );
          }
        } else if (b.role === 'supply') {
          this.addPrism(x, y, z, 1.28, 0.75, 1.15 * hScale, 0.2, chitin, 0, 6);
          this.addDiamond(x - 0.15, y + 1.55 * hScale, z + 0.1, 0.78 * pulse, 0.95 * pulse, 0.4, acid, 0.68, 6, true);
          this.addSpike(x + 0.65, y, z - 0.4, 0.32, x + 0.9, y + 2.1 * hScale, z - 0.6, 0, bone, 0.1, 4);
        } else if (b.role === 'refinery') {
          this.addPrism(x, y, z, 1.6, 1.1, 1.25 * hScale, 0.4, crimson, 0, 6);
          this.addDiamond(x, y + 1.55 * hScale, z, 0.72 * pulse, 0.75 * pulse, time, acid, 0.75, 6, true);
        } else if (b.role === 'tier1') {
          this.addPrism(x - 0.2, y, z, 1.95, 1.35, 1.15 * hScale, 0.2, chitin, 0, 6);
          this.addPrism(x + 0.5, y + 0.2, z + 0.3, 1.1, 0.85, 1.2 * hScale, 0.9, crimson, 0.1, 5);
          this.addDiamond(x - 0.3, y + 1.45 * hScale, z - 0.2, 0.72 * pulse, 0.65 * pulse, 0, mag, 0.65, 5, true);
          this.addSpike(x - 1.2, y, z + 0.8, 0.38, x - 1.5, y + 2.3 * hScale, z + 1.0, 0.5, bone, 0.1, 4);
        } else if (b.role === 'branchA') {
          this.addPrism(x, y, z, 2.15, 1.5, 1.45 * hScale, 0.1, chitin, 0, 7);
          this.addDiamond(x + 0.55, y + 1.75 * hScale, z - 0.3, 0.9 * pulse, 0.85 * pulse, 0.2, acid, 0.7, 6, true);
          this.addSpike(x - 1.1, y, z - 0.8, 0.55, x - 1.5, y + 2.8 * hScale, z - 1.1, 0.2, bone, 0.15, 4);
          this.addSpike(x + 1.2, y, z + 0.8, 0.45, x + 1.5, y + 2.4 * hScale, z + 1.0, 1.2, bone, 0.15, 4);
        } else if (b.role === 'branchB') {
          this.addPrism(x, y, z, 1.85, 0.95, 2.15 * hScale, 0.3, chitin, 0, 6);
          this.addDiamond(x, y + 2.55 * hScale, z, 0.85 * pulse, 0.95 * pulse, time, mag, 0.72, 6, true);
          this.addSpike(x + 0.9, y + 0.8, z, 0.35, x + 1.6, y + 2.9 * hScale, z, 0, bone, 0.15, 4);
        } else if (b.role === 'bastion') {
          this.drawModularBastion3D(b, time, hScale, f);
        }
      } else {
        // AETHERIAN SYNOD: Hovering Pearl White, Celestial Gold, Diamonds & Rotating Rings!
        const pearl = f.metalHex, gold = f.accentHex, cerul = f.colorHex, violet = f.violetHex, indigo = f.indigoHex;
        const bob = Math.sin(time * 2.4 + b.id) * 0.14;
        this.addGroundRing(x, y + 0.07, z, b.radius * 0.55, b.radius * 0.88, cerul, 0.28, 20);

        if (b.role === 'hq') {
          this.addPrism(x, y + 0.22, z, 2.5, 2.0, 0.95 * hScale, Math.PI / 4, pearl, 0.15, 4);
          this.addPyramid(x, y + 1.25 * hScale, z, 1.65, y + 3.35 * hScale, Math.PI / 4, gold, 0.25, 4);
          this.addDiamond(x, y + 3.95 * hScale + bob, z, 0.62, 0.85, time * 1.2, cerul, 0.95, 4, false);
          this.addGyroRing(x, y + 2.6 * hScale, z, 1.85, 2.05, time * 1.1, 0.32, gold, 0.75, false, 16);
        } else if (b.role === 'supply') {
          this.addPrism(x, y + 0.15, z, 0.88, 0.65, 0.32 * hScale, 0, gold, 0.25, 6);
          this.addDiamond(x, y + 1.45 * hScale + bob, z, 0.65, 1.05 * hScale, time * 1.0, cerul, 0.92, 4, false);
          this.addGyroRing(x, y + 1.45 * hScale + bob, z, 0.88, 1.02, -time * 1.8, 0.45, gold, 0.75, false, 12);
        } else if (b.role === 'refinery') {
          this.addGyroRing(x, y + 0.85 * hScale, z, 1.15, 1.42, time * 1.5, 0.2, pearl, 0.35, false, 14);
          this.addDiamond(x, y + 1.55 * hScale + bob, z, 0.58, 0.85, -time * 1.4, cerul, 0.92, 4, false);
        } else if (b.role === 'tier1') {
          this.addPrism(x, y + 0.25, z, 1.85, 1.55, 0.65 * hScale, 0, pearl, 0.18, 6);
          this.addCrescent(x, y + 1.35 * hScale + bob, z, 1.55, 0.28, 0, gold, 0.45, 8);
          this.addDiamond(x, y + 1.65 * hScale + bob, z, 0.52, 0.75, time * 1.6, cerul, 0.95, 4, false);
        } else if (b.role === 'branchA') {
          this.addPrism(x, y + 0.25, z, 2.0, 1.6, 1.05 * hScale, Math.PI / 6, indigo, 0.1, 6);
          this.addGyroRing(x, y + 1.75 * hScale + bob, z, 1.35, 1.62, time * 1.2, 0.38, gold, 0.8, false, 14);
          this.addGyroRing(x, y + 1.75 * hScale + bob, z, 0.95, 1.15, -time * 1.7, -0.38, cerul, 0.9, false, 12);
        } else if (b.role === 'branchB') {
          this.addPrism(x, y + 0.25, z, 1.95, 1.45, 0.75 * hScale, 0, pearl, 0.2, 6);
          this.addCrescent(x, y + 1.85 * hScale + bob, z, 1.75, 0.26, time * 0.7, gold, 0.55, 8);
          this.addDiamond(x, y + 2.25 * hScale + bob, z, 0.55, 0.95, -time * 1.5, violet, 0.95, 4, false);
        } else if (b.role === 'bastion') {
          this.drawModularBastion3D(b, time, hScale, f);
        }
      }

      if (b.chronoTimer > 0) {
        this.addGyroRing(x, y + 1.5, z, b.radius * 0.95, b.radius * 1.12, time * 4.0, 0.18, [0.18, 0.82, 1.0], 0.75, true, 18);
      }
    }

    drawModularBastion3D(b, time, hScale, f) {
      const x = b.x, y = b.y, z = b.z;
      const mode = b.getGarrisonMode ? b.getGarrisonMode() : 'empty';
      const aimYaw = b.turretYaw || 0;

      // Faction-Distinct Bastion Base
      if (b.faction === 'vanguard') {
        this.addPrism(x, y, z, 1.68, 1.38, 1.12 * hScale, Math.PI / 8, f.metalHex, 0, 8);
        this.addBox(x, y + 1.18 * hScale, z, 1.05, 0.18, 1.05, aimYaw, f.oliveHex, 0);
        this.addBox(x, y + 0.55 * hScale, z + 1.45, 0.75, 0.18, 0.16, 0, f.colorHex, 0.65);
      } else if (b.faction === 'hellborn') {
        const pulse = 1.0 + 0.12 * Math.sin(time * 5 + b.id);
        this.addPrism(x, y, z, 1.65, 1.15, 1.2 * hScale, 0.2, f.metalHex, 0, 7);
        this.addSpike(x + 1.1, y, z, 0.35, x + 1.45, y + 1.6 * hScale, z, 0, f.boneHex, 0.1, 4);
        this.addSpike(x - 1.1, y, z, 0.35, x - 1.45, y + 1.6 * hScale, z, Math.PI, f.boneHex, 0.1, 4);
        this.addDiamond(x, y + 0.9 * hScale, z, 0.85 * pulse, 0.55, 0, f.colorHex, 0.45, 5, true);
      } else {
        this.addPrism(x, y + 0.2, z, 1.55, 1.25, 0.95 * hScale, Math.PI / 6, f.metalHex, 0.2, 6);
        this.addGyroRing(x, y + 1.25 * hScale, z, 1.15, 1.35, time * 1.4, 0.15, f.accentHex, 0.75, false, 12);
      }

      const ty = y + 1.48 * hScale;
      if (b.disabledTimer > 0) {
        this.addGyroRing(x, ty + 0.4, z, 0.65, 0.98, time * 6, 0.4, [0.95, 0.82, 0.2], 0.75, true, 12);
        return;
      }

      // Dynamic Garrison-Transformed Turret Module!
      if (mode === 'infantry') {
        const s = Math.sin(aimYaw), c = Math.cos(aimYaw);
        const col = b.faction === 'hellborn' ? f.boneHex : (b.faction === 'aetherian' ? f.colorHex : f.colorHex);
        this.addBox(x, ty + 0.24, z, 0.52, 0.28, 0.52, aimYaw, col, 0.55);
        this.addBox(x + c * 0.24 + s * 0.65, ty + 0.28, z - s * 0.24 + c * 0.65, 0.11, 0.11, 0.65, aimYaw, [1.0, 0.78, 0.22], 0.85);
        this.addBox(x - c * 0.24 + s * 0.65, ty + 0.28, z + s * 0.24 + c * 0.65, 0.11, 0.11, 0.65, aimYaw, [1.0, 0.78, 0.22], 0.85);
      } else if (mode === 'raider') {
        const s = Math.sin(aimYaw), c = Math.cos(aimYaw);
        this.addBox(x, ty + 0.3, z, 0.62, 0.34, 0.66, aimYaw, [0.98, 0.48, 0.12], 0.65);
        this.addBox(x + s * 0.82, ty + 0.34, z + c * 0.82, 0.24, 0.18, 0.78, aimYaw, [1.0, 0.78, 0.18], 0.9);
      } else if (mode === 'caster') {
        const bob = Math.sin(time * 4.0) * 0.15;
        const cCol = b.faction === 'hellborn' ? [0.46, 0.98, 0.18] : (b.faction === 'vanguard' ? [1.0, 0.70, 0.16] : [0.18, 0.82, 1.0]);
        this.addDiamond(x, ty + 0.65 + bob, z, 0.52, 0.72, time * 2.5, cCol, 0.95, 4, false);
        this.addGroundRing(x, y + 0.12, z, 5.2, 5.45, cCol, 0.28, 24);
      } else if (mode === 'worker') {
        this.addBox(x, ty + 0.35, z, 0.68, 0.38, 0.68, time * 1.6, [0.98, 0.80, 0.14], 0.75);
      } else {
        this.addBox(x, ty + 0.18, z, 0.36, 0.22, 0.42, aimYaw, f.metalHex, 0.2);
      }
    }

    // ========================================================================
    // FACTION UNITS — EXACT ART BIBLE SILHOUETTES, GAITS & ORBITALS
    // ========================================================================
    drawUnit3D(u, time, game) {
      const f = CFG.FACTIONS[u.faction] || CFG.FACTIONS.vanguard;
      const upgraded = u.upgradeRef && game.hasUpgrade(u.team, u.upgradeRef);
      const glow = (u.buffTimer > 0) ? 0.88 : (upgraded ? 0.58 : 0.32);

      // Neutral Creep Camp bronze tint override
      const isNeutral = u.team === 3;

      if (u.faction === 'vanguard' && !isNeutral) {
        this.drawVanguardUnit(u, time, f, upgraded, glow);
      } else if (u.faction === 'hellborn' && !isNeutral) {
        this.drawHellbornUnit(u, time, f, upgraded, glow);
      } else if (u.faction === 'aetherian' && !isNeutral) {
        this.drawAetherianUnit(u, time, f, upgraded, glow);
      } else {
        // Neutral Scrap-Stalkers / Automaton Wardens
        const x = u.x, z = u.z, y = u.y;
        this.addBox(x, y + 0.55, z, 0.48, 0.48, 0.52, u.yaw, [0.36, 0.32, 0.28], 0);
        this.addSpike(x, y + 0.95, z, 0.42, x, y + 1.55, z, u.yaw, [0.92, 0.62, 0.18], 0.75, 4);
      }
    }

    // 1. TERRAN VANGUARD: Squares/Rectangles/Cylinders, Exo-Suits, Recon Drones, Banking VTOLs, Steam Walkers
    drawVanguardUnit(u, time, f, upgraded, glow) {
      const steel = f.metalHex, olive = f.oliveHex, dark = f.darkHex;
      const hazard = f.colorHex, yellow = f.accentHex, led = f.ledHex, amber = f.amberLedHex;

      // Recoil kickback along facing direction!
      const sYaw = Math.sin(u.yaw), cYaw = Math.cos(u.yaw);
      const x = u.x - sYaw * u.recoilOffset;
      const z = u.z - cYaw * u.recoilOffset;

      // Weighted stride stomp when moving; hydraulic breathing when idle!
      const stride = u.isMoving ? Math.abs(Math.sin(u.animPhase * 2.4)) * 0.10 : Math.sin(u.animPhase * 0.9) * 0.03;
      const flyY = u.isFlying ? (u.flyHeight + Math.sin(time * 3.4 + u.id) * 0.14) : stride;
      const y = u.y + flyY;
      const yaw = u.yaw;
      const tYaw = u.turretYaw || yaw;

      if (u.isFlying) {
        this.addGroundRing(u.x, u.y + 0.06, u.z, 0, u.radius * 0.85, [0.02, 0.02, 0.04], 0.48, 12);
      }

      if (u.role === 'worker') {
        // SCV Exo-Rig: Boxy gunmetal chassis, caution-yellow clamps, welding arm & cyan visor LED
        this.addBox(x, y + 0.42, z, 0.44, 0.36, 0.46, yaw, steel, 0);
        this.addBox(x, y + 0.72, z - 0.05, 0.36, 0.20, 0.32, yaw, yellow, glow);
        this.addBox(x + sYaw * 0.36, y + 0.68, z + cYaw * 0.36, 0.22, 0.10, 0.10, yaw, led, 0.95);
        // Hydraulic welding arm
        this.addBox(x + cYaw * 0.46 + sYaw * 0.25, y + 0.42, z - sYaw * 0.46 + cYaw * 0.25, 0.12, 0.12, 0.38, yaw, hazard, 0.65);
        if (u.carryingAmount > 0) {
          const cCol = u.carryingType === 'flux' ? [0.2, 0.95, 0.55] : [0.35, 0.82, 1.0];
          this.addBox(x, y + 1.02, z, 0.24, 0.22, 0.24, time * 2, cCol, 0.92);
        }
      } else if (u.role === 'infantry') {
        // Exo-Suit Trooper: Modular olive/steel chest rig, wide pauldrons, visored helmet, underslung rifle + Rotor Recon Drone!
        this.addBox(x, y + 0.46, z, 0.38, 0.42, 0.32, yaw, olive, 0);
        this.addBox(x, y + 0.82, z, 0.52, 0.20, 0.34, yaw, steel, 0); // Wide shoulder pauldrons
        this.addBox(x, y + 0.86, z - 0.18, 0.44, 0.14, 0.12, yaw, hazard, glow); // Hazard stripe pack
        this.addBox(x + sYaw * 0.22, y + 0.98, z + cYaw * 0.22, 0.20, 0.14, 0.18, yaw, led, 0.95); // Visored helm
        // Underslung ballistic rifle
        this.addBox(x + cYaw * 0.28 + sYaw * 0.42, y + 0.52, z - sYaw * 0.28 + cYaw * 0.42, 0.09, 0.10, 0.46, yaw, dark, 0.1);
        // Accompanied by small jerky thruster-stabilized Rotor Recon Drone!
        const droneX = x - cYaw * 0.68 + Math.sin(time * 9.5 + u.id) * 0.07;
        const droneZ = z + sYaw * 0.68 + Math.cos(time * 8.3 + u.id) * 0.07;
        const droneY = y + 1.28 + Math.sin(time * 7.2 + u.id * 2) * 0.12;
        this.addBox(droneX, droneY, droneZ, 0.15, 0.09, 0.15, time * 2, steel, 0.2);
        this.addPrism(droneX, droneY + 0.1, droneZ, 0.26, 0.26, 0.04, time * 16, led, 0.55, 6, true);
      } else if (u.role === 'raider') {
        // Outrider Strike Rover: Heavy boxy treaded scout chassis, servo roof turret, caution-yellow EMP mine rack when upgraded!
        this.addBox(x - cYaw * 0.38, y + 0.22, z + sYaw * 0.38, 0.14, 0.20, 0.78, yaw, dark, 0); // Left tread
        this.addBox(x + cYaw * 0.38, y + 0.22, z - sYaw * 0.38, 0.14, 0.20, 0.78, yaw, dark, 0); // Right tread
        this.addBox(x, y + 0.38, z, 0.34, 0.22, 0.76, yaw, olive, 0);
        // Snappy servo turret
        const st = Math.sin(tYaw), ct = Math.cos(tYaw);
        this.addBox(x, y + 0.64, z - 0.06, 0.26, 0.18, 0.32, tYaw, hazard, glow);
        this.addBox(x + st * 0.42, y + 0.66, z + ct * 0.42, 0.09, 0.09, 0.38, tYaw, steel, 0.2);
        if (upgraded) {
          this.addBox(x, y + 0.54, z - 0.58, 0.48, 0.14, 0.20, yaw, yellow, 0.92);
        }
      } else if (u.role === 'mech') {
        // Titan Siege Walker: Multi-legged walker, sloped steel armor, servo dual-barrel cannons & rear cylindrical steam heat-sinks!
        this.addBox(x - cYaw * 0.56, y + 0.45, z + sYaw * 0.56, 0.20, 0.45, 0.32, yaw, dark, 0);
        this.addBox(x + cYaw * 0.56, y + 0.45, z - sYaw * 0.56, 0.20, 0.45, 0.32, yaw, dark, 0);
        this.addBox(x, y + 0.58, z, 0.68, 0.28, 0.75, yaw, steel, 0);
        // Servo-articulated torso + dual-barrel cannons!
        const st = Math.sin(tYaw), ct = Math.cos(tYaw);
        this.addBox(x, y + 1.18, z, 0.68, 0.44, 0.66, tYaw, olive, 0);
        this.addBox(x, y + 1.42, z + 0.1, 0.54, 0.18, 0.42, tYaw, hazard, glow);
        this.addBox(x + ct * 0.62 + st * 0.55, y + 1.28, z - st * 0.62 + ct * 0.55, 0.15, 0.15, 0.78, tYaw, steel, 0.25);
        this.addBox(x - ct * 0.62 + st * 0.55, y + 1.28, z + st * 0.62 + ct * 0.55, 0.15, 0.15, 0.78, tYaw, steel, 0.25);
        // Exposed rear heat-sink cylinders (glow hotter right after firing!)
        const sinkCol = u.steamVentTimer > 0 ? amber : f.rustHex;
        this.addPrism(x - st * 0.68 + ct * 0.28, y + 1.05, z - ct * 0.68 - st * 0.28, 0.18, 0.18, 0.58, tYaw, sinkCol, u.steamVentTimer > 0 ? 0.9 : 0.25, 6);
        this.addPrism(x - st * 0.68 - ct * 0.28, y + 1.05, z - ct * 0.68 + st * 0.28, 0.18, 0.18, 0.58, tYaw, sinkCol, u.steamVentTimer > 0 ? 0.9 : 0.25, 6);
      } else if (u.role === 'air') {
        // Valkyrie VTOL Gunship: Massive tilting twin-rotors, heavy roll-banking on turns & shuddering fuselage!
        const roll = u.rollAngle || 0;
        const crol = Math.cos(roll), srol = Math.sin(roll);
        this.addBox(x, y, z, 0.38, 0.28, 1.02, yaw, olive, 0.1, false, roll);
        this.addBox(x + sYaw * 0.55, y - 0.04, z + cYaw * 0.55, 0.26, 0.16, 0.38, yaw, led, 0.85, false, roll);
        this.addBox(x, y + 0.10, z - 0.05, 1.18, 0.09, 0.24, yaw, steel, 0.15, false, roll);
        this.addBox(x, y + 0.22, z - 0.72, 0.35, 0.24, 0.18, yaw, hazard, glow, false, roll);
        // Twin tilting VTOL rotor nacelles!
        const rxL = cYaw * 1.12 * crol, ryL = 1.12 * srol, rzL = -sYaw * 1.12 * crol;
        this.addPrism(x + rxL, y + ryL + 0.16, z + rzL, 0.48, 0.48, 0.06, time * 16, [0.85, 0.88, 0.92], 0.52, 8, true);
        this.addPrism(x - rxL, y - ryL + 0.16, z - rzL, 0.48, 0.48, 0.06, -time * 16, [0.85, 0.88, 0.92], 0.52, 8, true);
      } else if (u.role === 'caster') {
        // Field-Engineer Specialist Rover: Boxy utility rover, deployable spinning radar dish, physical ammo crate & amber repair rig!
        this.addBox(x, y + 0.36, z, 0.46, 0.28, 0.58, yaw, steel, 0);
        this.addBox(x - sYaw * 0.28, y + 0.68, z - cYaw * 0.28, 0.32, 0.22, 0.26, yaw, yellow, 0.65); // Physical ammo/utility crate
        this.addBox(x + sYaw * 0.22, y + 0.74, z + cYaw * 0.22, 0.26, 0.20, 0.26, yaw, olive, 0);
        // Spinning radar dish + glowing amber emitter!
        this.addBox(x, y + 1.15, z, 0.46, 0.12, 0.10, time * 3.0, steel, 0.25);
        this.addPrism(x + sYaw * 0.32, y + 0.85, z + cYaw * 0.32, 0.16, 0.12, 0.32, yaw, amber, 0.95, 6);
      }
    }

    // 2. HELLBORN SWARM: Asymmetrical Chitin, Bone Spikes, Pulsing Translucent Sacs, Manta Flyers & Dragged Abdomens
    drawHellbornUnit(u, time, f, upgraded, glow) {
      const chitin = f.metalHex, crimson = f.crimsonHex, bone = f.boneHex;
      const acid = f.colorHex, toxic = f.accentHex, mag = f.magentaHex;

      const x = u.x, z = u.z;
      const yaw = u.yaw;
      const sYaw = Math.sin(yaw), cYaw = Math.cos(yaw);

      // Never still when idle: pulsing sacs, twitching mandibles, undulating bio-flyer!
      const sacPulse = 1.0 + 0.18 * Math.sin(u.animPhase * 2.2);
      const twitch = Math.sin(u.animPhase * 4.2) * 0.14;
      const flyUndulate = u.isFlying ? (u.flyHeight + Math.sin(u.animPhase * 1.8) * 0.34) : 0;
      const y = u.y + flyUndulate;

      if (u.isFlying) {
        this.addGroundRing(x, u.y + 0.06, z, 0, u.radius * 0.85, [0.04, 0.02, 0.06], 0.45, 12);
      }

      // Bubbling Morphing Cocoon transition when emerging or mutating upgrade!
      if (u.morphCocoonTimer > 0) {
        this.addDiamond(x, y + 0.75, z, u.radius * 1.18 * sacPulse, 0.95 * sacPulse, time * 2.5, acid, 0.52, 6, true);
      }

      if (u.role === 'worker') {
        // Chitin Thrall: Low-slung skitterer, swollen translucent neon-green fluid sac & twitching mandibles
        this.addBox(x, y + 0.28, z, 0.36, 0.22, 0.52, yaw + twitch * 0.3, chitin, 0);
        this.addDiamond(x - sYaw * 0.18, y + 0.56, z - cYaw * 0.18, 0.36 * sacPulse, 0.34 * sacPulse, yaw, acid, 0.68, 5, true);
        this.addSpike(x + sYaw * 0.35 + cYaw * 0.2, y + 0.25, z + cYaw * 0.35 - sYaw * 0.2, 0.12, x + sYaw * 0.68, y + 0.32, z + cYaw * 0.68, yaw + twitch, bone, 0.2, 3);
        this.addSpike(x + sYaw * 0.35 - cYaw * 0.2, y + 0.25, z + cYaw * 0.35 + sYaw * 0.2, 0.12, x + sYaw * 0.68, y + 0.32, z + cYaw * 0.68, yaw - twitch, bone, 0.2, 3);
        if (u.carryingAmount > 0) {
          const cCol = u.carryingType === 'flux' ? mag : acid;
          this.addDiamond(x + sYaw * 0.42, y + 0.45, z + cYaw * 0.42, 0.22, 0.24, time * 3, cCol, 0.92, 4, false);
        }
      } else if (u.role === 'infantry') {
        // Spine-Swarmer: Hunched asymmetrical obsidian beast, protruding dorsal bone spikes & razor forelimbs!
        this.addBox(x, y + 0.36, z, 0.38, 0.28, 0.58, yaw + twitch * 0.25, chitin, 0);
        this.addPrism(x + cYaw * 0.12, y + 0.42, z - sYaw * 0.12, 0.38, 0.22, 0.42, yaw, crimson, 0.15, 5);
        // Jagged dorsal bone spikes
        this.addSpike(x, y + 0.62, z - 0.1, 0.22, x - sYaw * 0.35 + cYaw * 0.15, y + 1.38, z - cYaw * 0.35 - sYaw * 0.15, yaw, bone, 0.2, 4);
        this.addDiamond(x - cYaw * 0.22, y + 0.68, z + sYaw * 0.22, 0.24 * sacPulse, 0.26 * sacPulse, yaw, acid, 0.72, 4, true);
        // Razor fore-scythes
        this.addSpike(x + cYaw * 0.34, y + 0.38, z - sYaw * 0.34, 0.14, x + sYaw * 0.72 + cYaw * 0.22, y + 0.22, z + cYaw * 0.72 - sYaw * 0.22, yaw, bone, glow, 3);
      } else if (u.role === 'raider') {
        // Razorback Skitterer: Low-profile multi-limbed pack beast, toxic-orange/acid crest & upgraded rending scythes!
        this.addBox(x, y + 0.28, z, 0.42, 0.20, 0.84, yaw + twitch * 0.35, chitin, 0);
        // Skittering side claws
        for (let leg = -1; leg <= 1; leg += 2) {
          const lOff = Math.sin(u.animPhase * 3.5 + leg) * 0.12;
          this.addBox(x + cYaw * 0.52 * leg, y + 0.18 + Math.max(0, lOff), z - sYaw * 0.52 * leg, 0.22, 0.08, 0.55, yaw + lOff, crimson, 0.15);
        }
        this.addSpike(x + sYaw * 0.35, y + 0.35, z + cYaw * 0.35, 0.28, x - sYaw * 0.45, y + 0.95, z - cYaw * 0.45, yaw, upgraded ? acid : toxic, 0.85, 4);
        if (upgraded) {
          this.addSpike(x + cYaw * 0.38, y + 0.32, z - sYaw * 0.38, 0.16, x + sYaw * 0.95 + cYaw * 0.35, y + 0.36, z + cYaw * 0.95 - sYaw * 0.35, yaw, acid, 0.95, 3);
          this.addSpike(x - cYaw * 0.38, y + 0.32, z + sYaw * 0.38, 0.16, x + sYaw * 0.95 - cYaw * 0.35, y + 0.36, z + cYaw * 0.95 + sYaw * 0.35, yaw, acid, 0.95, 3);
        }
      } else if (u.role === 'mech') {
        // Acid-Ram Behemoth: Hulking ASYMMETRICAL monstrosity — massive bone-plated right battering-ram, bulbous dorsal acid sacs!
        const lope = u.isMoving ? Math.sin(u.animPhase * 2.0) * 0.14 : 0;
        this.addPrism(x - cYaw * 0.15, y + 0.1 + Math.max(0, lope), z + sYaw * 0.15, 0.98, 0.78, 1.15, yaw + 0.2, chitin, 0, 6);
        // Oversized asymmetrical Right Bone Battering-Ram!
        this.addBox(x + cYaw * 0.78 + sYaw * 0.45, y + 0.65 - lope, z - sYaw * 0.78 + cYaw * 0.45, 0.38, 0.48, 0.72, yaw - 0.15, bone, 0.22);
        this.addSpike(x + cYaw * 0.78 + sYaw * 0.85, y + 0.65, z - sYaw * 0.78 + cYaw * 0.85, 0.36, x + cYaw * 0.72 + sYaw * 1.48, y + 0.55, z - sYaw * 0.72 + cYaw * 1.48, yaw, bone, 0.35, 4);
        // Bulbous glowing translucent acid sacs on back!
        this.addDiamond(x - sYaw * 0.25 - cYaw * 0.22, y + 1.62, z - cYaw * 0.25 + sYaw * 0.22, 0.68 * sacPulse, 0.68 * sacPulse, time, acid, 0.74, 6, true);
        this.addDiamond(x - sYaw * 0.55 + cYaw * 0.25, y + 1.38, z - cYaw * 0.55 - sYaw * 0.25, 0.48 * sacPulse, 0.52 * sacPulse, -time, toxic, 0.68, 5, true);
      } else if (u.role === 'air') {
        // Venom Bio-Manta: Undulating manta-ray bio-flyer with translucent veined wings & gas levitation bladders!
        const flap = Math.sin(u.animPhase * 2.6) * 0.34;
        this.addPrism(x, y - 0.12, z, 0.46, 0.28, 0.36, yaw, chitin, 0.15, 5);
        // Whip-like venom tail
        this.addSpike(x - sYaw * 0.35, y, z - cYaw * 0.35, 0.16, x - sYaw * 1.35 + cYaw * twitch, y - 0.18, z - cYaw * 1.35 - sYaw * twitch, yaw, bone, 0.25, 3);
        // Translucent veined manta wings (alpha pass!)
        this.addBox(x + cYaw * 0.78, y + flap, z - sYaw * 0.78, 0.68, 0.05, 0.56, yaw - 0.2, mag, 0.58, true, flap * 0.6);
        this.addBox(x - cYaw * 0.78, y + flap, z + sYaw * 0.78, 0.68, 0.05, 0.56, yaw + 0.2, mag, 0.58, true, -flap * 0.6);
        // Glowing gas levitation bladder
        this.addDiamond(x, y + 0.26, z + 0.1, 0.36 * sacPulse, 0.26 * sacPulse, yaw, acid, 0.75, 5, true);
      } else if (u.role === 'caster') {
        // Blight Creep-Weaver: Bloated organism dragging a massive pulsing abdomen across terrain + spore launcher!
        this.addPrism(x + sYaw * 0.28, y + 0.1, z + cYaw * 0.28, 0.42, 0.30, 0.85, yaw, chitin, 0.1, 6);
        // Massive dragged pulsing abdomen trailing behind!
        const ax = x - sYaw * 0.58, az = z - cYaw * 0.58;
        this.addPrism(ax, y + 0.05, az, 0.64 * sacPulse, 0.48 * sacPulse, 0.68, yaw, crimson, 0.2, 6);
        this.addDiamond(ax, y + 0.62, az, 0.58 * sacPulse, 0.52 * sacPulse, time, acid, 0.72, 6, true);
        // Floating bio-spore tendrils around head
        for (let i = 0; i < 3; i++) {
          const a = u.animPhase + (i * Math.PI * 2) / 3;
          this.addDiamond(x + Math.cos(a) * 0.55, y + 1.18 + Math.sin(a * 2) * 0.1, z + Math.sin(a) * 0.55, 0.14, 0.18, a, mag, 0.9, 4, false);
        }
      }
    }

    // 3. AETHERIAN SYNOD: Frictionless Hover, Pearl/Celestial Gold, Diamonds/Crescents, Gyroscopic Orbitals & Hex Shields
    drawAetherianUnit(u, time, f, upgraded, glow) {
      const pearl = f.metalHex, gold = f.accentHex, silver = f.silverHex;
      const cerul = f.colorHex, violet = f.violetHex, indigo = f.indigoHex;

      const x = u.x, z = u.z;
      const yaw = u.yaw;
      const sYaw = Math.sin(yaw), cYaw = Math.cos(yaw);

      // Frictionless gentle hover bobbing — ZERO foot contact!
      const bob = Math.sin(u.animPhase * 0.95) * 0.11;
      const elev = u.isFlying ? (u.flyHeight + bob * 1.4) : ((u.hoverHeight || 0.42) + bob);
      const y = u.y + elev;

      // Subtle glowing ground energy ring beneath all Aetherian units
      this.addGroundRing(x, u.y + 0.05, z, u.radius * 0.45, u.radius * 0.72, cerul, u.isFlying ? 0.22 : 0.42, 16);

      // Flickering Hexagonal Forcefield Aura when absorbing fire!
      if (u.shieldFlashTimer > 0) {
        this.addPrism(x, y - 0.15, z, u.radius * 1.15, u.radius * 0.98, 1.45, time * 2, cerul, 0.42, 6, true);
      }

      const align = u.attackAlign || 0; // 0 = gyroscopic orbit, 1 = snapped forward firing array!

      if (u.role === 'worker') {
        // Acolyte Conduit: Floating pearl-gold diamond core + gyroscopic cerulean ring
        this.addDiamond(x, y + 0.35, z, 0.38, 0.52, yaw + time * 1.4, pearl, 0.35, 4, false);
        this.addGyroRing(x, y + 0.35, z, 0.48, 0.58, -time * 2.6, 0.55 * (1 - align), gold, 0.85, false, 10);
        if (u.carryingAmount > 0) {
          const cCol = u.carryingType === 'flux' ? violet : cerul;
          this.addDiamond(x + sYaw * 0.48, y + 0.45, z + cYaw * 0.48, 0.20, 0.28, time * 3, cCol, 0.98, 4, false);
        }
      } else if (u.role === 'infantry') {
        // Ascended Vanguard: Tall slender twilight-indigo core, disconnected floating pearl-gold armor & orbiting prism-blasters!
        this.addPrism(x, y + 0.05, z, 0.24, 0.16, 1.18, yaw, indigo, 0.15, 5);
        // Floating disconnected shoulder/crest segments!
        this.addBox(x + cYaw * 0.38, y + 0.92 + bob * 0.4, z - sYaw * 0.38, 0.10, 0.26, 0.22, yaw, pearl, 0.35);
        this.addBox(x - cYaw * 0.38, y + 0.92 + bob * 0.4, z + sYaw * 0.38, 0.10, 0.26, 0.22, yaw, pearl, 0.35);
        this.addDiamond(x, y + 1.38, z, 0.22, 0.30, yaw, gold, 0.65, 4, false);
        // Projected hard-light blade + orbiting prism-blaster that snaps forward when firing!
        const orbAng = M.lerp(time * 3.2 + u.id, yaw, align);
        const orbR = M.lerp(0.58, 0.62, align);
        const ox = M.lerp(x + Math.cos(orbAng) * orbR, x + sYaw * 0.65, align);
        const oz = M.lerp(z + Math.sin(orbAng) * orbR, z + cYaw * 0.65, align);
        this.addDiamond(ox, y + 0.78, oz, 0.14, 0.24, yaw, cerul, 0.98, 4, false);
      } else if (u.role === 'raider') {
        // Phase-Light Skimmer: Sweeping crescent pearl-gold hull + orbiting violet prism-lances!
        this.addCrescent(x, y + 0.22, z, 0.78, 0.22, yaw, pearl, 0.35, 8);
        this.addDiamond(x, y + 0.34, z + 0.05, 0.26, 0.24, yaw, gold, 0.65, 4, false);
        for (let side = -1; side <= 1; side += 2) {
          const oa = time * 3.8 + (side > 0 ? 0 : Math.PI);
          const px = M.lerp(x + Math.cos(oa) * 0.62, x + cYaw * 0.45 * side + sYaw * 0.45, align);
          const pz = M.lerp(z + Math.sin(oa) * 0.62, z - sYaw * 0.45 * side + cYaw * 0.45, align);
          this.addDiamond(px, y + 0.42, pz, 0.13, 0.22, yaw, upgraded ? violet : cerul, 0.98, 4, false);
        }
      } else if (u.role === 'mech') {
        // Solaris Warden: Towering monolithic pearl-gold construct surrounded by layered rotating energy rings & hexagonal aura-shield!
        this.addPrism(x, y + 0.15, z, 0.56, 0.36, 1.95, yaw + Math.PI / 4, pearl, 0.28, 4);
        this.addDiamond(x, y + 2.38, z, 0.46, 0.58, time * 1.5, cerul, 0.98, 4, false);
        // Layered counter-rotating gyroscopic rings (lock forward when firing Prismatic Convergence!)
        this.addGyroRing(x, y + 1.35, z, 0.92, 1.08, time * 2.0, M.lerp(0.48, 0.05, align), gold, 0.85, false, 14);
        this.addGyroRing(x, y + 1.35, z, 0.72, 0.84, -time * 2.6, M.lerp(-0.48, -0.05, align), cerul, 0.95, false, 12);
        // Projected hexagonal aura-shield!
        this.addPrism(x, y + 0.05, z, 1.32, 1.22, 0.55, time * 0.6, cerul, 0.18, 6, true);
      } else if (u.role === 'air') {
        // Crescent Warp-Craft: Sleek thrusterless crescent + needle prow, turns on a dime with ZERO banking!
        this.addCrescent(x, y, z, 1.05, 0.24, yaw, pearl, 0.38, 10);
        // Needle-like celestial gold prow
        this.addSpike(x, y + 0.06, z, 0.24, x + sYaw * 1.18, y + 0.06, z + cYaw * 1.18, yaw, gold, 0.75, 4);
        this.addGyroRing(x, y + 0.08, z - 0.1, 0.36, 0.48, time * 3.4, 0.25, cerul, 0.95, false, 10);
      } else if (u.role === 'caster') {
        // High Astral Conduit: Serene hovering noble framed by a vertical crest-halo of floating crystals!
        this.addPrism(x, y + 0.05, z, 0.32, 0.18, 1.35, yaw, silver, 0.28, 6);
        this.addCrescent(x, y + 1.15, z, 0.55, 0.12, yaw + Math.PI, gold, 0.65, 6);
        // Vertical Halo of 5 floating violet & cerulean crystals!
        for (let i = 0; i < 5; i++) {
          const ha = time * 2.0 + (i / 5) * Math.PI * 2;
          const hx = x + cYaw * Math.cos(ha) * 0.66;
          const hy = y + 1.18 + Math.sin(ha) * 0.52;
          const hz = z - sYaw * Math.cos(ha) * 0.66;
          this.addDiamond(hx, hy, hz, 0.12, 0.19, ha, i % 2 === 0 ? cerul : violet, 0.98, 4, false);
        }
      }
    }

    // ========================================================================
    // MAIN FRAME RENDER (WebGL 3D World + Ground Decals + 2D HUD Overlay)
    // ========================================================================
    render(game, uiState, dt) {
      const gl = this.gl;
      const time = game.time;
      this.updateCamera(dt, game.map.size);

      if (gl) {
        const pal = BIOME_PALETTES[this.biome] || BIOME_PALETTES.ash_wastes;
        gl.clearColor(pal.sky[0], pal.sky[1], pal.sky[2], 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);

        // 1. Draw 3D Terrain
        gl.useProgram(this.terrainProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.terrainProg, 'uViewProj'), false, this.viewProjMat);
        gl.uniform1f(gl.getUniformLocation(this.terrainProg, 'uMapSize'), game.map.size);
        gl.uniform1f(gl.getUniformLocation(this.terrainProg, 'uTime'), time);
        const showPylon = (game.playerFaction === 'aetherian' && uiState.placingBuildingId) ? 1.0 : 0.25;
        gl.uniform1f(gl.getUniformLocation(this.terrainProg, 'uShowPylonGrid'), showPylon);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
        gl.uniform1i(gl.getUniformLocation(this.terrainProg, 'uOverlayTex'), 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.terrainBuffer);
        this.bindVertexLayout(this.terrainProg, true);
        gl.drawArrays(gl.TRIANGLES, 0, this.terrainVertCount);

        // 2. Build Dynamic 3D Batches
        this.opaqueCount = 0;
        this.alphaCount = 0;

        // Resource Nodes
        for (const r of game.resources) {
          if (r.amount <= 0) continue;
          if (!game.isExplored(r.x, r.z)) continue;
          const scale = Math.max(0.45, Math.min(1.0, r.amount / r.maxAmount));
          if (r.type === 'alloy') {
            this.addPyramid(r.x, r.y, r.z, 0.78 * scale, r.y + 1.65 * scale, 0.3, [0.28, 0.76, 0.98], 0.72, 5);
            this.addPyramid(r.x + 0.45, r.y, r.z - 0.3, 0.48 * scale, r.y + 1.15 * scale, 1.1, [0.55, 0.88, 1.0], 0.8, 4);
            this.addPyramid(r.x - 0.42, r.y, r.z + 0.35, 0.46 * scale, r.y + 1.05 * scale, 2.0, [0.22, 0.65, 0.95], 0.7, 4);
          } else {
            this.addPrism(r.x, r.y, r.z, 1.35, 0.9, 0.55, 0, [0.24, 0.28, 0.26], 0, 7);
            const pulse = 0.5 + 0.35 * Math.sin(time * 3.5 + r.x);
            this.addPrism(r.x, r.y + 0.5, r.z, 0.6, 0.25, 0.95, time, [0.18, 0.95, 0.58], pulse, 6, true);
          }
        }

        // Control Relays
        for (const rel of game.relays) {
          if (!game.isExplored(rel.x, rel.z)) continue;
          const rCol = rel.owner === 0
            ? CFG.FACTIONS[game.playerFaction].colorHex
            : (rel.owner > 0 ? [0.95, 0.28, 0.35] : [0.75, 0.82, 0.88]);
          this.addPrism(rel.x, rel.y, rel.z, 1.1, 0.85, 0.45, 0, [0.25, 0.28, 0.34], 0, 6);
          this.addDiamond(rel.x, rel.y + 1.85, rel.z, 0.48, 0.95, time * 1.5, rCol, 0.92, 4, false);
          this.addGroundRing(rel.x, rel.y + 0.08, rel.z, rel.captureRadius - 0.22, rel.captureRadius, rCol, 0.45, 28);
        }

        // Loot Crates
        for (const c of game.crates) {
          if (!game.isVisible(c.x, c.z)) continue;
          const bob = Math.sin(time * 4 + c.x) * 0.15;
          this.addBox(c.x, c.y + 0.45 + bob, c.z, 0.45, 0.35, 0.45, time * 1.8, [1.0, 0.80, 0.16], 0.9);
          this.addGroundRing(c.x, c.y + 0.08, c.z, 0.7, 0.95, [1.0, 0.80, 0.16], 0.55, 14);
        }

        // Faction Ground Interaction Decals (Tread Marks, Viscous Slime Trails, Hover Ripples, Aurora Wakes, Portals & Muzzle Flashes!)
        if (game.groundDecals) {
          for (const gd of game.groundDecals) {
            if (!game.isVisible(gd.x, gd.z)) continue;
            const t = gd.age / gd.life;
            const fade = (1.0 - t);
            if (gd.kind === 'tread') {
              this.addBox(gd.x, gd.y, gd.z, gd.radius, 0.02, gd.radius * 0.45, 0, gd.color, fade * 0.42, true);
            } else if (gd.kind === 'slime') {
              this.addGroundRing(gd.x, gd.y, gd.z, 0, gd.radius * (0.85 + 0.25 * t), gd.color, fade * 0.38, 10);
            } else if (gd.kind === 'ripple') {
              const rExp = gd.radius * (0.55 + 0.95 * t);
              this.addGroundRing(gd.x, gd.y, gd.z, Math.max(0.05, rExp - 0.14), rExp, gd.color, fade * 0.45, 16);
            } else if (gd.kind === 'aurora') {
              this.addBox(gd.x, gd.y, gd.z, gd.radius * fade, 0.04, gd.radius * 1.4, time, gd.color, fade * 0.55, true);
            } else if (gd.kind === 'portal') {
              this.addGyroRing(gd.x, gd.y + 0.55, gd.z, gd.radius * 0.65, gd.radius, time * 5, 0.45, gd.color, fade * 0.85, true, 12);
            } else if (gd.kind === 'muzzle') {
              this.addDiamond(gd.x, gd.y, gd.z, gd.radius, gd.radius * 1.3, time * 12, gd.color, fade * 0.95, 4, true);
            }
          }
        }

        // Buildings & Units
        for (const b of game.buildings) {
          if (b.dead) continue;
          if (b.team !== 0 && !game.isExplored(b.x, b.z)) continue;
          this.drawBuilding3D(b, time);
        }

        for (const u of game.units) {
          if (u.dead || u.garrisonedIn) continue;
          if (u.team !== 0 && !game.isVisible(u.x, u.z)) continue;
          this.drawUnit3D(u, time, game);
        }

        // Ghost Building Placement Preview
        if (uiState.placingBuildingId && uiState.hoverWorld) {
          const bDef = CFG.BUILDINGS[uiState.placingBuildingId];
          const valid = game.canPlaceBuilding(uiState.placingBuildingId, uiState.hoverWorld.x, uiState.hoverWorld.z, 0);
          const gCol = valid ? [0.2, 0.95, 0.55] : [1.0, 0.25, 0.3];
          const hx = uiState.hoverWorld.x, hz = uiState.hoverWorld.z;
          const hy = game.map.getHeight(hx, hz);
          this.addPrism(hx, hy, hz, bDef.radius, bDef.radius * 0.85, 1.5, 0, gCol, 0.48, 8, true);
          this.addGroundRing(hx, hy + 0.1, hz, bDef.radius * 0.92, bDef.radius * 1.08, gCol, 0.85, 24);
          if (bDef.pylonRadius) {
            this.addGroundRing(hx, hy + 0.12, hz, bDef.pylonRadius - 0.25, bDef.pylonRadius, [0.16, 0.76, 1.0], 0.55, 32);
          }
          if (bDef.creepRadius) {
            this.addGroundRing(hx, hy + 0.12, hz, bDef.creepRadius - 0.25, bDef.creepRadius, [0.46, 0.98, 0.16], 0.55, 32);
          }
        }

        // Ability Targeting Reticle
        if (uiState.targetingRadius > 0 && uiState.hoverWorld) {
          const hx = uiState.hoverWorld.x, hz = uiState.hoverWorld.z;
          const hy = game.map.getHeight(hx, hz) + 0.14;
          const rad = uiState.targetingRadius;
          this.addGroundRing(hx, hy, hz, Math.max(0.2, rad - 0.28), rad, [0.25, 0.95, 1.0], 0.85, 32);
          this.addGroundRing(hx, hy, hz, 0, rad * 0.95, [0.25, 0.95, 1.0], 0.16, 24);
        }

        // AoE Telegraphs & Active Zones
        for (const tz of game.telegraphs) {
          const y = game.map.getHeight(tz.x, tz.z) + 0.12;
          const prog = M.clamp(tz.elapsed / Math.max(0.01, tz.duration), 0, 1);
          const col = tz.color || [1.0, 0.32, 0.22];
          this.addGroundRing(tz.x, y, tz.z, Math.max(0.1, tz.radius - 0.26), tz.radius, col, 0.92, 32);
          if (tz.isWarning) {
            this.addGroundRing(tz.x, y - 0.02, tz.z, 0, tz.radius * prog, col, 0.28, 24);
          } else {
            const pulse = 0.22 + 0.12 * Math.sin(time * 10);
            this.addGroundRing(tz.x, y - 0.02, tz.z, 0, tz.radius, col, pulse, 24);
          }
          if (tz.skyBeam) {
            this.addBeam(tz.x, y, tz.z, tz.x, y + 26, tz.z, tz.skyBeamWidth || 1.4, col, 0.65);
          }
        }

        // Faction-Distinct Weapon Projectiles (Ballistics, Missiles, Acid Globules, Bio-Spines, Energy Orbs & Light Beams!)
        for (const p of game.projectiles) {
          if (!game.isVisible(p.x, p.z) && !game.isVisible(p.tx, p.tz)) continue;
          if (p.isBeam) {
            this.addBeam(p.sx, p.sy, p.sz, p.tx, p.ty, p.tz, p.width || 0.16, p.color, p.alpha || 0.85);
          } else if (p.weaponStyle === 'acid_glob') {
            this.addDiamond(p.x, p.y, p.z, p.size * 1.5, p.size * 1.5, time * 8, p.color, 0.82, 5, true);
          } else if (p.weaponStyle === 'biospine') {
            const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
            this.addSpike(p.x - s * 0.25, p.y, p.z - c * 0.25, p.size * 0.85, p.x + s * 0.45, p.y, p.z + c * 0.45, p.yaw, p.color, 0.95, 3);
          } else if (p.weaponStyle === 'orb') {
            this.addDiamond(p.x, p.y, p.z, p.size * 1.4, p.size * 1.4, time * 10, p.color, 0.98, 4, false);
          } else {
            // Vanguard ballistic tracer / finned micro-missile
            this.addBox(p.x, p.y, p.z, p.size * 0.65, p.size * 0.65, p.size * 2.4, p.yaw, p.color, 0.98);
          }
        }

        // 3D Particles (Sparks, Steam, Smoke, Ichor, Shattered Light)
        for (const pt of game.particles) {
          if (!game.isVisible(pt.x, pt.z)) continue;
          const a = M.clamp(1.0 - pt.age / pt.life, 0, 1);
          const sz = pt.gravity > 0 ? pt.size * (0.7 + (1 - a) * 1.1) : pt.size * a;
          this.addBox(pt.x, pt.y, pt.z, sz, sz, sz, pt.age * 5, pt.color, a * 0.85, true);
        }

        // 3. Draw Opaque 3D Batch
        gl.useProgram(this.meshProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.meshProg, 'uViewProj'), false, this.viewProjMat);
        gl.uniform1f(gl.getUniformLocation(this.meshProg, 'uIsAlphaPass'), 0.0);

        if (this.opaqueCount > 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.opaqueBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, this.opaqueData.subarray(0, this.opaqueCount * FLOATS_PER_VERT), gl.DYNAMIC_DRAW);
          this.bindVertexLayout(this.meshProg, false);
          gl.drawArrays(gl.TRIANGLES, 0, this.opaqueCount);
        }

        // 4. Draw Alpha / Bioluminescent / Hard-Light Batch
        if (this.alphaCount > 0) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.uniform1f(gl.getUniformLocation(this.meshProg, 'uIsAlphaPass'), 1.0);

          gl.bindBuffer(gl.ARRAY_BUFFER, this.alphaBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, this.alphaData.subarray(0, this.alphaCount * FLOATS_PER_VERT), gl.DYNAMIC_DRAW);
          this.bindVertexLayout(this.meshProg, false);
          gl.drawArrays(gl.TRIANGLES, 0, this.alphaCount);

          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }

      // 5. Render 2D Tactical HUD Overlay
      this.render2DOverlay(game, uiState);
    }

    bindVertexLayout(prog, isTerrain) {
      const gl = this.gl;
      const stride = FLOATS_PER_VERT * 4;
      const aPos = gl.getAttribLocation(prog, 'aPos');
      const aNormal = gl.getAttribLocation(prog, 'aNormal');
      const aColor = gl.getAttribLocation(prog, 'aColor');
      const aExtra = gl.getAttribLocation(prog, isTerrain ? 'aKind' : 'aExtra');

      if (aPos >= 0) {
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
      }
      if (aNormal >= 0) {
        gl.enableVertexAttribArray(aNormal);
        gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, stride, 12);
      }
      if (aColor >= 0) {
        gl.enableVertexAttribArray(aColor);
        gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, stride, 24);
      }
      if (aExtra >= 0) {
        gl.enableVertexAttribArray(aExtra);
        gl.vertexAttribPointer(aExtra, 1, gl.FLOAT, false, stride, 36);
      }
    }

    // ========================================================================
    // 2D TACTICAL HUD OVERLAY
    // ========================================================================
    render2DOverlay(game, uiState) {
      const ctx = this.ctx2d;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      const vp = this.viewProjMat;
      const W = this.width, H = this.height;
      const playerColor = CFG.FACTIONS[game.playerFaction].color;

      // Rally lines
      for (const b of game.selectedBuildings) {
        if (b.dead || b.team !== 0 || b.rallyX == null) continue;
        const p1 = M.projectWorldToScreen(vp, b.x, b.y + 0.6, b.z, W, H);
        const ry = game.map.getHeight(b.rallyX, b.rallyZ);
        const p2 = M.projectWorldToScreen(vp, b.rallyX, ry + 0.3, b.rallyZ, W, H);
        if (p1 && p2) {
          ctx.strokeStyle = playerColor;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = playerColor;
          ctx.beginPath();
          ctx.arc(p2.x, p2.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Control Relay Badges
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const rel of game.relays) {
        if (!game.isExplored(rel.x, rel.z)) continue;
        const scr = M.projectWorldToScreen(vp, rel.x, rel.y + 3.3, rel.z, W, H);
        if (!scr || scr.x < -50 || scr.x > W + 50 || scr.y < -50 || scr.y > H + 50) continue;
        const col = rel.owner === 0 ? playerColor : (rel.owner > 0 ? '#ef4444' : '#cbd5e1');
        ctx.fillStyle = 'rgba(10, 15, 28, 0.82)';
        ctx.fillRect(scr.x - 46, scr.y - 11, 92, 18);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.strokeRect(scr.x - 46, scr.y - 11, 92, 18);
        ctx.fillStyle = col;
        const tag = rel.owner === 0 ? 'RELAY [ALLY]' : (rel.owner > 0 ? 'RELAY [ENEMY]' : `RELAY ${Math.round(rel.progress * 100)}%`);
        ctx.fillText(tag, scr.x, scr.y + 2);
      }

      // Creep Camp Labels
      for (const camp of game.creepCamps) {
        if (camp.cleared || !game.isExplored(camp.x, camp.z)) continue;
        const scr = M.projectWorldToScreen(vp, camp.x, camp.y + 2.4, camp.z, W, H);
        if (!scr) continue;
        ctx.fillStyle = 'rgba(28, 20, 10, 0.8)';
        ctx.fillRect(scr.x - 48, scr.y - 9, 96, 15);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '600 10px Inter, system-ui, sans-serif';
        ctx.fillText('⚔ CREEP CAMP', scr.x, scr.y + 2);
      }

      // Buildings HUD
      for (const b of game.buildings) {
        if (b.dead) continue;
        if (b.team !== 0 && !game.isExplored(b.x, b.z)) continue;
        const scrFoot = M.projectWorldToScreen(vp, b.x, b.y + 0.1, b.z, W, H);
        const scrTop = M.projectWorldToScreen(vp, b.x, b.y + 2.8, b.z, W, H);
        if (!scrFoot || !scrTop || scrFoot.x < -80 || scrFoot.x > W + 80) continue;

        b.screenX = scrFoot.x;
        b.screenY = (scrFoot.y + scrTop.y) * 0.5;

        const isSel = b.selected;
        if (isSel) {
          ctx.strokeStyle = b.team === 0 ? playerColor : '#ef4444';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(scrFoot.x, scrFoot.y, 34, 19, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        const damaged = b.hp < b.maxHp || (b.maxShield > 0 && b.shield < b.maxShield);
        if (isSel || damaged || b.isConstructing || b.queue.length > 0 || (b.garrison && b.garrison.length > 0)) {
          const bw = 54;
          const bx = scrTop.x - bw * 0.5;
          const by = scrTop.y - 10;

          if (b.maxShield > 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(bx, by - 4, bw, 3.5);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(bx, by - 4, bw * M.clamp(b.shield / b.maxShield, 0, 1), 3.5);
          }

          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(bx, by, bw, 5);
          ctx.fillStyle = b.team === 0 ? '#22c55e' : '#ef4444';
          ctx.fillRect(bx, by, bw * M.clamp(b.hp / b.maxHp, 0, 1), 5);

          if (b.isSalvaging) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(bx, by + 6, bw * M.clamp(b.salvageProgress, 0, 1), 3.5);
          } else if (b.isConstructing) {
            ctx.fillStyle = playerColor;
            ctx.fillRect(bx, by + 6, bw * M.clamp(b.buildProgress, 0, 1), 3.5);
          } else if (b.queue.length > 0) {
            const q = b.queue[0];
            ctx.fillStyle = '#eab308';
            ctx.fillRect(bx, by + 6, bw * M.clamp(q.progress / q.totalTime, 0, 1), 3.5);
          }

          if (b.isModularDefense && !b.isConstructing) {
            const mode = b.getGarrisonMode();
            for (let s = 0; s < b.garrisonCap; s++) {
              ctx.fillStyle = s < b.garrison.length ? playerColor : 'rgba(255,255,255,0.22)';
              ctx.fillRect(bx + s * 11, by - 11, 8, 5);
            }
            if (mode !== 'empty') {
              ctx.font = '700 9px Inter, system-ui, sans-serif';
              ctx.fillStyle = '#fde047';
              ctx.fillText(mode.toUpperCase(), scrTop.x + 12, by - 7);
            }
          }
        }
      }

      // Units HUD
      for (const u of game.units) {
        if (u.dead || u.garrisonedIn) continue;
        if (u.team !== 0 && !game.isVisible(u.x, u.z)) continue;

        const fy = u.isFlying ? u.flyHeight : (u.hoverHeight || 0);
        const scrFoot = M.projectWorldToScreen(vp, u.x, u.y + fy + 0.05, u.z, W, H);
        const scrTop = M.projectWorldToScreen(vp, u.x, u.y + fy + (u.role === 'mech' ? 2.6 : 1.75), u.z, W, H);
        if (!scrFoot || !scrTop || scrFoot.x < -60 || scrFoot.x > W + 60) continue;

        u.screenX = scrFoot.x;
        u.screenY = (scrFoot.y + scrTop.y) * 0.5;

        if (u.selected) {
          ctx.strokeStyle = u.team === 0 ? playerColor : '#ef4444';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          const rx = u.role === 'mech' ? 21 : 15;
          ctx.ellipse(scrFoot.x, scrFoot.y, rx, rx * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();

          if (u.isCaster && u.keepDistance && u.team === 0) {
            ctx.fillStyle = '#22d3ee';
            ctx.font = '700 9px Inter, system-ui, sans-serif';
            ctx.fillText('⇄ SAFE', scrTop.x, scrTop.y - 14);
          }
        }

        const damaged = u.hp < u.maxHp || (u.maxShield > 0 && u.shield < u.maxShield);
        if (u.selected || damaged) {
          const bw = u.role === 'mech' ? 38 : 28;
          const bx = scrTop.x - bw * 0.5;
          const by = scrTop.y - 6;

          if (u.maxShield > 0) {
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(bx, by - 3.5, bw, 3);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(bx, by - 3.5, bw * M.clamp(u.shield / u.maxShield, 0, 1), 3);
          }

          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = u.team === 0 ? '#22c55e' : (u.team === 3 ? '#f59e0b' : '#ef4444');
          ctx.fillRect(bx, by, bw * M.clamp(u.hp / u.maxHp, 0, 1), 4);

          if (u.maxEnergy > 0 && u.selected) {
            ctx.fillStyle = '#c084fc';
            ctx.fillRect(bx, by + 4.5, bw * M.clamp(u.energy / u.maxEnergy, 0, 1), 2.5);
          }
        }

        if (u.upgradeRef && game.hasUpgrade(u.team, u.upgradeRef)) {
          ctx.fillStyle = '#facc15';
          ctx.font = '700 10px Inter, system-ui, sans-serif';
          ctx.fillText('★', scrTop.x + 17, scrTop.y - 2);
        }
      }

      // Floating Callout Texts
      for (const ft of game.floatingTexts) {
        const scr = M.projectWorldToScreen(vp, ft.x, ft.y, ft.z, W, H);
        if (!scr) continue;
        const alpha = M.clamp(1.0 - ft.age / ft.life, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px Inter, system-ui, sans-serif';
        ctx.fillStyle = ft.color || '#ffffff';
        ctx.fillText(ft.text, scr.x, scr.y - ft.age * 22);
      }
      ctx.globalAlpha = 1.0;

      // Drag Selection Marquee
      if (uiState.dragBox) {
        const b = uiState.dragBox;
        const x = Math.min(b.x1, b.x2);
        const y = Math.min(b.y1, b.y2);
        const w = Math.abs(b.x2 - b.x1);
        const h = Math.abs(b.y2 - b.y1);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = playerColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, h);
      }

      ctx.restore();
    }
  }

  return { Renderer3D };
})();
