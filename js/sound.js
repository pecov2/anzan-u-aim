// 音: 数字ごとの「ピッ」、正解・不正解、答えの読み上げ
let ctx = null;
export const sound = { on: true, voice: false, vol: 0.6 };

export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
}

function tone(freq, dur, when = 0, type = 'sine', gain = 0.25) {
  if (!sound.on || !ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const v = gain * sound.vol * sound.vol;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export function tick(short) { tone(1320, short ? 0.025 : 0.04, 0, 'sine', 0.18); }
export function ready() { tone(880, 0.09, 0, 'triangle', 0.2); }
export function go() { tone(1760, 0.07, 0, 'triangle', 0.16); }
export function good() { tone(1047, 0.12, 0, 'triangle', 0.22); tone(1568, 0.18, 0.09, 'triangle', 0.22); }
export function bad() { tone(330, 0.16, 0, 'square', 0.08); tone(262, 0.22, 0.12, 'square', 0.08); }
export function fanfare() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, i * 0.11, 'triangle', 0.2)); }

export function say(text) {
  if (!sound.voice || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = 'ja-JP'; u.rate = 1.05;
    const v = speechSynthesis.getVoices().find(v => /ja/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}
export function clack() { tone(2400, 0.018, 0, 'square', 0.05); tone(900, 0.03, 0.004, 'triangle', 0.08); }
