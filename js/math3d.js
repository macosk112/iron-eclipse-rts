// ============================================================================
// IRON ECLIPSE — 3D Matrix, Camera Orbit & Raycasting Utilities
// ============================================================================

window.RTS_MATH = (() => {
  function createMat4() {
    const m = new Float32Array(16);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return m;
  }

  function perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  }

  function lookAt(out, eye, center, up) {
    let zx = eye[0] - center[0];
    let zy = eye[1] - center[1];
    let zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  function multiply(out, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
    out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
    out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
    out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

    b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
    out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    return out;
  }

  function invert(out, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1.0 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function transformVec4(out, m, x, y, z, w) {
    out[0] = m[0] * x + m[4] * y + m[8] * z + m[12] * w;
    out[1] = m[1] * x + m[5] * y + m[9] * z + m[13] * w;
    out[2] = m[2] * x + m[6] * y + m[10] * z + m[14] * w;
    out[3] = m[3] * x + m[7] * y + m[11] * z + m[15] * w;
    return out;
  }

  const tmp4 = new Float32Array(4);
  const tmp4b = new Float32Array(4);

  function projectWorldToScreen(viewProj, wx, wy, wz, viewportW, viewportH) {
    transformVec4(tmp4, viewProj, wx, wy, wz, 1.0);
    if (tmp4[3] <= 0.05) return null;
    const invW = 1.0 / tmp4[3];
    const ndcX = tmp4[0] * invW;
    const ndcY = tmp4[1] * invW;
    const ndcZ = tmp4[2] * invW;
    return {
      x: (ndcX * 0.5 + 0.5) * viewportW,
      y: (0.5 - ndcY * 0.5) * viewportH,
      z: ndcZ,
      w: tmp4[3]
    };
  }

  function getScreenRay(invViewProj, sx, sy, viewportW, viewportH) {
    const ndcX = (sx / viewportW) * 2.0 - 1.0;
    const ndcY = 1.0 - (sy / viewportH) * 2.0;

    transformVec4(tmp4, invViewProj, ndcX, ndcY, -1.0, 1.0);
    const invW1 = 1.0 / (tmp4[3] || 1e-6);
    const ox = tmp4[0] * invW1;
    const oy = tmp4[1] * invW1;
    const oz = tmp4[2] * invW1;

    transformVec4(tmp4b, invViewProj, ndcX, ndcY, 1.0, 1.0);
    const invW2 = 1.0 / (tmp4b[3] || 1e-6);
    let dx = tmp4b[0] * invW2 - ox;
    let dy = tmp4b[1] * invW2 - oy;
    let dz = tmp4b[2] * invW2 - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    return { ox, oy, oz, dx: dx / len, dy: dy / len, dz: dz / len };
  }

  // Raycast against terrain height function getHeight(x, z)
  function raycastTerrain(invViewProj, sx, sy, viewportW, viewportH, getHeightFn, mapSize) {
    const ray = getScreenRay(invViewProj, sx, sy, viewportW, viewportH);
    if (ray.dy >= -0.01) {
      return { x: mapSize * 0.5, y: 0, z: mapSize * 0.5 };
    }
    // Step from max terrain height (~5.0) down to y=0 along ray for accurate cliff picking
    const maxH = 5.5;
    let tStart = Math.max(0, (maxH - ray.oy) / ray.dy);
    const tEnd = Math.max(tStart + 1, (-1.0 - ray.oy) / ray.dy);
    const steps = 26;
    const dt = (tEnd - tStart) / steps;
    let prevT = tStart;
    for (let i = 1; i <= steps; i++) {
      const t = tStart + dt * i;
      const px = ray.ox + ray.dx * t;
      const py = ray.oy + ray.dy * t;
      const pz = ray.oz + ray.dz * t;
      const th = getHeightFn(px, pz);
      if (py <= th) {
        // Binary refine
        let lo = prevT, hi = t;
        for (let b = 0; b < 5; b++) {
          const mid = (lo + hi) * 0.5;
          const mx = ray.ox + ray.dx * mid;
          const my = ray.oy + ray.dy * mid;
          const mz = ray.oz + ray.dz * mid;
          if (my <= getHeightFn(mx, mz)) hi = mid;
          else lo = mid;
        }
        const fx = Math.max(1, Math.min(mapSize - 1, ray.ox + ray.dx * hi));
        const fz = Math.max(1, Math.min(mapSize - 1, ray.oz + ray.dz * hi));
        return { x: fx, y: getHeightFn(fx, fz), z: fz };
      }
      prevT = t;
    }
    const t0 = -ray.oy / ray.dy;
    const fx = Math.max(1, Math.min(mapSize - 1, ray.ox + ray.dx * t0));
    const fz = Math.max(1, Math.min(mapSize - 1, ray.oz + ray.dz * t0));
    return { x: fx, y: getHeightFn(fx, fz), z: fz };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function angleDiff(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  return {
    createMat4,
    perspective,
    lookAt,
    multiply,
    invert,
    projectWorldToScreen,
    getScreenRay,
    raycastTerrain,
    clamp,
    lerp,
    angleDiff
  };
})();
