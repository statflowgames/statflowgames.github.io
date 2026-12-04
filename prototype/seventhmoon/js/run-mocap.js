// 🆕 2026-12-04 주인공 달리기 5차 — 영상 동작 달리기 (시안 tools/run-mocap-compare.js 를 게임에 넣음 · 사용자 "둘 다 넣어줘")
//   ComfyUI 하르반 달리기 영상의 원래 동작(Soldier.glb Run)에서 뽑은 관절 곡선(js/run-mocap-curves.js)을 리그에 옮긴다.
//   - 다리: 발목 위치를 영상에서 그대로 가져와 무릎·허벅지는 IK. 보폭은 영상 그대로, 클립 amp 로 박자를 맞춰 발이 안 미끄러진다
//   - 몸 높낮이(양발이 뜨는 순간), 상체 앞숙임·흔들림, 머리도 영상에서
//   - 팔: 하르반·오델리아 = 검 팔 45% + 방패 팔(가슴 앞 주먹 흔들기) · 미라엘·세릴 = 두 팔 영상 그대로 · 키르·녹타 = 무기 운반 자세 그대로
//   - 하르반 검은 칼끝을 뒤 아래(-45°)로 + 팔 흔들림 25%
//   - 원본은 js/run-motion.js 4차 클립(기본 자세·나머지 관절). 몬스터 달리기(CLIPS.run_base)는 그대로
//   - ?run4 = 4차 달리기로 비교 · ?oldrun = 그 전 달리기
//   리그 길이는 주인공마다 달라서, 그 직업이 처음 달릴 때 한 번 재서 클립을 만든다 (RunMocap.build)
const RUN_MOCAP_OFF = RUN_OLD || (typeof location !== 'undefined' && /[?&]run4/.test(location.search));
const RunMocap = (() => {
  const KEYS = ['warrior', 'paladin', 'mage', 'rogue', 'ranger', 'hexblade'];
  const clipName = k => k === 'warrior' ? 'run' : k + '_run';
  const SOURCES = Object.fromEntries(KEYS.map(k => [k, CLIPS[clipName(k)]]));
  const ARMS = { warrior: 'shield', paladin: 'shield', mage: 'free', ranger: 'free' };
  // 영웅별 팔 (2026-12-02 확정): 하르반·성기사 = 검 팔 45% · 방패 130%, 미라엘·세릴 = 영상 그대로 · 앞팔 160%
  const TUNE = { warrior: { arm: .45, front: 1.3 }, paladin: { arm: .45, front: 1.3 }, mage: { arm: 1, front: 1.6 }, ranger: { arm: 1, front: 1.6 } };
  // 뒤 팔: 미라엘 지팡이는 손목이 흔들림을 다 되잡는다 (팔을 흔들면 지팡이가 뒤로 수평이 되던 것)
  const BACK = { mage: { gain: 1, hold: 1 } };
  const CFG = { stride: 1, leanGain: 1, shieldBase: { uaf: -30, faf: -75, hf: -8 }, swordTilt: -45, swordHold: .25 };

  // ---- 영상 동작 곡선 (RUN_MOCAP.f: 프레임마다 [앞+, 위+], 엉덩이 기준, 다리 길이 1) ----
  const MC = (() => {
    const F = RUN_MOCAP.f.slice(0, -1), N = F.length;   // 마지막 프레임 = 첫 프레임
    const ang = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) / D2R;
    const abs = (f, s) => f.hipH + f['ankle' + s][1];
    const ground = Math.min(...F.flatMap(f => [abs(f, 'L'), abs(f, 'R')]));
    const pitch = (f, s) => Math.atan2(-(f['toe' + s][1] - f['ankle' + s][1]), f['toe' + s][0] - f['ankle' + s][0]) / D2R;
    let vs = 0, vn = 0;
    for (let i = 0; i < N; i++) for (const s of ['L', 'R']) {
      const a = F[i], b = F[(i + 1) % N];
      if (abs(a, s) < ground + .03 && abs(b, s) < ground + .03) { vs += (a['ankle' + s][0] - b['ankle' + s][0]) * N; vn++; }
    }
    const stanceV = vs / vn;
    const flatPitch = F.filter(f => abs(f, 'L') < ground + .03).map(f => pitch(f, 'L'));
    const pitch0 = flatPitch.reduce((a, b) => a + b, 0) / flatPitch.length;
    const lean = F.map(f => -ang(f.neck, f.hip));
    const leanMean = lean.reduce((a, b) => a + b, 0) / N;
    const headA = F.map((f, i) => -ang(f.head, f.neck) - lean[i]);
    const headMean = headA.reduce((a, b) => a + b, 0) / N;
    const armUp = s => { const a = F.map((f, i) => ang(f['sh' + s], f['el' + s]) - lean[i]), m = a.reduce((x, y) => x + y, 0) / N; return a.map(v => v - m); };
    const armBend = s => { const a = F.map(f => ang(f['el' + s], f['wr' + s]) - ang(f['sh' + s], f['el' + s])), m = a.reduce((x, y) => x + y, 0) / N; return a.map(v => v - m); };
    let fwd = 0; for (let i = 1; i < N; i++) if (F[i].ankleL[0] > F[fwd].ankleL[0]) fwd = i;   // 왼발 가장 앞 = 게임 0.25
    const sample = (arr, u) => { const x = ((u % N) + N) % N, i = Math.floor(x), k = x - i; const a = arr[i], b = arr[(i + 1) % N]; return a + (b - a) * k; };
    const S = {};
    for (const s of ['L', 'R']) {
      S['ax' + s] = F.map(f => f['ankle' + s][0] - f['hip' + s][0]);
      S['ay' + s] = F.map(f => -(f['ankle' + s][1] - f['hip' + s][1]));
      S['lift' + s] = F.map(f => abs(f, s) - ground);
      S['toe' + s] = F.map(f => pitch(f, s) - pitch0);
    }
    S.lean = lean.map(v => v - leanMean); S.head = headA.map(v => v - headMean);
    // 영상 앞쪽 = 몸 오른쪽. 리그 f(앞) = 방패 팔·앞다리 → f 다리 = 왼다리, b 팔 = 오른팔, f 팔 = 왼팔
    S.upB = armUp('R'); S.bendB = armBend('R'); S.upF = armUp('L'); S.bendF = armBend('L');
    return { N, fwd, stanceV, sample, S, leanMean };
  })();

  // 리그 다리 길이·관절 보정 (그 직업이 처음 달릴 때)
  function measure(a) {
    const m = a.rig.map, leg = side => {
      const th = m['th' + side], sh = m['sh' + side], ft = m['ft' + side];
      return { L1: Math.hypot(sh.x || 0, sh.y || 0), a1: Math.atan2(-(sh.x || 0), sh.y || 0), rT: (th.r || 0) * D2R,
        L2: Math.hypot(ft.x || 0, ft.y || 0), a2: Math.atan2(-(ft.x || 0), ft.y || 0), rS: (sh.r || 0) * D2R };
    };
    const stand = a.key === 'warrior' ? HARVAN_STAND : (a.baseStand || P.stand);
    const keep = a.anim; a.anim = clipName(a.key);   // 다리 벌림 배율은 달리기 중일 때 값으로 잰다 (시안과 같게)
    let probe;
    try { probe = a.rig.preparePose ? a.rig.preparePose({ ...stand, thf: 10, thb: -10, power: 0 }) : { thf: 10 }; } finally { a.anim = keep; }
    const swing = Math.abs(probe.thf / 10) || 1;
    return { f: leg('f'), b: leg('b'), swing, legY: ((m.shf ? m.shf.y : 90) + (m.ftf ? m.ftf.y : 90)) };
  }
  function ik(g, x, y) {
    const d = Math.min(g.L1 + g.L2 - 0.5, Math.max(Math.abs(g.L1 - g.L2) + 1, Math.hypot(x, y)));
    const phi = Math.atan2(-x, y);
    const k = Math.acos(Phaser.Math.Clamp((d * d - g.L1 * g.L1 - g.L2 * g.L2) / (2 * g.L1 * g.L2), -1, 1));
    const alpha = phi - Math.atan2(g.L2 * Math.sin(k), g.L1 + g.L2 * Math.cos(k));
    return { th: (alpha - g.a1 - g.rT) / D2R, sh: (k - g.a2 - g.rS + g.a1) / D2R };
  }
  function makeClip(orig, G, key) {
    const dur = orig.dur, S = MC.S, N = MC.N, tune = TUNE[key] || { arm: 1, front: 1 }, bk = BACK[key] || { gain: 1, hold: .8 };
    const Lr = (G.f.L1 + G.f.L2 + G.b.L1 + G.b.L2) / 2, kx = CFG.stride;
    // 한 바퀴 이동 = 4 × legY × sin(amp × swing) (actors.js animRate × cute-hero-parts 보정) → 디딘 발이 안 미끄러지는 amp
    const amp = Math.asin(Math.min(.98, MC.stanceV * Lr * kx / (4 * G.legY))) / D2R / G.swing;
    const stand = key === 'warrior' ? HARVAN_STAND : null;
    return { loop: true, dur, amp, mocap: true, at(t, base) {
      const p = { ...orig.at(t, base) };
      const neutral = orig.at(0, base);
      const ph = ((t % dur) + dur) % dur / dur;
      const u = MC.fwd + (ph - 0.25) * N;
      const out = {};
      for (const [n, s] of [['f', 'L'], ['b', 'R']]) {
        const r = ik(G[n], MC.sample(S['ax' + s], u) * Lr * kx, MC.sample(S['ay' + s], u) * Lr);
        out['th' + n] = r.th; out['sh' + n] = r.sh;
        p['ft' + n] = ((stand || base || {})['ft' + n] || 0) + MC.sample(S['toe' + s], u);
      }
      for (const k of ['th', 'sh']) {   // 그림의 다리 벌림 배율을 미리 되돌린다
        const c = (out[k + 'f'] + out[k + 'b']) / 2;
        p[k + 'f'] = c + (out[k + 'f'] - c) / G.swing;
        p[k + 'b'] = c + (out[k + 'b'] - c) / G.swing;
      }
      p.rr = 0; p.rx = 0;
      p.torso = (neutral.torso || 0) + MC.leanMean * CFG.leanGain + MC.sample(S.lean, u);
      p.head = (neutral.head || 0) + MC.sample(S.head, u);
      p.mcLift = Math.min(MC.sample(S.liftL, u), MC.sample(S.liftR, u)) * Lr;
      const arms = ARMS[key];
      if (!arms) return p;
      const g = tune.arm;
      const dUp = -MC.sample(S.upB, u) * g * bk.gain, dEl = MC.sample(S.bendB, u) * g * bk.gain;
      p.uab = (neutral.uab || 0) + dUp; p.fab = (neutral.fab || 0) + dEl;
      p.hb = (neutral.hb || 0) - (dUp + dEl) * bk.hold;
      if (key === 'warrior') p.mcSword = CFG.swordTilt + (dUp + dEl) * CFG.swordHold;
      const fUp = -MC.sample(S.upF, u) * g * tune.front, fEl = MC.sample(S.bendF, u) * g * tune.front;
      if (arms === 'shield') p.mcShield = { uaf: fUp, faf: fEl, hf: -(fUp + fEl) * .7 };   // harvanShieldPose 가 덮어쓰니 값만 실어 보낸다
      else { p.uaf = (neutral.uaf || 0) + fUp; p.faf = (neutral.faf || 0) + fEl; p.hf = (neutral.hf || 0) - (fUp + fEl) * .7; }
      return p;
    } };
  }
  const built = {};
  return {
    KEYS, clipName, built,
    // 그 직업의 달리기를 처음 쓸 때 한 번 만든다
    build(a) {
      const k = a.key;
      if (built[k] || !SOURCES[k] || !a.rig || !a.rig.map || !a.rig.map.thf) return;
      try { CLIPS[clipName(k)] = makeClip(SOURCES[k], measure(a), k); built[k] = true; }
      catch (e) { built[k] = 'fail'; console.warn('RunMocap', k, e); }
    },
  };
})();

if (!RUN_MOCAP_OFF) {
  // 방패 팔: 달릴 때만 영상처럼 팔꿈치를 굽혀 주먹을 가슴 앞으로 흔든다 (평상시 = 허리 옆 방패 자세)
  const baseShieldPose = harvanShieldPose;
  harvanShieldPose = function (p, anim, ...rest) {
    const r = baseShieldPose(p, anim, ...rest);
    if (anim !== 'run' || !p.mcShield) return r;
    const B = { uaf: -30, faf: -75, hf: -8 };
    return { ...r, uaf: B.uaf + p.mcShield.uaf, faf: B.faf + p.mcShield.faf, hf: B.hf + p.mcShield.hf };
  };
  const draw = Actor.prototype.draw;
  Actor.prototype.draw = function (dt, frozen) {
    const k = this.key, run = k && RunMocap.KEYS.includes(k) && this.anim === RunMocap.clipName(k);
    if (run && !RunMocap.built[k]) RunMocap.build(this);
    if (run && k === 'warrior' && this.rig && this.rig.preparePose && !this.rig._mcSword) {   // 하르반 검: 칼끝 뒤 아래 + 팔 흔들림 일부
      const prep = this.rig.preparePose, self = this;
      this.rig.preparePose = p => { const r = prep(p); if (self.anim === 'run' && r && p.mcSword !== undefined) r.hb = (r.hb || 0) + p.mcSword; return r; };
      this.rig._mcSword = true;
    }
    draw.call(this, dt, frozen);
    // 양발이 뜨는 순간 몸을 띄운다
    const lp = this.lastPose;
    if (run && lp && lp.mcLift && this.rig && this.rig.c) this.rig.c.y -= lp.mcLift * this.rig.c.scaleY;
  };
}
