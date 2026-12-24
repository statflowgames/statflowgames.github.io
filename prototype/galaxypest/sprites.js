// 은하 방역대 - 의뢰 그림 불러오기
// artlist.js 의 ART_LIST(tools/build_art.py 가 만듦)에 있는 그림만 img/ 에서 불러온다.
// 그림이 있으면 그 해충·보스·기체·아이템을 그림으로 그리고, 없으면 지금처럼 코드로 그린다.
// 방향: 해충·보스는 아래(플레이어 쪽)를 보고, 기체는 위를 본다.
const Sprites = (() => {
  const S = {}, imgs = {};
  S.get = n => imgs[n] || null;
  // 아무것도 그리지 않는 캔버스: 원래 코드 그림을 '계산만' 돌려서 꼬리 위치 같은 값을 계속 갱신시킨다
  // 숫자로 쓰이면(c.globalAlpha *= 0.5 같은 코드) 1로 친다. 안 그러면 오류가 나서 그 프레임의 나머지 그림이 전부 빠진다
  const NOP = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : NOP), apply: () => NOP, set: () => true });
  // 가운데 정렬로 그리기. size = 그림의 긴 변이 차지할 크기(논리 픽셀)
  S.blit = function (c, sp, size) {
    const im = sp.im, k = size / Math.max(im.width, im.height), w = im.width * k, h = im.height * k;
    c.drawImage(im, -w / 2, -h / 2 + (sp.dy || 0) * size, w, h);
  };
  const FLY = new Set(['mosquito', 'fly', 'firefly', 'dragonfly', 'gnat', 'moth', 'wasp', 'cicada', 'flea', 'butterfly', 'hornet', 'queen', 'lunamoth']);
  // 상태에 따라 바뀌는 그림: 이름_변형 그림이 있으면 그것을 쓴다
  const VAR = {
    pillbug: e => e.rolled && 'rolled', mantis: e => e.slash && 'slash', dungbeetle: e => e.hasBall === false && 'empty',
    grasshopper: e => e.air && 'jump', firefly: e => e.dashing && 'glow', mantisboss: b => b.slash && 'slash',
    mother: b => (b.phase ? String(b.phase + 1) : ''),
  };
  // 살짝 숨 쉬듯 늘었다 줄었다 + 날개 달린 것은 빠르게 떨림 → 정지 그림도 살아 있는 느낌
  function living(kind, key, orig, size) {
    const flap = FLY.has(key), base = `${kind}_${key}`, pick = VAR[key];
    return (c, t, e) => {
      if (orig) { try { orig(NOP, t, e); } catch (err) { if (!S.warned) { S.warned = true; console.error('sprite calc', key, err); } } }
      let sp = imgs[base];
      if (pick && e) { const v = pick(e); if (v && imgs[`${base}_${v}`]) sp = imgs[`${base}_${v}`]; }
      const a = Math.sin(t * (flap ? 26 : 5)) * (flap ? 0.035 : 0.025);
      c.save();
      if (key === 'aphid' && e && e.small) c.scale(0.6, 0.6);
      if (key === 'kingcentipede' && e && e.trail && imgs.boss_kingcentipede_seg) {
        for (let i = e.segs; i >= 1; i--) {
          const p = e.trail[Math.min(e.trail.length - 1, i * e.gap)]; if (!p) continue;
          c.save(); c.translate(p.x - e.x, p.y - e.y); S.blit(c, imgs.boss_kingcentipede_seg, size * 0.62); c.restore();
        }
      }
      c.scale(1 + a, 1 - a); S.blit(c, sp, size); c.restore();
    };
  }
  // 그림 이름 → 붙일 자리
  function attach(name, sp) {
    let m;
    if ((m = name.match(/^bug_([a-z]+)$/)) && typeof ENEMIES !== 'undefined' && ENEMIES[m[1]]) {
      const d = ENEMIES[m[1]]; d.draw = living('bug', m[1], d.draw, d.r * (sp.s || 2.75));
    } else if ((m = name.match(/^boss_([a-z]+)$/)) && typeof BOSSES !== 'undefined' && BOSSES[m[1]]) {
      const d = BOSSES[m[1]]; d.draw = living('boss', m[1], d.draw, d.r * (sp.s || 2.6));
    } else if ((m = name.match(/^ship_(\w+)$/)) && typeof SHIPS !== 'undefined') {
      const s = SHIPS.find(x => x.id === m[1]); if (s) s.draw = (c, t) => S.blit(c, sp, sp.s ? sp.s * 16 : 46);
    } else if (name === 'item_drone') Art.drone = (c, t) => { c.save(); c.rotate(Math.sin(t * 6) * 0.08); S.blit(c, sp, 22); c.restore(); };
    else if (name === 'item_pollen' || name === 'item_pollenBig') {
      if (!S.codePollen) S.codePollen = Art.pollen;
      Art.pollen = (c, t, isBig) => {
        const s = (isBig && imgs.item_pollenBig) || imgs.item_pollen;
        if (!s) return S.codePollen(c, t, isBig);
        c.save(); c.rotate(t * 1.5); S.blit(c, s, isBig ? 24 : 17); c.restore();
        // 흰 테두리: 적 탄(흰 속 + 색 테두리)과 반대 모양이라 바로 구분된다
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, isBig ? 11.8 : 8.3, 0, Math.PI * 2); c.stroke();
      };
    } else if (name === 'item_heart') Art.heart = (c, t, s = 1) => S.blit(c, sp, 20 * s);
    else if (name === 'item_bomb') Art.bombItem = (c, t) => { c.save(); c.translate(0, Math.sin(t * 4) * 1.5); S.blit(c, sp, 24); c.restore(); };
    // item_chest, item_missile, item_saw, icon_* 는 render.js·main.js 에서 S.get 으로 직접 확인
  }
  // 레벨업 카드 아이콘: icon_w_laser 같은 그림이 있으면 그림, 없으면 이모지
  S.iconHtml = (id, emoji) => {
    const n = 'icon_' + String(id || '').replace(':', '_'), sp = imgs[n];
    return sp ? `<img src="${sp.im.src}" alt="" style="width:100%;height:100%;object-fit:contain">` : emoji;
  };
  S.load = function () {
    const list = typeof ART_LIST !== 'undefined' ? ART_LIST : {};
    for (const [name, meta] of Object.entries(list)) {
      const im = new Image();
      im.onload = () => { imgs[name] = Object.assign({ im }, meta); attach(name, imgs[name]); if (typeof Render !== 'undefined' && Render.onArt) Render.onArt(name); };
      im.src = `img/${name}.webp?v=${typeof ART_VER !== 'undefined' ? ART_VER : 0}`;
    }
  };
  return S;
})();
