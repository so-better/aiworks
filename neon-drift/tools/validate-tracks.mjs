/* Validate every real track layout: no self-intersection, sane length & min radius. */
import * as THREE from '../vendor/three.module.js';
import { TRACK_LAYOUTS } from '../src/track.js';

const N = 900;
let failed = false;

for (const layout of TRACK_LAYOUTS) {
  const curve = new THREE.CatmullRomCurve3(
    layout.points.map(p => new THREE.Vector3(p[0], p[1], p[2])), true, 'centripetal', 0.5
  );
  const P = curve.getSpacedPoints(N);
  let length = 0;
  for (let i = 0; i < N; i++) length += P[i].distanceTo(P[(i + 1) % N]);
  const step = length / N;

  // self-intersection: samples separated along the loop but close in space
  let minD = Infinity, minPair = null;
  for (let i = 0; i < N; i += 2) {
    for (let j = i + 2; j < N; j += 2) {
      let sep = Math.abs(i - j);
      sep = Math.min(sep, N - sep) * step;
      if (sep < 55) continue;
      const d = P[i].distanceTo(P[j]);
      if (d < minD) { minD = d; minPair = [i, j]; }
    }
  }

  // tightest corner radius
  let minR = Infinity, minRi = -1;
  for (let i = 0; i < N; i++) {
    const a = P[(i - 5 + N) % N], b = P[i], c = P[(i + 5) % N];
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a);
    const area = Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) / 2;
    if (area > 1e-5) {
      const r = (ab * bc * ca) / (4 * area);
      if (r < minR) { minR = r; minRi = i; }
    }
  }

  const minY = Math.min(...P.map(p => p.y));
  const maxY = Math.max(...P.map(p => p.y));
  const crossing = minD < 24;
  const tight = minR < 16;
  if (crossing || tight) failed = true;
  console.log(layout.id.padEnd(9), 'len=' + length.toFixed(0).padStart(5),
    'minGap=' + minD.toFixed(1).padStart(6), 'minR=' + minR.toFixed(1).padStart(6),
    'y=' + minY.toFixed(0) + '..' + maxY.toFixed(0),
    crossing ? '  <-- CROSSING' : '', tight ? '  <-- TOO TIGHT' : '');
  if (crossing) {
    const [i, j] = minPair;
    console.log('   closest pair idx', i, j, 'at', `x=${P[i].x.toFixed(0)} z=${P[i].z.toFixed(0)}`);
  }
  if (minR < 26) {
    const p = P[minRi];
    console.log('   tightest at', `x=${p.x.toFixed(0)} z=${p.z.toFixed(0)}`, 'idx', minRi);
  }
}

process.exit(failed ? 1 : 0);
