// /soroban/ のページ: 自由に使う / 数を置く / 見取り算
import { Soroban } from './soroban.js?v=2';
import { makeProblem } from './gen.js?v=2';
import * as snd from './sound.js?v=2';
import * as store from './store.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const root = $('#sb-app');
const S = store.getSettings();
snd.sound.on = !!S.sound; snd.sound.vol = +S.vol;
const fmt = v => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ja-JP');

root.innerHTML = `
<div class="tabs2" role="tablist" aria-label="使い方">
  <button type="button" role="tab" data-tab="free" aria-selected="true">自由に使う</button>
  <button type="button" role="tab" data-tab="place" aria-selected="false">数を置く練習</button>
  <button type="button" role="tab" data-tab="mitori" aria-selected="false">見取り算</button>
</div>
<div id="sbTask"></div>
<div class="sbcol">
<div id="sbBox"></div>
<div class="sb-val" aria-live="polite"><small>そろばんの数</small><span id="sbV">0</span></div>
<div class="sb-ctrl">
  <button type="button" class="btn big" id="sbClear">払う(0にする)</button>
  <label class="fld"><span>けた数</span><select id="sbRods">${[5, 7, 9, 13, 17].map(n => `<option value="${n}" ${n === (innerWidth < 600 ? 7 : 13) ? 'selected' : ''}>${n}けた</option>`).join('')}</select></label>
  <label class="fld" id="sbSetWrap"><span>数を置く</span><input id="sbSet" type="number" min="0" inputmode="numeric" placeholder="例 125"></label>
</div>
</div>`;

let tab = 'free';
const sb = new Soroban($('#sbBox'), {
  rods: innerWidth < 600 ? 7 : 13,
  onChange: v => { $('#sbV').textContent = v.toLocaleString('ja-JP'); onValue(v); },
});

$('#sbClear').addEventListener('click', () => { snd.unlock(); sb.reset(); });
$('#sbRods').addEventListener('change', e => sb.setRods(+e.target.value));
$('#sbSet').addEventListener('change', e => { const v = Math.floor(+e.target.value || 0); sb.set(v % Math.pow(10, sb.rods)); });
root.addEventListener('pointerdown', () => snd.unlock(), { once: true });

/* ---- 数を置く ---- */
let place = { d: 1, target: 0, streak: 0, timer: 0 };
function newTarget() {
  const d = place.d;
  let t;
  do { t = Math.floor(Math.pow(10, d - 1) + Math.random() * (Math.pow(10, d) - Math.pow(10, d - 1))); } while (t === place.target);
  place.target = t;
  sb.reset();
  const j = $('#plJudge'); if (j) { j.textContent = ''; j.className = 'judge'; }
  const tg = $('#plTarget'); if (tg) tg.textContent = t.toLocaleString('ja-JP');
}

/* ---- 見取り算 ---- */
const MITORI = [
  { key: '1x3', name: '1桁 3口', d: 1, n: 3 }, { key: '1x5', name: '1桁 5口', d: 1, n: 5 },
  { key: '2x3', name: '2桁 3口', d: 2, n: 3 }, { key: '2x5', name: '2桁 5口', d: 2, n: 5 },
  { key: '3x5', name: '3桁 5口', d: 3, n: 5 }, { key: '2x10', name: '2桁 10口', d: 2, n: 10 },
];
let mi = { lv: MITORI[0], minus: false, prob: null, done: false, ok: 0, n: 0 };
function newMitori() {
  mi.prob = makeProblem({ d: mi.lv.d, n: mi.lv.n, minus: mi.minus ? 0.3 : 0, noZero: true });
  mi.done = false;
  sb.reset();
  drawMitori();
}
function drawMitori() {
  const p = mi.prob;
  $('#miList').innerHTML = p.nums.map(v => `<li class="${v < 0 ? 'neg' : ''}">${fmt(v)}</li>`).join('') + `<li class="sum">${mi.done ? fmt(p.answer) : '?'}</li>`;
  $('#miJudge').textContent = ''; $('#miJudge').className = 'judge';
  $('#miScore').textContent = mi.n ? `${mi.n}問中 ${mi.ok}問 正解` : '';
}
function checkMitori() {
  if (mi.done) return newMitori();
  const ok = sb.value === mi.prob.answer;
  mi.done = true; mi.n++; if (ok) mi.ok++;
  store.addAnswer({ lv: 'mitori', mode: 'mitori', ok, n: mi.lv.n, d: mi.lv.d });
  ok ? snd.good() : snd.bad();
  drawMitori();
  const j = $('#miJudge');
  j.textContent = ok ? '正解!' : `ざんねん。そろばんは ${sb.value.toLocaleString('ja-JP')}、答えは ${mi.prob.answer.toLocaleString('ja-JP')} です`;
  j.className = 'judge ' + (ok ? 'good' : 'bad');
  $('#miCheck').textContent = '次の問題';
}

function onValue(v) {
  if (tab === 'place' && v === place.target) {
    place.streak++;
    snd.good();
    const j = $('#plJudge'); j.textContent = `ぴったり! ${place.streak}問連続`; j.className = 'judge good';
    clearTimeout(place.timer);
    place.timer = setTimeout(newTarget, 900);
  }
}

function setTab(t) {
  tab = t;
  root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  $('#sbSetWrap').hidden = t !== 'free';
  const box = $('#sbTask');
  if (t === 'free') { box.innerHTML = '<p class="note" style="text-align:center;margin:0">玉をタップするか、上下になぞって動かします。右はしのけたが一の位です。</p>'; return; }
  if (t === 'place') {
    box.innerHTML = `<div class="task"><p class="note" style="margin:0">この数をそろばんに置きましょう。合うと次へ進みます。</p>
      <div class="sbopts"><label class="fld"><span>けた</span><select id="plD">${[1, 2, 3, 4].map(d => `<option value="${d}" ${place.d === d ? 'selected' : ''}>${d}けた</option>`).join('')}</select></label><button type="button" class="btn" id="plSkip">ちがう数</button></div>
      <div class="target" id="plTarget"></div><div class="judge" id="plJudge" aria-live="polite"></div></div>`;
    $('#plD').addEventListener('change', e => { place.d = +e.target.value; place.streak = 0; newTarget(); });
    $('#plSkip').addEventListener('click', () => { place.streak = 0; newTarget(); });
    newTarget();
    return;
  }
  box.innerHTML = `<div class="task"><p class="note" style="margin:0">上から順にそろばんで計算して、「答え合わせ」を押します。赤い数は引き算です。</p>
    <div class="sbopts"><label class="fld"><span>問題</span><select id="miLv">${MITORI.map(m => `<option value="${m.key}" ${mi.lv.key === m.key ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
    <label class="tog" style="grid-column:auto"><input type="checkbox" id="miMinus" ${mi.minus ? 'checked' : ''}><span>引き算あり</span></label></div>
    <ol class="mitori" id="miList" aria-label="問題"></ol>
    <div class="judge" id="miJudge" aria-live="polite"></div>
    <button type="button" class="btn primary big" id="miCheck">答え合わせ</button>
    <p class="note" id="miScore" style="margin:0"></p></div>`;
  $('#miLv').addEventListener('change', e => { mi.lv = MITORI.find(m => m.key === e.target.value); newMitori(); $('#miCheck').textContent = '答え合わせ'; });
  $('#miMinus').addEventListener('change', e => { mi.minus = e.target.checked; newMitori(); $('#miCheck').textContent = '答え合わせ'; });
  $('#miCheck').addEventListener('click', () => { snd.unlock(); const wasDone = mi.done; checkMitori(); if (wasDone) $('#miCheck').textContent = '答え合わせ'; });
  newMitori();
}
root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
const h = location.hash.replace('#', '');
setTab(['free', 'place', 'mitori'].includes(h) ? h : 'free');
