/**
 * Surface nets polygoniser for a signed distance field (negative inside).
 *
 * One vertex per grid cell that the surface crosses (mean of its edge crossings), one quad per
 * crossed grid edge, split along the shorter diagonal. Vertices are then pulled onto the
 * isosurface with a few Newton steps and get their normals from the field gradient. Faces wind
 * counter-clockwise seen from outside, and the mesh is closed as long as the bounds enclose the
 * surface.
 */

/** The 12 cube edges as corner pairs; corner c has offset bits dx | dy << 1 | dz << 2. */
const EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

/**
 * @param {{ distance(x,y,z): number, gradient(x,y,z,out,e): number }} sdf
 * @param {{ min: number[], max: number[] }} bounds
 * @param {number} h grid spacing
 * @param {{ newtonSteps?: number }} [options]
 * @returns {{ positions: Float32Array, normals: Float32Array, indices: Uint32Array, grid: number[] }}
 */
export function polygonise(sdf, bounds, h, { newtonSteps = 3 } = {}) {
  const [ox, oy, oz] = bounds.min;
  const nx = Math.ceil((bounds.max[0] - ox) / h) + 1;
  const ny = Math.ceil((bounds.max[1] - oy) / h) + 1;
  const nz = Math.ceil((bounds.max[2] - oz) / h) + 1;
  const sx = 1;
  const sy = nx;
  const sz = nx * ny;

  const field = new Float32Array(nx * ny * nz);
  let n = 0;
  for (let k = 0; k < nz; k++) {
    const z = oz + k * h;
    for (let j = 0; j < ny; j++) {
      const y = oy + j * h;
      for (let i = 0; i < nx; i++) field[n++] = sdf.distance(ox + i * h, y, z);
    }
  }

  // Vertices: one per crossed cell.
  const cx = nx - 1;
  const cy = ny - 1;
  const cellVertex = new Int32Array(cx * cy * (nz - 1)).fill(-1);
  const pos = [];
  const corner = new Float64Array(8);
  const cornerOffset = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < cy; j++) {
      for (let i = 0; i < cx; i++) {
        const base = i + j * sy + k * sz;
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const v = field[base + cornerOffset[c]];
          corner[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let ax = 0;
        let ay = 0;
        let az = 0;
        let count = 0;
        for (let e = 0; e < 12; e++) {
          const [a, b] = EDGES[e];
          const va = corner[a];
          const vb = corner[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          ax += (a & 1) + ((b & 1) - (a & 1)) * t;
          ay += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          az += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          count++;
        }
        cellVertex[i + j * cx + k * cx * cy] = pos.length / 3;
        pos.push(ox + (i + ax / count) * h, oy + (j + ay / count) * h, oz + (k + az / count) * h);
      }
    }
  }

  // Faces: one quad per crossed grid edge, from the four cells around it.
  const idx = [];
  const P = pos;
  const d2 = (a, b) => {
    const dx = P[a * 3] - P[b * 3];
    const dy = P[a * 3 + 1] - P[b * 3 + 1];
    const dz = P[a * 3 + 2] - P[b * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };
  const quad = (a, b, c, d, flip) => {
    if (flip) {
      const t = b;
      b = d;
      d = t;
    }
    if (d2(a, c) <= d2(b, d)) idx.push(a, b, c, a, c, d);
    else idx.push(a, b, d, b, c, d);
  };
  const cell = (i, j, k) => cellVertex[i + j * cx + k * cx * cy];
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const s = i + j * sy + k * sz;
        const inside = field[s] < 0;
        // +x edge: cells (i, j-1..j, k-1..k), ordered counter-clockwise about +x.
        if (inside !== field[s + sx] < 0) {
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !inside);
        }
        if (inside !== field[s + sy] < 0) {
          quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !inside);
        }
        if (inside !== field[s + sz] < 0) {
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !inside);
        }
      }
    }
  }

  // Pull vertices onto the surface and take normals from the gradient.
  const count = pos.length / 3;
  const positions = new Float32Array(pos);
  const normals = new Float32Array(count * 3);
  const g = new Float64Array(3);
  const e = Math.min(0.05, h * 0.05);
  const maxStep = h * 0.5;
  for (let v = 0; v < count; v++) {
    let x = positions[v * 3];
    let y = positions[v * 3 + 1];
    let z = positions[v * 3 + 2];
    const x0 = x;
    const y0 = y;
    const z0 = z;
    for (let it = 0; it < newtonSteps; it++) {
      const d = sdf.gradient(x, y, z, g, e);
      const gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (Math.abs(d) < 1e-4 || gg < 1e-8) break;
      let s = d / gg;
      const len = Math.abs(s) * Math.sqrt(gg);
      if (len > maxStep) s *= maxStep / len;
      x -= g[0] * s;
      y -= g[1] * s;
      z -= g[2] * s;
    }
    // Keep the vertex near its cell so sharp creases cannot fold the net.
    const dx = x - x0;
    const dy = y - y0;
    const dz = z - z0;
    const moved = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (moved > h) {
      const f = h / moved;
      x = x0 + dx * f;
      y = y0 + dy * f;
      z = z0 + dz * f;
    }
    positions[v * 3] = x;
    positions[v * 3 + 1] = y;
    positions[v * 3 + 2] = z;
    sdf.gradient(x, y, z, g, e);
    const gl = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
    normals[v * 3] = g[0] / gl;
    normals[v * 3 + 1] = g[1] / gl;
    normals[v * 3 + 2] = g[2] / gl;
  }

  return { positions, normals, indices: new Uint32Array(idx), grid: [nx, ny, nz] };
}
