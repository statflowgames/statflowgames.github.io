// ✏️ 2026-12-04 지금 게임 달리기는 js/run-mocap.js 5차(영상 동작)가 이 4차 클립을 원본으로 덮어쓴다 (?run4 = 4차)
// 🆕 2026-12-01 주인공 달리기 4차 — 시안 tools/run-motion-compare.js(사용자 수정 + Claude 검토 반영)를 게임에 넣었다
//   - 다리와 반대쪽 팔이 나간다 (예전: 앞다리·앞팔이 같은 쪽으로 나가 어색했다). 키르·녹타는 무기 운반 자세라 팔은 그대로
//   - 디딘 다리는 가볍게 굽히고 넘어가는 다리만 접는다. 보폭(amp)도 같이 바꿔 발 미끄러짐을 막는다 (actors.js animRate)
//   - 몸통·머리·몸 위치는 걸음마다 한 번 흔든다 (한 바퀴에 한 번이면 왼발·오른발 걸음이 달라 절뚝여 보인다)
//   - 하르반·오델리아 방패 팔은 warrior-motion.js harvanShieldPose에서 흔든다 (RUN_ARM)
//   - 몬스터 달리기(m_run)는 예전 CLIPS.run_base 그대로. ?oldrun(·?oldmotion)이면 주인공도 예전 그대로
const RUN_GAIT = {
  warrior: { stride: .96, knee: 37, support: 8, bounce: .45, torso: 3, head: 2.5, sway: 2.5, toe: 9 },
  paladin: { stride: .94, knee: 32, support: 9, bounce: .35, torso: 2, head: 2, sway: 2, toe: 8 },
  mage: { stride: .94, knee: 34, support: 7, bounce: .45, torso: 2.5, head: 2, sway: 2, toe: 9 },
  rogue: { stride: 1.02, knee: 43, support: 6, bounce: .25, torso: 4, head: 3, sway: 3.5, toe: 12 },
  ranger: { stride: 1.02, knee: 40, support: 7, bounce: .4, torso: 3, head: 2.5, sway: 3, toe: 11 },
  hexblade: { stride: .96, knee: 30, support: 9, bounce: .3, torso: 1.5, head: 1.5, sway: 1.5, toe: 8 },
};
// 팔 흔들기 (뒤 = 무기 팔, 앞 = 방패·빈손). 하르반 뒤 팔 30: 44였을 때 검이 수평으로 뒤를 찌르는 것처럼 보였다
const RUN_ARM = {
  warrior: { back: 30, front: 22, backElbow: 10, frontElbow: 9 },
  paladin: { back: 20, front: 17, backElbow: 8, frontElbow: 7 },
  mage: { back: 18, front: 24, backElbow: 7, frontElbow: 10 },
  ranger: { back: 26, front: 23, backElbow: 10, frontElbow: 9 },
};
function heroRunClip(key, original) {
  const gait = RUN_GAIT[key], a = original.amp * gait.stride;
  return { loop: true, dur: original.dur, amp: a, at(t, base) {
    const p = { ...original.at(t, base) };
    const neutral = original.at(0, base);
    const phase = ((t % original.dur) + original.dur) / original.dur * Math.PI * 2;
    const s = Math.sin(phase), c = Math.cos(phase), liftF = sPos(c), liftB = sPos(-c);
    // 다리: 허벅지 기준은 원래 클립의 가운데 값 (직업마다 몸 기울기가 달라서)
    p.thf = (neutral.thf || 0) - s * a;
    p.thb = (neutral.thb || 0) + s * a;
    p.shf = 11 + liftF * gait.knee + liftB * gait.support;
    p.shb = 11 + liftB * gait.knee + liftF * gait.support;
    p.ftf = -liftF * gait.toe + liftB * 4;
    p.ftb = -liftB * gait.toe + liftF * 4;
    // 몸통·머리·몸 위치: 걸음마다 한 번 (step = -1 이 두 발이 각각 가장 벌어진 순간)
    const step = Math.cos(phase * 2);
    p.sq = (p.sq || 0) * gait.bounce;
    p.torso = (p.torso || 0) - sAbs(c) * 1.5 - step * gait.torso * .5;
    p.head = (p.head || 0) + step * gait.head * .5;
    p.rx = -step * gait.sway * .5;
    // 팔: 다리와 반대 박자. 손목으로 되잡아 무기는 팔 흔들림의 20%만 따라간다
    const arm = RUN_ARM[key];
    if (arm) {
      p.uab = (neutral.uab || 0) - s * arm.back;
      p.fab = (neutral.fab || 0) + s * arm.backElbow;
      p.hb = (neutral.hb || 0) + s * (arm.back - arm.backElbow) * .8;
      p.uaf = (neutral.uaf || 0) + s * arm.front;
      p.faf = (neutral.faf || 0) - s * arm.frontElbow;
      p.hf = (neutral.hf || 0) - s * (arm.front - arm.frontElbow) * .8;
    }
    return p;
  } };
}
if (!RUN_OLD) {
  CLIPS.run_base = CLIPS.run;   // 몬스터(m_run)용 예전 달리기
  CLIPS.run = heroRunClip('warrior', CLIPS.run_base);
  for (const k of ['paladin', 'mage', 'rogue', 'ranger', 'hexblade']) if (CLIPS[k + '_run']) CLIPS[k + '_run'] = heroRunClip(k, CLIPS[k + '_run']);
}
