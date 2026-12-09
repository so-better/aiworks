import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { toCreasedNormals } from '../vendor/utils/BufferGeometryUtils.js';

/* ============================================================
   Real supercar model (Ferrari 458, three.js example asset)
   loaded from an embedded base64 GLB — no network, no server.
   ============================================================ */

let templatePromise = null;

function base64ToBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function parseGLB(buffer) {
  const loader = new GLTFLoader();
  return new Promise((res, rej) => loader.parse(buffer, '', res, rej));
}

export function loadCarTemplate() {
  if (templatePromise) return templatePromise;
  templatePromise = (async () => {
    const b64 = window.__CAR_GLB;
    let gltf;
    if (b64) {
      gltf = await parseGLB(base64ToBuffer(b64));
    } else {
      // dev fallback (http server)
      gltf = await new Promise((res, rej) => new GLTFLoader().load('./vendor/models/ferrari_lite.glb', res, undefined, rej));
    }
    const root = gltf.scene;

    // the model ships without normals (simplified): rebuild creased normals
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.attributes.normal) {
        try {
          o.geometry = toCreasedNormals(o.geometry, Math.PI / 4.2);
        } catch (e) {
          o.geometry.computeVertexNormals();
        }
      }
      o.castShadow = true;
      o.receiveShadow = false;
      o.material.side = THREE.FrontSide;
    });

    // normalize: 4.5 m long, origin at ground centre
    root.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = 4.5 / size.z;
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -box.min.y, -center.z);
    root.updateMatrixWorld(true);

    return root;
  })();
  return templatePromise;
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,.95)');
  grd.addColorStop(0.4, 'rgba(120,220,255,.42)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
let glowTex = null;

function numberTexture(num) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(244,248,255,.92)';
  g.fillRect(8, 8, 112, 112);
  g.fillStyle = '#0a0e15';
  g.font = '800 82px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(num), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Procedural aero kit: turns one 458 shell into distinct machines
   (GT wing / ducktail / splitter / canards / skirts / scoop / vents /
   diffuser / quad exhaust / wide body / ride height / door number). */
function buildKit(body, car, wheels, spec) {
  const kit = spec.kit;
  if (!kit) return;
  const color = spec.color ?? 0xffffff;
  const carbon = new THREE.MeshPhysicalMaterial({
    color: 0x12161c, metalness: 0.42, roughness: 0.44,
    clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 1.15,
  });
  const paint = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.55, roughness: 0.16,
    clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.5,
  });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xb9c4d2, metalness: 1, roughness: 0.18 });

  car.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(car).getSize(new THREE.Vector3());
  const hw = size.x / 2;
  const L = size.z;
  const rear = L / 2 - 0.2;
  const front = -L / 2 + 0.18;

  const add = (geo, mat, pos, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    body.add(m);
    return m;
  };

  // ---- rear wing ----
  if (kit.wing === 'gt') {
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.055, 0.3, 0.16), carbon, [s * hw * 0.56, 0.97, rear - 0.36]);
      add(new THREE.BoxGeometry(0.025, 0.2, 0.6), carbon, [s * (hw - 0.02), 1.16, rear - 0.34]);
    }
    add(new THREE.BoxGeometry(hw * 1.94, 0.05, 0.62), carbon, [0, 1.18, rear - 0.34], [-0.16, 0, 0]);
  } else if (kit.wing === 'duck') {
    add(new THREE.BoxGeometry(hw * 1.72, 0.05, 0.36), paint, [0, 0.88, rear - 0.44], [0.24, 0, 0]);
  }

  // ---- front splitter + canards ----
  if (kit.splitter) {
    add(new THREE.BoxGeometry(hw * 1.96, 0.035, 0.52), carbon, [0, 0.12, front + 0.1]);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.3, 0.022, 0.17), carbon, [s * (hw - 0.03), 0.34, front + 0.28], [0, 0, s * 0.26]);
    }
  }

  // ---- side skirts ----
  if (kit.skirts) {
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.07, 1.9), carbon, [s * (hw - 0.012), 0.15, 0.05]);
  }

  // ---- roof scoop ----
  if (kit.scoop) {
    add(new THREE.BoxGeometry(0.42, 0.13, 0.46), paint, [0, 1.2, 0.3]);
    add(new THREE.BoxGeometry(0.5, 0.035, 0.14), carbon, [0, 1.255, 0.06]);
  }

  // ---- hood vents ----
  if (kit.vents) {
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.32, 0.022, 0.2), carbon, [s * 0.42, 0.83, front + 0.82]);
  }

  // ---- rear diffuser ----
  if (kit.diffuser) add(new THREE.BoxGeometry(hw * 1.5, 0.055, 0.32), carbon, [0, 0.16, rear - 0.1], [0.3, 0, 0]);

  // ---- quad exhaust ----
  if (kit.exhaust === 'quad') {
    for (const s of [-1, 1]) {
      for (const o of [0.0, 0.16]) {
        add(new THREE.CylinderGeometry(0.052, 0.048, 0.17, 12, 1, true), chrome,
          [s * (0.28 + o), 0.4, rear + 0.07], [Math.PI / 2, 0, 0]);
      }
    }
  }

  // ---- door numbers ----
  if (spec.number) {
    const mat = new THREE.MeshBasicMaterial({ map: numberTexture(spec.number), transparent: true, toneMapped: false });
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), mat);
      p.position.set(s * (hw + 0.004), 0.55, 0.12);
      p.rotation.y = s * Math.PI / 2;
      body.add(p);
    }
  }

  // ---- stance: wide body / ride height / wheel size ----
  if (kit.wide) {
    body.scale.x = kit.wide;
    for (const w of wheels) w.group.position.x *= kit.wide;
  }
  if (kit.ride) body.position.y += kit.ride;
  if (kit.wheel) {
    for (const w of wheels) {
      w.group.scale.multiplyScalar(kit.wheel);
      w.group.position.y -= (kit.wheel - 1) * 0.32;
    }
  }
}

/* ============================================================
   COCKPIT — procedural interior used by the first-person camera.
   The 458 asset is an open-top shell, so a real "seat cam" would
   otherwise look into an empty hull: this dashboard + wheel gives
   the driver something to look at while keeping the cost tiny.
   Local space: nose at -z, driver on the left (x-), metres.
   ============================================================ */
/* ============================================================
   COCKPIT — procedural interior for the first-person camera.
   Built from swept surfaces instead of plain boxes: a curved
   dashboard that wraps around the driver, a real instrument
   binnacle with a live canvas cluster, a 3-spoke wheel, doors,
   passenger seat, windscreen glass and an interior mirror.
   Local space: nose at -z, driver on the left (x-), metres.
   ============================================================ */

/* sweep a Z/Y profile across the cockpit width, pulling the ends back so the
   dashboard reads as a wrap-around rather than a flat plank */
function sweepProfile(profile, hw, bend = 0.12, drop = 0.02, segs = 28) {
  const pos = [], uv = [], idx = [];
  const np = profile.length;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = -hw + u * 2 * hw;
    const k = Math.pow(Math.abs(x) / hw, 2.2);
    const dz = bend * k;
    const dy = -drop * k;
    for (let p = 0; p < np; p++) {
      pos.push(x, profile[p][1] + dy, profile[p][0] + dz);
      uv.push(u, p / (np - 1));
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let p = 0; p < np - 1; p++) {
      const a = i * np + p, b = a + 1, c = (i + 1) * np + p, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* sweep an X/Y arch along Z — used for the roof lining */
function sweepArch(profile, z0, z1, drop = 0.02, segs = 14) {
  const pos = [], uv = [], idx = [];
  const np = profile.length;
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const z = z0 + (z1 - z0) * v;
    const dy = -drop * v;
    for (let p = 0; p < np; p++) {
      pos.push(profile[p][0], profile[p][1] + dy, z);
      uv.push(p / (np - 1), v);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let p = 0; p < np - 1; p++) {
      const a = i * np + p, b = a + 1, c = (i + 1) * np + p, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildCockpit(color = 0x18c3e0, accent = 0x9df4ff) {
  const g = new THREE.Group();
  g.name = 'cockpit';

  /* ---- procedural surface detail: leather grain + soft plastic ---- */
  const grainCanvas = (size, count, alpha) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#7d7d7d';
    g2.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const r = 0.7 + Math.random() * 1.1;
      g2.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,' + alpha + ')' : 'rgba(0,0,0,' + alpha + ')';
      g2.beginPath();
      g2.arc(x, y, r, 0, Math.PI * 2);
      g2.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const leatherGrain = grainCanvas(128, 2600, 0.16);
  leatherGrain.repeat.set(7, 7);
  const plasticGrain = grainCanvas(96, 900, 0.1);
  plasticGrain.repeat.set(10, 10);

  /* ---- materials ---- */
  const leather = new THREE.MeshStandardMaterial({
    color: 0x1a222c, roughness: 0.68, metalness: 0.1, envMapIntensity: 0.75,
    bumpMap: leatherGrain, bumpScale: 0.003,
  });
  const stitched = new THREE.MeshStandardMaterial({
    color: 0x1b222c, roughness: 0.62, metalness: 0.12, envMapIntensity: 0.4,
  });
  const softTrim = new THREE.MeshStandardMaterial({
    color: 0x151b24, roughness: 0.44, metalness: 0.34, envMapIntensity: 0.55,
    bumpMap: plasticGrain, bumpScale: 0.002,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x05070a, roughness: 0.95, metalness: 0, envMapIntensity: 0.08,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x2a323d, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.7,
  });
  const bodyPaint = new THREE.MeshStandardMaterial({
    color, metalness: 0.5, roughness: 0.3,
    emissive: new THREE.Color(color).multiplyScalar(0.02), envMapIntensity: 0.5,
  });
  const glow = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
  const glowDim = new THREE.MeshBasicMaterial({
    color: accent, toneMapped: false, transparent: true, opacity: 0.4,
  });

  const add = (geo, mat, pos, rot, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    (parent || g).add(m);
    return m;
  };

  const DX = -0.16; // cockpit centre is offset towards the driver's side

  /* ---- wrap-around dashboard ---- */
  const dashProfile = [
    [-1.06, 0.58], [-1.03, 0.7], [-0.95, 0.775], [-0.8, 0.805],
    [-0.62, 0.8], [-0.5, 0.755], [-0.44, 0.665], [-0.43, 0.56],
  ];
  add(sweepProfile(dashProfile, 0.86, 0.1, 0.015), leather, [DX, 0, 0]);
  // stitched seam + ambient light strip along the top edge
  add(sweepProfile([[-0.92, 0.805], [-0.62, 0.83]], 0.84, 0.1, 0.015), new THREE.MeshBasicMaterial({
    color: accent, toneMapped: false, transparent: true, opacity: 0.75,
  }), [DX, 0.012, 0]);
  add(sweepProfile([[-0.97, 0.79], [-0.9, 0.81]], 0.84, 0.1, 0.015), stitched, [DX, 0.008, 0]);
  add(sweepProfile([[-1.05, 0.6], [-1.02, 0.705]], 0.85, 0.1, 0.015), softTrim, [DX, 0, 0]);

  // centre stack: two air vents, a small nav screen and switch row
  add(new THREE.BoxGeometry(0.34, 0.2, 0.14), softTrim, [DX + 0.14, 0.63, -0.5], [-0.16, 0, 0]);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), metal,
      [DX + 0.14 + s * 0.075, 0.665, -0.44], [Math.PI / 2 + 0.12, 0, 0]);
  }
  const navScreen = add(new THREE.PlaneGeometry(0.19, 0.11), new THREE.MeshBasicMaterial({
    color: 0x0d3a4c, toneMapped: false, transparent: true, opacity: 0.85,
  }), [DX + 0.14, 0.615, -0.432], [-0.16, 0, 0]);
  for (let i = 0; i < 4; i++) {
    add(new THREE.BoxGeometry(0.036, 0.012, 0.008), i === 0 ? glow : metal,
      [DX + 0.05 + i * 0.045, 0.552, -0.43], [-0.16, 0, 0]);
  }

  // floor / footwell: keeps the lower corners from showing bare road
  add(new THREE.BoxGeometry(1.66, 0.02, 0.95), dark, [DX, 0.4, -0.2], [0.22, 0, 0]);
  // knee bolster + pedals, so the footwell has structure instead of blackness
  for (const [px, ph] of [[-0.52, 0.1], [-0.4, 0.14], [-0.3, 0.08]]) {
    add(new THREE.BoxGeometry(0.075, ph, 0.02), softTrim, [px, 0.42 + ph / 2, -0.24], [0.42, 0, 0]);
  }
  add(new THREE.BoxGeometry(0.52, 0.012, 0.34), dark, [-0.4, 0.395, -0.16], [0.16, 0, 0]);

  /* ---- instrument binnacle with a live canvas cluster ---- */
  const binnacleGeo = sweepProfile([
    [-0.72, 0.755], [-0.68, 0.815], [-0.56, 0.835], [-0.46, 0.82], [-0.42, 0.775],
  ], 0.25, 0.02, 0.005, 14);
  add(binnacleGeo, softTrim, [DX - 0.18, 0, 0]);

  const cluster = document.createElement('canvas');
  cluster.width = 320; cluster.height = 128;
  const cctx = cluster.getContext('2d');
  const clusterTex = new THREE.CanvasTexture(cluster);
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  clusterTex.anisotropy = 2;
  const clusterMat = new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false });
  add(new THREE.PlaneGeometry(0.3, 0.12), clusterMat, [DX - 0.18, 0.85, -0.49], [-0.34, 0, 0]);
  // hood over the cluster so it reads as a recessed binnacle
  add(new THREE.BoxGeometry(0.34, 0.012, 0.1), softTrim, [DX - 0.18, 0.884, -0.515], [-0.5, 0, 0]);

  /* ---- steering wheel: rim, 3 spokes, hub, top marker ---- */
  const wheel = new THREE.Group();
  wheel.name = 'cockpitWheel';
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.019, 12, 42), leather));
  // fatter 3 and 9 o'clock grips
  for (const base of [0, Math.PI]) {
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.027, 10, 12, Math.PI * 0.26), leather);
    grip.rotation.z = base - Math.PI * 0.13;
    wheel.add(grip);
  }
  for (const a of [Math.PI, 0.42, Math.PI - 0.42]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.026, 0.014), metal);
    spoke.position.set(Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.034, 18), softTrim);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), metal);
  badge.position.z = 0.018;
  wheel.add(badge);
  const topMark = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.034, 0.006), glow);
  topMark.position.set(0, 0.124, 0.014);
  wheel.add(topMark);
  // steering column shroud + shift paddles behind the rim
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.22, 12), dark);
  column.rotation.x = Math.PI / 2;
  column.position.z = -0.16;
  wheel.add(column);
  for (const s of [-1, 1]) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.012), metal);
    paddle.position.set(s * 0.11, -0.01, -0.09);
    paddle.rotation.z = s * 0.12;
    wheel.add(paddle);
  }
  wheel.position.set(-0.34, 0.615, -0.42);
  wheel.rotation.x = -0.58;
  g.add(wheel);

  /* ---- doors: top rail, armrest, handle ---- */
  for (const s of [-1, 1]) {
    const dx = DX + s * 0.8;
    add(new THREE.BoxGeometry(0.05, 0.05, 1.2), softTrim, [dx, 0.86, -0.14], [-0.03, s * 0.04, 0]);
    // door card: taller and longer so the lower corner reads as a door, not a bar
    add(new THREE.BoxGeometry(0.04, 0.46, 1.05), leather, [dx, 0.6, -0.02]);
    add(new THREE.BoxGeometry(0.035, 0.05, 0.34), softTrim, [dx - s * 0.05, 0.72, 0.26]);
    add(new THREE.BoxGeometry(0.02, 0.03, 0.07), metal, [dx - s * 0.05, 0.745, 0.08]);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 14), dark, [dx - s * 0.06, 0.58, -0.16], [0, 0, Math.PI / 2]);
  }

  /* ---- passenger seat (the driver's own seat is behind the camera) ---- */
  const seat = new THREE.Group();
  seat.position.set(DX + 0.42, 0, 0.62);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.11), leather);
  back.position.set(0, 0.86, 0.06);
  back.rotation.x = 0.16;
  seat.add(back);
  for (const s of [-1, 1]) {
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.15), softTrim);
    bolster.position.set(s * 0.21, 0.85, 0.04);
    bolster.rotation.x = 0.16;
    seat.add(bolster);
  }
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.1), leather);
  headrest.position.set(0, 1.22, 0.12);
  seat.add(headrest);
  for (const s of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), metal);
    rod.position.set(s * 0.07, 1.15, 0.11);
    seat.add(rod);
  }
  g.add(seat);

  /* ---- roof lining: this cockpit has a hard top (the exterior shell stays
     open, but from the driver's seat you are enclosed) ---- */
  const headliner = new THREE.MeshStandardMaterial({
    color: 0x2f3a4c, roughness: 0.94, metalness: 0.03, envMapIntensity: 0.16,
    emissive: 0x141c28, emissiveIntensity: 1,
    side: THREE.DoubleSide, bumpMap: leatherGrain, bumpScale: 0.003,
  });
  add(sweepArch([
    [-0.85, 1.115], [-0.64, 1.17], [0, 1.205], [0.64, 1.17], [0.85, 1.115],
  ], -0.94, 0.98, 0.015, 16), headliner, [DX, 0, 0]);
  // centre ambient strip along the headliner (just below the lining surface)
  add(sweepArch([
    [-0.045, 1.196], [0, 1.202], [0.045, 1.196],
  ], -0.88, 0.9, 0.015, 10), new THREE.MeshBasicMaterial({
    color: accent, toneMapped: false, transparent: true, opacity: 0.55,
  }), [DX, 0, 0]);
  // arched header rail: matches the headliner curve exactly so no sky leaks
  // through the seam above the windscreen
  add(sweepArch([
    [-0.87, 1.09], [-0.62, 1.155], [0, 1.196], [0.62, 1.155], [0.87, 1.09],
  ], -0.985, -0.925, 0.004, 8), softTrim, [DX, 0, 0]);

  /* ---- windscreen frame: header rail + sills ----
     No procedural A pillars: the body's inner shell already supplies them,
     doubling them up produced two parallel pillars. */
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.06, 0.05, 0.95), softTrim, [DX + s * 0.83, 0.87, -0.1], [-0.05, s * 0.04, 0]);
  }
  add(new THREE.BoxGeometry(1.7, 0.05, 0.07), softTrim, [DX, 1.13, -1.06]);
  // sun visor, folded up
  add(new THREE.BoxGeometry(0.4, 0.018, 0.13), softTrim, [DX - 0.36, 1.09, -0.9], [-0.1, 0, 0]);

  /* ---- side window frames: the rails that make left/right glass read as
     openings instead of empty air ---- */
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 1.45), softTrim);
    rail.position.set(DX + s * 0.845, 1.1, 0.16);
    rail.rotation.set(0.03, s * 0.035, 0);
    g.add(rail);
    // B pillar / roll hoop upright at the rear of the opening
    add(new THREE.BoxGeometry(0.075, 0.34, 0.08), softTrim, [DX + s * 0.79, 0.94, 0.78], [0.06, 0, 0]);
  }

  /* ---- rear bulkhead + roll hoops (this is an open-top car) ---- */
  add(new THREE.BoxGeometry(1.62, 0.3, 0.09), leather, [DX, 0.78, 0.94]);
  for (const s of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 18, Math.PI), softTrim);
    hoop.position.set(DX + s * 0.36, 1.0, 0.92);
    hoop.rotation.set(0, 0, 0);
    g.add(hoop);
  }
  // parcel shelf behind the seats
  add(new THREE.BoxGeometry(1.5, 0.04, 0.5), leather, [DX, 0.92, 1.12], [-0.06, 0, 0]);

  /* ---- windscreen glass: physical film + neon streak reflection ---- */
  const glassProfile = [[-1.1, 0.7], [-1.0, 0.95], [-0.94, 1.12]];
  const glass = add(sweepProfile(glassProfile, 0.8, 0.06, 0, 16), new THREE.MeshPhysicalMaterial({
    color: 0x93cbe8, metalness: 0.9, roughness: 0.08,
    transparent: true, opacity: 0.045, depthWrite: false,
    side: THREE.DoubleSide, envMapIntensity: 0.55, toneMapped: false,
  }), [DX, 0.02, -0.02]);
  glass.renderOrder = 3;

  // streaks: what actually sells "looking through a windscreen" at night
  const streakCanvas = document.createElement('canvas');
  streakCanvas.width = 256; streakCanvas.height = 128;
  {
    const sc = streakCanvas.getContext('2d');
    sc.fillStyle = 'rgba(0,0,0,0)';
    sc.fillRect(0, 0, 256, 128);
    for (const [x, w, a] of [[18, 20, 0.5], [104, 12, 0.3], [206, 26, 0.24]]) {
      const grd = sc.createLinearGradient(x, 0, x + w, 128);
      grd.addColorStop(0, 'rgba(150,210,255,0)');
      grd.addColorStop(0.45, 'rgba(175,228,255,' + a + ')');
      grd.addColorStop(1, 'rgba(150,210,255,0)');
      sc.fillStyle = grd;
      sc.save();
      sc.translate(x, 0);
      sc.rotate(0.34);
      sc.fillRect(-30, -60, w, 240);
      sc.restore();
    }
  }
  const streakTex = new THREE.CanvasTexture(streakCanvas);
  streakTex.colorSpace = THREE.SRGBColorSpace;
  const streaks = add(sweepProfile(glassProfile, 0.78, 0.06, 0, 16), new THREE.MeshBasicMaterial({
    map: streakTex, transparent: true, opacity: 0.07,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide,
  }), [DX, 0.021, -0.021]);
  streaks.renderOrder = 4;

  /* ---- interior mirror (texture supplied by the render loop) ---- */
  const mirror = new THREE.Group();
  const mirrorLocal = new THREE.Vector3(DX + 0.02, 1.06, -0.8);
  mirror.position.copy(mirrorLocal);
  mirror.rotation.x = -0.06;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.1, 0.035), softTrim);
  mirror.add(frame);
  const mirrorMat = new THREE.MeshBasicMaterial({ color: 0x121a22, toneMapped: false });
  const mirrorPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.245, 0.076), mirrorMat);
  mirrorPlane.position.z = 0.019;
  mirror.add(mirrorPlane);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.14, 8), softTrim);
  stem.position.set(0, 0.1, -0.01);
  stem.rotation.x = 0.3;
  mirror.add(stem);
  g.add(mirror);

  /* ---- cabin fill light + bonnet strip ---- */
  const cabinLight = new THREE.PointLight(0xffd9b0, 0.34, 1.7, 2);
  cabinLight.position.set(DX, 1.08, 0.45);
  g.add(cabinLight);

  // a hint of our own bonnet ahead of the windscreen
  add(sweepProfile([[-1.16, 0.64], [-1.6, 0.55], [-2.05, 0.44]], 0.8, -0.14, 0.06, 18), bodyPaint, [DX, 0, 0]);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });

  /* ---- live cluster painter ---- */
  function drawDial(cx, cy, r, frac, color, label, unit, max, redFrom) {
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    cctx.lineWidth = 5;
    cctx.strokeStyle = 'rgba(120,180,230,.18)';
    cctx.beginPath();
    cctx.arc(cx, cy, r, a0, a1);
    cctx.stroke();
    if (redFrom != null) {
      cctx.strokeStyle = 'rgba(255,70,90,.5)';
      cctx.beginPath();
      cctx.arc(cx, cy, r, a0 + (a1 - a0) * redFrom, a1);
      cctx.stroke();
    }
    const f = Math.max(0, Math.min(1, frac));
    cctx.strokeStyle = color;
    cctx.lineWidth = 5;
    cctx.beginPath();
    cctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * f);
    cctx.stroke();
    // needle
    const na = a0 + (a1 - a0) * f;
    cctx.strokeStyle = '#ffffff';
    cctx.lineWidth = 2;
    cctx.beginPath();
    cctx.moveTo(cx + Math.cos(na) * r * 0.3, cy + Math.sin(na) * r * 0.3);
    cctx.lineTo(cx + Math.cos(na) * r * 0.94, cy + Math.sin(na) * r * 0.94);
    cctx.stroke();
    cctx.fillStyle = color;
    cctx.beginPath();
    cctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    cctx.fill();
    cctx.fillStyle = 'rgba(190,220,245,.55)';
    cctx.font = '600 9px ui-monospace, Menlo, monospace';
    cctx.textAlign = 'center';
    cctx.fillText(label + ' / ' + max, cx, cy + r * 0.62);
    return { cx, cy, r };
  }

  const cockpit = {
    wheel,
    mirrorPlane,
    mirrorMat,
    mirrorLocal,
    cluster,
    clusterTex,
    cctx,
    lastKey: '',
    draw(data) {
      const speed = Math.max(0, Math.min(320, Math.round(data.kmh)));
      const rpm = Math.max(0, Math.min(1, data.rpm));
      const nitro = Math.max(0, Math.min(1, data.nitro));
      const key = speed + '|' + Math.round(rpm * 60) + '|' + Math.round(nitro * 50) + '|' + data.gear + (data.boost ? 'B' : '');
      if (key === cockpit.lastKey) return;
      cockpit.lastKey = key;

      cctx.clearRect(0, 0, 320, 128);
      // dark bezel
      const grd = cctx.createLinearGradient(0, 0, 0, 128);
      grd.addColorStop(0, '#04070c');
      grd.addColorStop(1, '#080e16');
      cctx.fillStyle = grd;
      cctx.fillRect(0, 0, 320, 128);

      drawDial(84, 66, 44, speed / 320, '#5fe4ff', 'KM/H', 320, null);
      drawDial(236, 66, 44, rpm, data.boost ? '#ff86ff' : '#ffb84a', 'RPM', 8, 0.82);

      // speed number under the left dial
      cctx.fillStyle = '#eaf7ff';
      cctx.font = '700 26px ui-monospace, Menlo, monospace';
      cctx.textAlign = 'center';
      cctx.fillText(String(speed), 84, 60);
      // gear in the middle
      cctx.fillStyle = '#5fe4ff';
      cctx.font = '700 22px ui-monospace, Menlo, monospace';
      cctx.fillText(data.gear, 160, 70);
      // nitro bar under everything
      cctx.fillStyle = 'rgba(120,180,230,.18)';
      cctx.fillRect(20, 116, 280, 5);
      cctx.fillStyle = nitro > 0.96 ? '#b9ff3c' : '#39d8ff';
      cctx.fillRect(20, 116, 280 * nitro, 5);
      clusterTex.needsUpdate = true;
    },
  };

  g.userData = cockpit;
  return g;
}

export function buildModelCar(template, { color = 0x18c3e0, accent = 0x9df4ff, ghost = false, kit = null, number = null, cockpit = false } = {}) {  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const car = template.clone(true);
  body.add(car);

  const matCache = new Map();
  let brakeMat = null;
  let innerShell = null;

  if (ghost) {
    const gm = new THREE.MeshBasicMaterial({
      color: 0x7fe9ff, transparent: true, opacity: 0.11, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    });
    car.traverse((o) => { if (o.isMesh) { o.material = gm; o.castShadow = false; } });
  }

  car.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !ghost;
    if (!o.material || ghost) return;
    let m = matCache.get(o.material);
    if (!m) {
      const n = o.material.name || '';
      if (/Body_Color|Ferrari_Yellow|DodgerBlue/i.test(n)) {
        m = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(color),
          metalness: 0.55, roughness: 0.16,
          clearcoat: 1, clearcoatRoughness: 0.1,
          emissive: new THREE.Color(color).multiplyScalar(0.03),
          envMapIntensity: 1.5,
        });
        m.name = n;
      } else {
        m = o.material.clone();
        if (/Taillight|lights_red/i.test(n)) {
          m.color = new THREE.Color(0x3a0008);
          m.emissive = new THREE.Color(0xff1a2e);
          m.emissiveIntensity = 0.9;
          m.toneMapped = false;
          brakeMat = m;
        } else if (/Projector_Glass|Turn_Signal_LED/i.test(n)) {
          m.color = new THREE.Color(0x0a1a24);
          m.emissive = new THREE.Color(0xcfeeff);
          m.emissiveIntensity = 0.9;
          m.toneMapped = false;
        } else if (/Glass_Gray/i.test(n)) {
          if (cockpit) {
            // player car seen from the inside: the windscreen has to be see-through
            m.color = new THREE.Color(0x0d1620);
            m.metalness = 0.15;
            m.roughness = 0.06;
            m.envMapIntensity = 0.85;
            m.transparent = true;
            m.opacity = 0.07;
            m.depthWrite = false;
            m.side = THREE.DoubleSide;
          } else {
            m.color = new THREE.Color(0x080d14);
            m.metalness = 0.95;
            m.roughness = 0.05;
            m.envMapIntensity = 1.6;
          }
        } else if (/^Tires$/i.test(n)) {
          m.color = new THREE.Color(0x262b33);
          m.metalness = 0.05;
          m.roughness = 0.8;
          m.emissive = new THREE.Color(0x05080c);
          m.emissiveIntensity = 1;
        } else if (/rim_|rim$/i.test(n)) {
          m.color = new THREE.Color(0xc3cedd);
          m.metalness = 1;
          m.roughness = 0.14;
          m.envMapIntensity = 1.8;
        } else if (/metal_chrome|metal_gray/i.test(n)) {
          m.metalness = 1;
          m.roughness = 0.16;
          m.color = new THREE.Color(0xaebbcb);
          m.envMapIntensity = 1.6;
        } else if (/brakes/i.test(n)) {
          m.color = new THREE.Color(0x2a2f38);
          m.metalness = 0.8;
          m.roughness = 0.4;
        } else if (/Carbon_Fiber|plastic_gray/i.test(n)) {
          m.color = new THREE.Color(0x0d1218);
          m.metalness = 0.35;
          m.roughness = 0.55;
        }
      }
      matCache.set(o.material, m);
    }
    o.material = m;
  });
  if (!brakeMat) brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2637, toneMapped: false });

  /* seat cam: the asset's interior shell (interior_light, plastic trim, chrome
     bits) is a mess of loose triangles at eye level. Drop those and let the
     procedural cockpit supply the enclosure instead. */
  if (cockpit) {
    const HIDE = /interior_light|plastic_gray|carbon_fibre|chrome|^metal$|lights|leds|brakes/i;
    car.traverse((o) => {
      if (o.isMesh && HIDE.test(o.name || '')) o.visible = false;
    });
    // inner shell: the painted body is single sided, so from the driver's eye
    // the A pillars, screen frame and bonnet would vanish. A shrunk copy drawn
    // with BackSide gives them a dark interior surface (and stays invisible
    // from outside).
    const shell = car.getObjectByName('body');
    if (shell && shell.geometry) {
      const innerMat = new THREE.MeshStandardMaterial({
        color: 0x0b0f15, roughness: 0.86, metalness: 0.06,
        side: THREE.BackSide, envMapIntensity: 0.2,
      });
      const inner = new THREE.Mesh(shell.geometry, innerMat);
      inner.position.copy(shell.position);
      inner.quaternion.copy(shell.quaternion);
      inner.scale.copy(shell.scale).multiplyScalar(0.994);
      inner.castShadow = false;
      inner.receiveShadow = false;
      inner.name = 'cockpitInnerShell';
      inner.visible = false; // only shown by the seat cam
      shell.parent.add(inner);
      innerShell = inner;
    }
  }

  // wheel pivots: steer (pivot.rotation.y) + spin (wheel.rotation.x)
  car.updateMatrixWorld(true);
  const wheels = [];
  for (const [name, front] of [['wheel_fl', true], ['wheel_fr', true], ['wheel_rl', false], ['wheel_rr', false]]) {
    const w = car.getObjectByName(name);
    if (!w) continue;
    const world = w.getWorldPosition(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.position.copy(car.worldToLocal(world.clone()));
    car.add(pivot);
    car.updateMatrixWorld(true);
    pivot.attach(w);
    wheels.push({ group: pivot, spin: w, baseX: w.rotation.x, baseY: w.rotation.y, front });
  }

  if (!ghost && kit) buildKit(body, car, wheels, { color, kit, number });

  let cockpitView = null;
  if (cockpit) {
    cockpitView = buildCockpit(color, accent);
    cockpitView.visible = false;
    body.add(cockpitView);
  }

  glowTex = glowTex || makeGlowTexture();

  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 2.1),
    new THREE.MeshBasicMaterial({
      map: glowTex, color: accent, transparent: true, opacity: 0.11,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.04;
  group.add(underglow);

  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff2637, transparent: true, opacity: 0.1,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  tailGlow.scale.set(1.45, 0.72, 1);
  tailGlow.position.set(0, 0.76, 2.24);
  if (ghost) tailGlow.visible = false;
  body.add(tailGlow);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x9fe8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const flames = [];
  for (const x of [-0.36, 0.36]) {
    const flame = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.2, 10, 1, true), flameMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.6;
    flame.add(cone);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.85, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    core.rotation.x = Math.PI / 2;
    core.position.z = 0.45;
    flame.add(core);
    flame.position.set(x, 0.4, 2.2);
    flame.visible = false;
    body.add(flame);
    flames.push(flame);
  }

  return { group, body, car, wheels, brakeMat, flames, underglow, tailGlow, cockpit: cockpitView, innerShell };
}
