// 골프 v2.80.0 실사 3D 라운드 화면: 게임 상태(window.__g3.state())를 읽어 내 샷(조준·파워·방향·비행)을 3D로 그림
import * as THREE from 'three';
import { makeScene } from './g3dr.js';
import { loadGolfer } from './golfer3.js';
const V = THREE.Vector3;
let cv, R, A = null, aimG = null, gf = null, ball, tee, holeKey = '', building = false, lastFocus = '', failed = false;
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
    A = await makeScene(st.hole, cv, { R, dpr: 1, lo, treeImg, grassImg: './g3d/gx_raw/grass.jpg' });
    if (!gf) { gf = await loadGolfer('./g3d/chars/golferGc.glb'); }
    A.S.add(gf.root);
    ball = new THREE.Mesh(new THREE.SphereGeometry(.0215 * 2.2, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .25 })); ball.castShadow = true; A.S.add(ball);
    tee = new THREE.Mesh(new THREE.CylinderGeometry(.01, .005, .05, 8), new THREE.MeshStandardMaterial({ color: '#f0c040' })); A.S.add(tee);
    aimG = new THREE.Group(); { const rm = new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: .55, depthWrite: false }); for (let i = 0; i < 40; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.35, 10), rm); d.rotation.x = -Math.PI / 2; d.position.y = .06; aimG.add(d); } const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 40), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; ring.name = 'ring'; aimG.add(ring); } A.S.add(aimG);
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
function ballAt(st, t) { const r = st.fly.res, tf = st.fly.tf, tr = st.fly.tr; if (t < 0) return { x: r.from.x, y: r.from.y, h: 0 }; if (t < tf) { const u = t / tf, h = r.putter ? 0 : 4 * u * (1 - u) * Math.max(3, Math.min(46, r.carry * .22)); const dx = r.land.x - r.from.x, dy = r.land.y - r.from.y, L = Math.hypot(dx, dy) || 1, bo = -(r.curve || 0) * .55 * 4 * u * (1 - u); return { x: r.from.x + dx * u + dy / L * bo, y: r.from.y + dy * u - dx / L * bo, h }; } const u = Math.min(1, (t - tf) / tr), e = 1 - (1 - u) * (1 - u), f = r.fin || r.land; return { x: r.land.x + (f.x - r.land.x) * e, y: r.land.y + (f.y - r.land.y) * e, h: 0 }; }
function frame(ts) {
  requestAnimationFrame(frame); const st = S(); const t = ts / 1000;
  if (!st || !st.active || failed) { if (cv.style.display !== 'none') { cv.style.display = 'none'; document.body.classList.remove('g3on'); } swing.phase = ''; return; }
  if (st.key !== holeKey) { if (!building) build(st); cv.style.display = 'none'; return; }
  if (building || !A) { cv.style.display = 'none'; return; }
  if (cv.style.display !== 'block') { cv.style.display = 'block'; document.body.classList.add('g3on'); }
  const { bw, T, Rr } = place(st), up = new V(0, 1, 0), putt = !!st.putter;
  // 스윙: 파워 게이지 = 백스윙 크기, 방향 단계 = 탑에서 멈춤, 발사 = 다운스윙→피니시
  let p = 0;
  if (st.phase === 'aim') { p = .02 * Math.sin(t * 2.2) + .02; swing.phase = 'aim'; }
  else if (st.phase === 'power') { p = (putt ? .32 : 1) * Math.min(1, .08 + st.pw * .92); swing.hold = p; swing.phase = 'power'; }
  else if (st.phase === 'acc') { p = swing.hold || (putt ? .3 : 1); swing.phase = 'acc'; }
  else if (st.phase === 'fly' && st.fly) { if (swing.phase !== 'fly') { swing.phase = 'fly'; swing.t0 = t; swing.from = swing.hold || (putt ? .3 : 1); } const dt = t - swing.t0, DS = putt ? .28 : .2; p = dt < DS ? swing.from + (2 - swing.from) * (dt / DS) ** 2 : Math.min(putt ? 2.25 : 3, 2 + (dt - DS) * (putt ? .5 : 1.15)); }
  gf.pose(p);
  if (aimG) { aimG.visible = st.phase !== 'fly'; if (aimG.visible) { const reach = st.reach || 200, n = 40; for (let i = 0; i < n; i++) { const d = aimG.children[i], f = (i + 1) / (n + 1); d.position.set(bw.x + T.x * reach * f, .06, bw.z + T.z * reach * f); const sc = putt ? .25 : .6 + f * 1.6; d.scale.setScalar(sc); } const rg = aimG.getObjectByName('ring'); rg.position.set(bw.x + T.x * reach, .08, bw.z + T.z * reach); rg.scale.setScalar(putt ? .12 : 1 + (t * 2 % 1) * .15); } }
  // 공
  let bp = { x: st.pos.x, y: st.pos.y, h: 0 }; if (st.phase === 'fly' && st.fly) bp = ballAt(st, st.fly.t - (putt ? .28 : .2)); ball.position.set(bp.x, (bp.h || 0) + .05, -bp.y); if (st.phase !== 'fly') ball.position.set(bw.x, st.tee ? .09 : .05, bw.z);
  // 카메라
  let cP, cL;
  if (st.phase !== 'fly') { cP = bw.clone().addScaledVector(T, putt ? -3.2 : -5.2).addScaledVector(Rr, putt ? -.3 : -.7).addScaledVector(up, putt ? 1.9 : 2.2); cL = bw.clone().addScaledVector(T, putt ? Math.max(4, (st.reach || 8) * .8) : 45).addScaledVector(Rr, -.45).addScaledVector(up, putt ? -.3 : -.5); }
  else { const r = st.fly.res, ld = new V((r.fin || r.land).x, 0, -(r.fin || r.land).y), tot = st.fly.tf + st.fly.tr, u = Math.min(1, st.fly.t / tot), bpos = ball.position.clone();
    if (putt || (r.carry || 0) < 30) { cP = bw.clone().addScaledVector(T, -3).addScaledVector(up, 2.2).lerp(bpos.clone().addScaledVector(T, -4).addScaledVector(up, 2.4), u); cL = bpos; }
    else if (u < .5) { cP = bpos.clone().addScaledVector(T, -10 - bp.h * .2).addScaledVector(up, 3 + bp.h * .6).addScaledVector(Rr, 2); cL = bpos.clone().addScaledVector(T, 10); }
    else { cP = ld.clone().addScaledVector(T, -18).addScaledVector(Rr, 14).addScaledVector(up, 7); cL = bpos; } }
  if (!camInit) { camP.copy(cP); camL.copy(cL); camInit = true; } const k = st.phase === 'fly' ? .09 : .25; camP.lerp(cP, k); camL.lerp(cL, st.phase === 'fly' ? .25 : .3);
  A.cam.aspect = cv.width / cv.height; A.cam.fov = st.phase === 'fly' ? 50 : 45; A.cam.updateProjectionMatrix(); A.cam.position.copy(camP); A.cam.lookAt(camL);
  A.tick(t); A.render();
  // 느리면 2D로
  fpsN++; if (!fpsT) fpsT = t; if (t - fpsT > 3) { const fps = fpsN / (t - fpsT); fpsT = t; fpsN = 0; if (fps < 14 && !(function () { try { return localStorage.getItem('jt_g3d_force') === '1'; } catch (e) { return false; } })()) { if (++lowFps >= 2) { failed = true; window.__g3 && window.__g3.slow && window.__g3.slow(Math.round(fps)); } } else lowFps = 0; }
}
export function start(canvas) { cv = canvas; requestAnimationFrame(frame); window.addEventListener('resize', () => { holeKey = ''; }); return true; }
export function retry() { failed = false; holeKey = ''; }
