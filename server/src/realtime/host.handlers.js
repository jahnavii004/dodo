import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { gameManager } from './game.manager.js';

export function registerHostHandlers(io, socket) {
  let hostGamePin = null;
  let hostUserId = null;

  const verifyHostToken = (token) => {
    if (!token) return null;
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      return decoded;
    } catch {
      return null;
    }
  };

  socket.on('host:connect', async ({ pin, token } = {}, ack) => {
    try {
      const rawToken = token || socket.handshake.auth?.token;
      const decoded = verifyHostToken(rawToken);
      if (!decoded || !['HOST', 'ADMIN'].includes(decoded.role)) {
        const err = { ok: false, code: 'UNAUTHENTICATED', message: 'Valid host token required' };
        if (typeof ack === 'function') ack(err);
        return socket.emit('host:error', err);
      }

      const engine = await gameManager.getOrRestoreByPin(pin);
      if (!engine) {
        const err = { ok: false, code: 'GAME_NOT_FOUND', message: 'Active game not found' };
        if (typeof ack === 'function') ack(err);
        return socket.emit('host:error', err);
      }

      if (engine.hostId !== String(decoded.sub) && decoded.role !== 'ADMIN') {
        const err = { ok: false, code: 'FORBIDDEN', message: 'You do not own this game' };
        if (typeof ack === 'function') ack(err);
        return socket.emit('host:error', err);
      }

      hostGamePin = engine.pin;
      hostUserId = String(decoded.sub);
      socket.data.role = 'HOST';
      socket.data.pin = engine.pin;
      socket.data.gameId = engine.gameId;

      socket.join(`game:${engine.pin}`);
      socket.join(`host:${engine.gameId}`);

      const snapshot = engine.connectHost();
      socket.emit('host:state', snapshot);
      if (typeof ack === 'function') ack({ ok: true, state: snapshot });
    } catch (err) {
      const payload = { ok: false, code: 'SERVER_ERROR', message: err.message };
      if (typeof ack === 'function') ack(payload);
    }
  });

  const withAuthorizedEngine = (handler) => (payload = {}, ack) => {
    const pin = payload?.pin || hostGamePin || socket.data.pin;
    const engine = pin ? gameManager.getByPin(pin) : null;
    if (!engine || !hostUserId || (engine.hostId !== hostUserId && socket.data.role !== 'ADMIN')) {
      const err = { ok: false, code: 'FORBIDDEN', message: 'Unauthorized host action' };
      if (typeof ack === 'function') ack(err);
      return;
    }
    const result = handler(engine, payload);
    if (typeof ack === 'function') ack(result);
  };

  socket.on('host:start', withAuthorizedEngine((engine) => {
    const res = engine.startGame();
    socket.emit('host:state', engine.getHostSnapshot());
    return res;
  }));

  socket.on('host:next', withAuthorizedEngine((engine) => {
    const res = engine.nextPhase();
    socket.emit('host:state', engine.getHostSnapshot());
    return res;
  }));

  socket.on('host:skip', withAuthorizedEngine((engine) => {
    const res = engine.skipQuestion();
    socket.emit('host:state', engine.getHostSnapshot());
    return res;
  }));

  socket.on('host:lock', withAuthorizedEngine((engine, { locked }) => {
    const state = engine.toggleLock(locked);
    return { ok: true, locked: state };
  }));

  socket.on('host:kick', withAuthorizedEngine((engine, { playerId }) => {
    const kicked = engine.kickPlayer(playerId);
    socket.emit('host:state', engine.getHostSnapshot());
    return { ok: kicked };
  }));

  socket.on('host:rename', withAuthorizedEngine((engine, { playerId, nickname }) => {
    const ok = engine.renamePlayer(playerId, String(nickname || '').trim().slice(0, 15));
    socket.emit('host:state', engine.getHostSnapshot());
    return { ok };
  }));

  socket.on('host:end', withAuthorizedEngine((engine) => {
    const res = engine.endGame('HOST_ENDED');
    socket.emit('host:state', engine.getHostSnapshot());
    return res;
  }));

  socket.on('disconnect', () => {
    if (hostGamePin && socket.data.role === 'HOST') {
      const engine = gameManager.getByPin(hostGamePin);
      if (engine) {
        // Only pause if no other host sockets remain in host room
        const hostRoom = io.sockets.adapter.rooms.get(`host:${engine.gameId}`);
        if (!hostRoom || hostRoom.size === 0) {
          engine.disconnectHost();
        }
      }
    }
  });
}
