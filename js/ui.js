// Utilidades compartilhadas: cores, ícones, sons, pontuação.
import { CONFIG } from './config.js?v=23';

export const COLORS = ['#E0533D', '#11967F', '#E39414', '#4C5BD4'];
export const LETTERS = ['A', 'B', 'C', 'D'];
export const ICON_NAMES = ['Coração', 'Folha', 'Sol', 'Casa'];

const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${p}</svg>`;
export const ICONS = [
  svg('<path d="M12 21s-7.5-4.6-9.5-9.2C1.1 8.6 3 5 6.6 5c2.1 0 3.5 1.1 4.4 2.4C11.9 6.1 13.3 5 15.4 5 19 5 20.9 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"/>'),
  svg('<path d="M20.5 3.5C11 3.5 4 8.5 4 16c0 1.3.2 2.5.6 3.6L3 21.2l1.1 1.1 1.7-1.7c1 .4 2.1.6 3.2.6 7.5 0 11.5-7.5 11.5-17.7zM8.5 17.6c2-4.2 5.2-7.3 9-9.1-3 2.4-5.5 5.6-7.3 9.9z"/>'),
  svg('<circle cx="12" cy="12" r="4.6"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  svg('<path d="M12 2.8 1.8 11.2l1.3 1.6 1.4-1.1V21h5.3v-6h4.4v6h5.3v-9.3l1.4 1.1 1.3-1.6z"/>'),
];

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function show(id) {
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === id));
}

export function toast(msg, ms = 3200) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('on'), ms);
}

export function brand() {
  document.title = `${CONFIG.appName}${document.title ? ' · ' + document.title : ''}`;
  $$('[data-app-name]').forEach((el) => { el.textContent = CONFIG.appName; });
  $$('[data-tagline]').forEach((el) => { el.textContent = CONFIG.tagline || ''; });
  const v = new URL(import.meta.url).searchParams.get('v');
  $$('[data-version]').forEach((el) => { el.textContent = v ? `versão ${v}` : ''; });
}

export function errMsg(e) {
  const m = String(e && (e.code || e.message) || e);
  if (m.includes('CONFIG_MISSING')) return 'O sistema ainda não foi configurado (arquivo js/config.js).';
  if (m.includes('permission')) return 'Sem permissão para esta ação.';
  if (m.includes('invalid-credential') || m.includes('wrong-password') || m.includes('user-not-found') || m.includes('invalid-email')) return 'E-mail ou senha incorretos.';
  if (m.includes('network') || m.includes('unavailable')) return 'Sem conexão com a internet. Tente de novo.';
  if (m.includes('too-many-requests')) return 'Muitas tentativas. Aguarde um pouco.';
  return 'Algo deu errado: ' + m;
}

// Pontuação: cada pergunta tem um valor máximo (500, 1000, 2000 ou 3000);
// quem acerta ganha entre metade e o valor cheio — quanto mais rápido, mais pontos.
export const POINT_LEVELS = [
  { v: 'none', label: 'Sem pontos', base: 0, tag: '' },
  { v: 'half', label: 'Vale 500', base: 500, tag: 'VALE MEIO PONTO' },
  { v: 'standard', label: 'Vale 1000 (normal)', base: 1000, tag: '' },
  { v: 'double', label: 'Vale 2000 (dobro)', base: 2000, tag: 'PONTOS EM DOBRO ✨' },
  { v: 'triple', label: 'Vale 3000 (triplo)', base: 3000, tag: 'PONTOS TRIPLOS 🔥' },
];
export const pointLevel = (v) => POINT_LEVELS.find((p) => p.v === v) || POINT_LEVELS[2];

// Lê o que a pessoa escreveu na coluna "Pontos" da planilha.
export function parsePoints(raw) {
  const t = String(raw ?? '').trim().toLowerCase();
  if (!t) return 'standard';
  if (/^(sem|nenhum|0|não|nao|zero)/.test(t)) return 'none';
  if (/(tripl|3x|x3|3000)/.test(t)) return 'triple';
  if (/(dobr|duplo|2x|x2|2000)/.test(t)) return 'double';
  if (/(meio|metade|500|0,5|0\.5)/.test(t)) return 'half';
  return 'standard';
}

export function scoreFor(pointsMode, elapsedMs, limitSec) {
  const base = pointLevel(pointsMode).base;
  const frac = Math.min(Math.max(elapsedMs / (limitSec * 1000), 0), 1);
  return Math.round(base * (1 - frac / 2));
}

export function rankOf(board, uid) {
  const list = Object.entries(board || {}).sort((a, b) => b[1].s - a[1].s);
  const i = list.findIndex(([u]) => u === uid);
  return i < 0 ? null : i + 1;
}

export function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');

// ---------- sons (gerados no navegador, sem arquivos) ----------
let actx = null;
function ctx() {
  if (!actx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; actx = new C(); }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur = 0.15, type = 'sine', vol = 0.18, when = 0) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  const t = c.currentTime + when;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
export const Sound = {
  on: true,
  tick() { if (this.on) tone(880, 0.07, 'square', 0.06); },
  pop() { if (this.on) tone(660, 0.12, 'triangle', 0.12); },
  gong() { if (this.on) { tone(196, 1.2, 'sine', 0.25); tone(392, 0.8, 'sine', 0.08); } },
  start() { if (this.on) [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.14, i * 0.12)); },
  fanfare() { if (this.on) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, i * 0.16)); },
  // troca de posições no placar (subidinha rápida)
  swap() { if (this.on) [523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, 0.07, 'square', 0.045, k * 0.045)); },
  // power-up de bônus (arpejo subindo + brilho), original
  powerup() {
    if (!this.on) return;
    [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, k) => tone(mid(m), 0.08, 'square', 0.06, k * 0.055));
    [91, 96, 91, 96, 91, 96].forEach((m, k) => tone(mid(m), 0.06, 'square', 0.04, 0.5 + k * 0.07));
  },
  // moedinha (efeito próprio: dó → sol, bem curtinho)
  coin(vol = 0.06) { if (this.on) { tone(1047, 0.05, 'square', vol); tone(1568, 0.14, 'square', vol, 0.05); } },
  // contagem 3, 2, 1… e o "Valendo!"
  count(n) { if (this.on) tone(n > 0 ? 587 : 1175, n > 0 ? 0.16 : 0.45, 'square', 0.09); },
  go() { if (this.on) [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'square', 0.07, i * 0.07)); },
  // Trilhas 8 bits originais (geradas no navegador): 'lobby', 'question', 'party' ou null para silêncio
  _loop: null, _track: null,
  track(name) {
    if (name === this._track && this._loop) return;
    clearInterval(this._loop); this._loop = null; this._track = name;
    if (!name || !this.on || !TRACKS[name]) return;
    const c = ctx(); if (!c) return;
    const T = TRACKS[name];
    const step = 60 / T.bpm / 2; // colcheias
    let next = c.currentTime + 0.1, i = 0;
    this._loop = setInterval(() => {
      while (next < c.currentTime + 0.15) { T.play(i, next - c.currentTime, step); next += step; i++; }
    }, 25);
  },
  lobby(on) { this.track(on ? 'lobby' : null); },
  // rufar de tambores (crescendo) antes do pódio
  drumroll(sec = 2.4) {
    if (!this.on) return;
    const n = Math.floor(sec / 0.045);
    for (let k = 0; k < n; k++) snare(k * 0.045, 0.03 + 0.12 * (k / n));
  },
  // "fase concluída": vinheta de vitória original + prato
  victory() {
    if (!this.on) return;
    crash(0, 0.18);
    const run = [72, 76, 79, 84, 79, 84, 88];
    run.forEach((m, k) => tone(mid(m), 0.12, 'square', 0.07, k * 0.09));
    const t = run.length * 0.09;
    [[84, 88, 91], [86, 89, 93], [88, 91, 96]].forEach((ch, k) => ch.forEach((m) => tone(mid(m), k === 2 ? 1.1 : 0.22, 'square', 0.045, t + k * 0.24)));
    [48, 50, 52].forEach((m, k) => tone(mid(m), k === 2 ? 1.1 : 0.22, 'triangle', 0.14, t + k * 0.24));
    [0, 0.24, 0.48].forEach((d) => snare(t + d, 0.12));
  },
};

// ---------- trilhas ----------
const mid = (m) => 440 * Math.pow(2, (m - 69) / 12);
let noiseBuf = null;
function noise(when, vol, dur, freq, type = 'highpass') {
  const c = ctx(); if (!c) return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); const g = c.createGain(); const f = c.createBiquadFilter();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  const t = c.currentTime + when;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + dur + 0.02);
}
const hat = (when, vol) => noise(when, vol, 0.04, 6000);
const snare = (when, vol) => noise(when, vol, 0.09, 1800, 'bandpass');
const crash = (when, vol) => noise(when, vol, 1.2, 4000);
function kick(when, vol = 0.22) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime + when;
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.16);
}

const TRACKS = {
  // Saguão: animada, I–vi–IV–V em dó maior
  lobby: {
    bpm: 150,
    mel: [72, 0, 76, 79, 76, 0, 74, 72, 69, 0, 72, 76, 74, 72, 69, 0, 65, 69, 72, 0, 77, 76, 74, 72, 71, 0, 74, 0, 79, 0, 0, 0,
      72, 76, 79, 84, 83, 79, 76, 0, 81, 0, 79, 76, 72, 0, 76, 0, 77, 76, 74, 72, 74, 0, 77, 0, 79, 0, 74, 71, 67, 0, 0, 0],
    bass: [48, 45, 41, 43],
    play(i, w, st) {
      const m = this.mel[i % this.mel.length]; if (m) tone(mid(m), st * 0.9, 'square', 0.035, w);
      tone(mid(this.bass[Math.floor(i / 8) % 4] + (i % 2 ? 12 : 0)), st * 0.8, 'triangle', 0.09, w);
      if (i % 4 === 0) kick(w); if (i % 2 === 1) hat(w, 0.025);
    },
  },
  // Perguntas: suspense tranquilo e BAIXINHO (arpejo em lá menor), para não ficar silêncio
  question: {
    bpm: 112,
    arp: [[57, 60, 64, 60], [53, 57, 60, 57], [48, 52, 55, 52], [55, 59, 62, 59]], // Am F C G
    play(i, w, st) {
      const bar = Math.floor(i / 8) % 4, ch = this.arp[bar];
      tone(mid(ch[i % 4] + 12), st * 0.8, 'square', 0.022, w);        // arpejo (audível, mas abaixo do saguão)
      if (i % 2 === 0) tone(mid(ch[0] - 12), st * 1.6, 'triangle', 0.1, w); // baixo pulsando
      if (i % 4 === 0) kick(w, 0.09);
      if (i % 4 === 2) hat(w, 0.018);
    },
  },
  // Pódio: música de festa
  party: {
    bpm: 160,
    mel: [72, 72, 0, 76, 79, 0, 76, 0, 77, 77, 0, 81, 84, 0, 81, 0, 79, 0, 83, 0, 86, 0, 83, 79, 84, 0, 79, 0, 76, 0, 72, 0],
    bass: [48, 41, 43, 48],
    play(i, w, st) {
      const m = this.mel[i % this.mel.length]; if (m) tone(mid(m), st * 0.85, 'square', 0.032, w);
      tone(mid(this.bass[Math.floor(i / 8) % 4] + (i % 2 ? 12 : 0)), st * 0.7, 'triangle', 0.08, w);
      if (i % 2 === 0) kick(w, 0.18); if (i % 4 === 2) snare(w, 0.05); if (i % 2 === 1) hat(w, 0.02);
    },
  },
};

