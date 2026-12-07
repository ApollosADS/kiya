/* KIYA — scène 3D du scrollytelling (Three.js). Expose window.KiyaScene.create(container). */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  const ORANGE = 0xF04E01;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

  /* ---------- helpers ---------- */
  function mat(color, o) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, metalness: 0.1 }, o || {})); }
  function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
  function V(x, y, z) { return new T.Vector3(x, y, z); }

  function between(a, b, r, m, segs, geo) {
    const dir = new T.Vector3().subVectors(b, a); const len = dir.length();
    const g = geo === 'capsule' ? new T.CapsuleGeometry(r, Math.max(len - 2 * r, 0.001), 6, 14) : new T.CylinderGeometry(r, r, len, segs || 12);
    const mesh = shadowed(new T.Mesh(g, m));
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return mesh;
  }
  const cyl = (a, b, r, m, s) => between(a, b, r, m, s);
  const limb = (a, b, r, m) => between(a, b, r, m, 0, 'capsule');

  function tube(pts, r, m, segs, closed) {
    const c = new T.CatmullRomCurve3(pts, closed || false, 'catmullrom', 0.2);
    return shadowed(new T.Mesh(new T.TubeGeometry(c, segs || 48, r, 8, closed || false), m));
  }

  function roundedShape(pts, r) {
    const n = pts.length; const s = new T.Shape();
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const v1 = new T.Vector2(p0[0] - p1[0], p0[1] - p1[1]); const v2 = new T.Vector2(p2[0] - p1[0], p2[1] - p1[1]);
      const d = Math.min(r, v1.length() / 2.1, v2.length() / 2.1); v1.normalize(); v2.normalize();
      const ax = p1[0] + v1.x * d, ay = p1[1] + v1.y * d, bx = p1[0] + v2.x * d, by = p1[1] + v2.y * d;
      if (i === 0) s.moveTo(ax, ay); else s.lineTo(ax, ay);
      s.quadraticCurveTo(p1[0], p1[1], bx, by);
    }
    s.closePath(); return s;
  }
  function extrude(pts, radius, depth, bevel, m) {
    const g = new T.ExtrudeGeometry(roundedShape(pts, radius), { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 5, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    return shadowed(new T.Mesh(g, m));
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); draw(ctx, w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    t.userDraw = function () { ctx.clearRect(0, 0, w, h); draw(ctx, w, h); t.needsUpdate = true; };
    return t;
  }
  const texts = [];
  function textTex(txt, w, h, px, color) {
    const t = canvasTex(w, h, function (ctx) {
      ctx.fillStyle = color || '#fff'; ctx.font = '800 ' + px + 'px Montserrat, Inter, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, w / 2, h / 2 + px * 0.04);
    });
    texts.push(t); return t;
  }
  function decal(tex, w, h, z, x, y) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    m.position.set(x, y, z); return m;
  }

  /* ---------- wheel ---------- */
  function makeWheel(R, disc) {
    const g = new T.Group();
    const rubber = mat(0x101010, { roughness: 0.92, metalness: 0 });
    const tire = shadowed(new T.Mesh(new T.TorusGeometry(R - 0.052, 0.052, 16, 56), rubber)); tire.scale.z = 1.55; g.add(tire);
    const knobGeo = new T.BoxGeometry(0.036, 0.05, 0.05);
    const N = 46; const knobs = new T.InstancedMesh(knobGeo, rubber, N * 2); knobs.castShadow = true;
    const dm = new T.Object3D();
    for (let i = 0; i < N * 2; i++) {
      const row = i % 2; const a = (Math.floor(i / 2) + row * 0.5) / N * Math.PI * 2;
      dm.position.set(Math.cos(a) * (R - 0.012), Math.sin(a) * (R - 0.012), (row ? 1 : -1) * 0.034);
      dm.rotation.set(0, 0, a); dm.scale.set(1, 1, 1); dm.updateMatrix(); knobs.setMatrixAt(i, dm.matrix);
    }
    g.add(knobs);
    const alloy = mat(0x1b1b1d, { roughness: 0.4, metalness: 0.8 });
    const rim = shadowed(new T.Mesh(new T.TorusGeometry(R - 0.115, 0.016, 10, 56), alloy)); rim.scale.z = 2.2; g.add(rim);
    const lip = mat(0xb9bcc0, { roughness: 0.25, metalness: 1 });
    [-1, 1].forEach(function (s) {
      const l = new T.Mesh(new T.TorusGeometry(R - 0.12, 0.0085, 8, 56), lip); l.position.z = s * 0.032; g.add(l);
      const red = new T.Mesh(new T.TorusGeometry(R - 0.138, 0.0035, 6, 56), new T.MeshStandardMaterial({ color: 0xc8161c, roughness: 0.4 })); red.position.z = s * 0.036; g.add(red);
    });
    const spokeMat = mat(0x151517, { roughness: 0.45, metalness: 0.7 });
    const inner = R - 0.14;
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2; const len = inner - 0.045; const mid = (inner + 0.045) / 2;
      const sp = shadowed(new T.Mesh(new T.BoxGeometry(len, 0.026, 0.032), spokeMat));
      sp.position.set(Math.cos(a) * mid, Math.sin(a) * mid, 0); sp.rotation.z = a; g.add(sp);
    }
    const hub = shadowed(new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.1, 20), mat(0xc9ccd0, { metalness: 1, roughness: 0.3 }))); hub.rotation.x = Math.PI / 2; g.add(hub);
    if (disc) {
      const dmat = mat(0xd5d8dc, { metalness: 1, roughness: 0.28, side: T.DoubleSide });
      [1].forEach(function (s) {
        const d = new T.Mesh(new T.RingGeometry(0.085, 0.158, 56), dmat); d.position.z = s * 0.052; g.add(d);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2; const h = new T.Mesh(new T.CircleGeometry(0.009, 10), new T.MeshBasicMaterial({ color: 0x555a60 }));
          h.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, s * 0.0525); g.add(h);
        }
      });
    }
    return g;
  }

  /* ---------- pin textures ---------- */
  function powerTex() {
    return canvasTex(512, 512, function (ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2a2be0'); g.addColorStop(1, '#1b17c9');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6ef1c'; ctx.fillStyle = '#d6ef1c'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const cx = 256, cy = 200;
      ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(cx, cy, 98, -Math.PI * 0.32, Math.PI * 1.32, false); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - 128); ctx.lineTo(cx, cy - 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 48, cy + 106); ctx.lineTo(cx, cy + 192); ctx.lineTo(cx + 48, cy + 106); ctx.closePath(); ctx.fill();
    });
  }

  /* ---------- motorbike ---------- */
  function buildBike(refs) {
    const bike = new T.Group();
    const R = 0.33, FX = 0.66, RX = -0.64;
    const black = mat(0x16171a, { roughness: 0.5, metalness: 0.35 });
    const steel = mat(0x2b2d31, { roughness: 0.35, metalness: 0.85 });
    const silver = mat(0xc4c8cd, { roughness: 0.22, metalness: 1 });
    const plastic = mat(0x1c1d20, { roughness: 0.55, metalness: 0.05 });
    const paint = new T.MeshPhysicalMaterial({ color: 0xd23600, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 });
    refs.paint = paint;

    const fw = makeWheel(R, true); fw.position.set(FX, R, 0); bike.add(fw); refs.frontWheel = fw;
    const rw = makeWheel(R, true); rw.position.set(RX, R, 0); bike.add(rw); refs.rearWheel = rw;

    // fork (steering group)
    const steer = new T.Group(); bike.add(steer); refs.steer = steer;
    const axle = V(FX, R, 0), head = V(0.36, 1.07, 0);
    [-1, 1].forEach(function (s) {
      const lo = V(FX - 0.01, R + 0.04, s * 0.105), mid = V(lerp(FX, 0.36, 0.5), lerp(R, 1.07, 0.5), s * 0.105), up = V(0.375, 1.04, s * 0.105);
      steer.add(cyl(lo, mid, 0.024, silver, 14)); steer.add(cyl(mid, up, 0.03, steel, 14));
      const boot = cyl(V(lerp(FX, 0.36, 0.52), lerp(R, 1.07, 0.52), s * 0.105), V(lerp(FX, 0.36, 0.62), lerp(R, 1.07, 0.62), s * 0.105), 0.034, black, 14); steer.add(boot);
    });
    steer.add(cyl(V(0.355, 1.06, -0.105), V(0.355, 1.06, 0.105), 0.028, black, 12));
    steer.add(cyl(V(0.37, 0.95, -0.105), V(0.37, 0.95, 0.105), 0.022, black, 12));
    steer.add(cyl(V(0.35, 1.05, 0), V(0.34, 1.13, 0), 0.04, black, 14));
    // fender
    const ff = shadowed(new T.Mesh(new T.CylinderGeometry(R + 0.06, R + 0.06, 0.15, 36, 1, true, Math.PI * 0.52, Math.PI * 0.62), mat(0x0f1012, { roughness: 0.3, metalness: 0.3, side: T.DoubleSide })));
    ff.rotation.x = Math.PI / 2; ff.position.set(FX, R, 0); steer.add(ff);
    // handlebar
    const bar = [-1, 1].map(function (s) { return tube([V(0.33, 1.15, 0), V(0.30, 1.16, s * 0.2), V(0.19, 1.19, s * 0.36)], 0.013, black, 24); });
    bar.forEach(function (b) { steer.add(b); });
    [-1, 1].forEach(function (s) {
      steer.add(cyl(V(0.19, 1.19, s * 0.33), V(0.19, 1.19, s * 0.46), 0.021, mat(0x0a0a0b, { roughness: 0.9 }), 14));
      steer.add(cyl(V(0.2, 1.205, s * 0.3), V(0.14, 1.2, s * 0.3), 0.006, silver, 6));
      steer.add(tube([V(0.26, 1.19, s * 0.3), V(0.21, 1.33, s * 0.35), V(0.17, 1.52, s * 0.41)], 0.0075, steel, 18));
      const mir = shadowed(new T.Mesh(new T.CylinderGeometry(0.058, 0.058, 0.02, 28), mat(0x0c0c0d, { roughness: 0.25, metalness: 0.6 })));
      mir.rotation.z = Math.PI / 2 + 0.2; mir.position.set(0.15, 1.545, s * 0.415); steer.add(mir);
      const glass = new T.Mesh(new T.CircleGeometry(0.048, 24), new T.MeshStandardMaterial({ color: 0x9fb0c0, roughness: 0.05, metalness: 1 }));
      glass.rotation.y = -Math.PI / 2 - 0.2; glass.position.set(0.139, 1.545, s * 0.415); steer.add(glass);
      steer.add(cyl(V(0.24, 1.205, s * 0.2), V(0.15, 1.19, s * 0.2), 0.008, silver, 8));
    });
    // display
    const disp = shadowed(new T.Mesh(new T.BoxGeometry(0.12, 0.05, 0.1), plastic)); disp.position.set(0.42, 1.13, 0); disp.rotation.z = 0.35; steer.add(disp);
    // headlight
    const hl = new T.Group(); hl.position.set(0.54, 0.99, 0); steer.add(hl);
    const bucket = shadowed(new T.Mesh(new T.CylinderGeometry(0.108, 0.1, 0.12, 36), mat(0x3a3c40, { roughness: 0.25, metalness: 0.9 }))); bucket.rotation.z = Math.PI / 2; hl.add(bucket);
    const ring = new T.Mesh(new T.TorusGeometry(0.1, 0.012, 10, 36), mat(0x0e0f10, { roughness: 0.3, metalness: 0.8 })); ring.rotation.y = Math.PI / 2; ring.position.x = 0.062; hl.add(ring);
    const lens = new T.Mesh(new T.CircleGeometry(0.092, 36), new T.MeshStandardMaterial({ color: 0xe8f1ff, emissive: 0xcfe1ff, emissiveIntensity: 0.7, roughness: 0.05, metalness: 0.2 })); lens.rotation.y = Math.PI / 2; lens.position.x = 0.063; hl.add(lens);
    const drl = new T.Mesh(new T.TorusGeometry(0.068, 0.004, 6, 36), new T.MeshBasicMaterial({ color: 0xffffff })); drl.rotation.y = Math.PI / 2; drl.position.x = 0.066; hl.add(drl);
    [-1, 1].forEach(function (s) {
      steer.add(cyl(V(0.48, 0.99, s * 0.09), V(0.4, 1.0, s * 0.09), 0.008, steel, 6));
      steer.add(cyl(V(0.5, 0.88, s * 0.19), V(0.5, 0.88, s * 0.215), 0.022, mat(0xffb020, { emissive: 0xff8a00, emissiveIntensity: 0.5, roughness: 0.3 }), 12));
      steer.add(cyl(V(0.56, 0.98, s * 0.1), V(0.5, 0.9, s * 0.19), 0.006, steel, 6));
    });

    // battery box (black, hexagonal)
    const box = extrude([[-0.30, 0.34], [-0.19, 0.27], [0.18, 0.27], [0.26, 0.36], [0.27, 0.68], [0.20, 0.76], [-0.22, 0.78], [-0.30, 0.70]], 0.05, 0.26, 0.05, mat(0x1c1d20, { roughness: 0.5, metalness: 0.15 }));
    bike.add(box);
    const ptex = powerTex();
    const pShape = new T.Shape([[-0.2, 0.34], [0.12, 0.34], [0.215, 0.52], [0.12, 0.7], [-0.2, 0.7]].map(function (p) { return new T.Vector2(p[0], p[1]); }));
    const pg = new T.ShapeGeometry(pShape);
    (function () { // UVs 0..1 over bbox
      const pos = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.2) / 0.415, (pos.getY(i) - 0.34) / 0.36);
    })();
    [-1, 1].forEach(function (s) {
      const pm = new T.Mesh(pg, new T.MeshStandardMaterial({ map: ptex, roughness: 0.3, metalness: 0.05, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
      pm.position.z = s * 0.182; bike.add(pm);
    });

    // tank
    const tank = extrude([[0.30, 0.82], [0.315, 0.93], [0.23, 1.03], [0.0, 1.065], [-0.17, 1.03], [-0.26, 0.93], [-0.23, 0.8]], 0.07, 0.17, 0.065, paint);
    bike.add(tank);
    const cap = extrude([[0.14, 1.04], [0.14, 1.09], [-0.02, 1.095], [-0.02, 1.04]], 0.02, 0.1, 0.03, paint); cap.position.y = 0.0; bike.add(cap);
    const kiyaTex = textTex('Kiya.', 512, 256, 190, '#ffffff');
    const tz = 0.085 + 0.065 + 0.002;
    const d1 = decal(kiyaTex, 0.34, 0.17, tz, 0.03, 0.92); bike.add(d1);
    const d2 = decal(kiyaTex, 0.34, 0.17, -tz, 0.03, 0.92); d2.rotation.y = Math.PI; bike.add(d2);
    // body pods under seat (orange)
    const podA = [[-0.04, 0.665], [-0.03, 0.8], [-0.25, 0.8], [-0.27, 0.665]];
    const podB = [[-0.285, 0.64], [-0.275, 0.785], [-0.52, 0.78], [-0.53, 0.66]];
    [-1, 1].forEach(function (s) {
      const a = extrude(podA, 0.03, 0.03, 0.03, paint); a.position.z = s * 0.2; bike.add(a);
      const b = extrude(podB, 0.03, 0.03, 0.03, paint); b.position.z = s * 0.2; bike.add(b);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const dot = new T.Mesh(new T.CircleGeometry(0.0085, 10), new T.MeshBasicMaterial({ color: 0x2a1308 }));
        dot.position.set(-0.1 - i * 0.026, 0.775 - j * 0.026, s * (0.2 + 0.03 + 0.0025)); if (s < 0) dot.rotation.y = Math.PI; bike.add(dot);
      }
      const small = textTex('Kiya.', 512, 160, 120, '#fff'); const dd = decal(small, 0.19, 0.06, s * (0.2 + 0.0325), -0.405, 0.715); if (s < 0) dd.rotation.y = Math.PI; bike.add(dd);
    });
    const filler = shadowed(new T.Mesh(new T.BoxGeometry(0.46, 0.2, 0.34), plastic)); filler.position.set(-0.28, 0.72, 0); bike.add(filler);

    // seat
    const seat = extrude([[-0.17, 0.84], [-0.15, 0.97], [-0.42, 0.99], [-0.68, 1.03], [-0.82, 1.03], [-0.82, 0.95], [-0.62, 0.88], [-0.3, 0.84]], 0.05, 0.2, 0.05, mat(0x35363a, { roughness: 0.88, metalness: 0 }));
    bike.add(seat);

    // rack and guards
    const rackY = 1.075; const rackMat = black;
    [-1, 1].forEach(function (s) {
      bike.add(cyl(V(-0.58, rackY, s * 0.2), V(-1.1, rackY, s * 0.2), 0.012, rackMat, 8));
      bike.add(tube([V(-0.58, rackY, s * 0.2), V(-0.5, 0.92, s * 0.2), V(-0.43, 0.8, s * 0.17)], 0.011, rackMat, 12));
      bike.add(tube([V(-1.1, rackY, s * 0.2), V(-0.95, 0.74, s * 0.15), V(-0.66, 0.4, s * 0.1)], 0.012, rackMat, 18));
      bike.add(tube([V(-0.46, 0.93, s * 0.3), V(-0.4, 0.63, s * 0.3), V(-0.55, 0.54, s * 0.3), V(-0.95, 0.54, s * 0.3), V(-1.07, 0.76, s * 0.28), V(-1.1, 1.05, s * 0.22)], 0.012, rackMat, 60));
      bike.add(cyl(V(-0.48, 0.93, s * 0.3), V(-0.5, 0.93, s * 0.2), 0.011, rackMat, 8));
    });
    for (let i = 0; i < 4; i++) bike.add(cyl(V(-0.62 - i * 0.14, rackY, -0.2), V(-0.62 - i * 0.14, rackY, 0.2), 0.011, rackMat, 8));
    bike.add(cyl(V(-1.1, rackY, -0.2), V(-1.1, rackY, 0.2), 0.012, rackMat, 8));
    const tail = shadowed(new T.Mesh(new T.BoxGeometry(0.04, 0.05, 0.14), new T.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0.7 }))); tail.position.set(-1.115, 0.99, 0); bike.add(tail);
    const rf = shadowed(new T.Mesh(new T.CylinderGeometry(R + 0.05, R + 0.05, 0.15, 36, 1, true, Math.PI * 0.95, Math.PI * 0.5), mat(0x0f1012, { roughness: 0.4, metalness: 0.3, side: T.DoubleSide })));
    rf.rotation.x = Math.PI / 2; rf.position.set(RX, R, 0); bike.add(rf);

    // swingarm, shocks, chain, pegs
    [-1, 1].forEach(function (s) {
      bike.add(cyl(V(-0.22, 0.4, s * 0.12), V(RX, R, s * 0.12), 0.026, black, 10));
      bike.add(cyl(V(-0.46, 0.43, s * 0.17), V(-0.4, 0.66, s * 0.17), 0.016, silver, 10));
      const coil = []; for (let i = 0; i <= 70; i++) { const t = i / 70; const a = t * Math.PI * 2 * 7; coil.push(V(lerp(-0.455, -0.405, t) + Math.cos(a) * 0.03, lerp(0.46, 0.64, t), s * 0.17 + Math.sin(a) * 0.03)); }
      bike.add(tube(coil, 0.005, silver, 140));
      bike.add(cyl(V(0.0, 0.36, s * 0.255), V(0.0, 0.36, s * 0.33), 0.013, black, 8));
      { const pg2 = shadowed(new T.Mesh(new T.BoxGeometry(0.1, 0.012, 0.07), black)); pg2.position.set(-0.6, 0.47, s * 0.29); bike.add(pg2); }
      bike.add(cyl(V(-0.6, 0.47, s * 0.2), V(-0.6, 0.47, s * 0.26), 0.012, black, 8));
    });
    const spr = shadowed(new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.012, 28), silver)); spr.rotation.x = Math.PI / 2; spr.position.set(RX, R, 0.085); bike.add(spr);
    bike.add(cyl(V(-0.2, 0.34, 0.085), V(RX, R + 0.06, 0.085), 0.006, mat(0x0a0a0a), 6));
    bike.add(cyl(V(-0.2, 0.28, 0.085), V(RX, R - 0.07, 0.085), 0.006, mat(0x0a0a0a), 6));
    // frame tubes visible near head
    bike.add(tube([V(0.34, 1.0, 0.07), V(0.28, 0.82, 0.1), V(0.22, 0.62, 0.12)], 0.016, black, 16));
    bike.add(tube([V(0.34, 1.0, -0.07), V(0.28, 0.82, -0.1), V(0.22, 0.62, -0.12)], 0.016, black, 16));
    // skid / footboards
    const skid = shadowed(new T.Mesh(new T.BoxGeometry(0.46, 0.03, 0.26), plastic)); skid.position.set(-0.02, 0.255, 0); bike.add(skid);
    // kickstand
    bike.add(cyl(V(-0.12, 0.3, -0.16), V(-0.16, 0.06, -0.2), 0.011, black, 8));
    return bike;
  }

  /* ---------- rider ---------- */
  function buildRider(refs) {
    const r = new T.Group();
    const jacket = mat(0x141b25, { roughness: 0.75 }), pants = mat(0x1b1e24, { roughness: 0.8 }), boot = mat(0x0f0f10, { roughness: 0.6 });
    const glove = mat(0x0f0f10, { roughness: 0.7 });
    const hip = V(-0.36, 1.06, 0), sh = V(-0.03, 1.5, 0);
    const torso = limb(hip, sh, 0.15, jacket); torso.scale.set(1, 1, 1.18); r.add(torso);
    const vest = limb(V(-0.3, 1.14, 0), V(-0.06, 1.46, 0), 0.153, mat(ORANGE, { roughness: 0.6 })); vest.scale.set(1, 0.7, 1.2); vest.visible = false; // gardé pour variantes
    const head = new T.Group(); head.position.set(0.04, 1.66, 0); r.add(head); refs.head = head;
    const shell = shadowed(new T.Mesh(new T.SphereGeometry(0.13, 28, 20), new T.MeshPhysicalMaterial({ color: 0xd23600, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 })));
    shell.scale.set(1.12, 1.0, 1.0); head.add(shell);
    const visor = shadowed(new T.Mesh(new T.SphereGeometry(0.133, 24, 16, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.32, Math.PI * 0.3), new T.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.08, metalness: 0.9 })));
    visor.rotation.y = Math.PI / 2; visor.scale.set(1.14, 1.02, 1.02); head.add(visor);
    const chin = shadowed(new T.Mesh(new T.SphereGeometry(0.09, 16, 12), new T.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.35 }))); chin.position.set(0.07, -0.07, 0); head.add(chin);
    r.add(cyl(V(-0.01, 1.52, 0), V(0.03, 1.6, 0), 0.055, jacket, 10));
    [-1, 1].forEach(function (s) {
      const shoulder = V(-0.03, 1.46, s * 0.2), elbow = V(0.11, 1.26, s * 0.3), hand = V(0.22, 1.2, s * 0.355);
      r.add(limb(shoulder, elbow, 0.052, jacket)); r.add(limb(elbow, hand, 0.045, jacket));
      const g = shadowed(new T.Mesh(new T.SphereGeometry(0.052, 14, 12), glove)); g.position.copy(hand); g.scale.set(1.1, 0.9, 1.1); r.add(g);
      const hp = V(-0.34, 1.0, s * 0.13), kn = V(0.1, 0.93, s * 0.25), an = V(0.0, 0.46, s * 0.255);
      r.add(limb(hp, kn, 0.085, pants)); r.add(limb(kn, an, 0.062, pants));
      const b = shadowed(new T.Mesh(new T.BoxGeometry(0.25, 0.1, 0.1), boot)); b.position.set(0.045, 0.41, s * 0.26); r.add(b);
      const bh = shadowed(new T.Mesh(new T.CylinderGeometry(0.066, 0.07, 0.17, 12), boot)); bh.position.set(0.0, 0.5, s * 0.255); r.add(bh);
    });
    return r;
  }

  /* ---------- personnages (commerçant, destinataire) ---------- */
  function buildPerson(o) {
    const g = new T.Group(); const refs = { arms: [] };
    const skin = mat(o.skin, { roughness: 0.7, metalness: 0 }), shirt = mat(o.shirt, { roughness: 0.75, metalness: 0 }), pants = mat(o.pants, { roughness: 0.8, metalness: 0 });
    const shoe = mat(0x141414, { roughness: 0.6 }), hair = mat(o.hair, { roughness: 0.9, metalness: 0 });
    [-1, 1].forEach(function (s) {
      g.add(limb(V(0, 0.13, s * 0.09), V(0, 0.95, s * 0.09), 0.078, pants));
      const f = shadowed(new T.Mesh(new T.BoxGeometry(0.26, 0.08, 0.12), shoe)); f.position.set(0.05, 0.04, s * 0.09); g.add(f);
    });
    const torso = limb(V(0, 0.95, 0), V(0, 1.42, 0), 0.165, shirt); torso.scale.z = 1.15; g.add(torso);
    if (o.apron) { const ap = shadowed(new T.Mesh(new T.BoxGeometry(0.035, 0.46, 0.31), mat(o.apron, { roughness: 0.7 }))); ap.position.set(0.168, 1.1, 0); g.add(ap); const pk = shadowed(new T.Mesh(new T.BoxGeometry(0.03, 0.1, 0.16), mat(0xd23600))); pk.position.set(0.19, 1.03, 0); g.add(pk); }
    g.add(cyl(V(0, 1.42, 0), V(0, 1.55, 0), 0.055, skin, 10));
    const head = new T.Group(); head.position.set(0, 1.64, 0); g.add(head); refs.head = head;
    const hd = shadowed(new T.Mesh(new T.SphereGeometry(0.118, 24, 18), skin)); hd.scale.set(1.0, 1.08, 0.95); head.add(hd);
    const hr = shadowed(new T.Mesh(new T.SphereGeometry(0.124, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair)); hr.position.set(-0.012, 0.012, 0); hr.scale.set(1.0, 1.08, 0.97); head.add(hr);
    const nose = new T.Mesh(new T.SphereGeometry(0.018, 8, 6), skin); nose.position.set(0.115, -0.008, 0); head.add(nose);
    [-1, 1].forEach(function (s) { const e = new T.Mesh(new T.SphereGeometry(0.012, 8, 6), new T.MeshBasicMaterial({ color: 0x111111 })); e.position.set(0.1, 0.025, s * 0.04); head.add(e); });
    if (o.cap) {
      const dome = shadowed(new T.Mesh(new T.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(o.cap, { roughness: 0.6 }))); dome.position.y = 0.035; head.add(dome);
      const brim = shadowed(new T.Mesh(new T.BoxGeometry(0.1, 0.012, 0.18), mat(o.cap, { roughness: 0.6 }))); brim.position.set(0.13, 0.04, 0); head.add(brim);
    }
    [-1, 1].forEach(function (s) {
      const p1 = new T.Group(); p1.position.set(0, 1.4, s * 0.205); g.add(p1);
      p1.add(limb(V(0, 0.0, 0), V(0, -0.28, 0), 0.052, shirt));
      const p2 = new T.Group(); p2.position.set(0, -0.28, 0); p1.add(p2);
      p2.add(limb(V(0, 0, 0), V(0, -0.25, 0), 0.043, skin));
      const hand = new T.Group(); hand.position.set(0, -0.29, 0); p2.add(hand);
      const hs = shadowed(new T.Mesh(new T.SphereGeometry(0.05, 12, 10), skin)); hand.add(hs);
      refs.arms.push({ p1: p1, p2: p2, hand: hand });
    });
    g.userData.refs = refs; return g;
  }
  function setArms(person, a1, a2) { person.userData.refs.arms.forEach(function (a) { a.p1.rotation.z = a1; a.p2.rotation.z = a2; }); }
  const _hm = new T.Vector3(), _hn = new T.Vector3();
  function handsMid(person, out, lift) {
    const a = person.userData.refs.arms; a[0].hand.getWorldPosition(_hm); a[1].hand.getWorldPosition(_hn);
    out.addVectors(_hm, _hn).multiplyScalar(0.5); out.y += lift || 0; return out;
  }

  /* ---------- scene factory ---------- */
  function create(container, opts) {
    opts = opts || {};
    const W = () => container.clientWidth || 600, H = () => container.clientHeight || 340;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserve });
    } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(W(), H());
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    container.appendChild(renderer.domElement);

    const scene = new T.Scene();
    scene.fog = new T.Fog(0xf4f2ef, 20, 44);
    const camera = new T.PerspectiveCamera(30, W() / H(), 0.1, 80);

    // environment (softboxes) for glossy paint
    (function () {
      const env = new T.Scene();
      const geo = new T.SphereGeometry(40, 32, 16); const cols = []; const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 40; const c = y > 0 ? lerp(0.22, 0.4, y) : lerp(0.22, 0.1, -y); cols.push(c * 1.0, c * 0.97, c * 0.93); }
      geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      env.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      function panel(w, h, c, x, y, z) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c, c, c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
      panel(26, 14, 2.4, 0, 22, 4); panel(5, 18, 1.8, -22, 6, 8); panel(5, 18, 1.4, 22, 5, -6); panel(30, 3, 1.0, 0, 5, 24);
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
    })();

    scene.add(new T.HemisphereLight(0xffffff, 0xcfc9c3, 0.28));
    const sun = new T.DirectionalLight(0xffffff, 0.95); sun.position.set(5, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -13; sun.shadow.camera.right = 13; sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10; sun.shadow.camera.near = 1; sun.shadow.camera.far = 30; sun.shadow.bias = -0.0004; sun.shadow.radius = 4; sun.shadow.normalBias = 0.02;
    sun.target.position.set(-2, 0, 1.5); scene.add(sun); scene.add(sun.target);

    /* road */
    const pickupX = 0.15;
    const deliveryX = -6.15;
    const arrivalProgress = 0.905;
    const handoffStart = 0.915;
    const handoffEnd = 0.94;
    const exitStart = 0.95;
    const curve = new T.CatmullRomCurve3([
      V(9, 0, 3.3), V(5.2, 0, 2.0), V(2.0, 0, 1.38), V(-0.9, 0, 1.3),
      V(-3.1, 0, 1.95), V(-5.0, 0, 3.0), V(deliveryX, 0, 3.35),
      V(-8.0, 0, 3.7), V(-10.5, 0, 4.0), V(-13.5, 0, 4.15), V(-16.6, 0, 4.22)
    ], false, 'centripetal');
    curve.arcLengthDivisions = 600;
    const L = curve.getLength();
    // The road heads from right to left. Locate the two stops by their position on the road.
    function roadProgressAtX(x) {
      let lower = 0, upper = 1;
      for (let i = 0; i < 25; i++) {
        const midpoint = (lower + upper) / 2;
        if (curve.getPointAt(midpoint).x > x) lower = midpoint;
        else upper = midpoint;
      }
      return (lower + upper) / 2;
    }
    const uStop = roadProgressAtX(pickupX);
    const deliveryU = roadProgressAtX(deliveryX);

    function ribbon(c, half, y, step, color, extra) {
      const n = 220, pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n; const p = c.getPointAt(u), t = c.getTangentAt(u); const nx = -t.z, nz = t.x;
        pos.push(p.x + nx * half, y, p.z + nz * half, p.x - nx * half, y, p.z - nz * half);
        if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.95, metalness: 0 }, extra || {}))); m.receiveShadow = true; return m;
    }
    scene.add(ribbon(curve, 0.78, 0.004, 0, 0xa8a29c));
    [-1, 1].forEach(function (s) { // kerbs
      const pts = []; for (let i = 0; i <= 120; i++) { const u = i / 120; const p = curve.getPointAt(u), t = curve.getTangentAt(u); pts.push(V(p.x - t.z * 0.82 * s, 0, p.z + t.x * 0.82 * s)); }
      const kc = new T.CatmullRomCurve3(pts); kc.arcLengthDivisions = 300; scene.add(ribbon(kc, 0.05, 0.012, 0, 0xe2ded9));
    });
    (function () { // dashes
      const n = Math.floor(L / 0.7);
      for (let i = 0; i < n; i++) {
        const u0 = (i * 0.7) / L, u1 = (i * 0.7 + 0.34) / L; if (u1 > 1) break;
        const a = curve.getPointAt(u0), b = curve.getPointAt(u1); const d = new T.Mesh(new T.PlaneGeometry(0.34, 0.05), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
        d.rotation.x = -Math.PI / 2; d.position.set((a.x + b.x) / 2, 0.0065, (a.z + b.z) / 2); d.rotation.z = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2 + Math.PI / 2 * 0; d.rotation.z = Math.atan2(b.z - a.z, b.x - a.x); scene.add(d);
      }
    })();
    const grid = new T.GridHelper(40, 80, 0xe3ded9, 0xe3ded9); grid.position.y = 0.0; grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);
    const sh = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShadowMaterial({ opacity: 0.16 })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; sh.receiveShadow = true; scene.add(sh);

    /* shop */
    const shop = new T.Group(); shop.position.set(0, 0, 0); scene.add(shop);
    const side = new T.Mesh(new T.BoxGeometry(3.6, 0.07, 1.0), mat(0xcfcac4, { roughness: 0.95 })); side.position.set(0, 0.035, -0.55); side.receiveShadow = true; shop.add(side);
    const body = shadowed(new T.Mesh(new T.BoxGeometry(2.5, 1.55, 1.7), mat(0xe4e0dc, { roughness: 0.9 }))); body.position.set(0, 0.82, -1.95); shop.add(body);
    const roof = shadowed(new T.Mesh(new T.BoxGeometry(2.7, 0.13, 1.9), mat(0x2a2b2e, { roughness: 0.8 }))); roof.position.set(0, 1.64, -1.95); shop.add(roof);
    const stripes = canvasTex(256, 64, function (ctx, w, h) { for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#F04E01'; ctx.fillRect(i * w / 12, 0, w / 12, h); } });
    const awning = shadowed(new T.Mesh(new T.BoxGeometry(2.6, 0.05, 0.75), new T.MeshStandardMaterial({ map: stripes, roughness: 0.8 }))); awning.position.set(0, 1.33, -0.78); awning.rotation.x = 0.22; shop.add(awning);
    const door = shadowed(new T.Mesh(new T.BoxGeometry(0.58, 1.0, 0.05), mat(0x2d2f33, { roughness: 0.6, metalness: 0.2 }))); door.position.set(-0.62, 0.55, -1.08); shop.add(door);
    const win = shadowed(new T.Mesh(new T.BoxGeometry(0.95, 0.62, 0.04), new T.MeshStandardMaterial({ color: 0xb8cfd6, roughness: 0.08, metalness: 0.6 }))); win.position.set(0.48, 0.85, -1.09); shop.add(win);
    const frame = shadowed(new T.Mesh(new T.BoxGeometry(1.04, 0.7, 0.03), mat(0x2d2f33))); frame.position.set(0.48, 0.85, -1.095); shop.add(frame);
    const signTex = textTex('COMMERCE', 512, 128, 76, '#171717');
    const sign = new T.Mesh(new T.PlaneGeometry(1.3, 0.3), new T.MeshStandardMaterial({ map: signTex, roughness: 0.6, transparent: true })); sign.position.set(0.0, 1.5, -1.095); shop.add(sign);
    const sbar = shadowed(new T.Mesh(new T.BoxGeometry(1.4, 0.34, 0.03), mat(0xffffff, { roughness: 0.7 }))); sbar.position.set(0.0, 1.5, -1.1); shop.add(sbar);

    /* package */
    const pkg = new T.Group(); scene.add(pkg);
    const pbox = shadowed(new T.Mesh(new T.BoxGeometry(0.34, 0.24, 0.26), mat(0xd8480a, { roughness: 0.65 }))); pkg.add(pbox);
    const tape = shadowed(new T.Mesh(new T.BoxGeometry(0.06, 0.245, 0.265), mat(0xffe3d1, { roughness: 0.7 }))); pkg.add(tape);
    const lab = new T.Mesh(new T.PlaneGeometry(0.15, 0.1), new T.MeshStandardMaterial({ map: textTex('Kiya.', 256, 160, 100, '#111'), roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); lab.position.set(-0.09, 0.0, 0.1325); pkg.add(lab);
    const pkgRing = new T.Mesh(new T.RingGeometry(0.28, 0.33, 48), new T.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.8, side: T.DoubleSide })); pkgRing.rotation.x = -Math.PI / 2; pkgRing.position.y = 0.09; scene.add(pkgRing);
    // personnages : commerçant au point de collecte, destinataire au point de remise
    const SHOP_POS = V(0.95, 0, -0.3);
    const shopkeeper = buildPerson({ skin: 0x7b4b2c, shirt: 0xf2f0ec, pants: 0x2b2f3a, hair: 0x111111, apron: 0xF04E01 });
    shopkeeper.position.copy(SHOP_POS); shopkeeper.rotation.y = -Math.PI / 2; scene.add(shopkeeper);
    const endC = curve.getPointAt(deliveryU), endT = curve.getTangentAt(deliveryU); const endAng = Math.atan2(-endT.z, endT.x);
    const rackEnd = V(endC.x + (-0.82) * Math.cos(endAng), 0, endC.z - (-0.82) * Math.sin(endAng));
    const REC_POS = V(rackEnd.x + 0.75, 0, rackEnd.z - 1.25);
    const recipient = buildPerson({ skin: 0x5a3822, shirt: 0x2f6bd6, pants: 0xb9a68a, hair: 0x0d0d0d, cap: 0xffffff });
    recipient.position.copy(REC_POS); recipient.rotation.y = -Math.PI / 2; scene.add(recipient);
    pkgRing.position.set(SHOP_POS.x, 0.09, SHOP_POS.z); pkgRing.scale.setScalar(1.6);
    const _tA = new T.Vector3(), _tB = new T.Vector3(), _tC = new T.Vector3();

    /* bike */
    const refs = {};
    const bikeRoot = new T.Group(); const lean = new T.Group(); bikeRoot.add(lean); scene.add(bikeRoot);
    const bike = buildBike(refs); lean.add(bike);
    const rider = buildRider(refs); lean.add(rider);
    const blob = new T.Mesh(new T.PlaneGeometry(2.6, 0.9), new T.MeshBasicMaterial({ map: canvasTex(256, 96, function (ctx, w, h) { const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.save(); ctx.translate(0, 0); ctx.scale(1, h / w * 2.4); ctx.translate(0, -h / w * 0); ctx.fillRect(0, -h, w, h * 3); ctx.restore(); }), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.set(-0.02, 0.008, 0); bikeRoot.add(blob);

    /* route trail, itinerary preview, markers */
    function flatTube(pts, r, color, opacity, segs) {
      const c = new T.CatmullRomCurve3(pts); const g = new T.TubeGeometry(c, segs, r, 8, false);
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: color, emissive: color, emissiveIntensity: 0.25, roughness: 0.5, transparent: opacity < 1, opacity: opacity }));
      m.scale.y = 0.35; m.position.y = 0.02; m.castShadow = false; m.userData.segs = segs; return m;
    }
    const TR_SEG = 300;
    const trailPts = []; for (let i = 0; i <= TR_SEG; i++) trailPts.push(curve.getPointAt(i / TR_SEG));
    const trail = flatTube(trailPts, 0.045, ORANGE, 1, TR_SEG); scene.add(trail);
    const aheadPts = []; for (let i = 0; i <= 160; i++) aheadPts.push(curve.getPointAt(lerp(uStop, deliveryU, i / 160)));
    const ahead = flatTube(aheadPts, 0.04, ORANGE, 0.55, 160); ahead.position.y = 0.018; scene.add(ahead);
    function setDraw(mesh, f) { const s = mesh.userData.segs; const n = Math.floor(clamp(f, 0, 1) * s); mesh.geometry.setDrawRange(0, n * 8 * 6); mesh.visible = n > 0; }


    function makePin(color) {
      const g = new T.Group(); const m = new T.MeshStandardMaterial({ color: color, roughness: 0.35, metalness: 0.1, emissive: color, emissiveIntensity: 0.18 });
      const head = shadowed(new T.Mesh(new T.SphereGeometry(0.17, 24, 18), m)); head.position.y = 0.4; g.add(head);
      const tip = shadowed(new T.Mesh(new T.ConeGeometry(0.15, 0.32, 24), m)); tip.rotation.x = Math.PI; tip.position.y = 0.17; g.add(tip);
      const dot = new T.Mesh(new T.SphereGeometry(0.065, 14, 10), new T.MeshBasicMaterial({ color: 0xffffff })); dot.position.set(0, 0.4, 0.12); g.add(dot);
      return g;
    }
    const pinPick = makePin(ORANGE); pinPick.position.set(SHOP_POS.x, 2.3, SHOP_POS.z); pinPick.scale.setScalar(1.2); scene.add(pinPick);
    const pinDest = makePin(0x16a34a); pinDest.position.set(REC_POS.x, 2.3, REC_POS.z); pinDest.scale.setScalar(1.2); scene.add(pinDest);
    const destRing = new T.Mesh(new T.RingGeometry(0.34, 0.42, 48), new T.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.7, side: T.DoubleSide })); destRing.rotation.x = -Math.PI / 2; destRing.position.set(REC_POS.x, 0.03, REC_POS.z); scene.add(destRing);
    const destPulse = new T.Mesh(new T.RingGeometry(0.4, 0.46, 48), new T.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.5, side: T.DoubleSide })); destPulse.rotation.x = -Math.PI / 2; destPulse.position.copy(destRing.position); scene.add(destPulse);
    const dest = new T.Group(); // petits immeubles de repère
    [[-1.7, 0.7, 0.8, 1.0], [-2.4, 0.5, 0.7, 0.8]].forEach(function (b, i) {
      const m = shadowed(new T.Mesh(new T.BoxGeometry(b[2], b[1] + i * 0.2, b[3]), mat(i ? 0xefebe7 : 0xf8f6f3, { roughness: 0.9 }))); m.position.set(REC_POS.x + b[0] + 1.6, (b[1] + i * 0.2) / 2, REC_POS.z - 1.5 - i * 0.3); dest.add(m);
    });
    scene.add(dest);

    // l'environnement réfléchi est réservé à la moto, au colis et au casque ; le décor reste mat
    scene.traverse(function (o) {
      if (!o.material || !o.material.isMeshStandardMaterial) return;
      let n = o, inBike = false; while (n) { if (n === bikeRoot || n === pkg) { inBike = true; break; } n = n.parent; }
      o.material.envMapIntensity = inBike ? 1.0 : 0.12;
    });

    /* camera keyframes [p, camPos, target, fov] */
    const travelView = curve.getPointAt(lerp(uStop, deliveryU, 0.58));
    const recipientView = V(REC_POS.x + 1.15, 2.1, REC_POS.z + 5.1);
    const KF = [
      [0.00, V(-3.0, 3.5, 9.8), V(-3.1, 0.6, 0.9), 34],
      [0.20, V(-2.6, 3.3, 9.2), V(-2.4, 0.65, 0.8), 33],
      [0.34, V(2.8, 2.5, 5.9), V(0.9, 0.6, 0.9), 30],
      [0.52, V(1.6, 1.9, 5.3), V(-0.1, 0.78, 0.2), 30],
      [0.76, V(1.7, 1.9, 5.2), V(-0.2, 0.8, 0.2), 30],
      [0.84, V(travelView.x + 1.6, 2.7, travelView.z + 4.6), V(travelView.x + 0.3, 0.8, travelView.z - 0.15), 32],
      [arrivalProgress, V(REC_POS.x + 1.6, 2.5, REC_POS.z + 6.0), V(REC_POS.x - 0.35, 0.9, REC_POS.z + 0.35), 31],
      [handoffEnd, recipientView, V(REC_POS.x - 0.4, 0.98, REC_POS.z + 0.28), 29],
      [1.00, recipientView, V(REC_POS.x, 1.03, REC_POS.z + 0.13), 29]
    ];
    function camAt(p) {
      let i = 0; while (i < KF.length - 2 && p > KF[i + 1][0]) i++;
      const a = KF[i], b = KF[i + 1]; const t = smooth(clamp((p - a[0]) / (b[0] - a[0]), 0, 1));
      camera.position.lerpVectors(a[1], b[1], t);
      const tg = new T.Vector3().lerpVectors(a[2], b[2], t);
      const baseFov = lerp(a[3], b[3], t);
      const portraitFit = Math.max(1, 1.05 / camera.aspect);
      camera.fov = Math.min(80, T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(baseFov) / 2) * portraitFit)));
      camera.lookAt(tg); camera.updateProjectionMatrix();
    }

    /* progress -> distance */
    function distAt(p) {
      const sStop = uStop * L;
      if (p < 0.22) return 0;
      if (p < 0.52) return lerp(0, sStop, easeOut(seg(p, 0.22, 0.52)));
      if (p < 0.76) return sStop;
      const deliveryDistance = L * deliveryU;
      if (p < arrivalProgress) return lerp(sStop, deliveryDistance, smooth(seg(p, 0.76, arrivalProgress)));
      if (p < exitStart) return deliveryDistance;
      const exit = seg(p, exitStart, 1);
      return lerp(deliveryDistance, L, exit * exit);
    }
    const tmpV = new T.Vector3();
    const anchors = { pickup: new T.Vector3(), dest: new T.Vector3() };
    function project(v) { tmpV.copy(v).project(camera); return { x: (tmpV.x * 0.5 + 0.5) * W(), y: (-tmpV.y * 0.5 + 0.5) * H(), vis: tmpV.z < 1 }; }

    const q = new T.Quaternion(), pv = new T.Vector3();
    function render(p, time, reduced) {
      const d = distAt(p); const u = clamp(d / L, 0, 1);
      const pos = curve.getPointAt(u), tan = curve.getTangentAt(u);
      const ang = Math.atan2(-tan.z, tan.x);
      const tan2 = curve.getTangentAt(clamp(u + 0.01, 0, 1)); const ang2 = Math.atan2(-tan2.z, tan2.x);
      let dth = ang2 - ang; if (dth > Math.PI) dth -= Math.PI * 2; if (dth < -Math.PI) dth += Math.PI * 2;
      const moving = (p > 0.22 && p < 0.52) || (p > 0.76 && p < arrivalProgress) || p > exitStart;
      bikeRoot.position.set(pos.x, 0, pos.z); bikeRoot.rotation.y = ang;
      const leanTarget = clamp(-dth * 14, -0.18, 0.18) * (moving ? 1 : 0);
      lean.rotation.x = leanTarget;
      const bob = reduced ? 0 : (moving ? Math.sin(time * 14) * 0.004 : Math.sin(time * 1.6) * 0.0015);
      lean.position.y = bob;
      refs.frontWheel.rotation.z = -d / 0.33; refs.rearWheel.rotation.z = -d / 0.33;
      refs.steer.rotation.y = clamp(dth * 8, -0.25, 0.25) * (moving ? 1 : 0);
      // pencher la tête vers le commerce à l'arrêt
      const deliveryLook = smooth(seg(p, 0.89, handoffStart)) * (1 - smooth(seg(p, handoffEnd, 0.963)));
      const look = Math.max(smooth(seg(p, 0.50, 0.58)) * (1 - smooth(seg(p, 0.76, 0.82))), deliveryLook);
      refs.head.rotation.y = -0.95 * look;
      const brake = Math.sin(seg(p, 0.44, 0.52) * Math.PI) + Math.sin(seg(p, 0.87, arrivalProgress) * Math.PI);
      lean.rotation.z = -0.012 * brake;
      bikeRoot.visible = p > 0 && p < 1;

      // personnages : poses des bras et regards
      const hold1 = 0.45, hold2 = 1.15, ext1 = 1.25, ext2 = 0.2, rel1 = 0.08, rel2 = 0.12;
      const sExt = smooth(seg(p, 0.56, 0.64)), sRel = smooth(seg(p, 0.70, 0.80));
      const sA1 = lerp(lerp(hold1, ext1, sExt), rel1, sRel), sA2 = lerp(lerp(hold2, ext2, sExt), rel2, sRel);
      const sway = reduced ? 0 : Math.sin(time * 1.4) * 0.02;
      setArms(shopkeeper, sA1 + sway, sA2);
      shopkeeper.position.y = reduced ? 0 : Math.abs(Math.sin(time * 1.4)) * 0.004;
      shopkeeper.userData.refs.head.rotation.y = 0.8 * smooth(seg(p, 0.08, 0.2)) * (1 - smooth(seg(p, 0.40, 0.52))) - 0.55 * smooth(seg(p, 0.50, 0.58)) * (1 - smooth(seg(p, 0.70, 0.78)));
      const rExt = smooth(seg(p, arrivalProgress, 0.927)), rHold = smooth(seg(p, 0.931, 0.962));
      const rA1 = lerp(lerp(rel1, ext1, rExt), hold1, rHold), rA2 = lerp(lerp(rel2, ext2, rExt), hold2, rHold);
      setArms(recipient, rA1, rA2);
      recipient.userData.refs.head.rotation.y = -0.75 * smooth(seg(p, 0.80, arrivalProgress)) * (1 - smooth(seg(p, handoffStart, 0.96)));
      shopkeeper.updateMatrixWorld(true); recipient.updateMatrixWorld(true);

      // colis : mains du commerçant -> porte-bagages -> mains du destinataire
      const tr = smooth(seg(p, 0.60, 0.76));
      const tr2 = smooth(seg(p, handoffStart, handoffEnd));
      lean.updateMatrixWorld(true);
      handsMid(shopkeeper, _tA, 0.0); _tA.z += 0.1;
      const rackNow = lean.localToWorld(_tB.set(-0.82, 1.2, 0));
      handsMid(recipient, _tC, 0.0); _tC.z += 0.1;
      if (p < handoffStart) {
        pv.lerpVectors(_tA, rackNow, tr); pv.y += Math.sin(tr * Math.PI) * 0.55;
      } else {
        pv.lerpVectors(rackNow, _tC, tr2); pv.y += Math.sin(tr2 * Math.PI) * 0.4;
      }
      pkg.position.copy(pv);
      lean.getWorldQuaternion(q);
      const qa = new T.Quaternion().slerpQuaternions(new T.Quaternion(), q, tr);
      pkg.quaternion.slerpQuaternions(qa, new T.Quaternion(), tr2);
      pkg.rotation.z += (Math.sin(tr * Math.PI) * 0.3 * (1 - tr)) + Math.sin(tr2 * Math.PI) * 0.25;
      pkgRing.visible = tr < 0.02; pkgRing.scale.setScalar(1.6 + (reduced ? 0 : Math.sin(time * 3) * 0.1));
      pkgRing.material.opacity = 0.8 - tr;

      // trail / preview
      setDraw(trail, p < 0.22 ? 0 : Math.min(u, deliveryU));
      const aheadP = seg(p, 0.74, 0.8); setDraw(ahead, aheadP);
      ahead.material.opacity = 0.55 * (1 - seg(p, 0.87, arrivalProgress));

      // pins
      pinPick.position.y = 2.3 + (reduced ? 0 : Math.sin(time * 2.2) * 0.06);
      pinDest.position.y = 2.3 + (reduced ? 0 : Math.sin(time * 2.4) * 0.06);
      const pulse = reduced ? 0.5 : (time * 0.7) % 1; destPulse.scale.setScalar(1 + pulse * 1.4); destPulse.material.opacity = 0.5 * (1 - pulse);
      destRing.material.opacity = 0.35 + 0.45 * smooth(seg(p, 0.76, 1));

      camAt(p);
      renderer.render(scene, camera);

      anchors.pickup.set(SHOP_POS.x, 3.0, SHOP_POS.z); anchors.dest.set(REC_POS.x, 3.0, REC_POS.z);
      return { pickup: project(anchors.pickup), dest: project(anchors.dest) };
    }

    function resize() { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { texts.forEach(function (t) { t.userDraw(); }); });
    resize();
    return { render: render, resize: resize, canvas: renderer.domElement, renderer: renderer, dispose: function () { renderer.dispose(); } };
  }

  window.KiyaScene = { create: create };
})();
