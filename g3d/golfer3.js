// 실사 사람 골퍼(ara3d·MakeHuman CC0 모델)에 프로 스윙을 입히는 코드: 몸통 회전 + 팔·다리 IK + 스윙 평면
import * as THREE from 'three';
import { GLTFLoader } from './jsm/GLTFLoader.js';
import { MeshoptDecoder } from './jsm/meshopt_decoder.module.js';
const V = THREE.Vector3, Q = THREE.Quaternion;
// 키프레임: 시각 p, 팔 회전 sw, 손목 ck, 어깨 sh, 골반 hp, 골반 이동 sl, 척추 옆기울기 tl, 앞숙임 fw, 무릎 낮춤 dn, 오른발꿈치 heel
const KF = [[0, 0, 0, 0, 0, 0, .12, .55, .07, 0], [.5, .85, .72, .85, .3, -.03, .12, .55, .07, 0], [1, 2.78, 1.88, 1.62, .78, -.02, .08, .5, .075, 0], [1.4, 2.35, 2.0, 1.3, .35, .06, .14, .53, .085, 0], [1.75, 1.0, 1.35, .45, -.3, .1, .22, .56, .09, .1], [2, -.02, .05, -.15, -.6, .12, .24, .55, .07, .25], [2.35, -1.25, -.15, -.95, -.92, .14, .14, .42, .05, .55], [3, -2.55, -1.35, -1.75, -1.3, .09, .04, .24, .03, .9]];
const cr = (p0, p1, p2, p3, t) => .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
function samp(p) { p = Math.max(0, Math.min(3, p)); let i = 0; while (i < KF.length - 2 && KF[i + 1][0] < p) i++; const a = KF[Math.max(0, i - 1)], b = KF[i], c = KF[i + 1], d = KF[Math.min(KF.length - 1, i + 2)], t = (p - b[0]) / (c[0] - b[0]); return b.map((_, j) => j ? cr(a[j], b[j], c[j], d[j], t) : p); }
export async function loadGolfer(url) {
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); const root = new THREE.Group(), model = gl.scene; root.add(model);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) o.material.envMapIntensity = .8; } });
  const B = {}; model.traverse(o => { if (o.isBone) B[o.name] = o; }); const rest = new Map(); for (const k in B) rest.set(B[k], { q: B[k].quaternion.clone(), p: B[k].position.clone() });
  const reset = () => { for (const [b, r] of rest) { b.quaternion.copy(r.q); b.position.copy(r.p); } root.updateMatrixWorld(true); };
  const wp = (b) => b.getWorldPosition(new V()); const wq = (b) => b.getWorldQuaternion(new Q());
  const rotW = (b, qW) => { const pq = b.parent.getWorldQuaternion(new Q()); const l = pq.clone().invert().multiply(qW).multiply(pq); b.quaternion.premultiply(l); b.updateMatrixWorld(true); };
  const rotAxis = (b, axisW, ang) => rotW(b, new Q().setFromAxisAngle(axisW.clone().normalize(), ang));
  const aim = (b, child, targetW, amount = 1) => { const from = new V().subVectors(wp(child), wp(b)).normalize(), to = new V().subVectors(targetW, wp(b)).normalize(); const q = new Q().setFromUnitVectors(from, to); if (amount < 1) q.slerp(new Q(), 1 - amount); rotW(b, q); };
  // 두 관절 IK: 위팔(또는 허벅지)·아래팔(정강이)·끝(손·발목)을 목표점에, pole 쪽으로 관절을 굽힘
  const ik2 = (a, bb, c, target, pole) => { const A = wp(a), L1 = wp(bb).distanceTo(A), L2 = wp(c).distanceTo(wp(bb)); const d = new V().subVectors(target, A); let D = d.length(); D = Math.min(D, (L1 + L2) * .9995); d.normalize(); const cosA = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), ang = Math.acos(Math.max(-1, Math.min(1, cosA))); const pv = pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize(); const elbow = A.clone().addScaledVector(d, Math.cos(ang) * L1).addScaledVector(pv, Math.sin(ang) * L1); aim(a, bb, elbow); aim(bb, c, A.clone().addScaledVector(d, D)); };
  reset(); root.updateMatrixWorld(true);
  // 기준 치수(쉰 자세에서)
  const L = { hand: wp(B.LeftHand).distanceTo(wp(B.LeftArm)), footL: root.worldToLocal(wp(B.LeftFoot)), footR: root.worldToLocal(wp(B.RightFoot)) };
  const footQ = { L: wq(B.LeftFoot), R: wq(B.RightFoot) }; // 뿌리가 원점·무회전일 때 잰 값 = 골퍼 기준
  // 클럽(드라이버)
  const club = new THREE.Group(); const steel = new THREE.MeshStandardMaterial({ color: '#d7dbe0', roughness: .18, metalness: 1 }); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.006, .010, 1, 10), steel); sh.scale.y = 1.02; sh.position.y = -.51; club.add(sh); const gp = new THREE.Mesh(new THREE.CylinderGeometry(.014, .011, .26, 12), new THREE.MeshStandardMaterial({ color: '#111', roughness: .6 })); gp.position.y = -.1; club.add(gp); const hg = new THREE.SphereGeometry(.055, 20, 12); hg.scale(1.15, .5, .85); const hd = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: '#1c1e22', roughness: .25, metalness: .8 })); hd.position.set(.035, -1.04, 0); club.add(hd);
  // 아이언·웨지 헤드(얇은 날), 퍼터 헤드(일자형)
  const ig = new THREE.BoxGeometry(.078, .05, .016); const ih = new THREE.Mesh(ig, steel); ih.position.set(.032, -1.0, .004); ih.rotation.z = .1; club.add(ih);
  const pg = new THREE.BoxGeometry(.11, .026, .028); const ph = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: .3, metalness: .9 })); ph.position.set(.04, -.87, 0); club.add(ph);
  for (const m of [sh, gp, hd, ih, ph]) m.castShadow = true; root.add(club);
  // 실사 재질: 피부는 부드러운 광(피부 밑 빛 흉내), 옷은 천 느낌(sheen)
  root.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material]; const out = ms.map(m => { const n = m.name || ''; if (/^Skin$|Mouth/.test(n)) { const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.roughness = .48; p.sheen = .35; p.sheenRoughness = .55; p.sheenColor = new THREE.Color('#c86a50'); p.clearcoat = .08; p.clearcoatRoughness = .5; return p; }
      if (/shirt|sleeve|collar|hems|trousers|pocket|flaps|Cap/i.test(n)) { const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.roughness = .96; p.metalness = 0; p.envMapIntensity = .35; p.specularIntensity = .25; p.sheen = .06; p.sheenRoughness = .9; p.sheenColor = m.color.clone().multiplyScalar(.6); if (p.normalMap) p.normalScale.set(.75, .75); return p; }
      if (/Eyes/.test(n)) { m.roughness = .08; } if (/Hair/.test(n)) { m.roughness = .55; } return m; }); o.material = Array.isArray(o.material) ? out : out[0]; });
  const G = { root, club, B, stW: -.035 }; G.setShirt = (hex) => { root.traverse(o => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (/shirt|sleeve|collar|hems|pocket|flaps/i.test(m.name || '')) { m.color.set(hex).lerp(new THREE.Color('#9a9a96'), .22); if (m.sheenColor) m.sheenColor.copy(m.color).multiplyScalar(.7); } }); }; G.footX = [L.footL.x, L.footR.x]; G.headPos = () => wp(B.Head);
  G.ball = new V(0, .03, .95); // 골퍼 기준 공 위치(골퍼 앞쪽 +z, 타깃은 +x)
  // 클럽별 어드레스: 길이(m), 공 위치(타깃 쪽 +x), 스탠스(음수일수록 좁게), 상체 숙임·무릎 굽힘 배율, 헤드 종류
  const CLB = { D: [1.13, .13, .03, .74, .8, 'w', 1.35], W: [1.07, .09, .0, .82, .88, 'w', 1.15], I5: [.97, .04, -.025, .98, 1, 'i'], I7: [.94, .02, -.035, 1.02, 1, 'i'], I9: [.91, .0, -.045, 1.1, 1.04, 'i'], PW: [.9, -.01, -.055, 1.15, 1.07, 'i'], SW: [.89, -.01, -.065, 1.22, 1.12, 'i'], P: [.86, .03, -.085, 1.5, .8, 'p'] };
  G.clubLen = 1.04; G.fwK = 1; G.dnK = 1; G.clubId = '';
  G.setClub = (id) => { const c = CLB[id] || CLB.I7; if (G.clubId === id) return; G.clubId = id; const L = c[0]; G.clubLen = L;
    sh.scale.y = L - .02; sh.position.y = -(L - .02) / 2; hd.visible = c[5] === 'w'; ih.visible = c[5] === 'i'; ph.visible = c[5] === 'p';
    const hs = c[6] || 1; hd.scale.setScalar(hs); hd.position.set(.035 * hs, -L, 0); ih.position.set(.032, -L + .02, .004); ph.position.set(.04, -L + .012, 0);
    G.stW = c[2]; G.fwK = c[3]; G.dnK = c[4]; G.armF = c[5] === 'p' ? .16 : c[5] === 'w' ? .42 : .36; G.ball.set(c[1], .03, .9);
    // 손 위치를 먼저 잡고, 클럽 길이만큼 떨어진 땅 위에 공을 둠
    for (let k = 0; k < 3; k++) { G.wvL = null; G.pose(0); const h = G._hH; if (!h) break; const dx = G.ball.x - h.x, dy = G.ball.y - h.y, r2 = (L - .03) ** 2 - dx * dx - dy * dy; G.ball.z = h.z + Math.sqrt(Math.max(.04, r2)); }
    G.wvL = null; G.pose(0); };
  G.pose = (p) => { let [, sw, ck, shT, hp, sl, tl, fw, dn, heel] = samp(p); const PUT = G.clubId === 'P'; let ps = 0;
    if (PUT) { const b = samp(0); ps = p <= 1 ? 1.15 * p : p <= 2 ? 1.15 * G._pb * (2 - p) : -1.15 * G._pb * Math.min(1.3, (p - 2) * 3.2); if (p <= 1) G._pb = p; [, sw, ck, shT, hp, sl, tl, fw, dn, heel] = b; shT = ps * .55; ck = 0; }
    fw *= G.fwK; dn *= G.dnK; reset();
    root.updateMatrixWorld(true); const headOff = root.quaternion.clone().invert().multiply(wq(B.Head)); const spineRest = wq(B.Spine2);
    const up = new V(0, 1, 0).applyQuaternion(root.quaternion), side = new V(1, 0, 0).applyQuaternion(root.quaternion), fwd = new V(0, 0, 1).applyQuaternion(root.quaternion);
    // 골반: 낮추고 타깃 쪽으로 이동, 회전
    const hw = wp(B.Hips).addScaledVector(side, sl + .0).addScaledVector(up, -dn * .45).addScaledVector(fwd, -.12 * (fw / .55)); B.Hips.position.copy(B.Hips.parent.worldToLocal(hw)); B.Hips.updateMatrixWorld(true); rotAxis(B.Hips, side, fw * .5); /* 골반을 앞으로 기울여(엉덩이 뒤로) 등을 곧게 */ rotAxis(B.Hips, up, -hp);
    // 척추: 앞숙임·옆기울기(타깃 반대쪽)·어깨 회전
    // 척추: 골반 회전을 먼저 되돌려 앞숙임은 항상 공 쪽(세계 기준)으로, 그다음 기울어진 척추 축을 중심으로 어깨를 돌림 → 머리가 제자리에 남음
    rotAxis(B.Spine, up, hp); const side2 = side, fwd2 = fwd;
    for (const [b, f] of [[B.Spine, .24], [B.Spine1, .16], [B.Spine2, .1]]) rotAxis(b, side, fw * f);
    for (const [b, f] of [[B.Spine, .4], [B.Spine1, .35], [B.Spine2, .25]]) rotAxis(b, fwd, tl * f);
    const spAx = new V().subVectors(wp(B.Neck), wp(B.Spine)).normalize(); for (const [b, f] of [[B.Spine, .3], [B.Spine1, .35], [B.Spine2, .35]]) rotAxis(b, spAx, -shT * f);
    // 다리: 발은 땅에 고정, 무릎은 앞·바깥으로
    const fL = root.localToWorld(L.footL.clone().add(new V(G.stW || 0, 0, 0))), fR = root.localToWorld(L.footR.clone().add(new V(-(G.stW || 0), heel * .07, 0)));
    ik2(B.LeftUpLeg, B.LeftLeg, B.LeftFoot, fL, fwd.clone().addScaledVector(side, .12)); ik2(B.RightUpLeg, B.RightLeg, B.RightFoot, fR, fwd.clone().addScaledVector(side, -.12 + heel * .6));
    for (const [b, q0l, h] of [[B.LeftFoot, footQ.L, 0], [B.RightFoot, footQ.R, heel]]) { const q0 = root.quaternion.clone().multiply(q0l); const cur = wq(b); rotW(b, q0.clone().multiply(cur.clone().invert())); if (h) rotAxis(b, side, h * .9); if (h) rotAxis(b, up, -h * .5); }
    // 스윙 평면에서 손 위치
    const shL = wp(B.LeftArm), shR = wp(B.RightArm), piv = shL.clone().lerp(shR, .5).addScaledVector(up, -.06); const ballW = root.localToWorld(G.ball.clone()); if (!G.wvL) { const pl = root.worldToLocal(piv.clone()); G.wvL = new V().subVectors(G.ball, pl).normalize(); G.nzL = new V().crossVectors(new V(1, 0, 0), G.wvL).normalize(); G.armLen = L.hand * .93; }
    const wv = G.wvL.clone().applyQuaternion(root.quaternion), nz = G.nzL.clone().applyQuaternion(root.quaternion), dir = wv.clone().applyAxisAngle(nz, sw), hnd = piv.clone().addScaledVector(dir, G.armLen); { const g = Math.exp(-(((p - 1.05) / .42) ** 2)); hnd.addScaledVector(fwd, -.2 * g).addScaledVector(up, .07 * g); } let cd = wv.clone().applyAxisAngle(nz, sw + ck).normalize(); { const wH = PUT ? 1 : p < .42 ? 1 - p / .42 : Math.exp(-(((p - 2.0) / .14) ** 2)); if (wH > .001) { const dH = up.clone().multiplyScalar(-.93).addScaledVector(fwd, G.armF || .36).normalize(), hH = piv.clone().addScaledVector(dH, G.armLen).addScaledVector(side, .04 * (p > 1.5 ? 1 : 0)), cH = new V().subVectors(ballW, hH).normalize(); if (p === 0) G._hH = root.worldToLocal(hH.clone()); if (PUT) { hnd.copy(piv).addScaledVector(dH.clone().applyAxisAngle(fwd, -ps), G.armLen); cd.copy(cH.clone().applyAxisAngle(fwd, -ps)); } else { hnd.lerp(hH, wH); cd.lerp(cH, wH).normalize(); } } }
    club.position.copy(root.worldToLocal(hnd.clone().addScaledVector(cd, -.02))); club.quaternion.copy(root.quaternion.clone().invert().multiply(new Q().setFromUnitVectors(new V(0, 1, 0), cd.clone().multiplyScalar(-1))));
    const gripL = hnd.clone().addScaledVector(cd, .02), gripR = hnd.clone().addScaledVector(cd, .11); const pole = up.clone().multiplyScalar(-1).addScaledVector(fwd2, -.3);
    ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, gripL, pole.clone().addScaledVector(side, .3)); ik2(B.RightArm, B.RightForeArm, B.RightHand, gripR, pole.clone().addScaledVector(side, -.4));
    // 손: 손가락 쪽이 클럽을 감싸게
    for (const [h, f] of [[B.LeftHand, B.LeftHandMiddle1], [B.RightHand, B.RightHandMiddle1]]) { const fa = new V().subVectors(wp(h), wp(h.parent)).normalize(); const tgt = wp(h).add(fa.clone().multiplyScalar(.6).add(cd.clone().multiplyScalar(.5)).add(nz.clone().multiplyScalar(.25)).normalize().multiplyScalar(.1)); aim(h, f, tgt, .8); }
    for (const s of ['Left', 'Right']) for (const fn of ['Index', 'Middle', 'Ring', 'Pinky']) for (let k = 1; k <= 3; k++) { const b = B[s + 'Hand' + fn + k]; if (b) b.rotateZ(s === 'Left' ? .9 : -.9); } root.updateMatrixWorld(true);
    // 머리: 임팩트까지 공을 봄, 그 뒤엔 공이 날아가는 쪽으로
    const look = (p < 2.1 || PUT) ? (G.lookK > 0 ? ballW.clone().lerp(ballW.clone().addScaledVector(side, PUT ? 3 : 9).addScaledVector(up, PUT ? .1 : .7), G.lookK) : ballW) : ballW.clone().addScaledVector(side, 6 * Math.min(1, (p - 2.1) * 1.5)).addScaledVector(up, 2 * Math.min(1, (p - 2.1) * 1.5)); const hpv = wp(B.Head); if (G.ballLook && p > 2.35 && !PUT) { const dv = new V().subVectors(G.ballLook, hpv); if (dv.lengthSq() > 1) { dv.normalize(); dv.y = Math.min(dv.y, .55); dv.normalize(); const bl = hpv.clone().addScaledVector(dv, 10), kk = Math.min(1, (p - 2.35) * 3) * .8; look.lerp(bl, kk); } } /* v2.82.8 친 뒤 고개로 공 따라가기 */ const want = new V().subVectors(look, hpv).normalize(); const spUp = new V(0, 1, 0).applyQuaternion(wq(B.Spine2).multiply(spineRest.clone().invert()).multiply(root.quaternion)); const upRef = up.clone().lerp(spUp, .35).normalize(); const xx = new V().crossVectors(upRef, want).normalize(), yy = new V().crossVectors(want, xx).normalize(); const tgt = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, want)).multiply(headOff); const need = tgt.clone().multiply(wq(B.Head).invert()); rotW(B.Neck, new Q().slerp(need, .45)); const need2 = tgt.clone().multiply(wq(B.Head).invert()); rotW(B.Head, need2);
    G.clubGrip = root.localToWorld(club.position.clone()); G.clubHead = G.clubGrip.clone().addScaledVector(cd, G.clubLen); };
  const fill = new THREE.PointLight('#ffeedd', .3, .7, 2); fill.castShadow = false; root.add(fill); G.fill = fill;
  const _pose = G.pose; G.pose = (p) => { _pose(p); const h = wp(B.Head), f2 = new V(0, 0, 1).applyQuaternion(root.quaternion); fill.position.copy(root.worldToLocal(h.addScaledVector(f2, .26).addScaledVector(new V(0, 1, 0), -.3))); };
  // 홀인 세리머니: 오른손 주먹을 위로 불끈(퍼터는 왼손에 든 채)
  G.sad = (c) => { if (c <= 0) return; root.updateMatrixWorld(true); const side = new V(1, 0, 0).applyQuaternion(root.quaternion), k = Math.min(1, c), sway = Math.sin(performance.now() / 420) * .06 * k; rotAxis(B.Spine2, side, .16 * k); rotAxis(B.Neck, side, .28 * k); rotAxis(B.Head, side, .32 * k); rotAxis(B.Head, new V(0, 1, 0), sway); root.updateMatrixWorld(true); }; /* v2.84.7 물·OB에 빠지면 고개를 떨굼 */
  G.cheer = (c) => { if (c <= 0) return; root.updateMatrixWorld(true); const up = new V(0, 1, 0), fwd = new V(0, 0, 1).applyQuaternion(root.quaternion), side = new V(1, 0, 0).applyQuaternion(root.quaternion); const sh = wp(B.RightArm), k = Math.min(1, c); const pump = k >= 1 ? Math.sin(performance.now() / 160) * .05 : 0; const tgt = sh.clone().addScaledVector(up, .16 * k + pump).addScaledVector(fwd, .2 * k).addScaledVector(side, -.22 * k); const cur = wp(B.RightHand); ik2(B.RightArm, B.RightForeArm, B.RightHand, cur.lerp(tgt, k), side.clone().multiplyScalar(-1).addScaledVector(up, -1.2).addScaledVector(fwd, -.3)); for (const fn of ['Index', 'Middle', 'Ring', 'Pinky']) for (let j = 1; j <= 3; j++) { const b = B['RightHand' + fn + j]; if (b) b.rotateZ(-.5 * k); } root.updateMatrixWorld(true); };
  G._pb = 0; G.pose(0); return G;
}
