// Everything you see: builds geometry in metres, 1 unit = 1 m. House front faces +z, lake is behind (-z).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
const GC = 6, GR = 24;               // globe centre height, radius
const HZ = 2.5;                      // house offset toward the front
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
const COL = { white: 0xf1f1ee, trim: 0xffffff, dark: 0x25282e, door: 0x2b3038, roof: 0x3a3d43, wood: 0x7a5a44, deck: 0x8b7d70, stone: 0x77736c, trunk: 0x4b4038, twig: 0x5a3f38, pine: 0x1f4a35, spruce: 0x3c6670, red: 0xb3202a, silver: 0xb9bdc4, cedar: 0xb86f3f, birch: 0xe6e2d8 };

/* ---------- geometry builder: every solid thing shares one material ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.M = null; this.g = { p: [], uv: [], a: [], b: [] } }
  at(x, y, z, ry = 0, s = 1) { this.M = x === undefined ? null : new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s)); return this }
  tri(a, b, c, col, kind = 0, can = 1, out) {
    if (this.M) { a = a.clone().applyMatrix4(this.M); b = b.clone().applyMatrix4(this.M); c = c.clone().applyMatrix4(this.M); if (out) out = out.clone().transformDirection(this.M) }
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (out && n.dot(out) < 0) { [b, c] = [c, b]; n.negate() }
    const q = new THREE.Color(col);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(q.r, q.g, q.b); this.k.push(kind, can) }
  }
  quad(a, b, c, d, col, kind, can, out) { this.tri(a, b, c, col, kind, can, out); this.tri(a, c, d, col, kind, can, out) }
  box(x, y, z, w, h, d, col, kind = 0, can = 1) { // x,z centre; y bottom
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    const P = (i, j, k) => V(i ? b : a, j ? t : y, k ? f : e);
    this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), col, kind, can, V(0, 0, 1));
    this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), col, kind, can, V(0, 0, -1));
    this.quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), col, kind, can, V(1, 0, 0));
    this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), col, kind, can, V(-1, 0, 0));
    this.quad(P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), col, kind === 1 ? 0 : kind, can, V(0, 1, 0));
    this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), col, 0, 0, V(0, -1, 0));
  }
  beam(a, b, t, col, sides = 4, t2 = t, kind = 0, can = 1) {
    const d = b.clone().sub(a).normalize(), u = (Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), w = d.clone().cross(u);
    const R = (c, r, i) => { const q = (i + .5) / sides * 6.2832; return c.clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r) };
    for (let i = 0; i < sides; i++) { const q = (i + 1) / sides * 6.2832, o = u.clone().multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); this.quad(R(a, t * .7, i), R(a, t * .7, i + 1), R(b, t2 * .7, i + 1), R(b, t2 * .7, i), col, kind, can, o) }
    if (t > .12) for (let i = 1; i < sides - 1; i++) this.tri(R(b, t2 * .7, 0), R(b, t2 * .7, i), R(b, t2 * .7, i + 1), kind === 5 ? 0xcdb48c : col, 0, can, d);
  }
  slab(a, b, c, d, t = .2, kind = 2, top = COL.roof, edge = COL.dark) { // roof plane, 4 top corners in order
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (n.y < 0) n.negate();
    const m = a.clone().add(b).add(c).add(d).multiplyScalar(.25), q = [a, b, c, d], w = q.map(v => v.clone().addScaledVector(n, -t));
    this.quad(a, b, c, d, top, kind, 1, n); this.quad(...w, COL.white, 0, 0, n.clone().negate());
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(q[i], q[j], w[j], w[i], edge, 0, 0, q[i].clone().add(q[j]).multiplyScalar(.5).sub(m)) }
  }
  // gabled volume. axis 'z': ridge runs front to back. u = across, v = along
  gable(axis, u0, u1, v0, v1, y0, eave, ridge, o = .5, wallsFrom = y0) {
    const P = axis === 'z' ? (u, v, y) => V(u, y, v) : (u, v, y) => V(v, y, u), m = (u0 + u1) / 2, s = (ridge - eave) / (m - u0);
    const cx = P(m, (v0 + v1) / 2, 0), w = u1 - u0, l = v1 - v0;
    axis === 'z' ? this.box(cx.x, wallsFrom, cx.z, w, eave - wallsFrom, l, COL.white, 1, 0) : this.box(cx.x, wallsFrom, cx.z, l, eave - wallsFrom, w, COL.white, 1, 0);
    for (const v of [v0, v1]) this.tri(P(u0, v, eave), P(u1, v, eave), P(m, v, ridge), COL.white, 1, 0, P(0, v === v0 ? -1 : 1, 0));
    const up = .24, e = eave - s * o + up;
    this.slab(P(m, v0 - o, ridge + up), P(m, v1 + o, ridge + up), P(u0 - o, v1 + o, e), P(u0 - o, v0 - o, e));
    this.slab(P(m, v0 - o, ridge + up), P(m, v1 + o, ridge + up), P(u1 + o, v1 + o, e), P(u1 + o, v0 - o, e));
  }
  // things hung on a wall: dir 0:+z 1:+x 2:-z 3:-x ; r right, u up, o out
  on(dir, x, y, z) {
    const R = [V(1, 0, 0), V(0, 0, -1), V(-1, 0, 0), V(0, 0, 1)][dir], O = [V(0, 0, 1), V(1, 0, 0), V(0, 0, -1), V(-1, 0, 0)][dir];
    const P = (r, u, o) => V(x, y + u, z).addScaledVector(R, r).addScaledVector(O, o);
    return { P, O, box: (r, u, o, w, h, d, col, kind, can) => { const c = P(r, u, o); dir % 2 ? this.box(c.x, c.y, c.z, d, h, w, col, kind, can) : this.box(c.x, c.y, c.z, w, h, d, col, kind, can) } };
  }
  pane(W, r, u, o, w, h, cols, rows, type = 0) { // glowing glass
    let q = [W.P(r - w / 2, u, o), W.P(r + w / 2, u, o), W.P(r + w / 2, u + h, o), W.P(r - w / 2, u + h, o)]; if (this.M) q = q.map(v => v.applyMatrix4(this.M));
    const s = rnd(); for (const i of [0, 1, 2, 0, 2, 3]) { this.g.p.push(q[i].x, q[i].y, q[i].z); this.g.uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); this.g.a.push(cols, rows, s, type); this.g.b.push(w, h) }
  }
  win(dir, x, y, z, w, h, { cols = 2, rows = 3, shut = 0, type = 0 } = {}) { // y = sill
    const W = this.on(dir, x, y, z), t = .11;
    W.box(0, -t - .03, .05, w + 2 * t + .1, t, .16, COL.trim); W.box(0, h, .05, w + 2 * t + .08, t + .05, .14, COL.trim);
    for (const s of [-1, 1]) { W.box(s * (w + t) / 2, 0, .05, t, h, .1, COL.trim, 0, 0); if (shut) W.box(s * (w / 2 + t + shut / 2), -.08, .05, shut, h + .16, .09, COL.dark, 0, 0) }
    this.pane(W, 0, 0, .045, w, h, cols, rows, type);
  }
  door(dir, x, y, z, w, h, { glass = 0, col = COL.door, garage = 0 } = {}) {
    const W = this.on(dir, x, y, z), t = .13;
    for (const s of [-1, 1]) W.box(s * (w + t) / 2, 0, .05, t, h, .14, COL.trim, 0, 0);
    W.box(0, h, .05, w + 2 * t + .06, t + .05, .16, COL.trim); W.box(0, 0, .02, w, h, .06, col, garage ? 7 : 0, 0);
    if (glass) this.pane(W, 0, h * .3, .06, w * .55, h * .58, 2, 3, 0);
  }
  rail(a, b, n, h = 1) { // the white X railing
    const L = (i, y) => a.clone().lerp(b, i / n).setY(a.y + y);
    for (let i = 0; i <= n; i++) { const q = L(i, 0); this.box(q.x, q.y, q.z, .16, h + .1, .16, COL.trim); this.box(q.x, q.y + h + .1, q.z, .22, .05, .22, COL.trim) }
    this.beam(L(0, h), L(n, h), .07, COL.trim); this.beam(L(0, .1), L(n, .1), .06, COL.trim);
    for (let i = 0; i < n; i++) { this.beam(L(i, .1), L(i + 1, h), .05, COL.trim); this.beam(L(i, h), L(i + 1, .1), .05, COL.trim) }
  }
  column(x, y, z, h, candy) { this.box(x, y, z, .3, h, .3, COL.trim, candy ? 4 : 0, 0); this.box(x, y, z, .4, .3, .4, COL.trim, 0, 0); this.box(x, y + h - .2, z, .4, .2, .4, COL.trim, 0, 0) }
  lantern(dir, x, y, z) { const W = this.on(dir, x, y, z); W.box(0, 0, .12, .16, .3, .16, COL.dark); W.box(0, .3, .1, .22, .06, .22, COL.dark); const p = W.P(0, .15, .24); bulb(this.M ? p.applyMatrix4(this.M) : p, 9, 1.1) }
  steps(x, z, y0, y1, w, dirz, n = 3) { for (let i = 0; i < n; i++) this.box(x, y0, z + dirz * (.18 + i * .36), w, (y1 - y0) * (1 - (i + .4) / n), .38, COL.deck, 6) }
  conifer(x, z, h, col = COL.pine, y = ground(x, z), fat = 1) {
    const L = Math.max(6, Math.round(h * 1.15)), r0 = h * .23 * fat * rr(.9, 1.1); this.beam(V(x, y - .3, z), V(x, y + h * .5, z), h * .022, COL.trunk, 5, h * .012);
    const S = 9, tw = rnd() * 6;
    for (let l = 0; l < L; l++) {
      const f = l / L, yb = y + h * (.09 + .84 * f), rad = r0 * (1 - f) ** .85 + h * .012, ap = V(x, yb + h * .84 / L * 1.75, z), pts = [];
      for (let i = 0; i < S * 2; i++) { const q = i / (S * 2) * 6.2832 + tw + l * .9, rd = rad * (i % 2 ? .6 : rr(.86, 1.12)); pts.push(V(x + Math.cos(q) * rd, yb - (i % 2 ? -.02 : rad * .3), z + Math.sin(q) * rd)) }
      const cc = new THREE.Color(col).multiplyScalar(rr(.8, 1.15) * (.75 + f * .4));
      for (let i = 0; i < S * 2; i++) this.tri(ap, pts[(i + 1) % (S * 2)], pts[i], cc, 8, 1, V(0, 1, 0));
    }
  }
  bare(x, z, h, col = COL.trunk, y = ground(x, z), kind = 0) {
    const grow = (a, d, len, t, n) => { const b = a.clone().addScaledVector(d, len); this.beam(a, b, t, col, n > 2 ? 5 : 3, t * .68, kind, .9); if (!n) return; const m = n > 2 ? 3 : 2 + (rnd() > .6); for (let i = 0; i < m; i++) grow(a.clone().lerp(b, i ? rr(.6, 1) : 1), d.clone().add(V(rr(-.75, .75), rr(.0, .45), rr(-.75, .75))).normalize(), len * rr(.55, .8), t * .62, n - 1) };
    grow(V(x, y - .2, z), V(rr(-.08, .08), 1, rr(-.08, .08)).normalize(), h * .36, h * .028, 4);
  }
  bush(x, z, s, col = COL.twig, y = ground(x, z)) { for (let i = 0; i < 26; i++) { const q = rnd() * 6.28, l = s * rr(.6, 1.1), b = V(x + Math.cos(q) * l * .6, y + l, z + Math.sin(q) * l * .6); this.beam(V(x + Math.cos(q) * .15 * s, y - .05, z + Math.sin(q) * .15 * s), b, .02, col, 3, .009) } }
  rock(x, z, s, y = ground(x, z), col = COL.stone) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, m = {}; const sx = s * rr(.9, 1.3), sy = s * rr(.5, .7), sz = s * rr(.8, 1.1);
    const v = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(a => a.toFixed(2)).join(); m[k] ??= rr(.82, 1.12); return V(x + p.getX(i) * sx * m[k], y + p.getY(i) * sy * m[k], z + p.getZ(i) * sz * m[k]) };
    for (let i = 0; i < p.count; i += 3) { const a = v(i), b = v(i + 1), c = v(i + 2); this.tri(a, b, c, col, 0, .95, a.clone().add(b).add(c).divideScalar(3).sub(V(x, y, z))) }
  }
  ball(x, y, z, r, col, can = .5) { const g = new THREE.IcosahedronGeometry(r, r < .15 ? 0 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const q = [0, 1, 2].map(j => V(p.getX(i + j) + x, p.getY(i + j) + y, p.getZ(i + j) + z)); this.tri(...q, col, 0, can, q[0].clone().sub(V(x, y, z))) } }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('kd', this.k, 2);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

/* ---------- lights strung on things: palette slot 0-4 colour cycle, 9 = always warm ---------- */
const bulbs = { p: [], s: [], c: [], ph: [], sh: null };
let bulbN = 0; const bOff = V(0, 0, 0);
function bulb(p, slot = bulbN++ % 5, size = .62) { bulbs.p.push(p.x + bOff.x, p.y + bOff.y, p.z + bOff.z); bulbs.c.push(slot); bulbs.s.push(size); bulbs.ph.push(rnd() * 6.283) }
function string(a, b, sag = 0, gap = .42) { const n = Math.max(1, Math.round(a.distanceTo(b) / gap)); for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); bulb(p) } }
function treeLights(x, y, z, h, r, n, size = .6) { for (let i = 0; i < n; i++) { const f = (i + .5) / n, q = i * 2.39996; const R = r * (1 - f) ** .85 + .05; bulb(V(x + Math.cos(q) * R, y + h * (.1 + .86 * f), z + Math.sin(q) * R), undefined, size) } }

const lakeZ = x => -14.6 - 1.1 * Math.sin(x * .28 + 1) - .02 * x * x * .5;
function ground(x, z) {
  const back = -1.5 * smooth(-4, -11, z), n = Math.sin(x * .5 + z * .3) * .08 + Math.sin(x * .9 - z * .7) * .05;
  const hill = 1.7 * smooth(-15, -21, x) * smooth(-14, -3, z) + .7 * smooth(12, 19, x) * smooth(-9, 0, z) * smooth(12, 2, z);
  const lake = smooth(lakeZ(x) + 1.8, lakeZ(x) - .5, z);
  return (back + n * smooth(6.8, 9.5, Math.hypot(x * .45, z * .8)) + hill) * (1 - lake) - 2.35 * lake;
}

/* ---------- the house, from the photos ---------- */
function buildHouse(b) {
  const y0 = -1.9;
  // garage wing, ridge front to back
  b.gable('z', -11, -4, -5.5, 5, 5.3, 5.3, 8.5, .5, y0);
  for (const x of [-8.95, -6.05]) b.win(0, x, 3.95, 5, .8, 1.35, { shut: .5 });
  b.slab(V(-11.4, 3.95, 5), V(-3.7, 3.95, 5), V(-3.7, 3.15, 6.9), V(-11.4, 3.15, 6.9), .2, 3);
  b.box(-7.5, 2.72, 6.45, 7.3, .28, .3, COL.trim, 0, 0); for (const x of [-10.95, -7.5, -4.05]) b.column(x, -.05, 6.45, 2.8);
  for (const x of [-9.25, -5.75]) b.door(0, x, 0, 5, 2.7, 2.35, { garage: 1 });
  for (const z of [3.7, 2.2]) b.win(1, -4, 1, z, .8, 1.4);
  for (const z of [2.3, -2.4]) { b.win(3, -11, 4, z, 1.5, 1.35, { cols: 2, rows: 1 }); b.box(-10.9, 5.2, z, .3, .85, 2.1, COL.white, 1, 0); b.slab(V(-8.9, 7.35, z - 1.3), V(-8.9, 7.35, z + 1.3), V(-11.75, 6.1, z + 1.3), V(-11.75, 6.1, z - 1.3), .2) }
  // lean-to and side door
  b.box(-12.5, y0, .8, 3, 2.6 - y0, 3.6, COL.white, 1, 0);
  for (const s of [-1, 2.6]) b.tri(V(-14, 2.6, s), V(-11, 2.6, s), V(-11, 3.4, s), COL.white, 1, 0, V(0, 0, s > 0 ? 1 : -1));
  b.slab(V(-10.95, 3.65, -1.4), V(-10.95, 3.65, 3), V(-14.5, 2.75, 3), V(-14.5, 2.75, -1.4));
  b.door(0, -12.5, 0, 2.6, 2.05, 2.15, { garage: 1 }); b.win(3, -14, .9, 1.2, .75, 1.3);
  b.door(3, -11, -.1, -3.7, .95, 2.1, { glass: 1, col: 0xdfe3e6 }); b.lantern(3, -11, 1.5, -2.6); b.slab(V(-11, 3.2, -5.3), V(-11, 3.2, -1.4), V(-12.1, 2.8, -1.4), V(-12.1, 2.8, -5.3), .18);
  // cupola
  b.box(-7.5, 7.7, 2.6, 1.25, 1.1, 1.25, COL.white, 1, 0); b.box(-7.5, 8.8, 2.6, 1.1, .85, 1.1, COL.trim, 0, 0);
  for (let d = 0; d < 4; d++) { const o = [[0, .55], [.55, 0], [0, -.55], [-.55, 0]][d]; b.win(d, -7.5 + o[0], 8.98, 2.6 + o[1], .5, .5, { rows: 2 }) }
  b.box(-7.5, 9.65, 2.6, 1.6, .1, 1.6, COL.dark); const ap = V(-7.5, 10.45, 2.6), Q = [[-.8, -.8], [.8, -.8], [.8, .8], [-.8, .8]].map(q => V(-7.5 + q[0], 9.75, 2.6 + q[1]));
  for (let i = 0; i < 4; i++) b.tri(Q[i], Q[(i + 1) % 4], ap, COL.roof, 0, 1, V(0, 1, 0));
  // connector
  b.gable('x', -4, 1, -5.5, 1, 5.2, 5.2, 7.35, .4, y0);
  for (const x of [-2.9, -1.2]) b.win(0, x, 3.95, 1, .55, .65, { rows: 2 });
  b.slab(V(-4, 3.55, 1), V(-.1, 3.55, 1), V(-.1, 3.1, 2.05), V(-4, 3.1, 2.05), .18, 3);
  b.win(0, -2.6, 1.35, 1, .6, 1, { shut: .4 }); b.door(0, -.85, .5, 1, .95, 2.15, { glass: 1 }); b.lantern(0, -1.62, 1.95, 1); b.box(-.9, -.4, 1.8, 1.8, .9, 1.6, COL.deck, 6); b.steps(-.9, 2.6, -.3, .4, 1.8, 1, 2);
  // main house
  b.gable('x', -5.7, 1, 0, 10, 5.7, 5.7, 9.3, .55, y0);
  b.win(0, 1.9, 4, 1, 1.5, 1.2, { cols: 4, shut: .5 }); b.win(0, 8.1, 4, 1, 1.5, 1.2, { cols: 4, shut: .5 });
  b.door(0, 5, 3.5, 1, 1.7, 2, { glass: 1 }); b.lantern(0, 3.75, 4.6, 1); b.lantern(0, 6.25, 4.6, 1);
  for (const x of [1.35, 3.05, 7, 8.7]) b.win(0, x, 1.05, 1, .72, 1.5, { shut: .4 });
  b.door(0, 5.05, .5, 1, 1.6, 2.2, { glass: 1 }); b.lantern(0, 4, 1.7, 1); b.lantern(0, 6.12, 1.7, 1);
  // porch and balcony
  b.box(5.05, .3, 2.35, 10.9, .22, 2.75, COL.deck, 6, .25); b.box(5.05, -1, 3.5, 10.8, 1.3, .1, 0x6b4034, 6, 0);
  b.box(5.05, 2.98, 3.45, 10.8, .5, .36, COL.trim, 0, 0); b.box(5.05, 3.3, 2.3, 11, .24, 2.8, COL.trim, 0, .9); b.box(5.05, 3.26, 2.35, 11.1, .08, 2.95, COL.dark, 0, 0);
  for (const x of [-.12, 10.2]) b.box(x, 2.98, 2.3, .3, .5, 2.4, COL.trim, 0, 0);
  b.rail(V(-.35, 3.54, 3.6), V(10.45, 3.54, 3.6), 6); b.rail(V(10.45, 3.54, 3.6), V(10.45, 3.54, 1.1), 1); b.rail(V(-.35, 3.54, 3.6), V(-.35, 3.54, 1.1), 1);
  for (const x of [0, 3.35, 6.75, 10.1]) { b.column(x, .5, 3.45, 2.5, 1); b.column(x + (x > 9 ? -.45 : .45), .5, 3.45, 2.5) }
  b.steps(5.05, 3.7, -.3, .42, 2.7, 1);
  const chair = (x, z, y, q) => { b.at(x, y, z, q); b.box(0, .32, 0, .62, .07, .6, COL.dark); b.quad(V(-.3, .35, -.25), V(.3, .35, -.25), V(.34, 1.1, -.52), V(-.34, 1.1, -.52), COL.dark, 0, 0, V(0, 0, 1)); b.quad(V(-.3, .35, -.27), V(.3, .35, -.27), V(.34, 1.1, -.54), V(-.34, 1.1, -.54), COL.dark, 0, 0, V(0, 0, -1)); for (const s of [-.36, .36]) { b.box(s, .56, .02, .13, .05, .74, COL.dark); b.box(s, 0, .3, .07, .57, .07, COL.dark) } b.at() };
  chair(1.5, 2.1, .5, .2); chair(2.9, 2.1, .5, -.1); chair(7.4, 2.1, .5, .1); chair(9, 2.1, .5, -.2); chair(3.1, 2.3, 3.54, .2); chair(6.9, 2.3, 3.54, -.2);
  for (const x of [3.7, 6.4]) { b.box(x, .5, 1.6, .3, .3, .3, COL.dark); b.conifer(x, 1.6, 1.1, COL.pine, .75); treeLights(x, .75, 1.6, 1.1, .26, 16, .34) }
  // right wing with porches front and rear
  b.box(12.4, y0, -3.1, 5.2, 3.1 - y0, 6.6, COL.white, 1, 0); b.gable('x', -8.4, 2.2, 9.9, 15, 3.1, 3.12, 6.9, .45, 3);
  b.box(12.6, .3, 1.2, 4.9, .22, 2.1, COL.deck, 6, .4); b.box(12.6, -1.6, 1.2, 4.8, 1.9, 2, 0x6b4034, 6, 0); b.column(14.75, .5, 1.95, 2.55); b.steps(12, 2.3, -.3, .42, 2.4, 1);
  b.door(0, 11.9, .5, .2, .95, 2.1, { glass: 1 }); b.win(0, 13.6, 1.5, .2, .55, .7, { rows: 2 }); b.lantern(0, 12.75, 1.75, .2);
  b.box(12.6, -.1, -7.4, 4.9, .6, 2.1, COL.deck, 6, .4); b.column(14.75, .5, -8.1, 2.55); b.door(2, 12, .5, -6.4, .95, 2.1, { glass: 1 }); b.lantern(2, 13, 1.75, -6.4); b.steps(13, -8.4, -1.6, .4, 3, -1, 5);
  b.door(1, 15, .1, -3.1, 1.9, 2.1, { garage: 1 }); b.win(1, 15, 4.1, -3.1, .8, 1.3, { shut: .5 });
  b.beam(V(15, 3.05, -3.1), V(15.5, 3.15, -3.1), .04, COL.dark); b.box(15.55, 2.75, -3.1, .3, .3, .3, COL.dark); bulb(V(15.55, 2.65, -3.1), 9, 1.3);
  for (const z of [-.6, -5.6]) { for (const s of [-.4, 0, .4]) b.beam(V(15.08, 0, z + s), V(15.08, 2.6, z + s), .025, 0x5a4a40, 3); for (const y of [.5, 1.4, 2.3, 2.6]) b.beam(V(15.08, y, z - .4), V(15.08, y, z + .4), .025, 0x5a4a40, 3) }
  // chimneys and vents
  const chim = (x, z, y, w = 1, d = 1.15) => { b.box(x, y0, z, w, y - y0, d, COL.white, 1, 0); b.box(x, y, z, w + .14, .1, d + .14, COL.dark); b.beam(V(x, y, z), V(x, y + .6, z), .2, COL.silver, 8); b.beam(V(x, y + .6, z), V(x, y + .7, z), .28, COL.dark, 8) };
  chim(10.45, -3.7, 10.3); chim(-.45, -3.9, 9.6); chim(-3.6, -5.6, 8.6);
  for (const [x, y, z] of [[3.2, 9.1, -2.8], [6.8, 9.1, -2.8], [12.6, 6.7, -3.5], [-7.9, 8.4, -2.2], [-2.6, 7.2, -2.6]]) { b.box(x, y, z, .3, .5, .3, COL.dark); for (const i of [0, 1, 2]) b.box(x, y + .4 + i * .1, z, .52, .05, .52, COL.dark) }
  // rear: main
  b.box(5, y0, -6.45, 10, 3.15 - y0, 1.6, COL.white, 1, 0); b.slab(V(0, 3.95, -5.7), V(10, 3.95, -5.7), V(10, 3, -7.75), V(0, 3, -7.75));
  b.win(2, 8.1, 4.1, -5.7, 2, 1.15, { cols: 3, rows: 1 }); b.win(2, 5, 4.05, -5.7, .5, 1.2, { cols: 1, rows: 1 }); b.win(2, 2.1, 4.1, -5.7, 1.8, 1.15, { cols: 3, rows: 1 });
  b.win(2, 8.7, 1, -7.25, 1.95, 1.35, { cols: 3, rows: 1 }); b.win(2, 6.4, 1, -7.25, 1.95, 1.35, { cols: 3, rows: 1, type: 1 }); b.win(2, 4.65, .5, -7.25, 1.15, 1.95, { cols: 2, rows: 1 }); b.lantern(2, 5.3, 1.8, -7.25);
  b.steps(4.75, -7.35, -1.7, .4, 1.5, -1, 6);
  // kitchen bump-out with the wreath window
  b.box(1.9, y0, -8.4, 4, 3 - y0, 2.4, COL.white, 1, 0); b.slab(V(-.4, 3.65, -7), V(4.3, 3.65, -7), V(4.3, 3, -10.05), V(-.4, 3, -10.05), .2, 3);
  b.win(2, 1.9, .95, -9.6, 2.9, 1.45, { cols: 3, rows: 1 }); b.win(1, 3.9, 1, -8.4, .9, 1.3, { cols: 2, rows: 1 });
  for (const [x, w] of [[8.5, 1.4], [6.5, 1.3]]) b.win(2, x, -1.05, -7.25, w, .55, { cols: 2, rows: 1 }); b.win(2, 1.9, -1.05, -9.6, 2.2, .55, { cols: 3, rows: 1 });
  wreath(b, 1.9, 1.75, -9.72, .36, 2);
  // screened porch with roof deck
  b.box(-5.65, y0, -7.8, 11.2, 2.95 - y0, 4.6, COL.trim, 0, 0); b.box(-5.65, y0, -7.8, 11.3, .4 - y0, 4.7, COL.white, 1, 0);
  for (const x of [-9.6, -6.6, -3.7]) b.win(2, x, .55, -10.1, 2.45, 2, { cols: 3, rows: 4, type: 2 }); b.win(2, -1.1, .45, -10.1, .85, 2.1, { cols: 1, rows: 4, type: 2 });
  b.win(3, -11.25, .55, -8.6, 2.2, 2, { cols: 3, rows: 4, type: 2 }); b.win(3, -11.25, .45, -6.3, .8, 2.1, { cols: 1, rows: 4, type: 2 });
  b.steps(-1.1, -10.1, -1.7, .35, 1.8, -1, 5); b.steps(-6.3, 0, 0, 0, 0, 1, 0);
  b.slab(V(-10.8, 3.4, -9.7), V(-.2, 3.4, -9.7), V(-.2, 2.95, -10.6), V(-11.75, 2.95, -10.6), .14, 3); b.slab(V(-10.8, 3.4, -9.7), V(-10.8, 3.4, -5.5), V(-11.75, 2.95, -5.5), V(-11.75, 2.95, -10.6), .14, 3);
  b.box(-5.6, 3.2, -7.7, 11, .4, 4.4, COL.trim, 0, .8);
  b.rail(V(-11, 3.6, -9.8), V(-.2, 3.6, -9.8), 6); b.rail(V(-11, 3.6, -9.8), V(-11, 3.6, -5.6), 3);
  b.win(2, -7.6, 3.95, -5.5, 2.2, 1.1, { cols: 3, rows: 1 }); 
  for (let i = 0; i < 18; i++) b.beam(V(rr(-2.9, -2.3), -1.5 + (i % 6) * .22, -10.3), V(rr(-2.9, -2.3), -1.5 + (i % 6) * .22, -11), .11, i % 2 ? 0x6e4a31 : 0x8a6545, 5);
  wreath(b, 5.05, 1.85, 1.16, .26, 0); wreath(b, -7.5, 6.35, 5.14, .5, 0);
  // light strings along the edges
  string(V(-11.6, 5.05, 5.6), V(-7.5, 8.8, 5.6)); string(V(-7.5, 8.8, 5.6), V(-3.4, 5.05, 5.6)); string(V(-11.4, 3, 7), V(-3.7, 3, 7));
  string(V(-3.6, 4.95, 1.6), V(-.5, 4.95, 1.6)); string(V(-.5, 5.2, 1.7), V(10.5, 5.2, 1.7)); string(V(-.35, 4.55, 3.7), V(10.45, 4.55, 3.7), 0, .5);
  string(V(10.6, 2.95, 2.75), V(15.5, 2.95, 2.75)); string(V(15.55, 2.95, 2.75), V(15.55, 7.1, -3.1)); string(V(15.55, 7.1, -3.1), V(15.55, 2.95, -8.95)); string(V(10.6, 5.35, 1.6), V(10.6, 9.5, -2.35));
  string(V(-11.7, 2.85, -10.7), V(-.2, 2.85, -10.7)); string(V(-.4, 5.2, -6.35), V(10.5, 5.2, -6.35)); string(V(-14.6, 2.6, 3.05), V(-14.6, 2.6, -1.4));
}
function wreath(b, x, y, z, r, dir) { for (let i = 0; i < 22; i++) { const q = i / 22 * 6.283, c = V(x + Math.cos(q) * r, y + Math.sin(q) * r, z); b.rockish(c, r * .3); if (i % 4 === 0) bulb(c.clone().add(V(0, 0, dir ? -.1 : .1)), undefined, .34) } b.box(x, y - r - .16, z + (dir ? -.08 : .08), .3 * r / .36, .2, .08, COL.red, 0, 0) }
Build.prototype.rockish = function (c, s) { const o = [V(s, 0, 0), V(0, s, 0), V(0, 0, s), V(-s, 0, 0), V(0, -s, 0), V(0, 0, -s)].map(v => v.applyAxisAngle(V(.5, .7, .5).normalize(), rnd() * 6).add(c)); for (const [i, j, k] of [[0, 1, 2], [0, 1, 5], [0, 4, 2], [0, 4, 5], [3, 1, 2], [3, 1, 5], [3, 4, 2], [3, 4, 5]]) this.tri(o[i], o[j], o[k], rnd() > .5 ? 0x2a5a38 : 0x1f4a2e, 0, .4, o[i].clone().add(o[j]).add(o[k]).sub(c.clone().multiplyScalar(3))) };

/* ---------- the grounds ---------- */
const PH = [13.2, 13.4, -.42], TREE = [13, -11.4], FIRE = [8, -12.7], SNOWMAN = [-1.6, 12.6];
function buildGrounds(b) {
  // playhouse with its cupola, arch and picket fence
  b.at(PH[0], ground(PH[0], PH[1]) - .05, PH[1], PH[2]);
  b.gable('x', -1.2, 1.2, -1.75, 1.75, 1.5, 1.5, 2.6, .25, -.3); b.door(0, 0, 0, 1.2, .7, 1.3, { glass: 1 });
  for (const x of [-1.1, 1.1]) b.win(0, x, .55, 1.2, .5, .65, { rows: 2, shut: .1 }); b.win(3, -1.75, .55, 0, .5, .65); b.win(1, 1.75, .55, 0, .5, .65);
  b.box(0, 2.5, 0, .34, .5, .34, COL.trim, 0, 0); b.box(0, 3, 0, .5, .06, .5, COL.dark); for (const s of [0, 1, 2, 3]) { const q = s * 1.5708, r = q + 1.5708; b.tri(V(Math.cos(q + .785) * .34, 3.05, Math.sin(q + .785) * .34), V(Math.cos(r + .785) * .34, 3.05, Math.sin(r + .785) * .34), V(0, 3.35, 0), COL.roof, 0, 1, V(0, 1, 0)) }
  for (let i = -12; i <= 12; i++) if (Math.abs(i) > 2) { b.box(i * .2, 0, 2.6, .1, .62, .04, COL.trim); }
  for (const s of [-1, 1]) { b.box(s * 1.45, .2, 2.57, 1.9, .06, .04, COL.trim); b.box(s * 1.45, .45, 2.57, 1.9, .06, .04, COL.trim); for (let i = 0; i < 7; i++) b.box(s * 2.4, 0, 2.6 - i * .2, .04, .62, .1, COL.trim); for (const z of [2.45, 2.75]) b.box(s * .42, 0, z, .07, 1.35, .07, COL.trim) }
  for (const z of [2.45, 2.75]) for (let i = 0; i < 8; i++) { const A = i / 8 * Math.PI, B = (i + 1) / 8 * Math.PI; b.beam(V(Math.cos(A) * .42, 1.35 + Math.sin(A) * .42, z), V(Math.cos(B) * .42, 1.35 + Math.sin(B) * .42, z), .06, COL.trim) }
  const M = b.M, L = (x, y, z) => V(x, y, z).applyMatrix4(M); b.at();
  string(L(-2, 1.35, 1.5), L(2, 1.35, 1.5), 0, .3); string(L(-2.4, .66, 2.62), L(-.5, .66, 2.62), .06, .3); string(L(.5, .66, 2.62), L(2.4, .66, 2.62), .06, .3); for (let i = 0; i <= 8; i++) { const A = i / 8 * Math.PI; bulb(L(Math.cos(A) * .45, 1.38 + Math.sin(A) * .45, 2.8), undefined, .45) }
  // front garden: spruce, sapling, hedge, driveway stakes
  b.conifer(8.6, 10, 4.6, COL.spruce, undefined, 1.25); treeLights(8.6, ground(8.6, 10), 10, 4.6, 1.42, 95, .42);
  b.bare(3.2, 11.2, 3.6, 0x6a5a52); for (let i = 0; i < 20; i++) { const x = rr(2, 9.5), z = 13.6 + Math.sin(x * .6) * .5 + rr(0, 2.6); b.bush(x, z, rr(.6, 1.05)) }
  for (const x of [-3.4, .7, 2.6, 8.2, 9.8]) for (let i = 0; i < 26; i++) b.rockish(V(x + rr(-.6, .6), rr(.08, .5), 7 + rr(-.3, .35)), .15);
  for (const [x, z] of [[-3, 11], [-2.2, 15.4], [-12.6, 9.4], [-13, 13], [-1.6, 18.6]]) { const y = ground(x, z); b.beam(V(x, y, z), V(x + .05, y + 1.1, z), .035, 0xe0572e, 4) }
  // snowman
  { const [x, z] = SNOWMAN, y = ground(x, z); b.ball(x, y + .5, z, .62, 0xf4f8ff, 0); b.ball(x, y + 1.3, z, .45, 0xf4f8ff, 0); b.ball(x, y + 1.92, z, .32, 0xf4f8ff, 0);
    b.beam(V(x, y + 1.92, z + .28), V(x + .05, y + 1.88, z + .66), .06, 0xe67a22, 5, .01); for (const s of [-.11, .11]) b.ball(x + s, y + 2.02, z + .28, .04, 0x111111, 0); for (const h of [1.12, 1.32, 1.5]) b.ball(x, y + h, z + .44, .04, 0x111111, 0);
    for (let i = 0; i < 10; i++) { const A = i / 10 * 6.283, B = (i + 1) / 10 * 6.283; b.beam(V(x + Math.cos(A) * .31, y + 1.66, z + Math.sin(A) * .31), V(x + Math.cos(B) * .31, y + 1.66, z + Math.sin(B) * .31), .13, COL.red) } b.beam(V(x + .16, y + 1.66, z + .34), V(x + .24, y + 1.1, z + .5), .11, COL.red);
    b.beam(V(x, y + 2.16, z), V(x, y + 2.2, z), .5, COL.dark, 12); b.beam(V(x, y + 2.18, z), V(x, y + 2.6, z), .32, COL.dark, 12); for (const s of [-1, 1]) b.beam(V(x + s * .38, y + 1.4, z), V(x + s * .95, y + 1.75, z + .1), .05, COL.trunk, 4, .03) }
  // back garden: fire pit in its ring of stone, garland on posts, birdhouses, birch logs
  { const [x, z] = FIRE; for (let i = 0; i < 9; i++) { const q = Math.PI * (1.02 + i / 8 * .96); b.rock(x + Math.cos(q) * 2.7, z + Math.sin(q) * 1.5, .48) } const y = ground(x, z); for (let i = 0; i < 10; i++) { const A = i / 10 * 6.283, B = (i + 1) / 10 * 6.283; b.beam(V(x + Math.cos(A) * .8, y + .32, z + Math.sin(A) * .8), V(x + Math.cos(B) * .8, y + .32, z + Math.sin(B) * .8), .08, COL.dark) } for (let i = 0; i < 5; i++) { const q = i * 1.26; b.beam(V(x + Math.cos(q) * .55, y + .05, z + Math.sin(q) * .55), V(x - Math.cos(q) * .1, y + .5, z - Math.sin(q) * .1), .13, 0x5b3a26, 5) } }
  { let last; for (let i = 0; i <= 6; i++) { const x = 3.4 + i * 1.7, z = -14.6 - Math.sin(i / 6 * Math.PI) * .7 + .4, y = Math.max(ground(x, z), -1.7), p = V(x, y + 1.75, z); b.beam(V(x, y - .4, z), p, .05, 0x4a3a34, 5); if (last) { string(last, p, .2, .24); for (let k = 0; k < 22; k++) { const t = k / 21, c = last.clone().lerp(p, t); c.y -= .8 * t * (1 - t) + rr(-.03, .05); b.rockish(c, .085) } } last = p } }
  b.conifer(TREE[0], TREE[1], 3, 0x2a5a3c); treeLights(TREE[0], ground(...TREE), TREE[1], 3.05, .72, 120, .42); b.ball(TREE[0], ground(...TREE) + 3.05, TREE[1], .13, 0xffe08a, 0); bulb(V(TREE[0], ground(...TREE) + 3.1, TREE[1]), 9, 2);
  { const x = 4.6, z = -12.9, y = ground(x, z); [[0, 0, 1.5], [.5, .1, 1.1], [-.5, .1, 1.05], [.1, .45, .7], [-.3, .5, .35], [.85, .4, .2]].forEach(([dx, dz, h], i) => { b.beam(V(x + dx, y - .2, z + dz), V(x + dx, y + h, z + dz), .22, COL.birch, 7, .22, 5); b.box(x + dx, y + h, z + dz, .4, .32, .34, i % 3 ? 0xe9ebe4 : 0xcfe0d2); b.slab(V(x + dx, y + h + .6, z + dz - .24), V(x + dx, y + h + .6, z + dz + .24), V(x + dx - .3, y + h + .3, z + dz + .24), V(x + dx - .3, y + h + .3, z + dz - .24), .04, 0, 0xa8483c, 0xa8483c); b.slab(V(x + dx, y + h + .6, z + dz - .24), V(x + dx, y + h + .6, z + dz + .24), V(x + dx + .3, y + h + .3, z + dz + .24), V(x + dx + .3, y + h + .3, z + dz - .24), .04, 0, 0xa8483c, 0xa8483c); b.ball(x + dx, y + h + .17, z + dz + .16, .06, 0x111111, 0) }) }
  { const x = 1.6, z = -12.9, y = ground(x, z); for (const [dx, dz, h] of [[0, 0, 1.2], [-.45, .1, .95], [.4, .25, .7], [-.1, .5, .3], [.75, 0, .5]]) b.beam(V(x + dx, y - .2, z + dz), V(x + dx, y + h, z + dz), .26, COL.birch, 8, .26, 5) }
  // black sauna and hot tub on their deck
  { const x = -14.6, z = -9.6, y = ground(x, z); b.box(x + .6, y - .8, z - .7, 5.6, 1, 4.6, COL.deck, 6); const d = y + .2; b.box(x - .9, d, z, 2, 2.6, 2.4, 0x23262b, 1, 0); b.box(x + .2, d + 2.25, z, 4.2, .42, 2.7, 0x23262b, 1, 1); for (const s of [-1.1, 1.1]) b.box(x + 2, d, z + s, .22, 2.3, .22, 0x23262b);
    b.box(x + .8, d, z, 1.4, 2.3, 2, 0x23262b, 1, 0); { const W = b.on(1, x + 1.5, d, z); W.box(0, 0, .04, .8, 2, .08, COL.cedar, 6, 0); b.pane(W, 0, .35, .09, .3, 1.4, 1, 1, 0) }
    b.box(x + 2.2, d, z - 2.1, 1.9, .75, 1.6, 0x8c9094); b.box(x + 2.2, d + .75, z - 2.1, 2, .14, 1.7, 0xb5b3ac) }
  // gazebo by the water
  { const x = -6.4, z = -12.5, y = ground(x, z); b.box(x, y - .3, z, 3, .7, 2.6, 0x4a4f58); for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(x + i * 1.42, y, z + j * 1.22, .14, 2, .14, COL.dark); b.box(x, y + .4, z, 2.7, 1.5, 2.3, 0x2a3038, 0, 0); for (const d of [0, 2, 3]) { const W = b.on(d, x + (d === 3 ? -1.36 : 0), y + .5, z + [1.16, 0, -1.16, 0][d]); b.pane(W, 0, 0, .02, d === 3 ? 2.1 : 2.5, 1.35, 3, 2, 2) } b.box(x, y + 1.95, z, 3.1, .1, 2.7, COL.dark); const A = V(x, y + 2.95, z), q = [[-1.65, -1.45], [1.65, -1.45], [1.65, 1.45], [-1.65, 1.45]].map(c => V(x + c[0], y + 2.05, z + c[1])); for (let i = 0; i < 4; i++) b.tri(q[i], q[(i + 1) % 4], A, 0x3a4048, 3, 1, V(0, 1, 0)); string(V(x - 1.6, y + 2, z - 1.4), V(x + 1.6, y + 2, z - 1.4)); string(V(x - 1.6, y + 2, z + 1.4), V(x + 1.6, y + 2, z + 1.4)) }
  b.rock(-1.6, -11.6, 1.15); b.rock(-1.2, -14.6, .7, -1.55); b.rock(-2.3, -15.6, .6, -1.6); b.rock(-9, -14.6, .6, -1.6); b.rock(-18.2, 3, .9); b.rock(-17.6, 5.6, .6); b.rock(-19.2, -.5, 1);
  { const x = -.2, z = -14.1, y = Math.max(ground(x, z), -1.6); b.box(x, y + .4, z, 1.4, .1, .4, COL.deck, 6); for (const s of [-.5, .5]) b.box(x + s, y - .2, z, .12, .65, .36, COL.dark) }
  // stepping stones
  for (let i = 0; i < 9; i++) { const x = 4.8 + Math.sin(i) * .4 - i * .5, z = -7.8 - i * .52; b.beam(V(x, ground(x, z) - .1, z), V(x, ground(x, z) + .05, z), .42, 0x6d6a66, 7, .42, 0, .35) }
  // deer by the trees
  const deer = (x, z, q, s = 1) => { b.at(x, ground(x, z), z, q, s); const c = 0x8a6242; b.beam(V(-.5, .95, 0), V(.5, 1, 0), .36, c, 7, .32); for (const [i, j] of [[-.45, -.12], [-.45, .12], [.42, -.12], [.42, .12]]) b.beam(V(i, .95, j), V(i, 0, j), .1, c, 4, .06); b.beam(V(.45, 1.05, 0), V(.8, 1.65, 0), .2, c, 6, .14); b.beam(V(.75, 1.7, 0), V(1.12, 1.6, 0), .17, c, 6, .09); b.beam(V(-.55, 1.05, 0), V(-.68, .9, 0), .1, 0xf2ece2, 4, .04); for (const s of [-1, 1]) { b.beam(V(.78, 1.78, s * .06), V(.7, 1.9, s * .2), .06, c, 4, .02); b.beam(V(.8, 1.78, s * .05), V(.72, 2.15, s * .28), .035, 0xcbb592, 4, .02); b.beam(V(.75, 2, s * .18), V(.95, 2.2, s * .25), .03, 0xcbb592, 4, .02) } b.at() };
  deer(-15.6, 10.4, -.5); deer(-17, 12, .3, .8);
  // forest around the rim: dense at the back corners, open at the front, low far shore
  const put = [], free = (x, z, d) => put.every(p => Math.hypot(p[0] - x, p[1] - z) > d);
  for (let i = 0; i < 900 && put.length < 62; i++) {
    const q = rr(-Math.PI, Math.PI), r = rr(17.4, 21.6), x = Math.sin(q) * r, z = Math.cos(q) * r, a = Math.abs(q);
    if (a < .62 || z < lakeZ(x) + 1 || (Math.hypot(x - PH[0], z - PH[1]) < 4.4) || Math.hypot(x + 14, z + 10.4) < 4.3 || Math.hypot(x - 11, z + 12) < 5 || Math.hypot(x + 16, z - 11) < 2.4 || !free(x, z, 1.75)) continue;
    put.push([x, z]); const lim = Math.sqrt(Math.max(1, GR * GR - r * r)) + GC - ground(x, z) - 1.2, h = Math.min(lim * .86, a < 1.2 ? rr(2.5, 6) : rr(6, 12.5));
    rnd() > .24 ? b.conifer(x, z, h, rnd() > .85 ? COL.spruce : COL.pine) : b.bare(x, z, h * .95, rnd() > .6 ? COL.birch : 0x5f544c, undefined, 0);
  }
  for (let i = 0; i < 26; i++) { const q = Math.PI + rr(-.62, .62), r = 22.1, x = Math.sin(q) * r, z = Math.cos(q) * r; b.conifer(x, z, rr(1.8, 3.6), 0x1a3d30, -1.75) }
}
function buildVane() { // rooster weathervane
  const b = new Build(), c = 0x14161a; b.beam(V(0, 0, 0), V(0, 1.1, 0), .06, c, 6); b.beam(V(-.62, .68, 0), V(.62, .68, 0), .05, c, 4); b.tri(V(.85, .68, 0), V(.55, .84, 0), V(.55, .52, 0), c, 0, 0, V(0, 0, 1)); b.tri(V(.85, .68, 0), V(.55, .84, 0), V(.55, .52, 0), c, 0, 0, V(0, 0, -1)); b.box(-.62, .55, 0, .26, .26, .03, c);
  b.beam(V(-.3, .3, 0), V(.3, .3, 0), .04, c, 4); b.beam(V(0, .3, -.3), V(0, .3, .3), .04, c, 4);
  const s = new THREE.Shape(); [[0, 0], [.1, .22], [.34, .34], [.42, .62], [.36, .8], [.5, .74], [.4, .88], [.36, 1], [.28, .92], [.22, 1], [.18, .86], [.14, .62], [-.08, .5], [-.22, .62], [-.3, .92], [-.5, .98], [-.66, .78], [-.6, .5], [-.52, .72], [-.44, .5], [-.34, .3], [-.14, .2]].forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q));
  const g = new THREE.ShapeGeometry(s), p = g.attributes.position, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) for (const o of [1, -1]) { const q = [0, 1, 2].map(j => V(p.getX(ix[i + j]), p.getY(ix[i + j]) + 1.02, o * .03)); b.tri(...q, c, 0, 0, V(0, 0, o)) }
  return b;
}
function buildSleigh() { // flies along +x
  const b = new Build(), red = 0xb5232b, gold = 0xe0b050, br = 0x7a4f30; b.box(-.3, .3, 0, 1.7, .5, .9, red); b.box(-1.05, .5, 0, .2, .9, .9, red); b.box(.55, .5, 0, .16, .45, .9, red);
  for (const s of [-.4, .4]) { b.beam(V(-1.2, .08, s), V(.9, .08, s), .07, gold); b.beam(V(.9, .08, s), V(1.15, .45, s), .07, gold); for (const x of [-.8, .4]) b.beam(V(x, .08, s), V(x, .35, s), .05, gold) }
  b.ball(-.75, 1.1, 0, .5, 0x7d5a35, 0); b.ball(0, 1, 0, .4, red, 0); b.ball(0, 1.5, 0, .22, 0xf0c3a0, 0); b.ball(.1, 1.38, 0, .2, 0xffffff, 0); b.beam(V(0, 1.6, 0), V(-.22, 2.05, 0), .28, red, 8, .04); b.ball(-.24, 2.07, 0, .08, 0xffffff, 0);
  for (let k = 0; k < 3; k++) for (const s of [-.36, .36]) { const x = 2.6 + k * 1.6; b.beam(V(x - .45, .85, s), V(x + .4, .9, s), .26, br, 6); b.beam(V(x + .35, .95, s), V(x + .6, 1.35, s), .15, br, 5); b.beam(V(x + .55, 1.35, s), V(x + .85, 1.28, s), .13, br, 5, .08); for (const [i, o] of [[-.4, -.35], [.35, .35]]) b.beam(V(x + i, .8, s), V(x + i + o, .3, s), .07, br, 4, .05); for (const e of [-1, 1]) b.beam(V(x + .56, 1.45, s), V(x + .45, 1.8, s + e * .14), .035, 0xd8c49a, 4, .02); if (k === 2 && s > 0) b.ball(x + .9, 1.28, s, .07, 0xff3020, 0) }
  for (const s of [-.36, .36]) b.beam(V(.9, .7, s), V(6.1, .95, s), .02, gold, 3); return b;
}
