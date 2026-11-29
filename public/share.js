const params = new URLSearchParams(location.search);
const room = params.get('room');
const start = document.querySelector('#start');
const stop = document.querySelector('#stop');
const status = document.querySelector('#status');
const video = document.querySelector('#preview');
let stream, socket, timer, canvas, ctx;
function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(`${proto}//${location.host}/ws`);
  socket.onopen = () => socket.send(JSON.stringify({ type: 'join', room, role: 'sender' }));
  socket.onclose = () => { if (stream) status.textContent = 'З’єднання втрачено — перезавантаж сторінку'; };
}
start.addEventListener('click', async () => {
  if (!room) { status.textContent = 'Немає коду кімнати в посиланні.'; return; }
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 8, max: 12 }, width: { ideal: 1280 } }, audio: false });
    video.srcObject = stream;
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', stopShare);
    canvas = document.createElement('canvas'); ctx = canvas.getContext('2d', { alpha: false });
    connect();
    timer = setInterval(() => {
      if (!video.videoWidth || socket?.readyState !== WebSocket.OPEN) return;
      const scale = Math.min(1, 1280 / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', 0.58);
      socket.send(JSON.stringify({ type: 'frame', room, data }));
    }, 250);
    start.disabled = true; stop.disabled = false; status.textContent = 'Екран транслюється. Не закривай цю вкладку.';
  } catch (e) { status.textContent = `Не вдалося почати: ${e.message}`; }
});
function stopShare() {
  clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); stream = null;
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  video.srcObject = null; start.disabled = false; stop.disabled = true; status.textContent = 'Трансляцію зупинено';
}
stop.addEventListener('click', stopShare);
