// 골프 v2.80.0 실사 3D 라운드 화면: 게임 상태(window.__g3.state())를 읽어 내 샷(조준·파워·방향·비행)을 3D로 그림
import * as THREE from 'three';
import { makeScene } from './g3dr.js';
import { loadGolfer } from './golfer3.js';
const V = THREE.Vector3;
let cv, R, A = null, aimG = null, gf = null, ball, tee, holeKey = '', building = false, lastFocus = '', failed = false;
let gCut = false, fxI = null, fxIOn = 0, impDone = false, aimT0 = -9, aimKey = '', slopeG = null, trail = null, trN = 0, fx = null, fxOn = 0, fxLand = false, ripple = null;
let swing = { phase: '', p: 0, hold: 0, t0: 0, launchT: -1 }, camP = new V(), camL = new V(), camInit = false, fpsT = 0, fpsN = 0, lowFps = 0;
const S = () => (window.__g3 && window.__g3.state && window.__g3.state()) || null;
const lo = (() => { const m = navigator.deviceMemory || 4, mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); return mob || m < 6; })();
function tdir(a) { return new V(Math.sin(a), 0, -Math.cos(a)); }
function rdir(a) { return new V(Math.cos(a), 0, Math.sin(a)); }
async function build(st) {
  building = true;
  try {
    if (A) { if (gf) A.S.remove(gf.root); A.dispose(); A = null; }
    const dpr = Math.min(window.devicePixelRatio || 1, lo ? 1 : 1.5); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    if (!R) { R = new THREE.WebGLRenderer({ canvas: cv, antialias: !lo, powerPreference: 'high-performance' }); }
    R.setPixelRatio(1); R.setSize(cv.width, cv.height, false);
    let treeImg = null; try { const r = await fetch('./g3d/trees.json'); if (r.ok) treeImg = (await r.json()).map(t => ({ ...t, src: './g3d/' + t.src.replace(/^\.\//, '') })); } catch (e) { }
    A = await makeScene(st.hole, cv, { R, dpr: 1, lo, treeImg, grassImg: './g3d/gx_raw/grass.jpg', rain: !!st.rain, wind: st.wind || null });
    if (!gf) { gf = await loadGolfer('./g3d/chars/golferGc.glb'); }
    A.S.add(gf.root);
    ball = new THREE.Mesh(new THREE.SphereGeometry(.0215 * 2.2, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .25 })); ball.castShadow = true; A.S.add(ball);
    tee = new THREE.Mesh(new THREE.CylinderGeometry(.01, .005, .05, 8), new THREE.MeshStandardMaterial({ color: '#f0c040' })); A.S.add(tee);
    aimG = new THREE.Group(); { const rm = new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .55, depthWrite: false }); for (let i = 0; i < 40; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.35, 10), rm); d.rotation.x = -Math.PI / 2; d.position.y = .06; aimG.add(d); } const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 40), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; ring.name = 'ring'; aimG.add(ring); } A.S.add(aimG);
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(160 * 3), 3)); g.setDrawRange(0, 0); trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#fff6c8', transparent: true, opacity: .85, depthWrite: false })); trail.frustumCulled = false; A.S.add(trail); trN = 0; }
    { const n = 60, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); fx = new THREE.Points(g, new THREE.PointsMaterial({ size: .09, color: '#cfe8a0', transparent: true, opacity: .9, depthWrite: false })); fx.frustumCulled = false; fx.visible = false; fx.userData.v = new Float32Array(n * 3); A.S.add(fx); }
    { const n = 90, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); fxI = new THREE.Points(g, new THREE.PointsMaterial({ size: .07, color: '#e0c890', transparent: true, opacity: .95, depthWrite: false })); fxI.frustumCulled = false; fxI.visible = false; fxI.userData.v = new Float32Array(n * 3); A.S.add(fxI); }
    { ripple = new THREE.Mesh(new THREE.RingGeometry(.3, .45, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide })); ripple.rotation.x = -Math.PI / 2; ripple.visible = false; A.S.add(ripple); }
    { slopeG = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(0, .28); sh.lineTo(.13, .04); sh.lineTo(.045, .06); sh.lineTo(.045, -.24); sh.lineTo(-.045, -.24); sh.lineTo(-.045, .06); sh.lineTo(-.13, .04); sh.closePath(); const ag = new THREE.ShapeGeometry(sh); ag.rotateX(-Math.PI / 2); const am = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false });
      const sl = st.hole.slope || [0, 0], mag = Math.hypot(sl[0], sl[1]); slopeG.userData.dir = new V(sl[0], 0, -sl[1]).normalize(); slopeG.userData.mag = mag; const ang = Math.atan2(sl[0], -sl[1]) + Math.PI;
      for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(ag, am); m.rotation.y = ang; m.visible = false; slopeG.add(m); } slopeG.visible = false; A.S.add(slopeG); }
    holeKey = st.key; lastFocus = ''; camInit = false;
  } catch (e) { console.error('g3d build', e); failed = true; window.__g3 && window.__g3.fail && window.__g3.fail(String(e && e.message || e)); }
  building = false;
}
function place(st) {
  const a = st.aim, bw = new V(st.pos.x, 0, -st.pos.y), T = tdir(a);
  gf.root.rotation.set(0, Math.PI / 2 - a, 0); gf.setClub(st.club || (st.putter ? 'P' : 'I7')); gf.root.position.copy(bw).sub(new V(gf.ball.x, 0, gf.ball.z).applyQuaternion(gf.root.quaternion)); gf.root.position.y = 0; gf.root.updateMatrixWorld(true);
  const fk = Math.round(st.pos.x) + ',' + Math.round(st.pos.y) + ',' + Math.round(a * 10); if (fk !== lastFocus) { lastFocus = fk; A.setFocus(st.pos.x + Math.sin(a) * 8, st.pos.y + Math.cos(a) * 8, -a); }
  gf.setShirt(st.color || '#c8283a'); tee.visible = !!st.tee; tee.position.set(bw.x, .025, bw.z);
  return { bw, T, Rr: rdir(a) };
}
function ballAt(st, t) { const r = st.fly.res, tf = st.fly.tf, tr = st.fly.tr; if (t < 0) return { x: r.from.x, y: r.from.y, h: 0 }; if (t < tf) { const u = t / tf, h = r.putter ? 0 : 4 * u * (1 - u) * Math.max(3, Math.min(46, r.carry * .22)); const dx = r.land.x - r.from.x, dy = r.land.y - r.from.y, L = Math.hypot(dx, dy) || 1, bo = -(r.curve || 0) * .55 * 4 * u * (1 - u); return { x: r.from.x + dx * u + dy / L * bo, y: r.from.y + dy * u - dx / L * bo, h }; } const u = Math.min(1, (t - tf) / tr), e = 1 - (1 - u) * (1 - u), f = r.fin || r.land; const drop = r.holed && u > .86 ? -Math.min(.09, (u - .86) * 1.2) : 0; return { x: r.land.x + (f.x - r.land.x) * e, y: r.land.y + (f.y - r.land.y) * e, h: drop }; }
function frame(ts) {
  requestAnimationFrame(frame); const st = S(); const t = ts / 1000;
  if (!st || !st.active || failed) { if (cv.style.display !== 'none') { cv.style.display = 'none'; document.body.classList.remove('g3on'); } swing.phase = ''; return; }
  if (st.key !== holeKey) { if (!building) build(st); cv.style.display = 'none'; return; }
  if (building || !A) { cv.style.display = 'none'; return; }
  if (cv.style.display !== 'block') { cv.style.display = 'block'; document.body.classList.add('g3on'); }
  const { bw, T, Rr } = place(st), up = new V(0, 1, 0), putt = !!st.putter;
  // 스윙: 파워 게이지 = 백스윙 크기, 방향 단계 = 탑에서 멈춤, 발사 = 다운스윙→피니시
  let p = 0;
  if (st.phase === 'aim') { const ak = Math.round(st.pos.x) + ',' + Math.round(st.pos.y); if (swing.phase !== 'aim' && ak !== aimKey) { aimT0 = t; aimKey = ak; } p = .02 * Math.sin(t * 2.2) + .02; swing.phase = 'aim'; }
  else if (st.phase === 'power') { p = (putt ? .32 : 1) * Math.min(1, .08 + st.pw * .92); swing.hold = p; swing.phase = 'power'; }
  else if (st.phase === 'acc') { p = swing.hold || (putt ? .3 : 1); swing.phase = 'acc'; }
  else if (st.phase === 'fly' && st.fly) { if (swing.phase !== 'fly') { swing.phase = 'fly'; swing.t0 = t; swing.from = swing.hold || (putt ? .3 : 1); } const dt = t - swing.t0, DS = putt ? .28 : .2; p = dt < DS ? swing.from + (2 - swing.from) * (dt / DS) ** 2 : Math.min(putt ? 2.25 : 3, 2 + (dt - DS) * (putt ? .5 : 1.15)); }
  { const c = putt && st.phase === 'fly' && st.fly && st.fly.res && st.fly.res.holed && gf.cheer ? Math.min(1, (st.fly.t - (st.fly.tf + st.fly.tr * .9 + .28)) / .45) : 0; if (c > 0) { const k0 = gf.fwK; gf.fwK = k0 * (1 - .55 * c); gf.pose(p); gf.fwK = k0; gf.cheer(c); } else gf.pose(p); } /* 홀인하면 상체를 펴며 주먹 불끈 */
  if (aimG) { aimG.visible = st.phase !== 'fly'; if (aimG.visible) { const reach = st.reach || 200, n = 40; for (let i = 0; i < n; i++) { const d = aimG.children[i], f = (i + 1) / (n + 1); d.position.set(bw.x + T.x * reach * f, .06, bw.z + T.z * reach * f); const sc = putt ? .25 : .6 + f * 1.6; d.scale.setScalar(sc); } const rg = aimG.getObjectByName('ring'); rg.position.set(bw.x + T.x * reach, .08, bw.z + T.z * reach); rg.scale.setScalar(putt ? .12 : 1 + (t * 2 % 1) * .15); } }
  // 공
  let bp = { x: st.pos.x, y: st.pos.y, h: 0 }; if (st.phase === 'fly' && st.fly) bp = ballAt(st, st.fly.t - (putt ? .28 : .2)); ball.position.set(bp.x, (bp.h || 0) + .05, -bp.y); if (st.phase !== 'fly') ball.position.set(bw.x, st.tee ? .09 : .05, bw.z);
  if (slopeG) { const on = putt && st.phase !== 'fly' && slopeG.userData.mag > .02; slopeG.visible = on; if (on) { const pin = st.hole.pinPos, P = new V(pin.x, 0, -pin.y), d0 = Math.max(4, Math.min(16, P.distanceTo(bw) + 2)), c = P.clone().lerp(bw, .5), dir = slopeG.userData.dir, sp = 1.3, flow = (t * .8) % sp; let k = 0;
      for (let gx = -8; gx <= 8; gx++) for (let gz = -8; gz <= 8; gz++) { if (k >= slopeG.children.length) break; const x = c.x + gx * sp + dir.x * flow, z = c.z + gz * sp + dir.z * flow; const dp = Math.hypot(x - P.x, z - P.z), db = Math.hypot(x - bw.x, z - bw.z); if (dp > d0 && db > d0 * .7) continue; if (db < .5) continue; const m = slopeG.children[k++]; m.visible = true; m.position.set(x, .03, z); m.scale.setScalar(.8 + slopeG.userData.mag * 1.2); }
      for (; k < slopeG.children.length; k++) slopeG.children[k].visible = false; slopeG.children[0].material.opacity = Math.min(.6, .25 + slopeG.userData.mag * .6); } }
  if (fxI) { const fl = st.phase === 'fly' && st.fly; if (!fl) impDone = false; else if (!impDone && st.fly.t >= (putt ? .28 : .2) && !putt) { impDone = true; const lie = st.lie || ''; if (lie !== 'tee' && lie !== 'green') { const sand = lie === 'bunker', rough = lie === 'rough' || lie === 'trees', a = fxI.geometry.attributes.position, vv = fxI.userData.v, n = a.count, T0 = new V().subVectors(ball.position, gf.root.position).setY(0).normalize(); fxI.material.color.set(sand ? '#e3cc94' : rough ? '#5f8f3a' : '#6b7a3a'); fxI.material.size = sand ? .085 : rough ? .06 : .07; const k = sand ? 1 : rough ? .7 : .45; for (let i = 0; i < n; i++) { a.setXYZ(i, bw.x + (Math.random() - .5) * .15, .04, bw.z + (Math.random() - .5) * .15); const sp = (sand ? 3.2 : 2.2) * (.3 + Math.random()) * k, an = (Math.random() - .5) * 1.4; const dx = T.x * Math.cos(an) - T.z * Math.sin(an), dz = T.x * Math.sin(an) + T.z * Math.cos(an); vv[i * 3] = dx * sp * .7; vv[i * 3 + 1] = (sand ? 4.2 : 2.6) * (.4 + Math.random()) * k; vv[i * 3 + 2] = dz * sp * .7; } a.needsUpdate = true; fxI.visible = true; fxIOn = t; fxI.userData.lt = t; } }
    if (fxI.visible) { const dt = Math.min(.05, t - (fxI.userData.lt || t)); fxI.userData.lt = t; const a = fxI.geometry.attributes.position, vv = fxI.userData.v; for (let i = 0; i < a.count; i++) { vv[i * 3 + 1] -= 9.8 * dt; let y = a.getY(i) + vv[i * 3 + 1] * dt; if (y < .02) { y = .02; vv[i * 3] *= .5; vv[i * 3 + 2] *= .5; vv[i * 3 + 1] = 0; } a.setXYZ(i, a.getX(i) + vv[i * 3] * dt, y, a.getZ(i) + vv[i * 3 + 2] * dt); } a.needsUpdate = true; fxI.material.opacity = Math.max(0, .95 - (t - fxIOn) * .55); if (t - fxIOn > 1.8) fxI.visible = false; } }
  // 공 궤적선(날아간 길을 빛줄기로), 착지 때 잔디·모래·물 튐
  if (trail) { if (st.phase === 'fly' && st.fly && !putt && st.fly.t > (putt ? .28 : .2)) { const a = trail.geometry.attributes.position; if (trN < 160 && (trN === 0 || Math.hypot(a.getX(trN - 1) - ball.position.x, a.getY(trN - 1) - ball.position.y, a.getZ(trN - 1) - ball.position.z) > .8)) { a.setXYZ(trN, ball.position.x, ball.position.y, ball.position.z); trN++; a.needsUpdate = true; trail.geometry.setDrawRange(0, trN); } trail.visible = true; trail.material.opacity = .85 * Math.max(.15, 1 - Math.max(0, st.fly.t - st.fly.tf) * .5); } else if (st.phase !== 'fly') { trN = 0; trail.geometry.setDrawRange(0, 0); trail.visible = false; } }
  if (fx) { const fl = st.phase === 'fly' && st.fly; const landT = fl ? st.fly.tf + (putt ? .28 : .2) : 0; if (fl && !putt && !fxLand && st.fly.t >= landT) { fxLand = true; const r = st.fly.res, tf = r.tFin || '', sand = tf === 'bunker', wat = tf === 'water' || tf === 'ob' && false; const Lp = new V(r.land.x, .05, -r.land.y); fx.material.color.set(wat ? '#e8f4ff' : sand ? '#e0c890' : '#9fcf6a'); fx.material.size = wat ? .16 : .09; const a = fx.geometry.attributes.position, vv = fx.userData.v, n = a.count; for (let i = 0; i < n; i++) { a.setXYZ(i, Lp.x, Lp.y, Lp.z); const an = Math.random() * Math.PI * 2, sp = (wat ? 2.2 : sand ? 1.6 : 1.1) * (.4 + Math.random()); vv[i * 3] = Math.cos(an) * sp * .6; vv[i * 3 + 1] = (wat ? 3.2 : sand ? 2.2 : 1.4) * (.5 + Math.random()); vv[i * 3 + 2] = Math.sin(an) * sp * .6; } a.needsUpdate = true; fx.visible = true; fxOn = t; if (wat) { ripple.position.set(Lp.x, .06, Lp.z); ripple.scale.setScalar(1); ripple.visible = true; ripple.userData.t0 = t; } }
    if (!fl) fxLand = false;
    if (fx.visible) { const dt = Math.min(.05, t - (fx.userData.lt || t)); const a = fx.geometry.attributes.position, vv = fx.userData.v; for (let i = 0; i < a.count; i++) { vv[i * 3 + 1] -= 9.8 * dt; let y = a.getY(i) + vv[i * 3 + 1] * dt; if (y < .02) { y = .02; vv[i * 3] *= .6; vv[i * 3 + 2] *= .6; vv[i * 3 + 1] = 0; } a.setXYZ(i, a.getX(i) + vv[i * 3] * dt, y, a.getZ(i) + vv[i * 3 + 2] * dt); } a.needsUpdate = true; fx.material.opacity = Math.max(0, .9 - (t - fxOn) * .7); if (t - fxOn > 1.4) fx.visible = false; }
    fx.userData.lt = t;
    if (ripple && ripple.visible) { const u = t - ripple.userData.t0; ripple.scale.setScalar(1 + u * 6); ripple.material.opacity = Math.max(0, .7 - u * .45); if (u > 1.6) ripple.visible = false; } }
  // 카메라
  let cP, cL; if (st.phase !== 'fly') gCut = false;
  if (st.phase !== 'fly') { cP = bw.clone().addScaledVector(T, putt ? -3.2 : -5.2).addScaledVector(Rr, putt ? -.3 : -.7).addScaledVector(up, putt ? 1.9 : 2.2); cL = bw.clone().addScaledVector(T, putt ? Math.max(4, (st.reach || 8) * .8) : 45).addScaledVector(Rr, -.45).addScaledVector(up, putt ? -.3 : -.5); }
  else { const r = st.fly.res, ld = new V((r.fin || r.land).x, 0, -(r.fin || r.land).y), tot = st.fly.tf + st.fly.tr, u = Math.min(1, st.fly.t / tot), bpos = ball.position.clone();
    if (putt || (r.carry || 0) < 30) { cP = bw.clone().addScaledVector(T, -3).addScaledVector(up, 2.2).lerp(bpos.clone().addScaledVector(T, -4).addScaledVector(up, 2.4), u); cL = bpos; }
    else if (u < .5) { cP = bpos.clone().addScaledVector(T, -10 - bp.h * .2).addScaledVector(up, 3 + bp.h * .6).addScaledVector(Rr, 2); cL = bpos.clone().addScaledVector(T, 10); }
    else { const pin = st.hole && st.hole.pinPos, P = pin ? new V(pin.x, 0, -pin.y) : ld, onG = r.tFin === 'green' || (pin && P.distanceTo(ld) < 22);
      if (onG) { const rollK = Math.min(1, Math.max(0, (st.fly.t - st.fly.tf) / Math.max(.5, st.fly.tr))), G0 = P.clone().lerp(ld, .5).addScaledVector(up, 1); cP = P.clone().addScaledVector(T, 12 - rollK * 3).addScaledVector(Rr, .9).addScaledVector(up, 2.3 - rollK * .8); cL = G0.lerp(bpos, bpos.y > 3 ? .18 : .6); if (!gCut) { gCut = true; camP.copy(cP); camL.copy(cL); } } /* v2.81.2 그린 쪽 중계 카메라: 핀 뒤에서 날아오는 공을 잡고 굴러가면 낮게 */
      else { cP = ld.clone().addScaledVector(T, -18).addScaledVector(Rr, 14).addScaledVector(up, 7); cL = bpos; } } }
  if (st.phase === 'aim' && !putt && st.tee) { const ut = window.__g3dbg === 3 ? .35 : (t - aimT0) / 3.4; if (ut >= 0 && ut < 1) { const pin = st.hole.pinPos, P = new V(pin.x, 0, -pin.y), d = new V().subVectors(P, bw).setY(0).normalize(), e = ut * ut * (3 - 2 * ut); const L = P.distanceTo(bw), a0 = bw.clone().addScaledVector(d, -12).addScaledVector(up, 34), a1 = P.clone().addScaledVector(d, -Math.min(45, L * .25)).addScaledVector(up, 20); cP = a0.lerp(a1, e); cL = P.clone().addScaledVector(up, 1); if (ut < .03) { camP.copy(cP); camL.copy(cL); } } } /* v2.81.1 홀 소개: 티샷 전 그린→티로 하늘에서 훑기 */
  if (st.phase === 'aim' && !putt) { const u = window.__g3dbg === 2 ? .2 : (t - aimT0 - (st.tee ? 3.4 : 0)) / 2.6; if (u >= 0 && u < 1) { gf.root.updateMatrixWorld(true); const hd = gf.headPos ? gf.headPos() : bw.clone().setY(1.5), fP = gf.root.localToWorld(new V(1.75, .78, 1.55)), fL = hd.clone().addScaledVector(up, -.12), e = u < .45 ? 0 : (u - .45) / .55, ee = e * e * (3 - 2 * e); if (u < .05) { camP.copy(fP); camL.copy(fL); } cP = fP.lerp(cP, ee); cL = fL.lerp(cL, ee); } }
  if (!camInit) { camP.copy(cP); camL.copy(cL); camInit = true; } const k = st.phase === 'fly' ? .09 : .25; camP.lerp(cP, k); camL.lerp(cL, st.phase === 'fly' ? .25 : .3);
  A.cam.aspect = cv.width / cv.height; A.cam.fov = st.phase === 'fly' ? 50 : 45; A.cam.updateProjectionMatrix(); A.cam.position.copy(camP); A.cam.lookAt(camL); if (window.__g3dbg) window.__g3cam = { p: camP.toArray().map(v => +v.toFixed(1)), l: camL.toArray().map(v => +v.toFixed(1)), ph: st.phase, ft: st.fly ? +st.fly.t.toFixed(2) : -1, g: gCut };
  A.tick(t); A.render();
  // 느리면 2D로
  fpsN++; if (!fpsT) fpsT = t; if (t - fpsT > 3) { const fps = fpsN / (t - fpsT); fpsT = t; fpsN = 0; if (fps < 14 && !(function () { try { return localStorage.getItem('jt_g3d_force') === '1'; } catch (e) { return false; } })()) { if (++lowFps >= 2) { failed = true; window.__g3 && window.__g3.slow && window.__g3.slow(Math.round(fps)); } } else lowFps = 0; }
}
export function start(canvas) { cv = canvas; requestAnimationFrame(frame); window.addEventListener('resize', () => { holeKey = ''; }); return true; }
export function retry() { failed = false; holeKey = ''; }
