// 問題づくり
// opts: { d: 桁, n: 口, kind: 'normal'|'tens'|'rep', minus: 0〜0.5 (引き算の割合), noZero: bool }

export function rng(seed) {
  if (seed == null) return Math.random;
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function digit(r, allowZero) {
  return allowZero ? Math.floor(r() * 10) : 1 + Math.floor(r() * 9);
}

export function pickNumber(opts, r) {
  const d = Math.max(1, Math.min(6, opts.d | 0));
  if (opts.kind === 'tens') return (1 + Math.floor(r() * 9)) * 10;
  if (opts.kind === 'rep') return (1 + Math.floor(r() * 9)) * 11;
  let x = 1 + Math.floor(r() * 9);
  for (let i = 1; i < d; i++) x = x * 10 + digit(r, !opts.noZero);
  return x;
}

export function makeProblem(opts, r = Math.random) {
  const n = Math.max(1, opts.n | 0);
  const minus = Math.max(0, Math.min(0.5, opts.minus || 0));
  const nums = [];
  let sum = 0;
  let prevAbs = -1;
  for (let i = 0; i < n; i++) {
    let x, tries = 0;
    do {
      x = pickNumber(opts, r);
      tries++;
    } while ((x === prevAbs || (i > 0 && nums.length > 1 && x === Math.abs(nums[i - 2]) && tries < 4)) && tries < 40);
    // 同じ数が続かないようにする(続くと見分けにくいため)
    let v = x;
    if (i > 0 && minus > 0 && r() < minus && sum - x >= 0) v = -x;
    nums.push(v);
    sum += v;
    prevAbs = x;
  }
  return { nums, answer: sum };
}

// 答えのずれから、どこで間違えたかの目安を出す
export function diagnose(nums, given) {
  const answer = nums.reduce((a, b) => a + b, 0);
  const diff = given - answer;
  if (diff === 0) return [];
  const out = [];
  nums.forEach((v, i) => {
    if (diff === -v) out.push({ type: 'miss', i, v });
    else if (diff === v) out.push({ type: 'double', i, v });
  });
  const a = Math.abs(diff);
  if (!out.length && a > 0) {
    const p = Math.pow(10, Math.floor(Math.log10(a)));
    if (a % p === 0) out.push({ type: 'place', place: p, by: diff / p });
  }
  return out.slice(0, 3);
}

export function placeName(p) {
  return ({ 1: '一の位', 10: '十の位', 100: '百の位', 1000: '千の位', 10000: '万の位', 100000: '十万の位' })[p] || `${p}の位`;
}
