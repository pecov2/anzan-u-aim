// 級・段の条件(日本フラッシュ暗算検定協会が公開している表の数字。2026-12-20 確認)
// d = 桁数, n = 口数, t = 全体の表示秒数, kind = 出る数の種類
// 18〜20級の秒数は協会のページ(flash-anzan.jp/school/)の値。
const RAW = [
  // id, 表示名, 桁, 口, 秒, 種類
  ['k20', '20級', 1, 3, 5],
  ['k19', '19級', 1, 3, 5],
  ['k18', '18級', 1, 5, 7],
  ['k17', '17級', 1, 8, 10],
  ['k16', '16級', 1, 10, 12],
  ['k15', '15級', 1, 12, 15],
  ['k14', '14級', 1, 15, 15],
  ['k13', '13級', 1, 20, 15],
  ['k12', '12級', 2, 10, 10, 'tens'],
  ['k11', '11級', 2, 15, 15, 'rep'],
  ['k10', '10級', 2, 2, 4],
  ['k9', '9級', 2, 3, 6],
  ['k8', '8級', 2, 4, 7],
  ['k7', '7級', 2, 5, 8],
  ['k6', '6級', 2, 6, 9],
  ['k5', '5級', 2, 7, 10],
  ['k4', '4級', 2, 8, 11],
  ['k3', '3級', 2, 10, 12],
  ['k2', '2級', 2, 12, 12],
  ['k1', '1級', 2, 15, 13],
  ['d1', '初段', 2, 15, 10],
  ['d2', '二段', 3, 4, 4],
  ['d3', '三段', 3, 6, 5],
  ['d4', '四段', 3, 8, 6],
  ['d5', '五段', 3, 10, 7],
  ['d6', '六段', 3, 12, 8],
  ['d7', '七段', 3, 15, 8],
  ['d8', '八段', 3, 15, 6],
  ['d9', '九段', 3, 15, 4.5],
  ['d10', '十段', 3, 15, 3],
  ['d11', '十一段', 3, 15, 2.8],
  ['d12', '十二段', 3, 15, 2.6],
  ['d13', '十三段', 3, 15, 2.4],
  ['d14', '十四段', 3, 15, 2.2],
  ['d15', '十五段', 3, 15, 2.0],
  ['d16', '十六段', 3, 15, 1.9],
  ['d17', '十七段', 3, 15, 1.8],
  ['d18', '十八段', 3, 15, 1.7],
  ['d19', '十九段', 3, 15, 1.6],
  ['d20', '二十段', 3, 15, 1.5],
];

export const GROUPS = [
  { key: 'g1', name: '初級', sub: '20級〜11級', ids: ['k20','k19','k18','k17','k16','k15','k14','k13','k12','k11'] },
  { key: 'g2', name: '中級', sub: '10級〜1級', ids: ['k10','k9','k8','k7','k6','k5','k4','k3','k2','k1'] },
  { key: 'g3', name: '上級', sub: '初段〜十段', ids: ['d1','d2','d3','d4','d5','d6','d7','d8','d9','d10'] },
  { key: 'g4', name: '超上級', sub: '十一段〜二十段', ids: ['d11','d12','d13','d14','d15','d16','d17','d18','d19','d20'] },
];

export const LEVELS = RAW.map(([id, name, d, n, t, kind], i) => ({
  id, name, d, n, t, kind: kind || 'normal', index: i,
  beads: d === 1 && i <= 2, // 20〜18級は玉の絵で出すのが既定
  slug: id[0] === 'k' ? `kyu/${id.slice(1)}` : `dan/${id.slice(1)}`,
}));

export const BY_ID = Object.fromEntries(LEVELS.map(l => [l.id, l]));

export function perNum(l) { return l.t / l.n; }

export function next(l) { return LEVELS[l.index + 1] || null; }
export function prev(l) { return LEVELS[l.index - 1] || null; }

export function fmtSec(s) {
  const r = Math.round(s * 100) / 100;
  return (Number.isInteger(r) ? r.toFixed(0) : String(r)) + '秒';
}

export function cond(l) {
  return `${l.d}桁 ${l.n}口 ${fmtSec(l.t)}`;
}

// 検定の形式
export const EXAMS = {
  kyokai: { key: 'kyokai', name: '10問', total: 10, pass: 7, semi: 5, note: '10問中7問以上で合格、5〜6問で準合格' },
  zenju: { key: 'zenju', name: '15題', total: 15, pass: 10, semi: null, note: '15題中10題以上(100点以上)で合格' },
};
