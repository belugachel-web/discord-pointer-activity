import { DiscordSDK } from '@discord/embedded-app-sdk';
import './style.css';

const root = document.querySelector('#app');
const CLIENT_ID = import.meta.env.VITE_CLIENT_ID;
const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_APP_URL || location.origin).replace(/\/$/, '');

root.innerHTML = `
  <main class="shell">
    <header><div><div class="eyebrow">DISCORD ACTIVITY</div><h1>Покажи куди натискати</h1><p class="sub">Спільний екран із малюванням поверх нього</p></div><div id="status" class="status">Підключення…</div></header>
    <section class="toolbar">
      <button id="share" class="primary">Поділитися своїм екраном</button>
      <button data-tool="pointer" class="tool active">Курсор</button>
      <button data-tool="pen" class="tool">Малювати</button>
      <button data-tool="arrow" class="tool">Стрілка</button>
      <button data-tool="rect" class="tool">Рамка</button>
      <button id="clear" class="tool">Очистити</button>
    </section>
    <section class="stage-wrap"><div id="stage" class="stage"><img id="screen" alt="Екран друга"/><canvas id="marks"></canvas><div id="remotePointer" class="remote-pointer"></div><div id="empty">Очікуємо демонстрацію екрана…<small>Натисни «Поділитися своїм екраном» і вибери вікно або весь екран.</small></div></div></section>
    <footer><span id="room"></span><span>Позначки бачать усі учасники Activity</span></footer>
  </main>`;

const statusEl = document.querySelector('#status');
const roomEl = document.querySelector('#room');
const screen = document.querySelector('#screen');
const canvas = document.querySelector('#marks');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('#stage');
const empty = document.querySelector('#empty');
const remotePointer = document.querySelector('#remotePointer');
let lastPointerAt = 0;
let room = 'test-room';
let socket;
let tool = 'pointer';
let drawing = false;
let start = null;
let last = null;
let strokes = [];

function setStatus(text, good = false) { statusEl.textContent = text; statusEl.className = `status ${good ? 'good' : ''}`; }
function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redraw();
}
function redraw() {
  const w = stage.clientWidth, h = stage.clientHeight;
  ctx.clearRect(0, 0, w, h);
  for (const s of strokes) drawStroke(s);
  if (last && drawing && tool !== 'pointer') drawStroke({ tool, from: start, to: last, color: '#ffdf45' });
}
function drawStroke(s) {
  if (!s.from || !s.to) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  const a = { x: s.from.x * w, y: s.from.y * h };
  const b = { x: s.to.x * w, y: s.to.y * h };
  ctx.save(); ctx.strokeStyle = s.color || '#ffdf45'; ctx.fillStyle = s.color || '#ffdf45'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (s.tool === 'pen') { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  if (s.tool === 'rect') ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  if (s.tool === 'arrow') {
    const angle = Math.atan2(b.y - a.y, b.x - a.x), head = 15;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - head * Math.cos(angle - Math.PI / 6), b.y - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(b.x - head * Math.cos(angle + Math.PI / 6), b.y - head * Math.sin(angle + Math.PI / 6)); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function send(data) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ room, ...data })); }
function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(`${proto}//${location.host}/ws`);
  socket.onopen = () => { socket.send(JSON.stringify({ type: 'join', room, role: 'viewer' })); setStatus('Підключено', true); };
  socket.onclose = () => { setStatus('З’єднання втрачено'); setTimeout(connect, 1800); };
  socket.onerror = () => setStatus('Помилка з’єднання');
  socket.onmessage = (event) => {
    let msg; try { msg = JSON.parse(event.data); } catch { return; }
    if (msg.type === 'frame') { screen.src = msg.data; empty.style.display = 'none'; }
    if (msg.type === 'stroke') { strokes.push(msg.stroke); redraw(); }
    if (msg.type === 'clear') { strokes = []; redraw(); }
    if (msg.type === 'pointer') { remotePointer.style.left = `${msg.point.x * 100}%`; remotePointer.style.top = `${msg.point.y * 100}%`; remotePointer.style.display = 'block'; }
  };
}
function point(e) { const r = canvas.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; }

document.querySelectorAll('[data-tool]').forEach(btn => btn.addEventListener('click', () => {
  tool = btn.dataset.tool; document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b === btn));
  canvas.style.pointerEvents = 'auto';
}));
canvas.addEventListener('pointerdown', e => { if (tool === 'pointer') return; drawing = true; start = point(e); last = start; canvas.setPointerCapture(e.pointerId); redraw(); });
canvas.addEventListener('pointermove', e => {
  const p = point(e);
  if (tool === 'pointer' && !drawing) { const now = performance.now(); if (now - lastPointerAt > 45) { lastPointerAt = now; send({ type: 'pointer', point: p }); } return; }
  if (!drawing) return; last = p; redraw();
});
canvas.addEventListener('pointerup', () => { if (!drawing) return; drawing = false; const stroke = { tool, from: start, to: last, color: '#ffdf45' }; strokes.push(stroke); send({ type: 'stroke', stroke }); start = last = null; redraw(); });
document.querySelector('#clear').addEventListener('click', () => { strokes = []; redraw(); send({ type: 'clear' }); });
document.querySelector('#share').addEventListener('click', async () => {
  const url = `${PUBLIC_URL}/share.html?room=${encodeURIComponent(room)}`;
  try {
    if (window.discordSdk) await window.discordSdk.commands.openExternalLink({ url });
    else window.open(url, '_blank', 'noopener');
  } catch { window.open(url, '_blank', 'noopener'); }
});
new ResizeObserver(resizeCanvas).observe(stage);

(async () => {
  try {
    if (!CLIENT_ID || CLIENT_ID === 'YOUR_DISCORD_APPLICATION_ID') throw new Error('Додай VITE_CLIENT_ID у .env');
    window.discordSdk = new DiscordSDK(CLIENT_ID);
    await window.discordSdk.ready();
    room = window.discordSdk.instanceId || window.discordSdk.channelId || 'discord-activity-room';
    roomEl.textContent = `Кімната: ${room}`;
    connect();
  } catch (err) {
    roomEl.textContent = 'Тестовий режим';
    setStatus(err.message || 'Відкрий Activity у Discord');
    // Browser preview only; it is not a working Discord session.
    if (location.hostname === 'localhost') { room = new URLSearchParams(location.search).get('room') || 'local-test'; connect(); }
  }
})();
resizeCanvas();
