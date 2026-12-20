// 数字を決められた秒数で順番に出す。
// 画面の書き換えは requestAnimationFrame に合わせ、全体の秒数を performance.now() で測る。
// どの数字も最低1回は画面に出す(処理が詰まって飛ばしそうなときは予定を後ろにずらす)。

const MINUS = '−';

export function beadsSVG(v) {
  const n = Math.abs(v);
  const five = n >= 5, ones = n % 5;
  const W = 120, H = 300, cx = 60, bw = 104, bh = 34;
  const bead = (y, on) => `<path class="bead${on ? ' on' : ''}" d="M${cx - bw / 2} ${y} L${cx} ${y - bh / 2} L${cx + bw / 2} ${y} L${cx} ${y + bh / 2} Z"/>`;
  let s = `<svg class="beads" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="rod" x1="${cx}" y1="6" x2="${cx}" y2="${H - 6}"/><rect class="beam" x="2" y="86" width="${W - 4}" height="10" rx="3"/>`;
  s += bead(five ? 66 : 28, five);
  for (let i = 0; i < 4; i++) {
    const on = i < ones;
    const y = on ? 116 + i * 36 : 152 + i * 36;
    s += bead(y, on);
  }
  return s + '</svg>';
}

export function renderNumber(el, v, beads) {
  if (v == null) { el.innerHTML = ''; el.className = 'num blank'; return; }
  if (beads && Math.abs(v) < 10) {
    el.innerHTML = (v < 0 ? `<span class="sign">${MINUS}</span>` : '') + beadsSVG(v);
    el.className = 'num beadmode' + (v < 0 ? ' neg' : '');
    return;
  }
  const s = (v < 0 ? MINUS : '') + Math.abs(v);
  el.textContent = s;
  el.className = 'num' + (v < 0 ? ' neg' : '') + ` len${String(Math.abs(v)).length}`;
}

export function showDuration(slot) {
  // 1口の時間のうち、数字を出しておく時間。残りは空白(同じ形の数が続いても分かるように)
  if (slot >= 250) return slot * 0.8;
  return Math.max(slot - 34, slot * 0.6);
}

// opts: { nums, total(秒), stage(Element), beads, onEach(i), readyMs }
// 戻り値: Promise<{ measured(秒), delayed(bool) }>。cancel() で止める。
export function flash(opts) {
  const { nums, total, stage, beads, onEach, onReady } = opts;
  const n = nums.length;
  const slot = (total * 1000) / n;
  const show = showDuration(slot);
  const readyMs = opts.readyMs ?? 900;
  let raf = 0, cancelled = false, resolveFn;
  const p = new Promise(res => { resolveFn = res; });
  let t0 = 0, shown = -1, cur = -2, firstOn = 0, delayed = false;
  const visibleFrames = new Array(n).fill(0);

  stage.classList.add('flashing');
  renderNumber(stage, null);
  stage.innerHTML = '<span class="readydot" aria-hidden="true"></span>';
  onReady && onReady();

  const startAt = performance.now() + readyMs;

  function frame(now) {
    if (cancelled) return;
    if (now < startAt) { raf = requestAnimationFrame(frame); return; }
    if (!t0) { t0 = now; }
    let i = Math.floor((now - t0) / slot);
    // 飛ばしそうなら予定をずらす
    if (i > shown + 1 && shown + 1 < n) {
      t0 += (i - (shown + 1)) * slot;
      delayed = true;
      i = shown + 1;
    }
    if (i >= n) {
      renderNumber(stage, null);
      stage.classList.remove('flashing');
      const measured = (now - firstOn) / 1000;
      resolveFn({ measured, delayed, visibleFrames });
      return;
    }
    const inShow = (now - t0) - i * slot < show;
    const want = (inShow || i > shown) ? i : -1;
    if (want !== cur) {
      cur = want;
      if (want >= 0) {
        renderNumber(stage, nums[want], beads);
        if (want === 0) firstOn = now;
        shown = Math.max(shown, want);
        onEach && onEach(want);
      } else {
        renderNumber(stage, null);
      }
    }
    if (cur >= 0) visibleFrames[cur]++;
    // 表示中の数字がまだ1フレームも出ていないのに次へ行きそうなら、そのフレームは必ず描く(上の want で保証)
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  p.cancel = () => { cancelled = true; cancelAnimationFrame(raf); stage.classList.remove('flashing'); renderNumber(stage, null); resolveFn(null); };
  return p;
}
