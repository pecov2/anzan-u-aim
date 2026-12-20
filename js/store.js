// 記録はこのブラウザの中にだけ保存する(送信しない)
const KEY = 'uaim.anzan.v1';
const SKEY = 'uaim.anzan.settings.v1';

export const DEFAULTS = {
  sound: true, voice: false, vol: 0.6, theme: 'auto', beads: 'auto', classroom: false,
  free: { d: 2, n: 5, t: 5, minus: 0, noZero: true, count: 10, beads: false },
  examType: 'kyokai', lastLevel: 'k10', fullscreen: false, tickEach: true,
};

function load(k, def) {
  try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : def; } catch (e) { return def; }
}
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

export function getSettings() {
  const s = load(SKEY, {});
  return { ...DEFAULTS, ...s, free: { ...DEFAULTS.free, ...(s.free || {}) } };
}
export function setSettings(s) { save(SKEY, s); }

function emptyData() { return { v: 1, hist: [], exams: [], pass: {} }; }
export function getData() {
  const d = load(KEY, null);
  if (!d || d.v !== 1 || !Array.isArray(d.hist)) return emptyData();
  d.exams = d.exams || []; d.pass = d.pass || {};
  return d;
}
function putData(d) {
  if (d.hist.length > 6000) d.hist = d.hist.slice(-6000);
  if (d.exams.length > 1000) d.exams = d.exams.slice(-1000);
  save(KEY, d);
}

export function today(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 1問ごとの記録 lv: 級のid か 'free'
export function addAnswer(rec) {
  const d = getData();
  d.hist.push({ ts: Date.now(), day: today(), ...rec });
  putData(d);
}

export function addExam(rec) {
  const d = getData();
  d.exams.push({ ts: Date.now(), day: today(), ...rec });
  if (rec.result === 'pass' && rec.lv !== 'free') {
    const p = d.pass[rec.lv];
    if (!p) d.pass[rec.lv] = { day: today(), best: rec.ok, type: rec.type };
    else p.best = Math.max(p.best || 0, rec.ok);
  }
  putData(d);
}

export function clearAll() { save(KEY, emptyData()); }

export function exportJSON() { return JSON.stringify(getData()); }
export function importJSON(text) {
  const d = JSON.parse(text);
  if (!d || d.v !== 1 || !Array.isArray(d.hist)) throw new Error('形式が違います');
  putData({ v: 1, hist: d.hist, exams: d.exams || [], pass: d.pass || {} });
}

// 集計
export function stats(d = getData()) {
  const days = new Set(d.hist.map(h => h.day));
  let streak = 0;
  const t = new Date();
  // 今日まだなら昨日から数える
  if (!days.has(today(t.getTime()))) t.setDate(t.getDate() - 1);
  while (days.has(today(t.getTime()))) { streak++; t.setDate(t.getDate() - 1); }
  const total = d.hist.length;
  const ok = d.hist.filter(h => h.ok).length;
  const byLv = {};
  for (const h of d.hist) {
    const b = byLv[h.lv] || (byLv[h.lv] = { n: 0, ok: 0, last: 0, recent: [] });
    b.n++; if (h.ok) b.ok++; b.last = Math.max(b.last, h.ts);
    b.recent.push(h.ok ? 1 : 0); if (b.recent.length > 20) b.recent.shift();
  }
  return { days: days.size, streak, total, ok, byLv, passed: Object.keys(d.pass) };
}

// 日ごとの問題数と正答率(直近 nDays 日)
export function daily(d, nDays = 30, lv = null) {
  const map = {};
  for (const h of d.hist) {
    if (lv && h.lv !== lv) continue;
    const m = map[h.day] || (map[h.day] = { n: 0, ok: 0 });
    m.n++; if (h.ok) m.ok++;
  }
  const out = [];
  const t = new Date(); t.setHours(12, 0, 0, 0);
  t.setDate(t.getDate() - (nDays - 1));
  for (let i = 0; i < nDays; i++) {
    const k = today(t.getTime());
    out.push({ day: k, ...(map[k] || { n: 0, ok: 0 }) });
    t.setDate(t.getDate() + 1);
  }
  return out;
}
