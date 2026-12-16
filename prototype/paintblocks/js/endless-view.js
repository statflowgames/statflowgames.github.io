import { MIX, dims, rot } from './gen.js?v=1117202354';
import { imgUrl } from './assets.js?v=1117202354';
import { Sound } from './audio.js?v=1117202354';
import { tr } from './i18n.js?v=1117202354';
import { N, RAINBOW, newRun, preview, playable, place, rainbowCount, clearColor } from './endless.js';
import { words } from './endless-words.js';

const number = n => n.toLocaleString(document.documentElement.lang);
const tile = c => `<i class="ink ink${c}"></i>`;
const recipes = [[1, 2, 3, '3×3'], [2, 4, 6, '↔'], [1, 4, 5, '↕']];
const cellSymbol = { 3: '✦', 6: '↔', 5: '↕', 7: '★' };
const clamp = (n, max) => Math.min(max, Math.max(0, n));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export function guide() {
  return `<div class="recipes">${recipes.map(([a, b, c, symbol]) =>
    `<span>${tile(a)}+${tile(b)}=${tile(c)}<b>${symbol}</b></span>`).join('')}</div>`;
}

export class EndlessView {
  constructor(el, hooks) {
    this.el = el;
    this.hooks = hooks;
    el.innerHTML = `
      <div class="studio">
        <div class="ink-head">
          <button class="ib" data-menu>${hooks.menuIcon}</button>
          <div class="points"><small></small><strong>0</strong></div>
          <div class="record"><small></small><strong>0</strong></div>
          <button class="ib hint" data-guide>?</button>
        </div>
        <div class="ink-tools">
          ${guide()}
          <span class="rain-meter">${tile(7)}<b></b></span>
        </div>
        <div class="paint-frame"><div class="field"></div></div>
        <div class="ink-note"><img src="${imgUrl('mascot-idle')}" alt=""><span></span></div>
        <div class="rack"></div>
        <div class="controls"></div>
      </div>`;
    const find = s => el.querySelector(s);
    this.field = find('.field');
    this.field.innerHTML = '<div class="square"><i></i></div>'.repeat(N * N);
    this.cells = [...this.field.children];
    this.rack = find('.rack');
    this.note = find('.ink-note span');
    this.points = find('.points strong');
    this.best = find('.record strong');
    this.meter = find('.rain-meter b');
    find('[data-menu]').onclick = () => this.open(hooks.menu);
    find('[data-guide]').onclick = () => this.open(hooks.help);
    el.onpointerdown = e => this.down(e);
    el.onpointermove = e => this.move(e);
    el.onpointerup = e => this.up(e);
    el.onpointercancel = e => { if (this.drag?.id === e.pointerId) this.cancel(); };
    el.onlostpointercapture = el.onpointercancel;
    el.oncontextmenu = e => e.preventDefault();
  }

  start(saved, best) {
    this.run = saved || newRun();
    this.bestBefore = best;
    this.selected = -1;
    this.busy = false;
    this.el.classList.remove('off');
    this.translate();
    this.refresh();
  }

  translate() {
    const t = words();
    this.el.querySelector('[data-menu]').setAttribute('aria-label', tr('메뉴'));
    this.el.querySelector('[data-guide]').setAttribute('aria-label', tr('하는 법'));
    this.el.querySelector('.points small').textContent = t.name;
    this.el.querySelector('.record small').textContent = t.best;
    this.el.querySelector('.controls').textContent = t.drag;
    this.note.textContent = this.hint();
    this.score();
  }

  open(fn) {
    if (this.busy) return;
    this.cancel();
    Sound.unlock();
    Sound.play('click');
    fn();
  }

  score() {
    this.points.textContent = number(this.run.score);
    this.best.textContent = number(Math.max(this.bestBefore, this.run.score));
    this.meter.textContent = Math.min(3, rainbowCount(this.run.board)) + '/3';
  }

  refresh() {
    const { board, hand } = this.run;
    this.choosing = rainbowCount(board) >= 3;
    this.el.classList.toggle('choose', this.choosing);
    const available = hand.map(p => playable(board, p));
    const over = !this.choosing && !available.some(Boolean);
    this.hooks.save(this.run, over);
    this.busy = over;
    this.score();
    this.render(board);
    this.note.textContent = this.hint();
    this.rack.innerHTML = hand.map((p, slot) => {
      if (!p) return '<div class="used">✓</div>';
      const [w, h] = dims(p.cells);
      return `<button data-slot="${slot}" ${this.choosing || !available[slot] ? 'disabled' : ''}
        aria-label="${tr({ 1: '빨강', 2: '노랑', 4: '파랑' }[p.color])}">
        <span class="shape" style="--w:${w};--h:${h};--size:${Math.max(3, w, h)}">
          ${p.cells.map(([x, y]) => `<span style="grid-area:${y + 1}/${x + 1}">${tile(p.color)}</span>`).join('')}
        </span><small>↻</small></button>`;
    }).join('');
    this.select(this.selected);
    if (over) this.hooks.over(this.run);
  }

  hint() {
    const t = words();
    if (this.choosing) return t.choose;
    return this.run.turns < 2 && document.documentElement.lang === 'ko'
      ? '빨강과 노랑을 겹쳐 주황 4칸을 만들어 봐요!' : t.mix;
  }

  select(slot) {
    this.selected = slot;
    this.rack.querySelectorAll('button').forEach(b => b.classList.toggle('picked', +b.dataset.slot === slot));
  }

  render(board, target) {
    const { result, indices } = target || {};
    const hits = new Set(result?.waves.flatMap(w => w.hits));
    this.cells.forEach((el, i) => {
      const c = board[i];
      const state = indices?.includes(i) ? result ? ' valid' : ' invalid' : '';
      const style = 'square' + state + (hits.has(i) && c !== RAINBOW ? ' flash' : '');
      if (el.className !== style) el.className = style;
      const ink = el.firstChild;
      if (ink.className !== 'ink ink' + c) {
        ink.className = 'ink ink' + c;
        ink.textContent = cellSymbol[c] || '';
      }
    });
  }

  down(e) {
    if (this.busy || this.drag || e.button !== 0 || !e.isPrimary) return;
    const button = e.target.closest('[data-slot]');
    const onBoard = this.field.contains(e.target);
    if ((!button && !onBoard) || button?.disabled) return;
    if (!this.choosing && !button && this.selected < 0) return;
    Sound.unlock();
    this.el.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, fromRack: !!button, moved: false };
    if (button) {
      this.select(+button.dataset.slot);
      Sound.play('pick');
    } else if (!this.choosing) this.move(e);
  }

  move(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId || this.choosing) return;
    if (!d.moved && Math.hypot(d.x - e.clientX, d.y - e.clientY) > 5) d.moved = true;
    if (d.fromRack && !d.moved) return;
    const p = this.run.hand[this.selected];
    const [w, h] = dims(p.cells);
    const rect = this.field.getBoundingClientRect(), size = rect.width / N;
    const px = (e.clientX - rect.left) / size;
    const py = (e.clientY - rect.top) / size - (d.fromRack && e.pointerType === 'touch' ? 1.25 : 0);
    if (px < -0.3 || px > N + 0.3 || py < -0.3 || py > N + 0.3) {
      if (!d.ghost) {
        d.ghost = this.rack.querySelector('.picked .shape').cloneNode(true);
        d.ghost.classList.add('floating');
        d.ghost.style.setProperty('--unit', size + 'px');
        this.el.querySelector('.studio').append(d.ghost);
      }
      const host = this.el.getBoundingClientRect();
      d.ghost.style.left = (rect.left - host.left + px * size) + 'px';
      d.ghost.style.top = (rect.top - host.top + py * size) + 'px';
      if (d.target) this.clearPreview();
      d.target = null;
      return;
    }
    d.ghost?.remove();
    d.ghost = null;
    const x = clamp(Math.round(px - w / 2), N - w), y = clamp(Math.round(py - h / 2), N - h);
    if (d.target?.x === x && d.target?.y === y) return;
    const result = preview(this.run.board, p, x, y);
    const indices = p.cells.map(([a, b]) => (y + b) * N + x + a);
    d.target = { result, indices, x, y };
    this.render(result?.painted || this.run.board, d.target);
    this.note.textContent = !result ? words().blocked :
      (result.waves.length > 1 ? `${result.waves.length} COMBO  ·  ` : '') + '+' + number(result.points);
  }

  up(e) {
    const d = this.drag;
    if (d?.id !== e.pointerId) return;
    this.move(e);
    d.ghost?.remove();
    this.drag = null;
    if (this.choosing) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.square');
      const before = this.run.board.slice();
      const wave = clearColor(this.run, before[this.cells.indexOf(el)]);
      if (wave) this.animate(before, [wave], wave.points);
      return;
    }
    const p = this.run.hand[this.selected];
    if (d.fromRack && !d.moved) {
      p.cells = rot(p.cells);
      Sound.play('rot');
      this.refresh();
      return;
    }
    const result = d.target?.result;
    if (!result) {
      if (d.target) Sound.play('bad');
      this.clearPreview();
      return;
    }
    place(this.run, this.selected, result);
    this.select(-1);
    Sound.play('drop');
    this.animate(result.painted, result.waves, result.points, result.placed);
  }

  clearPreview() {
    this.render(this.run.board);
    this.note.textContent = this.hint();
  }

  cancel() {
    this.drag?.ghost?.remove();
    this.drag = null;
    this.clearPreview();
  }

  async animate(board, waves, points, placed = []) {
    this.busy = true;
    this.render(board);
    this.score();
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.points.animate({ transform: ['scale(1.18)', 'scale(1)'] }, quick ? 0 : 220);
    const reward = document.createElement('span');
    reward.className = 'ink-reward';
    reward.textContent = (waves.length > 1 ? waves.length + ' COMBO  ' : '') + '+' + number(points);
    this.points.parentNode.append(reward);
    const rise = reward.animate({
      opacity: [0, 1, 1, 0],
      transform: quick ? ['none', 'none'] : ['translateY(0)', 'translateY(-1.25em)']
    }, { duration: waves.length ? 1200 : 650, easing: 'ease-out' });
    rise.onfinish = () => reward.remove();
    for (const i of placed) this.cells[i].firstChild.animate({
      transform: ['scale(.76)', 'scale(1.1)', 'scale(1)']
    }, quick ? 0 : 180);
    if (waves.length) {
      this.note.textContent = '+' + number(points);
      await delay(quick ? 0 : 160);
      for (const [j, wave] of waves.entries()) {
        Sound.play(j ? 'win' : 'hint');
        this.note.textContent = (j ? `${j + 1} COMBO  ·  ` : '') + '+' + number(points);
        for (const i of wave.hits) this.cells[i].animate({ background: ['#fff5b3', '#ede2d2'] }, 300);
        for (const i of wave.cells) {
          const ink = this.cells[i].firstChild;
          if (!quick) {
            ink.animate({ transform: ['scale(1.15)', 'scale(0)'], opacity: [1, 0] }, 195);
            for (let a = 0; a < 6; a++) {
              const fleck = document.createElement('em');
              fleck.style.background = MIX[board[i]] || '#fff';
              this.cells[i].append(fleck);
              const angle = a * Math.PI / 3 + Math.random() * .5;
              const r = 500 + Math.random() * 380;
              const anim = fleck.animate({
                transform: ['scale(1)', `translate(${r * Math.cos(angle)}%, ${r * Math.sin(angle)}%) scale(.3)`],
                opacity: [1, 0]
              }, { duration: 425, easing: 'ease-out' });
              anim.onfinish = () => fleck.remove();
            }
          }
        }
        await delay(quick ? 0 : 185);
        wave.cells.forEach(i => board[i] = 0);
        this.render(board);
      }
      await delay(quick ? 0 : 130);
    }
    this.refresh();
  }
}
