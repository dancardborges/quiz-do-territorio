// Tela do apresentador (telão)
import { B } from './backend.js?v=29';
import {
  $, $$, show, esc, toast, brand, errMsg, COLORS, LETTERS, ICONS, scoreFor, pointLevel, shuffled, fmt, Sound,
} from './ui.js?v=29';
import { EXEMPLO } from './exemplo.js?v=29';
import { figEmoji } from './figurinhas.js?v=29';

brand();
const params = new URLSearchParams(location.search);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pin = null, quiz = null, board = {}, state = 'none';
let players = new Map();      // uid -> nome
let avatars = new Map();      // uid -> figurinha
let unR = null, rPin = null;  // escuta das reações
let answers = new Map();      // uid -> {choice, at}
let unP = null, unA = null, timerH = null, introH = null;
let cur = null;               // {i, qq, ord, disp, correct}
let closing = false;
let opts = { shuffle: true, music: true, showPhone: true };

// ---------- início / login ----------
async function boot() {
  show('s-loading');
  try { await B.init('host'); } catch (e) { show('s-login'); toast(errMsg(e), 8000); return; }
  B.onHost(async (u) => {
    $('#logoutBtn').hidden = !u;
    if (!u) { show('s-login'); return; }
    if (state !== 'none') return;
    if (params.get('pin')) await resume(params.get('pin'));
    else await dash();
  });
}

$('#loginForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const b = $('#loginBtn'); b.disabled = true;
  try { await B.hostSignIn($('#email').value.trim(), $('#pw').value); }
  catch (e) { toast(errMsg(e)); }
  finally { b.disabled = false; }
});
$('#logoutBtn').onclick = async () => { await B.hostSignOut(); location.href = 'host.html'; };

// ---------- botões fixos ----------
$('#soundBtn').onclick = () => {
  Sound.on = !Sound.on;
  $('#soundBtn').textContent = Sound.on ? '🔊 Som' : '🔇 Som';
  Sound.track(trackFor());
};
// qual música combina com o momento do jogo
function trackFor() {
  if (!opts.music) return null;
  if (state === 'lobby') return 'lobby';
  if (state === 'intro' || state === 'question') return 'question';
  if (state === 'end') return 'party';
  return null;
}
$('#fsBtn').onclick = toggleFull;
function toggleFull() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'f' || e.key === 'F') { toggleFull(); return; }
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
    const map = { lobby: '#startBtn', cover: '#coverGo', reveal: '#toBoardBtn', board: '#nextBtn' };
    const b = map[state] && $(map[state]);
    if (b && !b.disabled) { e.preventDefault(); b.click(); }
  }
});
window.addEventListener('beforeunload', (e) => {
  if (['intro', 'question', 'closing', 'reveal', 'board'].includes(state)) { e.preventDefault(); e.returnValue = ''; }
});

// ---------- painel ----------
async function dash() {
  state = 'dash';
  Sound.track(null);
  $('#topPin').hidden = true;
  show('s-dash');
  try { opts = { ...opts, ...JSON.parse(localStorage.getItem('apsjogo_opts') || '{}') }; } catch {}
  $('#optShuffle').checked = opts.shuffle; $('#optMusic').checked = opts.music; $('#optShowPhone').checked = opts.showPhone;
  ['optShuffle', 'optMusic', 'optShowPhone'].forEach((id) => {
    $('#' + id).onchange = () => {
      opts = { shuffle: $('#optShuffle').checked, music: $('#optMusic').checked, showPhone: $('#optShowPhone').checked };
      try { localStorage.setItem('apsjogo_opts', JSON.stringify(opts)); } catch {}
    };
  });
  const box = $('#qlist');
  try {
    const list = await B.listQuizzes();
    if (!list.length) {
      box.innerHTML = `<div class="card" style="text-align:center">
        <h2 style="margin-bottom:8px">Nenhum quiz ainda</h2>
        <p class="muted">Crie um novo ou comece com o quiz pronto do Mapeio de Ativos.</p>
        <div class="row" style="justify-content:center">
          <button class="btn blue" id="seedBtn">Adicionar quiz "Mapeio de Ativos"</button>
          <a class="btn" href="editor.html">+ Novo quiz</a>
        </div></div>`;
      $('#seedBtn').onclick = async () => { await B.saveQuiz(null, EXEMPLO); dash(); };
      return;
    }
    box.innerHTML = list.map((q) => `
      <div class="qitem">
        <div class="t"><b>${esc(q.title || 'Sem título')}</b><span>${q.count} pergunta${q.count === 1 ? '' : 's'}</span></div>
        <button class="btn blue" data-play="${q.id}">▶ Jogar</button>
        <a class="btn light small" href="editor.html?id=${q.id}">Editar</a>
        <button class="btn danger small" data-del="${q.id}" title="Excluir">🗑</button>
      </div>`).join('');
    $$('[data-play]', box).forEach((b) => { b.onclick = () => play(b.dataset.play); });
    $$('[data-del]', box).forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Excluir este quiz? Não dá para desfazer.')) return;
        await B.deleteQuiz(b.dataset.del); dash();
      };
    });
  } catch (e) { box.innerHTML = `<div class="card">${esc(errMsg(e))}</div>`; }
}

// ---------- criar jogo ----------
async function play(quizId) {
  show('s-loading');
  try {
    quiz = await B.getQuiz(quizId);
    if (!quiz || !quiz.questions || !quiz.questions.length) { toast('Este quiz não tem perguntas.'); dash(); return; }
    board = {};
    pin = await B.createGame({
      quizId, title: quiz.title || '', state: 'lobby', qIndex: -1, total: quiz.questions.length,
      q: null, correct: null, counts: null, board: {}, ord: null,
    });
    history.replaceState(null, '', `?pin=${pin}`);
    openLobby();
  } catch (e) { toast(errMsg(e)); dash(); }
}

function joinBase() {
  const dir = location.href.split('?')[0].replace(/[^/]*$/, '');
  return dir;
}

function openLobby() {
  state = 'lobby';
  $('#topPin').hidden = false; $('#topPin').textContent = `PIN ${pin}`;
  $('#bigPin').textContent = pin.replace(/(\d{3})(\d{3})/, '$1 $2');
  $('#joinUrl').textContent = joinBase().replace(/^https?:\/\//, '').replace(/\/$/, '');
  $('#lobbyTitle').textContent = quiz.title || '';
  const qr = $('#qr'); qr.innerHTML = '';
  const link = `${joinBase()}index.html?pin=${pin}`;
  const drawQr = () => {
    if (window.QRCode) { new window.QRCode(qr, { text: link, width: 192, height: 192, correctLevel: window.QRCode.CorrectLevel.M }); }
    else qr.style.display = 'none';
  };
  if (document.readyState === 'complete') drawQr(); else window.addEventListener('load', drawQr, { once: true });
  watchPlayers();
  show('s-lobby');
  Sound.lobby(opts.music);
  startLobbyFx();
}

// Reações que sobem pelo telão
function watchReactions() {
  if (unR) unR();
  rPin = pin;
  unR = B.watchReactions(pin, (r) => {
    if (state !== 'lobby') return; // reações só na sala de espera
    bumpEnergy(r.uid);
    const layer = $('#reactLayer');
    if (!layer || layer.childElementCount > 50) return;
    const el = document.createElement('div');
    el.className = 'floatr';
    el.style.left = (4 + Math.random() * 88) + '%';
    el.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    const nome = players.get(r.uid) || '';
    el.innerHTML = `<span class="who">${figEmoji(avatars.get(r.uid))}</span><span>${esc(r.e)}</span>${nome ? `<span class="nm">${esc(nome)}</span>` : ''}`;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 3300);
  });
}

function watchPlayers() {
  if (!unR || rPin !== pin) watchReactions();
  if (unP) unP();
  unP = B.watchPlayers(pin, (list) => {
    const before = players.size;
    players = new Map(list.map((p) => [p.uid, p.name]));
    avatars = new Map(list.map((p) => [p.uid, p.avatar]));
    // quem foi removido sai do placar também
    for (const uid of Object.keys(board)) if (!players.has(uid)) delete board[uid];
    if (state === 'lobby') {
      const known = new Set(sprites.keys());
      if (players.size > before) { Sound.pop(); list.filter((p) => !known.has(p.uid)).slice(0, 3).forEach((p) => announceEntry(p.name, p.avatar)); }
      syncParade();
    }
    renderChips();
    if (state === 'question') $('#nAns').textContent = `${answers.size}/${players.size}`;
  });
}

function renderChips() {
  $('#nPlayers').textContent = players.size;
  $('#startBtn').disabled = players.size === 0;
  const box = $('#chips');
  box.classList.toggle('many', players.size > 40);
  box.innerHTML = [...players].map(([uid, n]) => `<button class="chip" data-uid="${uid}" data-name="${esc(n)}" title="Remover"><span class="chipfig">${figEmoji(avatars.get(uid))}</span>${esc(n)}</button>`).join('');
  $$('.chip', box).forEach((c) => {
    c.onclick = async () => {
      if (!confirm(`Remover "${c.dataset.name}" do jogo?`)) return;
      try { await B.kickPlayer(pin, c.dataset.uid); } catch (e) { toast(errMsg(e)); }
    };
  });
}

// ---------- saguão animado ----------
const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const sprites = new Map(); // uid -> {el, x, y, vx, vy, r}
let paradeRaf = null, hintH = null, energy = 0, energyH = null;
const HINTS = [
  '⚡ Quanto mais rápido você acertar, mais pontos ganha!',
  '👆 Toque nas reações no celular: elas aparecem aqui no telão',
  '🔥 Encham a barra de energia da sala com reações!',
  '✨ Fique de olho nas perguntas que valem em dobro e triplo',
  '🎒 Sua figurinha aparece no ranking e no pódio',
];
function syncParade() {
  const box = $('#parade'); if (!box) return;
  const W = box.clientWidth || innerWidth, Hh = box.clientHeight || innerHeight;
  for (const [uid, s] of sprites) if (!players.has(uid)) { s.el.remove(); sprites.delete(uid); }
  for (const uid of players.keys()) {
    if (sprites.has(uid) || sprites.size >= 80) continue;
    const el = document.createElement('div'); el.className = 'sprite pop';
    el.textContent = figEmoji(avatars.get(uid));
    box.appendChild(el);
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 0.9;
    sprites.set(uid, { el, x: Math.random() * (W - 60), y: Math.random() * (Hh - 60), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 0 });
  }
  for (const [uid, s] of sprites) s.el.textContent = figEmoji(avatars.get(uid));
}
function paradeLoop() {
  const box = $('#parade');
  if (state !== 'lobby' || !box) { paradeRaf = null; return; }
  const W = box.clientWidth, Hh = box.clientHeight;
  for (const s of sprites.values()) {
    s.x += s.vx; s.y += s.vy; s.r += 0.05;
    if (s.x < 0 || s.x > W - 56) { s.vx *= -1; s.x = Math.max(0, Math.min(W - 56, s.x)); }
    if (s.y < 0 || s.y > Hh - 56) { s.vy *= -1; s.y = Math.max(0, Math.min(Hh - 56, s.y)); }
    s.el.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${Math.sin(s.r) * 12}deg)`;
  }
  paradeRaf = requestAnimationFrame(paradeLoop);
}
function startLobbyFx() {
  energy = 0; setEnergy(0);
  clearInterval(hintH); let h = 0;
  const showHint = () => { const el = $('#lobbyHint'); el.classList.remove('in'); void el.offsetWidth; el.textContent = HINTS[h++ % HINTS.length]; el.classList.add('in'); };
  showHint(); hintH = setInterval(showHint, 6000);
  clearInterval(energyH); energyH = setInterval(() => { if (energy > 0) setEnergy(energy - 1); }, 1000);
  if (!reduce && !paradeRaf) paradeRaf = requestAnimationFrame(paradeLoop);
}
function stopLobbyFx() {
  clearInterval(hintH); clearInterval(energyH);
  if (paradeRaf) cancelAnimationFrame(paradeRaf); paradeRaf = null;
  for (const s of sprites.values()) s.el.remove(); sprites.clear();
}
function setEnergy(v) {
  energy = Math.max(0, Math.min(100, v));
  $('#energyFill').style.width = energy + '%';
}
function bumpEnergy(uid) {
  if (state !== 'lobby') return;
  const s = sprites.get(uid);
  if (s) { s.el.classList.remove('jump'); void s.el.offsetWidth; s.el.classList.add('jump'); }
  setEnergy(energy + 4);
  if (energy >= 100) {
    $('#energyTxt').textContent = '🔥 A sala está pegando fogo!';
    confetti(); Sound.fanfare();
    setTimeout(() => { $('#energyTxt').textContent = '⚡ Energia da sala'; setEnergy(40); }, 3500);
  }
}
function announceEntry(name, avatar) {
  const layer = $('#entryLayer'); if (!layer || layer.childElementCount > 3) return;
  const el = document.createElement('div'); el.className = 'entry';
  el.innerHTML = `<span>${figEmoji(avatar)}</span> <b>${esc(name)}</b> entrou!`;
  layer.appendChild(el); setTimeout(() => el.remove(), 2600);
}

// contagem 3, 2, 1, Valendo!
async function countdown() {
  const box = $('#countdown'), num = $('#countNum');
  box.hidden = false;
  for (const n of [3, 2, 1, 0]) {
    num.textContent = n || 'Valendo!';
    num.className = n ? '' : 'go';
    void num.offsetWidth; num.classList.add('beat');
    if (n) Sound.count(n); else Sound.go();
    await sleep(n ? 800 : 900);
  }
  box.hidden = true;
}

$('#startBtn').onclick = async () => {
  $('#startBtn').disabled = true;
  if (quiz.cover) {
    // Imagem de abertura: fica no telão até o apresentador clicar em "Iniciar quiz"
    state = 'cover';
    $('#coverImg').src = quiz.cover;
    $('#coverScreen').hidden = false;
    return;
  }
  beginQuiz();
};
$('#coverGo').onclick = () => {
  if (state !== 'cover') return;
  $('#coverScreen').hidden = true;
  beginQuiz();
};
async function beginQuiz() {
  if (unR) { unR(); unR = null; } // para de escutar reações quando o jogo começa (deixa o jogo mais leve)
  Sound.lobby(false); stopLobbyFx();
  state = 'starting';
  await countdown();
  goIntro(0);
}

// ---------- perguntas ----------
function buildCur(i, ord) {
  const qq = quiz.questions[i];
  const n = qq.options.length;
  const order = ord || (opts.shuffle && qq.type !== 'tf' ? shuffled(n) : [...Array(n).keys()]);
  const disp = order.map((k) => qq.options[k]);
  const correct = order.map((k, d) => ((qq.correct || []).includes(k) ? d : -1)).filter((d) => d >= 0);
  cur = { i, qq, ord: order, disp, correct };
}

function answersHtml(marks) {
  return cur.disp.map((t, d) => {
    const cls = marks ? (cur.correct.includes(d) ? 'right' : 'wrong') : '';
    const lg = t.length > 90 ? ' xlong' : t.length > 45 ? ' long' : '';
    return `<div class="ans ${cls}${lg}" style="background:${COLORS[d]}">
      <span class="ic">${ICONS[d]}</span><span class="tx">${esc(t)}</span>
      <span class="mk"><svg viewBox="0 0 24 24" width="70%" height="70%"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    </div>`;
  }).join('');
}
const isLastQ = () => cur.i + 1 >= quiz.questions.length && quiz.questions.length > 1;
const qLabel = () => `Pergunta ${cur.i + 1} de ${quiz.questions.length}` + (isLastQ() ? ' · ÚLTIMA!' : '');
function showLastBadge(on) {
  $$('[data-last]').forEach((el) => {
    el.hidden = !on;
    if (!on) return;
    el.innerHTML = el.classList.contains('small') ? '⚑ ÚLTIMA' : '<span class="m">⚑</span><span class="t">ÚLTIMA PERGUNTA!</span>';
    el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
  });
}

async function goIntro(i) {
  clearInterval(timerH); clearTimeout(introH);
  buildCur(i);
  closing = false;
  const mult = cur.qq.points === 'triple' ? 3 : cur.qq.points === 'double' ? 2 : 0;
  state = 'intro';
  Sound.track(trackFor());
  const qq = cur.qq;
  const payload = {
    type: qq.type || 'quiz',
    text: opts.showPhone ? qq.text : '',
    options: opts.showPhone ? cur.disp : cur.disp.map(() => ''),
    time: Number(qq.time) || 20,
    points: qq.points || 'standard',
  };
  const tag = pointLevel(qq.points).tag;
  $('#introNum').textContent = qLabel() + (tag ? ' · ' + tag : '');
  $('#introText').textContent = qq.text;
  $('#introText').classList.toggle('long', qq.text.length > 110);
  const bar = $('#introBar');
  bar.style.transition = 'none'; bar.style.width = '0';
  show('s-intro');
  const dur = Math.min(7000, 3000 + qq.text.length * 25) + (isLastQ() ? 800 : 0);
  showBonusBadge(mult);
  showLastBadge(isLastQ());
  if (mult || isLastQ()) Sound.powerup();
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = `width ${dur}ms linear`; bar.style.width = '100%'; }));
  try {
    await B.updateGame(pin, { state: 'intro', qIndex: i, q: payload, correct: null, counts: null, ord: cur.ord });
  } catch (e) { toast(errMsg(e)); }
  introH = setTimeout(goQuestion, dur);
}

// Selo 8 bits de pergunta bônus (dobro / triplo), ao lado da pergunta — nunca por cima
function showBonusBadge(mult) {
  $$('[data-bonus]').forEach((el) => {
    el.hidden = !mult;
    if (!mult) return;
    el.classList.toggle('triple', mult === 3);
    el.innerHTML = el.classList.contains('small')
      ? `★ x${mult} ${mult === 3 ? 'TRIPLO' : 'DOBRO'}`
      : `<span class="m">x${mult}</span><span class="t">${mult === 3 ? 'PONTOS TRIPLOS!' : 'PONTOS EM DOBRO!'}</span>`;
    el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
  });
}

async function goQuestion() {
  state = 'question';
  const qq = cur.qq; const i = cur.i;
  const time = Number(qq.time) || 20;
  answers = new Map();
  if (unA) unA();
  unA = B.watchAnswers(pin, i, (list) => {
    if (!cur || cur.i !== i) return;
    answers = new Map(list.filter((a) => players.has(a.uid)).map((a) => [a.uid, a]));
    $('#nAns').textContent = players.size ? `${answers.size}/${players.size}` : answers.size;
    if (state === 'question' && players.size > 0 && answers.size >= players.size) setTimeout(closeQuestion, 700);
  });
  $('#qNum').textContent = qLabel();
  $('#qText').textContent = qq.text;
  $('#qText').classList.toggle('long', qq.text.length > 110);
  $('#s-question').classList.toggle('dense', qq.text.length > 110 || cur.disp.some((t) => t.length > 45));
  $('#qMedia').innerHTML = qq.img ? `<img class="qimg" src="${qq.img}" alt="">` : '';
  $('#qMedia').className = qq.img ? '' : 'qimg-ph';
  $('#qAnswers').innerHTML = answersHtml(false);
  $('#nAns').textContent = `0/${players.size}`;
  show('s-question');
  try { await B.updateGame(pin, { state: 'question' }, 'qStartAt'); } catch (e) { toast(errMsg(e)); }
  const tEnd = Date.now() + time * 1000;
  let lastSec = null;
  const tick = () => {
    const left = Math.max(0, tEnd - Date.now());
    const s = Math.ceil(left / 1000);
    const el = $('#timer');
    el.textContent = s;
    el.classList.toggle('hot', s <= 5);
    if (s !== lastSec && s <= 5 && s > 0) Sound.tick();
    lastSec = s;
    if (left <= 0) closeQuestion();
  };
  tick(); clearInterval(timerH); timerH = setInterval(tick, 200);
}
$('#skipBtn').onclick = () => closeQuestion();

async function closeQuestion() {
  if (closing || state !== 'question') return;
  closing = true;
  clearInterval(timerH);
  state = 'closing';
  showBonusBadge(0); showLastBadge(false);
  Sound.track(null);
  Sound.gong();
  try { await B.updateGame(pin, { state: 'closing' }); } catch (e) { toast(errMsg(e)); }
  await sleep(1500); // dá tempo para as últimas respostas chegarem
  let g = null;
  try { g = await B.getGame(pin); } catch {}
  const startAt = g && g.qStartAt ? g.qStartAt : null;
  const qq = cur.qq; const i = cur.i; const time = Number(qq.time) || 20;
  const counts = cur.disp.map(() => 0);
  for (const [uid, name] of players) {
    const e = board[uid] || { n: name, s: 0, a: '' };
    e.n = name;
    e.f = avatars.get(uid) || e.f || '';
    e.a = (e.a || '').padEnd(i, '-').slice(0, i);
    const a = answers.get(uid);
    let pts = 0, mark = '-';
    if (a && a.choice >= 0 && a.choice < counts.length) {
      counts[a.choice]++;
      const ok = cur.correct.includes(a.choice);
      mark = ok ? '1' : '0';
      if (ok) pts = scoreFor(qq.points, startAt && a.at ? a.at - startAt : time * 500, time);
    }
    e.d = pts; e.s = (e.s || 0) + pts; e.a += mark;
    board[uid] = e;
  }
  state = 'reveal';
  try { await B.updateGame(pin, { state: 'reveal', correct: cur.correct, counts, board }); } catch (e) { toast(errMsg(e)); }
  renderReveal(counts);
}

function renderReveal(counts) {
  state = 'reveal';
  $('#rNum').textContent = qLabel();
  $('#rText').textContent = cur.qq.text;
  const max = Math.max(1, ...counts);
  $('#bars').innerHTML = counts.map((c, d) => `
    <div class="bar ${cur.correct.includes(d) ? '' : 'wrong'}">
      <div class="n">${cur.correct.includes(d) ? '✔ ' : ''}${c}</div>
      <div class="col" style="background:${COLORS[d]};height:0%" data-h="${(c / max) * 100}">${ICONS[d]}</div>
    </div>`).join('');
  $('#rAnswers').innerHTML = answersHtml(true);
  show('s-reveal');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('#bars .col').forEach((el) => { el.style.height = `${Math.max(4, Number(el.dataset.h))}%`; });
  }));
}

$('#toBoardBtn').onclick = async () => {
  state = 'board';
  renderBoard();
  try { await B.updateGame(pin, { state: 'board' }); } catch (e) { toast(errMsg(e)); }
};

function ranking() { return Object.entries(board).sort((a, b) => b[1].s - a[1].s); }

// Placar: até 20 pessoas. Começa na ordem ANTERIOR, soma os pontos (moedinha)
// e depois as pessoas trocam de lugar deslizando conforme a nova pontuação.
const BOARD_MAX = 20;
function renderBoard() {
  state = 'board';
  const now = ranking();
  const before = (e) => (e.s || 0) - (e.d || 0);
  const newPos = new Map(now.map(([u], k) => [u, k + 1]));
  const prevPos = new Map([...now].sort((x, y) => before(y[1]) - before(x[1])).map(([u], k) => [u, k + 1]));
  const shown = now.slice(0, BOARD_MAX);
  const start = [...shown].sort((x, y) => prevPos.get(x[0]) - prevPos.get(y[0]));
  const box = $('#board');
  box.classList.toggle('dense', shown.length > 5);
  box.classList.toggle('two', shown.length > 10);
  box.innerHTML = shown.length ? start.map(([u, e]) => `
    <div class="brow" data-uid="${u}"><span class="pos">${prevPos.get(u)}º</span><span class="nm">${figEmoji(e.f)} ${esc(e.n)}</span>
    <span class="move"></span><span class="delta">${e.d ? '+' + fmt(e.d) : ''}</span>
    <span class="score" data-from="${before(e)}" data-to="${e.s || 0}">${fmt(before(e))}</span></div>`).join('')
    : '<div class="card">Ninguém pontuou ainda.</div>';
  const last = cur.i + 1 >= quiz.questions.length;
  $('#nextBtn').textContent = last ? 'Ver pódio 🏆' : 'Próxima ▶';
  const nextIsLast = cur.i + 2 === quiz.questions.length && quiz.questions.length > 1;
  const nl = $('#nextLast');
  nl.hidden = !nextIsLast;
  if (nextIsLast) {
    const np = quiz.questions[cur.i + 1].points;
    const nm = np === 'triple' ? 3 : np === 'double' ? 2 : 0;
    nl.textContent = '⚑ PRÓXIMA: ÚLTIMA PERGUNTA' + (nm ? ` · VALE ${nm === 3 ? 'O TRIPLO' : 'O DOBRO'}!` : '!');
    nl.classList.remove('play'); void nl.offsetWidth; nl.classList.add('play');
    $('#nextBtn').textContent = 'Última pergunta ▶';
  }
  show('s-board');
  boardAnim(shown.map(([u]) => u), newPos, prevPos);
}

let countRaf = null, swapT = null;
function boardAnim(finalOrder, newPos, prevPos) {
  cancelAnimationFrame(countRaf); clearTimeout(swapT);
  const box = $('#board');
  const els = $$('#board .score');
  const finish = () => reorderBoard(box, finalOrder, newPos, prevPos);
  if (reduce || !els.length) { els.forEach((el) => { el.textContent = fmt(el.dataset.to); }); finish(); return; }
  const DUR = 1300, DELAY = 600, STAGGER = 40;
  const t0 = performance.now();
  let lastCoin = 0;
  const step = (t) => {
    let running = false, moved = false;
    els.forEach((el, k) => {
      const from = Number(el.dataset.from), to = Number(el.dataset.to);
      const p = Math.min(Math.max((t - t0 - DELAY - k * STAGGER) / DUR, 0), 1);
      if (p < 1) running = true;
      if (from === to) return;
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (el.textContent !== fmt(v)) { el.textContent = fmt(v); if (p > 0 && p < 1) moved = true; }
      if (p >= 1 && !el.dataset.done) { el.dataset.done = '1'; el.parentElement.classList.add('done'); }
    });
    if (moved && t - lastCoin > 95) { Sound.coin(0.05); lastCoin = t; }
    if (state !== 'board') return;
    if (running) countRaf = requestAnimationFrame(step);
    else { Sound.coin(0.08); swapT = setTimeout(finish, 450); }
  };
  countRaf = requestAnimationFrame(step);
}

// Troca de lugar com animação (mede onde cada um estava, reordena e desliza até o lugar novo)
function reorderBoard(box, finalOrder, newPos, prevPos) {
  if (state !== 'board') return;
  const rows = new Map($$('.brow', box).map((r) => [r.dataset.uid, r]));
  const first = new Map([...rows].map(([u, r]) => [u, r.getBoundingClientRect()]));
  let anyMove = false;
  finalOrder.forEach((u) => {
    const r = rows.get(u); if (!r) return;
    r.style.animation = 'none';
    box.appendChild(r);
    const diff = prevPos.get(u) - newPos.get(u);
    r.querySelector('.pos').textContent = newPos.get(u) + 'º';
    const mv = r.querySelector('.move');
    if (diff > 0) { mv.textContent = '▲' + diff; mv.className = 'move up'; r.classList.add('climb'); anyMove = true; }
    else if (diff < 0) { mv.textContent = '▼' + -diff; mv.className = 'move down'; anyMove = true; }
  });
  if (reduce) return;
  rows.forEach((r, u) => {
    const f = first.get(u), l = r.getBoundingClientRect();
    const dx = f.left - l.left, dy = f.top - l.top;
    if (!dx && !dy) return;
    r.style.transition = 'none';
    r.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  box.offsetWidth; // aplica a posição inicial antes de animar
  rows.forEach((r) => { r.style.transition = 'transform .9s cubic-bezier(.2,.8,.2,1)'; r.style.transform = ''; });
  if (anyMove) Sound.swap();
}

$('#nextBtn').onclick = () => {
  if (state !== 'board') return; // evita clique duplo
  if (cur.i + 1 < quiz.questions.length) goIntro(cur.i + 1);
  else goEnd();
};

async function goEnd() {
  state = 'end';
  try { await B.updateGame(pin, { state: 'end' }); } catch (e) { toast(errMsg(e)); }
  if (unA) unA();
  if (unP) unP();
  renderPodium();
  setTimeout(() => { if (unR) { unR(); unR = null; } }, 600000); // reações no pódio por 10 minutos
}

function renderPodium() {
  state = 'end';
  const r = ranking();
  const slot = (k, cls) => {
    const e = r[k] && r[k][1];
    return `<div class="step ${cls}"><div class="who">${e ? `<div class="podfig">${figEmoji(e.f)}</div>${esc(e.n)}` : ''}<div class="pts">${e ? fmt(e.s) + ' pts' : ''}</div></div>
      <div class="block">${k + 1}º</div></div>`;
  };
  $('#podTitle').textContent = quiz && quiz.title ? quiz.title : 'Pódio';
  $('#podium').innerHTML = slot(1, 'p2') + slot(0, 'p1') + slot(2, 'p3');
  show('s-podium');
  // rufar de tambores enquanto o pódio sobe → vitória → música de festa
  Sound.track(null);
  setTimeout(() => Sound.coin(0.09), 1100);            // 3º lugar aparece
  setTimeout(() => Sound.coin(0.09), 2500);            // 2º lugar aparece
  setTimeout(() => Sound.drumroll(1.6), 2600);         // tambores para o campeão
  setTimeout(() => { Sound.victory(); confetti(); }, 4200); // 1º lugar
  setTimeout(() => { if (state === 'end') Sound.track(trackFor()); }, 6400);
}

function confetti() {
  const c = document.createElement('div'); c.className = 'confetti';
  const cols = [...COLORS, '#F4B63A', '#ffffff'];
  for (let k = 0; k < 140; k++) {
    const i = document.createElement('i');
    i.style.left = Math.random() * 100 + 'vw';
    i.style.background = cols[k % cols.length];
    i.style.animationDuration = 2.5 + Math.random() * 3 + 's';
    i.style.animationDelay = Math.random() * 1.5 + 's';
    c.appendChild(i);
  }
  document.body.appendChild(c);
  setTimeout(() => c.remove(), 8000);
}

$('#csvBtn').onclick = () => {
  const n = quiz.questions.length;
  const head = ['Posição', 'Nome', 'Pontos', 'Acertos', ...quiz.questions.map((_, k) => `P${k + 1}`)];
  const lab = { 1: 'Acertou', 0: 'Errou', '-': 'Sem resposta' };
  const rows = ranking().map(([, e], k) => {
    const a = (e.a || '').padEnd(n, '-');
    return [k + 1, e.n, e.s, [...a].filter((x) => x === '1').length, ...[...a].slice(0, n).map((x) => lab[x])];
  });
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '﻿' + [head, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `resultado-${(quiz.title || 'quiz').replace(/[^\wÀ-ſ]+/g, '-').slice(0, 40)}-${pin}.csv`;
  a.click();
};
$('#backBtn').onclick = () => { location.href = 'host.html'; };

// ---------- retomar um jogo (se a página recarregar) ----------
async function resume(p) {
  show('s-loading');
  try {
    const g = await B.getGame(p);
    if (!g) { history.replaceState(null, '', 'host.html'); return dash(); }
    pin = p; board = g.board || {};
    quiz = await B.getQuiz(g.quizId);
    if (!quiz) { toast('O quiz deste jogo foi excluído.'); history.replaceState(null, '', 'host.html'); return dash(); }
    $('#topPin').hidden = false; $('#topPin').textContent = `PIN ${pin}`;
    if (g.state === 'lobby') { openLobby(); return; }
    if (g.state === 'end') { renderPodium(); return; }
    watchPlayers();
    buildCur(g.qIndex, g.ord);
    if (g.state === 'intro' || g.state === 'bonus') { goIntro(g.qIndex); return; }
    if (g.state === 'question' || g.state === 'closing') {
      answers = new Map();
      unA = B.watchAnswers(pin, g.qIndex, (list) => { answers = new Map(list.map((a) => [a.uid, a])); });
      state = 'question'; closing = false;
      // remove a pontuação desta pergunta, caso já tenha sido parcialmente gravada
      await sleep(1200);
      closeQuestion();
      return;
    }
    if (g.state === 'reveal') { renderReveal(g.counts || cur.disp.map(() => 0)); return; }
    if (g.state === 'board') { renderBoard(); return; }
  } catch (e) { toast(errMsg(e)); dash(); }
}

boot();
