import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DubRoom, roomsByCode } from './DubRoom.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 2567);

function iceServers() {
  const list = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (process.env.TURN_URL) {
    list.push({
      urls: process.env.TURN_URL.split(','),
      username: process.env.TURN_USERNAME || '',
      credential: process.env.TURN_CREDENTIAL || '',
    });
  }
  return list;
}

export function createServer() {
  const server = new Server({
    transport: new WebSocketTransport(),
    greet: false,
    express: (app) => {
      // Allow a separately hosted client (Netlify / Vercel) to call the API.
      app.use('/api', (req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || '*');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
        next();
      });

      app.get('/api/config', (req, res) => res.json({ iceServers: iceServers() }));

      app.get('/api/rooms/:code', (req, res) => {
        const room = roomsByCode.get(req.params.code.toUpperCase());
        if (!room) return res.status(404).json({ error: 'Room not found' });
        res.json({ code: room.state.code, players: room.clients.length, full: room.clients.length >= room.maxClients });
      });

      app.post(
        '/api/recordings/:code',
        express.raw({ type: () => true, limit: '8mb' }),
        (req, res) => {
          const room = roomsByCode.get(req.params.code);
          if (!room) return res.status(404).json({ error: 'Room not found' });
          const err = room.acceptRecording(
            String(req.query.session || ''),
            String(req.query.role || ''),
            Number(req.query.offset),
            req.body,
            req.headers['content-type'],
            Number(req.query.score),
            String(req.query.env || ''),
          );
          if (err) return res.status(400).json({ error: err });
          res.json({ ok: true });
        },
      );

      app.get('/api/recordings/:code/:role', (req, res) => {
        const audio = roomsByCode.get(req.params.code)?.getAudio(req.params.role);
        if (!audio) return res.sendStatus(404);
        res.setHeader('Content-Type', audio.mime);
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.send(audio.buf);
      });

      // Serve the built client when it exists (single-server deploys).
      if (fs.existsSync(DIST)) {
        app.use('/clips', express.static(path.join(DIST, 'clips'), { maxAge: '7d' }));
        app.use(express.static(DIST));
      }
    },
  });

  server.define('dub', DubRoom);
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  await server.listen(PORT, '0.0.0.0');
  console.log(`Dub Night Live server on http://localhost:${PORT}`);
}
