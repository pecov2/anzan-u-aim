// 画面のそろばん。玉はタップで動き、上下になぞっても動く。
// 右端のけたが一の位。定位点(・)は一の位から3けたごと。
import { clack } from './sound.js?v=2';

export class Soroban {
  constructor(el, opts = {}) {
    this.el = el;
    this.rods = opts.rods || 9;
    this.onChange = opts.onChange || (() => {});
    this.sound = opts.sound !== false;
    this.h = []; this.c = [];
    el.classList.add('sb');
    if (opts.compact) el.classList.add('compact');
    this.build();
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(el);
  }
  build() {
    const n = this.rods;
    this.h = new Array(n).fill(0); this.c = new Array(n).fill(0);
    let h = '<div class="sb-frame"><div class="sb-beam"></div>';
    for (let r = 0; r < n; r++) {
      const place = n - 1 - r; // 右から何けた目(0 = 一の位)
      h += `<div class="sb-rod" data-r="${r}">
        <div class="sb-top"><button type="button" class="sb-bead heaven" data-r="${r}" data-k="h" aria-label="${place + 1}けた目の5の玉"></button></div>
        <span class="sb-dot${place % 3 === 0 ? ' on' : ''}" aria-hidden="true"></span>
        <div class="sb-bot">${[0, 1, 2, 3].map(k => `<button type="button" class="sb-bead" data-r="${r}" data-k="${k}" aria-label="${place + 1}けた目の1の玉 ${k + 1}つ目"></button>`).join('')}</div>
      </div>`;
    }
    h += '</div>';
    this.el.innerHTML = h;
    this.beads = [...this.el.querySelectorAll('.sb-bead')];
    this.bind();
    this.fit();
    this.draw(true);
  }
  setRods(n) { const v = this.value; this.rods = n; this.build(); this.set(v % Math.pow(10, n)); }
  fit() {
    const w = (this.el.parentElement?.clientWidth || this.el.clientWidth || 300);
    const bw = Math.max(22, Math.min(this.el.classList.contains('compact') ? 46 : 62, Math.floor((w - 16) / this.rods)));
    this.el.style.setProperty('--bw', bw + 'px');
  }
  get value() {
    let v = 0;
    for (let r = 0; r < this.rods; r++) v = v * 10 + this.h[r] * 5 + this.c[r];
    return v;
  }
  set(v) {
    v = Math.max(0, Math.floor(v));
    for (let r = this.rods - 1; r >= 0; r--) { const d = v % 10; v = Math.floor(v / 10); this.h[r] = d >= 5 ? 1 : 0; this.c[r] = d % 5; }
    this.draw(); this.onChange(this.value);
  }
  reset() { this.set(0); }
  digit(r) { return this.h[r] * 5 + this.c[r]; }
  draw(instant) {
    if (instant) this.el.classList.add('instant');
    for (const b of this.beads) {
      const r = +b.dataset.r, k = b.dataset.k;
      if (k === 'h') { b.classList.toggle('on', !!this.h[r]); b.style.setProperty('--y', this.h[r] ? 1 : 0); b.setAttribute('aria-pressed', !!this.h[r]); }
      else { const i = +k, on = i < this.c[r]; b.classList.toggle('on', on); b.style.setProperty('--y', on ? i : i + 1); b.setAttribute('aria-pressed', on); }
    }
    if (instant) requestAnimationFrame(() => this.el.classList.remove('instant'));
  }
  move(r, k, dir) {
    // dir: 'tap' | 'toBeam' | 'away'
    const before = this.digit(r);
    if (k === 'h') {
      if (dir === 'tap') this.h[r] ^= 1; else this.h[r] = dir === 'toBeam' ? 1 : 0;
    } else {
      const i = +k, on = i < this.c[r];
      if (dir === 'tap') this.c[r] = on ? i : i + 1;
      else if (dir === 'toBeam') this.c[r] = Math.max(this.c[r], i + 1);
      else this.c[r] = Math.min(this.c[r], i);
    }
    if (this.digit(r) !== before) {
      this.draw();
      if (this.sound) clack();
      this.onChange(this.value);
    }
  }
  bind() {
    let st = null;
    this.el.addEventListener('pointerdown', e => {
      const b = e.target.closest('.sb-bead');
      if (!b) return;
      e.preventDefault();
      st = { b, y: e.clientY, done: false };
      b.setPointerCapture?.(e.pointerId);
    });
    this.el.addEventListener('pointermove', e => {
      if (!st || st.done) return;
      const dy = e.clientY - st.y;
      if (Math.abs(dy) < 8) return;
      const k = st.b.dataset.k;
      // 5の玉は下(はり)へ、1の玉は上(はり)へ動かすと「入れる」
      const toBeam = k === 'h' ? dy > 0 : dy < 0;
      this.move(+st.b.dataset.r, k, toBeam ? 'toBeam' : 'away');
      st.done = true;
    });
    const end = () => {
      if (st && !st.done) this.move(+st.b.dataset.r, st.b.dataset.k, 'tap');
      st = null;
    };
    this.el.addEventListener('pointerup', end);
    this.el.addEventListener('pointercancel', () => { st = null; });
    // キーボード: Enter/Space は button の click で来る(pointer が無いとき)
    this.el.addEventListener('click', e => {
      const b = e.target.closest('.sb-bead');
      if (b && e.detail === 0) this.move(+b.dataset.r, b.dataset.k, 'tap');
    });
  }
}
