import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 * 1024 });
app.use(express.static(path.join(__dirname, 'dist')));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.json({ ok: true }));
const rooms = new Map();
function send(ws, data) { if (ws.readyState === 1) ws.send(JSON.stringify(data)); }
wss.on('connection', ws => {
  ws.room = null;
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (typeof msg.room !== 'string' || msg.room.length > 128) return;
    if (msg.type === 'join') {
      ws.room = msg.room;
      if (!rooms.has(ws.room)) rooms.set(ws.room, new Set());
      rooms.get(ws.room).add(ws);
      send(ws, { type: 'joined', room: ws.room });
      return;
    }
    if (!ws.room || msg.room !== ws.room) return;
    const peers = rooms.get(ws.room) || [];
    // Forward frames and annotation events only to other members of this room.
    if (msg.type === 'frame' && typeof msg.data === 'string' && msg.data.length < 7_500_000) {
      for (const peer of peers) if (peer !== ws && peer.readyState === 1) send(peer, { type: 'frame', data: msg.data });
    } else if (msg.type === 'stroke' && msg.stroke) {
      for (const peer of peers) if (peer !== ws && peer.readyState === 1) send(peer, { type: 'stroke', stroke: msg.stroke });
    } else if (msg.type === 'clear') {
      for (const peer of peers) if (peer !== ws && peer.readyState === 1) send(peer, { type: 'clear' });
    } else if (msg.type === 'pointer' && msg.point && Number.isFinite(msg.point.x) && Number.isFinite(msg.point.y)) {
      for (const peer of peers) if (peer !== ws && peer.readyState === 1) send(peer, { type: 'pointer', point: msg.point });
    }
  });
  ws.on('close', () => {
    if (ws.room && rooms.has(ws.room)) {
      const peers = rooms.get(ws.room); peers.delete(ws);
      if (!peers.size) rooms.delete(ws.room);
    }
  });
});
const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`Pointer Activity listening on ${port}`));
