import { LEVELS, BY_ID, GROUPS, EXAMS, cond, perNum, fmtSec, next } from './levels.js?v=2';
import { makeProblem, diagnose, placeName } from './gen.js?v=2';
import { flash, renderNumber } from './engine.js?v=2';
import * as snd from './sound.js?v=2';
import * as store from './store.js?v=2';
import { Soroban } from './soroban.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = v => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ja-JP');

let S = store.getSettings();
function saveS() { store.setSettings(S); applyS(); }
function applyS() {
  snd.sound.on = !!S.sound; snd.sound.voice = !!S.voice; snd.sound.vol = +S.vol;
  const th = S.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.theme;
  document.documentElement.dataset.theme = th;
}
applyS();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyS);

function levelBeads(l) {
  if (S.beads === 'off') return false;
  if (S.beads === 'on') return l.d === 1;
  return l.beads;
}

/* ================= 練習画面(全ページ共通の重ね画面) ================= */
const ov = document.createElement('div');
ov.className = 'play';
ov.id = 'play';
ov.hidden = true;
ov.setAttribute('role', 'dialog');
ov.setAttribute('aria-modal', 'true');
ov.setAttribute('aria-label', 'フラッシュ暗算の練習');
ov.innerHTML = `
<div class="p-bar">
  <div class="p-title"><b id="pTitle"></b><span id="pCond"></span></div>
  <div class="p-prog" id="pProg" aria-label="進み具合"></div>
  <button type="button" class="p-sbbtn" id="pSbBtn" aria-pressed="false" title="画面にそろばんを出す">そろばん</button>
  <button type="button" class="p-x" id="pClose" aria-label="閉じる (Esc)">✕</button>
</div>
<div class="p-stage-wrap">
  <div class="num blank" id="pStage" aria-live="off"></div>
  <div class="p-msg" id="pMsg"></div>
</div>
<div class="p-bottom">
  <div class="sb-panel" id="pSbPanel" hidden>
    <div id="pSb" style="width:100%"></div>
    <div class="sb-row"><output id="pSbVal" aria-live="polite">0</output><button type="button" class="btn" id="pSbClear">払う</button><button type="button" class="btn primary" id="pSbAns" hidden>この数で答える</button></div>
  </div>
  <div class="p-answer" id="pAnswer" hidden>
    <div class="p-q">答えは?</div>
    <output class="p-input" id="pInput" aria-live="polite"><span class="caret"></span></output>
    <div class="keypad" id="pKeys">
      ${[7, 8, 9, 4, 5, 6, 1, 2, 3].map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}
      <button type="button" data-k="bs" aria-label="1文字消す">⌫</button>
      <button type="button" data-k="0">0</button>
      <button type="button" data-k="ok" class="ok">決定</button>
    </div>
  </div>
  <div class="p-teacher" id="pTeacher" hidden>
    <button type="button" class="btn big" id="pReveal">答えを出す <kbd>Enter</kbd></button>
  </div>
  <div class="p-feed" id="pFeed" hidden></div>
  <div class="p-start" id="pStart" hidden>
    <button type="button" class="btn big primary" id="pGo">スタート <kbd>Space</kbd></button>
  </div>
</div>`;
document.body.appendChild(ov);

const P = {
  stage: $('#pStage', ov), msg: $('#pMsg', ov), answer: $('#pAnswer', ov), input: $('#pInput', ov),
  feed: $('#pFeed', ov), start: $('#pStart', ov), teacher: $('#pTeacher', ov), prog: $('#pProg', ov),
  title: $('#pTitle', ov), cond: $('#pCond', ov),
};

let sess = null;
let typed = '';
let lastFocus = null;

function cfgOf(src) {
  if (src === 'free') {
    const f = S.free;
    return { d: +f.d, n: +f.n, t: +f.t, minus: +f.minus, noZero: !!f.noZero, kind: 'normal', beads: !!f.beads && +f.d === 1, name: '自由設定', id: 'free' };
  }
  const l = BY_ID[src];
  return { d: l.d, n: l.n, t: l.t, minus: 0, noZero: true, kind: l.kind, beads: levelBeads(l), name: l.name, id: l.id };
}

export function open(kind, src) {
  snd.unlock();
  const cfg = cfgOf(src);
  const ex = kind === 'exam' ? EXAMS[S.examType] || EXAMS.kyokai : null;
  sess = { kind, cfg, ex, idx: 0, results: [], cur: null, phase: 'idle', fp: null, classroom: !!S.classroom };
  if (src !== 'free') { S.lastLevel = src; store.setSettings(S); }
  P.title.textContent = cfg.name + (kind === 'exam' ? ` 検定本番(${ex.name})` : kind === 'free' ? '' : ' 練習');
  P.cond.textContent = `${cfg.d}桁 ${cfg.n}口 ${fmtSec(cfg.t)}` + (cfg.minus > 0 ? ' 引き算あり' : '');
  ov.classList.toggle('classroom', sess.classroom);
  lastFocus = document.activeElement;
  ov.hidden = false;
  document.documentElement.classList.add('playing');
  if (S.fullscreen && ov.requestFullscreen && !document.fullscreenElement) ov.requestFullscreen().catch(() => {});
  renderProg();
  toStart();
}

function close() {
  if (!sess) return;
  sess.fp && sess.fp.cancel();
  if (sess.kind === 'exam' && sess.results.length && sess.phase !== 'summary') {
    // 途中でやめた検定は記録しない(1問ずつの記録は残る)
  }
  sess = null;
  ov.hidden = true;
  document.documentElement.classList.remove('playing');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  speechSynthesis?.cancel?.();
  refreshAll();
  lastFocus && lastFocus.focus && lastFocus.focus();
}

function show(which) {
  for (const k of ['answer', 'feed', 'start', 'teacher']) P[k].hidden = k !== which;
  updateSb();
}

let sb = null;
function updateSb() {
  const want = !!(S.sbInPlay && sess && !sess.classroom && ['idle', 'flash', 'answer'].includes(sess.phase));
  $('#pSbBtn', ov).setAttribute('aria-pressed', !!S.sbInPlay);
  $('#pSbBtn', ov).hidden = !!(sess && sess.classroom);
  $('#pSbPanel', ov).hidden = !want;
  ov.classList.toggle('with-sb', want);
  if (want && !sb) {
    sb = new Soroban($('#pSb', ov), { rods: 7, compact: true, onChange: v => { $('#pSbVal', ov).textContent = v.toLocaleString('ja-JP'); } });
  }
  $('#pSbAns', ov).hidden = !(want && sess.phase === 'answer');
  if (want) sb.sound = !!S.sound;
}

function renderProg() {
  if (!sess || sess.kind !== 'exam') { P.prog.innerHTML = ''; return; }
  const tot = sess.ex.total;
  let h = '';
  for (let i = 0; i < tot; i++) {
    const r = sess.results[i];
    h += `<i class="${r ? (r.ok ? 'o' : 'x') : (i === sess.idx ? 'now' : '')}"></i>`;
  }
  P.prog.innerHTML = h + `<span>${Math.min(sess.idx + 1, tot)} / ${tot}</span>`;
}

function toStart(msg) {
  sess.phase = 'idle';
  renderNumber(P.stage, null);
  P.msg.innerHTML = msg || (sess.kind === 'exam'
    ? `${sess.ex.total}問続けて出ます。${esc(sess.ex.note)}。`
    : sess.classroom ? '教室モード: 答えの入力欄は出ません。Enterで答えを出します。' : '準備ができたらスタート。数字は全部足してください。');
  show('start');
  setTimeout(() => $('#pGo', ov).focus(), 30);
}

function newProblem(same) {
  if (!same || !sess.cur) sess.cur = makeProblem(sess.cfg);
  typed = '';
  if (sb) sb.reset();
  P.msg.textContent = '';
  sess.phase = 'flash';
  show(null);
  let tick = 0;
  sess.fp = flash({
    nums: sess.cur.nums, total: sess.cfg.t, stage: P.stage, beads: sess.cfg.beads,
    onReady: () => snd.ready(),
    onEach: i => { if (S.tickEach) snd.tick(perNum(sess.cfg) < 0.25); tick = i; },
  });
  sess.fp.then(r => {
    if (!r || !sess) return;
    sess.measured = r.measured;
    sess.delayed = r.delayed;
    sess.phase = 'answer';
    if (sess.classroom) { P.msg.textContent = '答えは?'; show('teacher'); setTimeout(() => $('#pReveal', ov).focus(), 20); }
    else { drawInput(); show('answer'); }
  });
}

function drawInput() {
  P.input.innerHTML = (typed ? Number(typed).toLocaleString('ja-JP') : '') + '<span class="caret"></span>';
}

function key(k) {
  if (!sess || sess.phase !== 'answer' || sess.classroom) return;
  if (k === 'bs') typed = typed.slice(0, -1);
  else if (k === 'ok') { if (typed !== '') submit(Number(typed)); return; }
  else if (/^\d$/.test(k) && typed.length < 9) typed = (typed === '0' ? '' : typed) + k;
  drawInput();
}

function submit(given) {
  const c = sess.cur;
  const ok = given === c.answer;
  const rec = { lv: sess.cfg.id, mode: sess.kind, ok, n: sess.cfg.n, d: sess.cfg.d, t: sess.cfg.t };
  if (!sess.classroom) store.addAnswer(rec);
  sess.results[sess.idx] = { ok, given, nums: c.nums, answer: c.answer };
  sess.phase = 'feedback';
  ok ? snd.good() : snd.bad();
  if (sess.kind === 'exam') {
    renderProg();
    P.stage.className = 'num mark ' + (ok ? 'o' : 'x');
    P.stage.textContent = ok ? '○' : '×';
    show(null);
    setTimeout(() => {
      if (!sess) return;
      sess.idx++;
      renderProg();
      if (sess.idx >= sess.ex.total) summary();
      else newProblem();
    }, ok ? 650 : 900);
    return;
  }
  feedback(given);
}

function reveal() {
  if (!sess || sess.phase !== 'answer') return;
  sess.phase = 'feedback';
  snd.say(sess.cur.answer);
  feedback(null);
}

function feedback(given) {
  const c = sess.cur;
  P.msg.textContent = '';
  const ok = given === c.answer;
  const teacher = given == null;
  const hints = teacher ? [] : diagnose(c.nums, given);
  const marks = new Set(hints.filter(h => h.i != null).map(h => h.i));
  P.stage.className = 'num answerbig' + (teacher ? '' : ok ? ' good' : ' bad');
  P.stage.textContent = fmtNum(c.answer);
  if (!teacher && !ok) snd.say(c.answer);
  let hint = '';
  for (const h of hints) {
    if (h.type === 'miss') hint += `<li>${h.i + 1}番目の <b>${fmtNum(h.v)}</b> を足し忘れたかもしれません。</li>`;
    else if (h.type === 'double') hint += `<li>${h.i + 1}番目の <b>${fmtNum(h.v)}</b> を2回足したかもしれません。</li>`;
    else if (h.type === 'place') hint += `<li>${placeName(h.place)}が ${Math.abs(h.by)} ${h.by > 0 ? '多い' : '少ない'}です。</li>`;
  }
  const time = sess.measured ? `表示にかかった時間 ${sess.measured.toFixed(2)}秒(設定 ${fmtSec(sess.cfg.t)})` + (sess.delayed ? '・端末が重く少し遅れました' : '') : '';
  P.feed.innerHTML = `
    <p class="verdict ${teacher ? '' : ok ? 'good' : 'bad'}">${teacher ? '答え' : ok ? '正解!' : `ざんねん。あなたの答えは ${fmtNum(given)}`}</p>
    <ol class="seq" aria-label="出た数字">${c.nums.map((v, i) => `<li class="${marks.has(i) ? 'sus' : ''}${v < 0 ? ' neg' : ''}"><small>${i + 1}</small>${fmtNum(v)}</li>`).join('')}</ol>
    ${hint ? `<ul class="hints">${hint}</ul>` : ''}
    <p class="ms">${time}</p>
    <div class="row">
      <button type="button" class="btn" id="pSame">同じ問題をもう一度 <kbd>R</kbd></button>
      <button type="button" class="btn primary" id="pNext">次の問題 <kbd>Enter</kbd></button>
    </div>`;
  show('feed');
  setTimeout(() => $('#pNext', ov)?.focus(), 20);
}

function summary() {
  sess.phase = 'summary';
  const ex = sess.ex;
  const ok = sess.results.filter(r => r.ok).length;
  const result = ok >= ex.pass ? 'pass' : (ex.semi != null && ok >= ex.semi ? 'semi' : 'fail');
  if (!sess.classroom) store.addExam({ lv: sess.cfg.id, type: ex.key, ok, total: ex.total, result });
  const nx = sess.cfg.id !== 'free' ? next(BY_ID[sess.cfg.id]) : null;
  result === 'pass' ? snd.fanfare() : snd.bad();
  P.stage.className = 'num result ' + result;
  P.stage.innerHTML = `<span class="score">${ok}<small>/${ex.total}</small></span>`;
  const label = { pass: '合格', semi: '準合格', fail: '不合格' }[result];
  P.feed.innerHTML = `
    <p class="verdict ${result === 'pass' ? 'good' : result === 'semi' ? '' : 'bad'}">${esc(sess.cfg.name)} ${label}${result === 'pass' ? ' おめでとうございます!' : ''}</p>
    <p class="ms">${esc(ex.note)}。この結果はこのサイトの練習の記録で、検定の合格とは別のものです。</p>
    <ol class="sumlist">${sess.results.map((r, i) => `<li class="${r.ok ? 'o' : 'x'}"><b>${r.ok ? '○' : '×'}</b><span>${i + 1}問目</span><span>答え ${fmtNum(r.answer)}</span>${r.ok ? '' : `<span class="you">あなた ${fmtNum(r.given)}</span>`}<details><summary>数字</summary>${r.nums.map(fmtNum).join(' , ')}</details></li>`).join('')}</ol>
    <div class="row">
      <button type="button" class="btn" id="pAgain">もう一度受ける</button>
      ${result === 'pass' && nx ? `<button type="button" class="btn primary" id="pNextLv" data-lv="${nx.id}">${esc(nx.name)}に進む</button>` : `<button type="button" class="btn primary" id="pPractice">この級を練習する</button>`}
    </div>`;
  if (result === 'pass') confetti();
  show('feed');
}

function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.animationDelay = (Math.random() * 0.5) + 's';
    s.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    s.style.setProperty('--h', Math.floor(Math.random() * 360));
    box.appendChild(s);
  }
  ov.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

ov.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'pClose') return close();
  if (b.id === 'pSbBtn') { S.sbInPlay = !S.sbInPlay; store.setSettings(S); return updateSb(); }
  if (b.id === 'pSbClear') { sb && sb.reset(); return; }
  if (b.id === 'pSbAns') { if (sb && sess && sess.phase === 'answer') submit(sb.value); return; }
  if (b.id === 'pGo') return begin();
  if (b.id === 'pReveal') return reveal();
  if (b.id === 'pNext') return newProblem();
  if (b.id === 'pSame') return newProblem(true);
  if (b.id === 'pAgain') { sess.idx = 0; sess.results = []; renderProg(); return toStart(); }
  if (b.id === 'pPractice') { const id = sess.cfg.id; close(); return open(id === 'free' ? 'free' : 'practice', id); }
  if (b.id === 'pNextLv') { const id = b.dataset.lv; const kind = sess.kind; close(); return open(kind, id); }
});
P.answer.addEventListener('pointerdown', e => {
  const b = e.target.closest('button[data-k]');
  if (!b) return;
  e.preventDefault();
  b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120);
  key(b.dataset.k);
});

function begin() { snd.unlock(); newProblem(); }

document.addEventListener('keydown', e => {
  if (!sess || ov.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); return close(); }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const ph = sess.phase;
  if (ph === 'idle' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return begin(); }
  if (ph === 'answer') {
    if (sess.classroom) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } return; }
    if (/^\d$/.test(e.key)) { e.preventDefault(); return key(e.key); }
    if (e.key === 'Backspace') { e.preventDefault(); return key('bs'); }
    if (e.key === 'Enter') { e.preventDefault(); return key('ok'); }
  }
  if (ph === 'feedback' && sess.kind !== 'exam') {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return newProblem(); }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); return newProblem(true); }
  }
  // 重ね画面の中でフォーカスを回す
  if (e.key === 'Tab') {
    const f = $$('button:not([hidden]), [href], summary', ov).filter(x => x.offsetParent);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
});

/* ================= ページ側の表示 ================= */

function lvName(id) { return BY_ID[id]?.name || (id === 'mitori' ? '見取り算' : '自由設定'); }

function passMap() { return store.getData().pass; }

function currentLevel() {
  const pass = passMap();
  const last = BY_ID[S.lastLevel];
  if (last) return last;
  return LEVELS.find(l => !pass[l.id]) || LEVELS[LEVELS.length - 1];
}

function accText(b) {
  if (!b || !b.n) return 'まだ練習していません';
  const r = b.recent;
  return `${b.n}問練習・最近${r.length}問の正答率 ${Math.round(100 * r.reduce((a, c) => a + c, 0) / r.length)}%`;
}

function launcherHTML(l, compact) {
  const st = store.stats();
  const pass = passMap()[l.id];
  const b = st.byLv[l.id];
  const nx = next(l);
  return `
  <div class="lv-head">
    <div class="lv-name"><b>${esc(l.name)}</b>${pass ? '<span class="badge pass">合格済み</span>' : ''}</div>
    <div class="lv-cond"><span><b>${l.d}</b>桁</span><span><b>${l.n}</b>口</span><span><b>${fmtSec(l.t).replace('秒', '')}</b>秒</span></div>
    <p class="lv-per">1口あたり 約${(perNum(l)).toFixed(perNum(l) < 1 ? 2 : 1)}秒${l.kind === 'tens' ? '・10, 20…90 の数' : l.kind === 'rep' ? '・11, 22…99 の数' : ''}${levelBeads(l) ? '・そろばんの玉で表示' : ''}</p>
    <p class="lv-acc">${esc(accText(b))}</p>
  </div>
  <div class="lv-btns">
    <button type="button" class="btn primary big" data-open="practice" data-lv="${l.id}">練習する</button>
    <button type="button" class="btn big" data-open="exam" data-lv="${l.id}">検定本番 <small>${esc((EXAMS[S.examType] || EXAMS.kyokai).name)}</small></button>
  </div>
  ${compact ? '' : `<p class="lv-links"><a href="/${l.slug}/">${esc(l.name)}のページ</a>${nx ? ` ・ 次は ${esc(nx.name)}(${esc(cond(nx))})` : ''}</p>`}`;
}

function renderLevels() {
  const box = $('#levels-grid');
  if (!box) return;
  const pass = passMap();
  const st = store.stats();
  const cur = currentLevel();
  box.innerHTML = GROUPS.map(g => `
    <div class="lvgroup">
      <h3>${g.name}<small>${g.sub}</small></h3>
      <div class="chips">${g.ids.map(id => {
        const l = BY_ID[id];
        const b = st.byLv[id];
        return `<button type="button" class="chip${pass[id] ? ' pass' : ''}${b ? ' tried' : ''}${id === cur.id ? ' sel' : ''}" data-pick="${id}" aria-pressed="${id === cur.id}"><b>${esc(l.name)}</b><small>${l.d}桁${l.n}口 ${fmtSec(l.t)}</small></button>`;
      }).join('')}</div>
    </div>`).join('');
  renderDetail(cur.id);
}

function renderDetail(id) {
  const box = $('#lv-detail');
  if (!box) return;
  box.innerHTML = launcherHTML(BY_ID[id]);
  $$('#levels-grid .chip').forEach(c => { const on = c.dataset.pick === id; c.classList.toggle('sel', on); c.setAttribute('aria-pressed', on); });
}

function renderHero() {
  const h = $('#hero-actions');
  if (!h) return;
  const l = currentLevel();
  const st = store.stats();
  h.innerHTML = `
    <button type="button" class="btn primary huge" data-open="practice" data-lv="${l.id}">${esc(l.name)}を練習<small>${esc(cond(l))}</small></button>
    <button type="button" class="btn huge ghost" data-open="exam" data-lv="${l.id}">検定本番<small>${(EXAMS[S.examType] || EXAMS.kyokai).total}問で合否</small></button>`;
  const s = $('#hero-stats');
  if (s) s.innerHTML = st.total ? `<span><b>${st.streak}</b>日連続</span><span><b>${st.total}</b>問</span><span><b>${st.passed.length}</b>級・段 合格</span>` : '<span>登録なし・無料。記録はこの端末にだけ残ります。</span>';
}

function renderLaunchers() {
  $$('[data-launch]').forEach(el => { el.innerHTML = launcherHTML(BY_ID[el.dataset.launch], true); });
}

/* ----- 自由設定 ----- */
function renderFree() {
  const f = $('#free-form');
  if (!f) return;
  const v = S.free;
  f.innerHTML = `
    <label class="fld"><span>桁数</span><select name="d">${[1, 2, 3, 4, 5].map(x => `<option ${+v.d === x ? 'selected' : ''} value="${x}">${x}桁</option>`).join('')}</select></label>
    <label class="fld"><span>口数</span><input name="n" type="number" min="2" max="30" value="${v.n}" inputmode="numeric"></label>
    <label class="fld"><span>全体の秒数</span><input name="t" type="number" min="0.5" max="60" step="0.1" value="${v.t}" inputmode="decimal"></label>
    <label class="fld"><span>引き算</span><select name="minus">${[[0, 'なし'], [0.2, '少し'], [0.35, '多め']].map(([x, t]) => `<option ${+v.minus === x ? 'selected' : ''} value="${x}">${t}</option>`).join('')}</select></label>
    <label class="tog"><input type="checkbox" name="noZero" ${v.noZero ? 'checked' : ''}><span>0 を含む数を出さない</span></label>
    <label class="tog"><input type="checkbox" name="beads" ${v.beads ? 'checked' : ''}><span>1桁はそろばんの玉で出す</span></label>
    <p class="free-sum" id="free-sum"></p>
    <div class="row"><button type="button" class="btn primary big" data-open="free" data-lv="free">この設定で練習</button></div>`;
  freeSum();
}
function freeSum() {
  const v = S.free;
  const el = $('#free-sum');
  if (!el) return;
  const per = v.t / v.n;
  const near = LEVELS.filter(l => l.d === +v.d).sort((a, b) => Math.abs(a.t / a.n - per) + Math.abs(a.n - v.n) / 5 - (Math.abs(b.t / b.n - per) + Math.abs(b.n - v.n) / 5))[0];
  el.textContent = `1口あたり ${per.toFixed(2)}秒` + (near ? `。近い級: ${near.name}(${cond(near)})` : '');
}
document.addEventListener('change', e => {
  const f = e.target.closest('#free-form');
  if (f) {
    const t = e.target;
    let val = t.type === 'checkbox' ? t.checked : t.value;
    if (t.name === 'n') val = Math.max(2, Math.min(30, Math.round(+val || 2)));
    if (t.name === 't') val = Math.max(0.5, Math.min(60, Math.round((+val || 1) * 10) / 10));
    if (t.name === 'd' || t.name === 'minus') val = +val;
    S.free[t.name] = val;
    if (t.type === 'number') t.value = val;
    saveS(); freeSum();
    return;
  }
  const sf = e.target.closest('#settings-form');
  if (sf) {
    const t = e.target;
    S[t.name] = t.type === 'checkbox' ? t.checked : (t.type === 'range' ? +t.value : t.value);
    saveS();
    if (t.name === 'sound' && t.checked) { snd.unlock(); snd.good(); }
    if (t.name === 'vol') { snd.unlock(); snd.tick(); }
    if (t.name === 'voice' && t.checked) snd.say('よろしくお願いします');
    refreshAll();
  }
});

/* ----- 設定 ----- */
function renderSettings() {
  const f = $('#settings-form');
  if (!f) return;
  f.innerHTML = `
    <label class="tog"><input type="checkbox" name="sound" ${S.sound ? 'checked' : ''}><span>音を出す</span></label>
    <label class="tog"><input type="checkbox" name="tickEach" ${S.tickEach ? 'checked' : ''}><span>数字ごとに「ピッ」と鳴らす</span></label>
    <label class="fld"><span>音量</span><input type="range" name="vol" min="0" max="1" step="0.05" value="${S.vol}"></label>
    <label class="tog"><input type="checkbox" name="voice" ${S.voice ? 'checked' : ''}><span>答えを声で読み上げる</span></label>
    <label class="fld"><span>検定本番の形式</span><select name="examType"><option value="kyokai" ${S.examType === 'kyokai' ? 'selected' : ''}>10問・7問で合格</option><option value="zenju" ${S.examType === 'zenju' ? 'selected' : ''}>15題・10題で合格</option></select></label>
    <label class="fld"><span>そろばんの玉で表示</span><select name="beads"><option value="auto" ${S.beads === 'auto' ? 'selected' : ''}>20〜18級だけ</option><option value="on" ${S.beads === 'on' ? 'selected' : ''}>1桁はいつも</option><option value="off" ${S.beads === 'off' ? 'selected' : ''}>使わない</option></select></label>
    <label class="tog"><input type="checkbox" name="classroom" ${S.classroom ? 'checked' : ''}><span>教室モード(大画面用。入力欄を出さず、Enterで答えを表示)</span></label>
    <label class="tog"><input type="checkbox" name="fullscreen" ${S.fullscreen ? 'checked' : ''}><span>練習を全画面で始める</span></label>
    <label class="fld"><span>画面の色</span><select name="theme"><option value="auto" ${S.theme === 'auto' ? 'selected' : ''}>端末に合わせる</option><option value="light" ${S.theme === 'light' ? 'selected' : ''}>明るい</option><option value="dark" ${S.theme === 'dark' ? 'selected' : ''}>暗い</option></select></label>`;
}

/* ----- 記録 ----- */
let chartLv = '';
function renderRecords() {
  const box = $('#records-box');
  if (!box) return;
  const d = store.getData();
  const st = store.stats(d);
  if (!st.total) {
    box.innerHTML = `<p class="empty">まだ記録がありません。1問解くと、ここに日ごとの練習量と正答率のグラフが出ます。</p>${ladder(d)}`;
    return;
  }
  const lvOpts = Object.keys(st.byLv).sort((a, b) => (BY_ID[a]?.index ?? 99) - (BY_ID[b]?.index ?? 99));
  const days = store.daily(d, 30, chartLv || null);
  box.innerHTML = `
    <div class="cards">
      <div><b>${st.streak}</b><span>日連続</span></div>
      <div><b>${st.days}</b><span>日練習</span></div>
      <div><b>${st.total}</b><span>問解いた</span></div>
      <div><b>${Math.round(100 * st.ok / st.total)}%</b><span>正答率</span></div>
    </div>
    <div class="chart-head"><h3>直近30日</h3>
      <label class="fld inline"><span class="vh">表示する級</span><select id="chartLv"><option value="">すべて</option>${lvOpts.map(id => `<option value="${id}" ${chartLv === id ? 'selected' : ''}>${esc(lvName(id))}</option>`).join('')}</select></label>
    </div>
    ${chartSVG(days, box.clientWidth)}
    <p class="legend"><i class="lg-bar"></i>解いた問題数 <i class="lg-line"></i>正答率</p>
    <h3>級・段の記録</h3>
    ${ladder(d, st)}
    <table class="lvtable"><thead><tr><th>級・段</th><th>問題数</th><th>正答率</th><th>検定</th></tr></thead><tbody>
    ${lvOpts.map(id => { const b = st.byLv[id]; const best = bestExam(d, id); return `<tr><th>${esc(lvName(id))}</th><td>${b.n}</td><td>${Math.round(100 * b.ok / b.n)}%</td><td>${d.pass[id] ? '<span class="badge pass">合格</span>' : best ? `${best.ok}/${best.total}` : '—'}</td></tr>`; }).join('')}
    </tbody></table>
    <div class="row small">
      <button type="button" class="btn" id="recExport">記録を書き出す</button>
      <label class="btn">記録を読み込む<input type="file" accept="application/json,.json" id="recImport" hidden></label>
      <button type="button" class="btn danger" id="recClear">記録を消す</button>
    </div>`;
}
function bestExam(d, id) {
  let b = null;
  for (const e of d.exams) if (e.lv === id && (!b || e.ok / e.total > b.ok / b.total)) b = e;
  return b;
}
function ladder(d, st = store.stats(d)) {
  return `<ol class="ladder" aria-label="級・段の合格状況">${LEVELS.map(l => {
    const p = d.pass[l.id], b = st.byLv[l.id];
    return `<li class="${p ? 'pass' : b ? 'tried' : ''}" title="${esc(l.name)}${p ? ' 合格' : ''}"><a href="/${l.slug}/">${esc(l.name.replace('級', '').replace('段', ''))}<small>${l.id[0] === 'k' ? '級' : '段'}</small></a></li>`;
  }).join('')}</ol>`;
}
function chartSVG(days, cw = 640) {
  const W = Math.max(320, Math.min(900, Math.round(cw - 44) || 640)), H = W < 500 ? 200 : 240, L = 30, R = 44, T = 14, B = 30;
  const max = Math.max(5, ...days.map(x => x.n));
  const step = Math.ceil(max / 4 / 5) * 5 || 5;
  const top = step * 4;
  const bw = (W - L - R) / days.length;
  const y = v => T + (H - T - B) * (1 - v / top);
  const yp = v => T + (H - T - B) * (1 - v / 100);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="直近30日の練習量と正答率">`;
  for (let i = 0; i <= 4; i++) {
    const yy = y(step * i);
    s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="ax" x="${L - 6}" y="${yy + 4}" text-anchor="end">${step * i}</text><text class="ax" x="${W - R + 6}" y="${yy + 4}">${25 * i}%</text>`;
  }
  const pts = [];
  days.forEach((x, i) => {
    const xx = L + i * bw;
    if (x.n) {
      s += `<rect class="bar" x="${xx + bw * 0.18}" y="${y(x.n)}" width="${bw * 0.64}" height="${H - B - y(x.n)}" rx="2"><title>${x.day} ${x.n}問 正答率${Math.round(100 * x.ok / x.n)}%</title></rect>`;
      pts.push([xx + bw / 2, yp(100 * x.ok / x.n)]);
    }
    if (i % (W < 500 ? 7 : 5) === 0 || i === days.length - 1) s += `<text class="ax" x="${xx + bw / 2}" y="${H - 10}" text-anchor="middle">${+x.day.slice(5, 7)}/${+x.day.slice(8)}</text>`;
  });
  if (pts.length > 1) s += `<polyline class="line" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
  pts.forEach(p => { s += `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="3.5"/>`; });
  return s + '</svg>';
}

document.addEventListener('change', e => {
  if (e.target.id === 'chartLv') { chartLv = e.target.value; renderRecords(); }
  if (e.target.id === 'recImport') {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then(t => { try { store.importJSON(t); refreshAll(); alert('記録を読み込みました。'); } catch (err) { alert('読み込めませんでした: ' + err.message); } });
  }
});

document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o) { e.preventDefault(); return open(o.dataset.open, o.dataset.lv); }
  const p = e.target.closest('[data-pick]');
  if (p) { S.lastLevel = p.dataset.pick; store.setSettings(S); renderDetail(p.dataset.pick); renderHero(); const dbox = $('#lv-detail'); if (dbox && matchMedia('(max-width:900px)').matches) dbox.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); return; }
  if (e.target.id === 'recExport') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([store.exportJSON()], { type: 'application/json' }));
    a.download = `anzan-record-${store.today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (e.target.id === 'recClear') {
    if (confirm('このブラウザに保存した練習の記録をすべて消します。元に戻せません。消しますか?')) { store.clearAll(); refreshAll(); }
  }
});

function refreshAll() {
  renderHero(); renderLevels(); renderLaunchers(); renderRecords(); renderFree(); renderSettings();
}
refreshAll();

// ?play=k10 や #play=k10 で開く(級のページからのリンク用)
const q = new URLSearchParams(location.search);
if (q.get('lv') && BY_ID[q.get('lv')]) { S.lastLevel = q.get('lv'); store.setSettings(S); refreshAll(); }

// 見た目: スクロールで出てくる
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(el => io.observe(el));
} else $$('.reveal').forEach(el => el.classList.add('in'));

// トップの見本: 数字がゆっくり流れる
const demo = $('#demo-num');
if (demo && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const seq = [7, 3, 9, 4, 6, 2, 8, 5];
  let i = 0, sum = 0;
  const sumEl = $('#demo-sum');
  setInterval(() => {
    if (document.hidden || sess) return;
    if (i === seq.length) { renderNumber(demo, null); demo.textContent = '=' + sum; demo.className = 'num demo-ans'; i = 0; sum = 0; return; }
    renderNumber(demo, seq[i], false);
    sum += seq[i]; i++;
    if (sumEl) sumEl.textContent = i + '口目';
  }, 900);
}
